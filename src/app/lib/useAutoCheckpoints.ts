import { useEffect, useRef, useState } from "react";
import { alongRoute, distanceToRoute, type LatLng, type Polyline } from "./geo";

export interface Checkpoint extends LatLng {
  /** Booking whose pickup this is. */
  bookingId: string;
}

/** How close (metres) counts as "at" a stop. */
const AT_STOP_M = 150;
/** Past a stop by this much along the route (and still on it) also counts. */
const PASSED_M = 200;
/** Must be this close to the route for the "passed" rule to apply. */
const ON_ROUTE_M = 350;

function metres(a: LatLng, b: LatLng): number {
  const k = Math.PI / 180;
  const x = (b.lng - a.lng) * k * Math.cos(((a.lat + b.lat) / 2) * k);
  const y = (b.lat - a.lat) * k;
  return Math.hypot(x, y) * 6371000;
}

export type GpsState = "off" | "asking" | "on" | "denied" | "unavailable";

/**
 * Marks pickups as reached from the driver's own GPS, on the device.
 *
 * Runs only while `enabled` (the driver's own started ride is open). For each
 * position it checks the next unreached pickup: being within ~150 m of it, or
 * clearly past it along the route, marks it reached and calls `onReached`
 * with the distance along the route and the booking that's now next. Arriving
 * near the destination sets `arrived`. The position is never stored or sent.
 */
export function useAutoCheckpoints({
  enabled,
  route,
  checkpoints,
  reachedAlong,
  onReached,
}: {
  enabled: boolean;
  route?: Polyline;
  checkpoints: Checkpoint[];
  reachedAlong: number | null | undefined;
  onReached: (along: number, nextBookingId: string | null) => void;
}): { gps: GpsState; arrived: boolean } {
  const [gps, setGps] = useState<GpsState>("off");
  const [arrived, setArrived] = useState(false);
  // Latest values for the GPS callback without restarting the watch.
  const live = useRef({ route, checkpoints, reachedAlong, onReached });
  live.current = { route, checkpoints, reachedAlong, onReached };

  useEffect(() => {
    if (!enabled || !route || route.length < 2) {
      setGps("off");
      setArrived(false);
      return;
    }
    if (!("geolocation" in navigator)) {
      setGps("unavailable");
      return;
    }
    setGps("asking");

    const end = { lat: route[route.length - 1][1], lng: route[route.length - 1][0] };
    let last = -1; // furthest progress already reported, so we never go backwards

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setGps("on");
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const { route: r, checkpoints: cps, reachedAlong: saved, onReached: report } = live.current;
        if (!r) return;

        const ordered = cps
          .map((c) => ({ ...c, along: alongRoute(c, r) }))
          .sort((a, b) => a.along - b.along);
        const done = Math.max(saved ?? -1, last);
        const hereAlong = distanceToRoute(here, r) <= ON_ROUTE_M ? alongRoute(here, r) : -Infinity;

        // Walk forward over every stop we're at or have clearly passed —
        // catches up if the phone slept through one.
        let reached: (typeof ordered)[number] | null = null;
        for (const c of ordered) {
          if (c.along <= done + 1) continue;
          if (metres(here, c) <= AT_STOP_M || hereAlong >= c.along + PASSED_M) reached = c;
          else break;
        }
        if (reached) {
          last = reached.along;
          const next = ordered.find((c) => c.along > reached!.along + 1);
          report(reached.along, next?.bookingId ?? null);
        }

        if (metres(here, end) <= AT_STOP_M) setArrived(true);
      },
      (err) => setGps(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 30000 }
    );

    return () => navigator.geolocation.clearWatch(id);
  }, [enabled, JSON.stringify(route)]);

  return { gps, arrived };
}
