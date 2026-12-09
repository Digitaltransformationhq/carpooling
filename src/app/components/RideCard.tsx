import { Link } from "react-router";
import { Bike, Car } from "lucide-react";
import { Ride } from "../data/mockData";
import { formatTime } from "../lib/format";
import { tagCls } from "../lib/ui";
import { Avatar } from "./Avatar";
import { RouteStops, SeatDots, relativeDay, splitTime } from "./Road";

interface RideCardProps {
  ride: Ride;
  /** Render as a non-link (e.g. the live preview on the publish form). */
  preview?: boolean;
}

/**
 * A ride as a timetable entry: departure time first (that's what people scan
 * for), then the two stops, then who's driving and how many seats are free.
 */
export function RideCard({ ride, preview = false }: RideCardProps) {
  const available = Math.max(0, ride.seats - (ride.bookedSeats ?? 0));
  const full = available === 0;
  const [clock, meridiem] = splitTime(formatTime(ride.time));
  const two = ride.vehicleType === "2-wheeler";

  const body = (
    <div className="@container">
      <div className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-4 p-4 @md:p-5 @2xl:grid-cols-[7.5rem_1fr_13rem_8.5rem] @2xl:items-center @2xl:gap-x-6">
        {/* Departure */}
        <div className="@2xl:border-r @2xl:border-border @2xl:pr-5">
          <p className="tnum text-[28px] font-black leading-none tracking-[-0.035em]">
            {clock || "—"}
            <span className="ml-0.5 text-sm font-bold tracking-normal text-ink-2/70">
              {meridiem}
            </span>
          </p>
          <p className="mt-1.5 text-sm font-bold text-ink-2">{relativeDay(ride.date)}</p>
        </div>

        {/* Seats (mobile: top-right) */}
        <div className="flex flex-col items-end justify-start gap-1.5 @2xl:order-4 @2xl:items-end">
          {full ? (
            <span className={tagCls("muted")}>Full</span>
          ) : (
            <>
              <SeatDots total={ride.seats} taken={ride.seats - available} />
              <span className="text-sm font-bold tnum">
                {available} {available === 1 ? "seat" : "seats"} left
              </span>
            </>
          )}
        </div>

        {/* Route */}
        <div className="col-span-2 min-w-0 @2xl:order-2 @2xl:col-span-1">
          <RouteStops from={ride.from} to={ride.to} />
        </div>

        {/* Driver */}
        <div className="col-span-2 flex items-center justify-between gap-3 border-t border-border pt-3 @2xl:order-3 @2xl:col-span-1 @2xl:border-t-0 @2xl:border-l @2xl:pl-5 @2xl:pt-0">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar src={ride.driver.avatar} name={ride.driver.name} className="h-9 w-9" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{ride.driver.name}</p>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                {two ? <Bike className="h-3.5 w-3.5" /> : <Car className="h-3.5 w-3.5" />}
                {two ? "Two-wheeler" : "Car"}
              </p>
            </div>
          </div>
          {ride.onRoute && <span className={`${tagCls("sign")} @2xl:hidden`}>On your way</span>}
        </div>
      </div>

      {ride.onRoute && (
        <div className="hidden @2xl:flex items-center gap-2 border-t border-border bg-sign/15 px-5 py-2 text-xs font-bold text-ink-2">
          <span className="diamond !h-1.5 !w-1.5" aria-hidden="true" />
          On your way — passes within 500 m of your pickup
        </div>
      )}
    </div>
  );

  if (preview) {
    return <div className="rounded-lg border border-border bg-card">{body}</div>;
  }

  return (
    <Link
      to={`/ride/${ride.id}`}
      className="block rounded-lg border border-border bg-card transition-colors hover:border-ink"
    >
      {body}
    </Link>
  );
}
