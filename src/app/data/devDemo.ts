/**
 * DEV-ONLY demo rides, for reviewing ride screens locally without writing
 * anything to the shared Supabase database.
 *
 * Open one of these while running `npm run dev`:
 *   /ride/demo-drive      — your own ride (driver view: requests + riders)
 *   /ride/demo-driving    — your own ride, already started (GPS checkpoints)
 *   /ride/demo-pending    — someone else's ride, your request is pending
 *   /ride/demo-confirmed  — someone else's ride, your seat is confirmed
 *   /ride/demo-open       — someone else's ride, not booked yet
 *
 * Every entry point checks import.meta.env.DEV, which Vite replaces with
 * `false` in production builds, so none of this ships to the live site.
 * Buttons on these pages still call the real API with a fake id, which simply
 * fails — nothing is created or changed.
 */
import type { Ride } from "./mockData";
import type { RideBooking } from "./rides";
import { supabase } from "../lib/supabase";

export const isDemoRideId = (id: string) => import.meta.env.DEV && id.startsWith("demo-");

function today(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// A plausible Vadodara route (Waghodia Road → Alkapuri), [lng, lat] pairs.
const ROUTE: [number, number][] = [
  [73.2316, 22.2998],
  [73.2232, 22.3021],
  [73.2105, 22.3046],
  [73.1982, 22.3071],
  [73.1878, 22.3089],
  [73.1795, 22.3117],
  [73.1712, 22.3108],
  [73.1641, 22.3095],
];

function booking(
  id: string,
  name: string,
  seats: number,
  status: "pending" | "accepted",
  pickup: string | null,
  at: [number, number] | null,
  phone: string | null = null
): RideBooking {
  return {
    id,
    passenger_name: name,
    passenger_phone: phone,
    seats,
    status,
    pickup_label: pickup,
    pickup_lat: at ? at[1] : null,
    pickup_lng: at ? at[0] : null,
    drop_label: pickup ? "Alkapuri, Vadodara" : null,
    drop_lat: null,
    drop_lng: null,
  };
}

export async function demoRide(id: string): Promise<Ride | null> {
  const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  const me = data.user?.id ?? "me";
  const mine = id === "demo-drive" || id === "demo-driving";
  return {
    id,
    driverId: mine ? me : "demo-driver",
    driver: {
      name: mine ? "You" : "Demo Driver (local only)",
      avatar: "",
      rating: 5,
      reviewCount: 0,
    },
    from: "Waghodia Road, Satyam Park Society, Vadodara",
    to: "Alkapuri, R.C. Dutt Road, Vadodara",
    date: today(1),
    time: "9:15 AM",
    price: 0,
    seats: 4,
    distance: "",
    duration: "",
    vehicleType: "4-wheeler",
    preferences: [],
    bookedSeats: mine ? 2 : id === "demo-confirmed" ? 1 : 0,
    started: id === "demo-driving",
    reachedAlong: null,
    route: ROUTE,
  };
}

export function demoRideBookings(id: string): RideBooking[] {
  if (id === "demo-driving") {
    return [
      booking("d1", "Demo Rider A", 1, "accepted", "Sayajigunj Railway Station", ROUTE[3]),
      booking("d2", "Demo Rider C", 1, "accepted", "Fatehgunj Circle", ROUTE[5], "+910000000000"),
    ];
  }
  if (id !== "demo-drive") return [];
  return [
    booking("b1", "Demo Rider A", 1, "pending", "Sayajigunj Railway Station", ROUTE[3]),
    booking("b2", "Demo Rider B", 2, "pending", null, null),
    booking("b3", "Demo Rider C", 2, "accepted", "Fatehgunj Circle", ROUTE[5], "+910000000000"),
  ];
}

export function demoMyBookings(id: string): RideBooking[] {
  if (id === "demo-pending") return [booking("m1", "You", 1, "pending", "Fatehgunj Circle", ROUTE[5])];
  if (id === "demo-confirmed") return [booking("m2", "You", 1, "accepted", "Fatehgunj Circle", ROUTE[5])];
  return [];
}
