/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { alongRoute, routeThrough, type Polyline, type TripLeg } from "../lib/geo";
import { isGoogleMapsConfigured, loadGoogleMaps, ROAD_SIGN_STYLE } from "../lib/googleMaps";

export interface MapStop {
  lng: number;
  lat: number;
  label?: string;
}

interface RideRouteMapProps {
  /** Driving route as [lng,lat] pairs (ride.route) — gives the start and end. */
  route?: Polyline;
  /** Rider pickup points; the drive is re-routed through them in order. */
  pickups?: MapStop[];
  /** Finished rides show the whole trip as driven (grey), without animation. */
  completed?: boolean;
  /**
   * How many checkpoints the driver has reached (0 = still at the start,
   * 1 = first pickup reached, …). Stretches before it turn grey; the light
   * runs only on the stretch to the next checkpoint.
   */
  reached?: number;
  /**
   * Saved progress: metres along `route` of the last pickup the driver's GPS
   * passed. Every stop up to there counts as reached — works for riders too,
   * who only see their own pickup.
   */
  reachedAlong?: number | null;
}

const INK = "#16150f";
const SIGN = "#ffc20e";
const DONE = "#b3ae9f";
/** Slightly deeper yellow so a thin, borderless line still reads on the map. */
const ROUTE = "#f0b000";


/** Map pin as an SVG data URL, in the app's road-sign colours. */
function pin(fill: string, dot: string, text?: string): google.maps.Icon {
  const inner = text
    ? `<text x="13" y="17" text-anchor="middle" font-family="Overpass,Arial,sans-serif" font-size="11" font-weight="800" fill="${dot}">${text}</text>`
    : `<circle cx="13" cy="13" r="4.5" fill="${dot}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="34" viewBox="0 0 26 34"><path d="M13 1C6.4 1 1 6.4 1 13c0 8.6 12 20 12 20s12-11.4 12-20C25 6.4 19.6 1 13 1z" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>${inner}</svg>`;
  return {
    url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`,
    scaledSize: new google.maps.Size(26, 34),
    anchor: new google.maps.Point(13, 33),
  };
}

type LL = google.maps.LatLngLiteral;

/** Metres between two points (equirectangular; fine at city scale). */
function metres(a: LL, b: LL): number {
  const k = Math.PI / 180;
  const x = (b.lng - a.lng) * k * Math.cos(((a.lat + b.lat) / 2) * k);
  const y = (b.lat - a.lat) * k;
  return Math.hypot(x, y) * 6371000;
}

/** A path with cumulative distances, so we can cut it at any distance fast. */
function measure(path: LL[]) {
  const cum = [0];
  for (let i = 1; i < path.length; i++) cum.push(cum[i - 1] + metres(path[i - 1], path[i]));
  return { path, cum, total: cum[cum.length - 1] };
}

/** Split a measured path at distance d → [driven part, remaining part, point]. */
function cut(m: ReturnType<typeof measure>, d: number): [LL[], LL[], LL] {
  const { path, cum } = m;
  if (d <= 0) return [[path[0]], path, path[0]];
  if (d >= m.total) return [path, [path[path.length - 1]], path[path.length - 1]];
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const t = (d - cum[lo]) / (cum[hi] - cum[lo] || 1);
  const p = {
    lat: path[lo].lat + (path[hi].lat - path[lo].lat) * t,
    lng: path[lo].lng + (path[hi].lng - path[lo].lng) * t,
  };
  return [[...path.slice(0, lo + 1), p], [p, ...path.slice(hi)], p];
}

/** Gentle ease at the ends only, so the car glides at a steady speed. */
const glide = (x: number) => {
  const e = 0.08;
  if (x < e) return (x * x) / (2 * e);
  if (x > 1 - e) return 1 - ((1 - x) * (1 - x)) / (2 * e);
  return x - e / 2;
};

/** Douglas–Peucker: drop the tiny zig-zags of raw road geometry (tol in metres). */
function simplify(path: LL[], tol: number): LL[] {
  if (path.length < 3) return path;
  const lat0 = path[0].lat;
  const k = (Math.PI / 180) * 6371000;
  const xy = path.map((p) => [p.lng * k * Math.cos((lat0 * Math.PI) / 180), p.lat * k]);
  const keep = new Uint8Array(path.length);
  keep[0] = keep[path.length - 1] = 1;
  const stack: [number, number][] = [[0, path.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!;
    const [ax, ay] = xy[a];
    const [bx, by] = xy[b];
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    let far = -1;
    let farD = tol;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * xy[i][0] - dx * xy[i][1] + bx * ay - by * ax) / len;
      if (d > farD) {
        farD = d;
        far = i;
      }
    }
    if (far !== -1) {
      keep[far] = 1;
      stack.push([a, far], [far, b]);
    }
  }
  return path.filter((_, i) => keep[i]);
}

/** Chaikin corner-cutting: turns sharp corners into soft curves. */
function soften(path: LL[], rounds = 3): LL[] {
  let p = path;
  for (let r = 0; r < rounds; r++) {
    if (p.length < 3) return p;
    const out: LL[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i];
      const b = p[i + 1];
      out.push(
        { lat: a.lat * 0.75 + b.lat * 0.25, lng: a.lng * 0.75 + b.lng * 0.25 },
        { lat: a.lat * 0.25 + b.lat * 0.75, lng: a.lng * 0.25 + b.lng * 0.75 }
      );
    }
    out.push(p[p.length - 1]);
    p = out;
  }
  return p;
}

/**
 * A ride's drive on Google Maps: the shortest road route from the start,
 * through each rider's pickup in the order the driver reaches them, to the
 * destination. Upcoming rides loop a trip preview — the stretch already
 * covered turns grey while the rest of the road keeps flowing ahead.
 * Private by design — only rendered on that ride's page.
 */
export default function RideRouteMap({ route, pickups = [], completed = false, reached = 0, reachedAlong = null }: RideRouteMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // One map per page: progress updates redraw the lines, not the map, so a
  // reached stop never costs another Google map load.
  const mapRef = useRef<google.maps.Map | null>(null);
  const [failed, setFailed] = useState(!isGoogleMapsConfigured);
  const [summary, setSummary] = useState<string>("");

  useEffect(() => {
    if (!containerRef.current || !isGoogleMapsConfigured || !route || route.length < 2) return;
    let cancelled = false;
    let raf = 0;
    const overlays: { setMap(m: google.maps.Map | null): void }[] = [];

    const start = { lat: route[0][1], lng: route[0][0] };
    const end = { lat: route[route.length - 1][1], lng: route[route.length - 1][0] };
    // Visit pickups in the order they fall along the driver's own route.
    const ordered = [...pickups].sort(
      (a, b) => alongRoute(a, route) - alongRoute(b, route)
    );

    Promise.all([loadGoogleMaps(), routeThrough([start, ...ordered, end])])
      .then(([maps, legs]) => {
        if (cancelled || !containerRef.current) return;

        // Fall back to the stored route if live routing is unavailable.
        const trip: TripLeg[] = legs ?? [{ path: route, distance: 0 }];
        // Smooth each leg on its own so the line still passes exactly
        // through every pickup, like a delivery app's route.
        const full: LL[] = [];
        const legEnds: number[] = []; // index in `full` where each leg ends
        trip.forEach((leg, i) => {
          const raw = leg.path.map(([lng, lat]) => ({ lat, lng }));
          const smooth = soften(simplify(raw, 18));
          smooth.forEach((p, j) => {
            if (i > 0 && j === 0) return; // legs share their joining point
            full.push(p);
          });
          legEnds.push(full.length - 1);
        });
        const m = measure(full);
        // Distance along the trip of each checkpoint: start, stops…, destination.
        const marks = [0, ...legEnds.map((i) => m.cum[i])];
        const legCount = legEnds.length;
        const byGps =
          reachedAlong == null ? 0 : ordered.filter((p) => alongRoute(p, route) <= reachedAlong + 30).length;
        const done = completed ? legCount : Math.max(0, Math.min(Math.max(reached, byGps), legCount));
        const slice = (from: number, to: number): LL[] => {
          const [, after] = cut(m, from);
          return cut(measure(after), to - from)[0];
        };
        const km = (legs ? legs.reduce((s, l) => s + l.distance, 0) : m.total) / 1000;
        setSummary(`${km < 10 ? km.toFixed(1) : Math.round(km)} km by road`);

        const fresh = !mapRef.current;
        const map = mapRef.current ?? new maps.Map(containerRef.current, {
          center: start,
          zoom: 12,
          styles: ROAD_SIGN_STYLE,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "cooperative",
          clickableIcons: false,
          backgroundColor: "#f4f2ec",
        });
        mapRef.current = map;
        const bounds = new maps.LatLngBounds();
        full.forEach((p) => bounds.extend(p));
        const info = new maps.InfoWindow();
        overlays.push({ setMap: () => info.close() });

        // Thin route: grey for stretches already covered, yellow for the rest.
        // The lines stay put — only the light moves.
        const line = { geodesic: false, clickable: false, strokeOpacity: 1 } as const;
        const doneAt = marks[done];
        const ahead = new maps.Polyline({ ...line, map, path: doneAt < m.total ? slice(doneAt, m.total) : [], strokeColor: ROUTE, strokeWeight: 4, zIndex: 2 });
        const driven = new maps.Polyline({ ...line, map, path: doneAt > 0 ? slice(0, doneAt) : [], strokeColor: DONE, strokeWeight: 4, zIndex: 3 });
        const pulse = new maps.Polyline({ ...line, map, path: [], strokeColor: "#fff3c2", strokeWeight: 2.5, zIndex: 4 });
        overlays.push(ahead, driven, pulse);

        // Pins: start, numbered pickups in visiting order, destination.
        overlays.push(
          new maps.Marker({ map, position: start, icon: pin("#ffffff", INK), title: "Start", zIndex: 10 }),
          new maps.Marker({ map, position: end, icon: pin(INK, "#ffffff"), title: "Destination", zIndex: 10 })
        );
        ordered.forEach((p, i) => {
          const mk = new maps.Marker({
            map,
            position: { lat: p.lat, lng: p.lng },
            icon: i + 1 <= done ? pin(DONE, "#ffffff", String(i + 1)) : pin(SIGN, INK, String(i + 1)),
            title: p.label,
            zIndex: 11,
          });
          if (p.label) {
            mk.addListener("click", () => {
              const el = document.createElement("div");
              el.style.font = "600 13px Overpass, system-ui, sans-serif";
              el.textContent = `Stop ${i + 1} · ${p.label}`;
              info.setContent(el);
              info.open({ map, anchor: mk });
            });
          }
          overlays.push(mk);
          bounds.extend({ lat: p.lat, lng: p.lng });
        });

        if (fresh) {
          map.fitBounds(bounds, 40);
          maps.event.addListenerOnce(map, "idle", () => {
            if ((map.getZoom() ?? 0) > 15) map.setZoom(15);
          });
        }

        if (done >= legCount) return; // trip finished: all grey, nothing moves

        const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        if (reduceMotion) return;

        // The light travels the current stretch only — from the last
        // checkpoint reached to the next one — then starts that stretch again.
        const from = marks[done];
        const to = marks[done + 1];
        const len = to - from;
        const glow = Math.max(120, len * 0.22);
        const sweepMs = Math.min(4200, Math.max(1800, (len / 1000) * 700));
        const cycle = sweepMs + 500;
        const t0 = performance.now();
        const frame = (now: number) => {
          raf = requestAnimationFrame(frame);
          const into = (now - t0) % cycle;
          if (into >= sweepMs) return pulse.setPath([]);
          const head = from + glide(into / sweepMs) * (len + glow);
          const a = Math.max(from, head - glow);
          const b = Math.min(to, head);
          pulse.setPath(b > a ? slice(a, b) : []);
        };
        raf = requestAnimationFrame(frame);
      })
      .catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      overlays.forEach((o) => o.setMap(null));
    };
    // Re-init only when the route, pickups or status actually change.
  }, [JSON.stringify(route), JSON.stringify(pickups), completed, reached, reachedAlong]);

  if (failed || !route || route.length < 2) {
    return (
      <div className="flex h-[120px] w-full items-center justify-center rounded-lg border border-dashed border-border text-sm text-muted-foreground">
        Map unavailable right now.
      </div>
    );
  }

  return (
    <div className="relative">
      <div
        ref={containerRef}
        className="h-[340px] w-full overflow-hidden rounded-lg border border-border bg-paper"
      />
      {summary && (
        <span className="tnum pointer-events-none absolute left-3 top-3 rounded-md border-2 border-ink bg-sign px-2 py-0.5 text-[13px] font-extrabold text-ink">
          {summary}
        </span>
      )}
    </div>
  );
}
