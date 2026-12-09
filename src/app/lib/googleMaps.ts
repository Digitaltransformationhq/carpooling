/// <reference types="google.maps" />
/**
 * Loads the Google Maps JavaScript API once, on demand.
 *
 * Billing: each `new google.maps.Map()` is one "Dynamic Maps" load. The first
 * 10,000 a month are free; we only create a map on a ride's own page.
 */
const KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim();

export const isGoogleMapsConfigured = Boolean(KEY);

let loading: Promise<typeof google.maps> | null = null;

export function loadGoogleMaps(): Promise<typeof google.maps> {
  if (window.google?.maps?.Map) return Promise.resolve(window.google.maps);
  if (loading) return loading;
  if (!KEY) return Promise.reject(new Error("Google Maps key not set"));

  loading = new Promise((resolve, reject) => {
    const cb = "__cacommuteMapsReady";
    (window as unknown as Record<string, () => void>)[cb] = () => resolve(window.google!.maps);
    const s = document.createElement("script");
    s.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(KEY)}` +
      `&v=weekly&loading=async&callback=${cb}`;
    s.async = true;
    s.onerror = () => {
      loading = null;
      reject(new Error("Couldn't load Google Maps"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** Quiet, paper-toned map so the yellow route is the loudest thing on it. */
export const ROAD_SIGN_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#f4f2ec" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6b675c" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#f4f2ec" }, { weight: 3 }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ visibility: "on" }, { color: "#e4e6d6" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#d6d1c2" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#e3ddcc" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road.highway", elementType: "geometry.fill", stylers: [{ color: "#f1e6c8" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#e2d3a8" }] },
  { featureType: "road.local", elementType: "labels", stylers: [{ visibility: "simplified" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#cdd6d4" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#8a9592" }] },
];
