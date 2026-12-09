import { useEffect, useState, lazy, Suspense } from "react";
import { useParams, useNavigate } from "react-router";
import { Ride } from "../data/mockData";
import {
  fetchRideById,
  markRideStarted,
  requestBooking,
  acceptBooking,
  deleteRide,
  markRideComplete,
  saveRideProgress,
  fetchRideBookings,
  removeBooking,
  fetchMyBookings,
  cancelMyBooking,
  type RideBooking,
  type BookingStop,
} from "../data/rides";
import { fetchProfile } from "../data/profiles";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { departsAt, EARLY_START_MIN, formatDate, formatTime, todayIndia } from "../lib/format";
import { btn, caption, field, label, tagCls, link } from "../lib/ui";
import { RouteStops, SeatDots, relativeDay, splitTime } from "../components/Road";
import { PlaceAutocomplete } from "../components/PlaceAutocomplete";
import { RideAlertsNudge } from "../components/RideAlerts";
import { useAutoCheckpoints } from "../lib/useAutoCheckpoints";
import { Avatar } from "../components/Avatar";
import { Clock, Shield, Phone, ChevronLeft, Plus, Minus, Check, X, Bike, Car } from "lucide-react";
import { LogoLoader, PageLoader } from "../components/LogoLoader";
import { useAuthModal } from "../context/AuthModalContext";
import { confirmAction, notify, notifyError } from "../components/Feedback";

const RideRouteMap = lazy(() => import("../components/RideRouteMap"));


export function RideDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: authUser, refreshProfile } = useAuth();
  const { openLogin } = useAuthModal();
  const [ride, setRide] = useState<Ride | null>(null);
  // Ticks so "Leaving now" appears on its own once the early-start window opens.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(false);
  const [driverPhone, setDriverPhone] = useState("");
  const [passengers, setPassengers] = useState(1);
  // Where the rider wants to hop on / off along the route (optional).
  const [pickupText, setPickupText] = useState("");
  const [pickup, setPickup] = useState<BookingStop | null>(null);
  const [dropText, setDropText] = useState("");
  const [drop, setDrop] = useState<BookingStop | null>(null);
  const [cancelCount, setCancelCount] = useState(1);
  const [riders, setRiders] = useState<RideBooking[]>([]);
  const [myBookings, setMyBookings] = useState<RideBooking[]>([]);
  const [wantMore, setWantMore] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchRideById(id)
      .then(setRide)
      .catch(() => setRide(null))
      .finally(() => setLoading(false));
  }, [id]);

  // Look up the driver's phone from their profile (set in Edit Profile).
  useEffect(() => {
    if (!ride?.driverId) return;
    fetchProfile(ride.driverId)
      .then((p) => {
        if (p?.phone) setDriverPhone(p.phone);
      })
      .catch(() => {});
  }, [ride?.driverId]);

  // If you're the driver, load the riders who booked this ride.
  useEffect(() => {
    if (!ride || !authUser || ride.driverId !== authUser.id) {
      setRiders([]);
      return;
    }
    fetchRideBookings(ride.id).then(setRiders).catch(() => {});
  }, [ride, authUser]);

  // If you're a rider (not the driver), load your own booking on this ride.
  useEffect(() => {
    if (!ride || !authUser || ride.driverId === authUser.id) {
      setMyBookings([]);
      return;
    }
    fetchMyBookings(ride.id).then(setMyBookings).catch(() => {});
  }, [ride, authUser]);

  // Live updates — refresh automatically when this ride or its bookings change
  // in the database (e.g. the driver accepts a request, or a seat is cancelled),
  // so neither side has to reload the page.
  useEffect(() => {
    if (!supabase || !id) return;
    const client = supabase;

    const reload = async () => {
      const updated = await fetchRideById(id).catch(() => null);
      if (!updated) return;
      setRide(updated);
      if (authUser && updated.driverId === authUser.id) {
        fetchRideBookings(id).then(setRiders).catch(() => {});
      } else if (authUser) {
        fetchMyBookings(id).then(setMyBookings).catch(() => {});
      }
      // A booking change here may have awarded/removed a point (e.g. the driver
      // just accepted this rider) — refresh the points badge live.
      refreshProfile();
    };

    const channel = client
      .channel(`ride-${id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rides", filter: `id=eq.${id}` },
        reload
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "bookings", filter: `ride_id=eq.${id}` },
        reload
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  }, [id, authUser, refreshProfile]);

  const refreshRide = async (rideId: string) => {
    const updated = await fetchRideById(rideId);
    if (updated) setRide(updated);
  };

  const handleCancelMyBooking = async (seatsToCancel: number, status?: "pending" | "accepted") => {
    if (!ride) return;
    const noun = status === "pending" ? "request" : "booking";
    const message =
      seatsToCancel >= mySeats
        ? `Cancel your entire ${noun}?`
        : `Cancel ${seatsToCancel} of your ${mySeats} seats?`;
    const ok = await confirmAction({
      title: message,
      confirmLabel: seatsToCancel >= mySeats ? `Cancel ${noun}` : "Cancel seats",
      cancelLabel: "Keep it",
      danger: true,
    });
    if (!ok) return;
    try {
      await cancelMyBooking(ride.id, seatsToCancel, status);
      await refreshRide(ride.id);
      const mine = await fetchMyBookings(ride.id);
      setMyBookings(mine);
      setCancelCount(1);
    } catch (err) {
      notifyError(err, "Could not cancel booking");
    }
  };

  const handleRequest = async () => {
    if (!ride) return;
    if (!authUser) {
      openLogin(); // signs in right here, then comes back to this ride
      return;
    }
    // Don't let a rider request more seats than the ride actually has left,
    // counting their own pending requests (which aren't reserved yet).
    const avail = Math.max(0, ride.seats - (ride.bookedSeats ?? 0));
    const myPend = myBookings
      .filter((b) => b.status === "pending")
      .reduce((sum, b) => sum + b.seats, 0);
    const seats = Math.min(passengers, Math.max(0, avail - myPend));
    if (seats < 1) {
      notify("You can't request more seats than this ride has free.", "error");
      return;
    }
    setBooking(true);
    try {
      await requestBooking(ride.id, seats, pickup, drop);
      notify(
        `Request sent for ${seats} ${seats === 1 ? "seat" : "seats"}. The driver will confirm it shortly.`,
        "success"
      );
      await refreshRide(ride.id);
      fetchMyBookings(ride.id).then(setMyBookings).catch(() => {});
      setPassengers(1);
      setPickupText("");
      setPickup(null);
      setDropText("");
      setDrop(null);
    } catch (err) {
      notifyError(err, "Request failed");
    } finally {
      setBooking(false);
    }
  };

  const handleAcceptRequest = async (bookingId: string) => {
    if (!ride) return;
    try {
      await acceptBooking(bookingId);
      const [rb] = await Promise.all([fetchRideBookings(ride.id), refreshRide(ride.id)]);
      setRiders(rb);
    } catch (err) {
      notifyError(err, "Could not accept request");
    }
  };

  const handleRemoveRider = async (bookingId: string) => {
    if (!ride) return;
    try {
      await removeBooking(bookingId);
      const [rb] = await Promise.all([fetchRideBookings(ride.id), refreshRide(ride.id)]);
      setRiders(rb);
    } catch (err) {
      notifyError(err, "Could not remove rider");
    }
  };

  // Optional: the ride starts on its own at departure; this starts it early.
  const handleLeaveNow = async () => {
    if (!ride) return;
    try {
      await markRideStarted(ride.id);
      setRide({ ...ride, started: true });
    } catch (err) {
      notifyError(err, "Could not update ride");
    }
  };

  const handleComplete = async () => {
    if (!ride) return;
    try {
      await markRideComplete(ride.id);
      setRide({ ...ride, completed: true });
      refreshProfile(); // completing a ride (with riders) awards points
    } catch (err) {
      notifyError(err, "Could not update ride");
    }
  };

  const handleRemove = async () => {
    if (!ride) return;
    const ok = await confirmAction({
      title: "Remove this ride?",
      body: "It comes off the app, and anyone booked on it is told.",
      confirmLabel: "Remove ride",
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteRide(ride.id);
      navigate("/profile");
    } catch (err) {
      notifyError(err, "Could not remove ride");
    }
  };

  // Driver's own started ride: the phone's GPS marks each pickup reached on
  // its own — no buttons. Only the distance along the route is saved.
  const drivingNow =
    !!ride && !!authUser && ride.driverId === authUser.id && !!ride.started && !ride.completed;
  const { gps, arrived } = useAutoCheckpoints({
    enabled: drivingNow,
    route: ride?.route,
    checkpoints: riders
      .filter((r) => r.status === "accepted" && r.pickup_lat != null && r.pickup_lng != null)
      .map((r) => ({ bookingId: r.id, lat: r.pickup_lat as number, lng: r.pickup_lng as number })),
    reachedAlong: ride?.reachedAlong,
    onReached: (along, nextBookingId) => {
      setRide((r) => (r ? { ...r, reachedAlong: along } : r));
      if (ride) saveRideProgress(ride.id, along, nextBookingId);
    },
  });

  if (loading) {
    return (
      <PageLoader className="min-h-[60vh]" />
    );
  }

  if (!ride) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
        <p className={caption}>Ride not found</p>
        <h1 className="mt-3 text-4xl font-black tracking-[-0.03em]">This ride is off the road.</h1>
        <p className="mt-3 text-ink-2/75">
          It may have been removed by the driver, or the link is incomplete.
        </p>
        <button onClick={() => navigate("/search")} className={`${btn("primary")} mt-8`}>
          Find another ride
        </button>
      </div>
    );
  }

  const todayStr = todayIndia();
  const isOwner = !!authUser && !!ride.driverId && ride.driverId === authUser.id;
  const isCompleted = !!ride.completed || ride.date < todayStr;
  // Rides start on their own at departure once a rider is confirmed (supabase/auto_start.sql).
  const hasConfirmed = riders.some((r) => r.status === "accepted");
  const leavesAt = formatTime(ride.time);
  const departs = departsAt(ride.date, ride.time);
  const canLeaveNow =
    hasConfirmed && !!departs && now >= departs.getTime() - EARLY_START_MIN * 60_000;
  const available = Math.max(0, ride.seats - (ride.bookedSeats ?? 0));
  const isFull = available <= 0;
  const myAccepted = myBookings
    .filter((b) => b.status === "accepted")
    .reduce((sum, b) => sum + b.seats, 0);
  const myPending = myBookings
    .filter((b) => b.status === "pending")
    .reduce((sum, b) => sum + b.seats, 0);
  const mySeats = myAccepted + myPending;
  // seats this rider can still request: what's left, minus their own pending
  const maxRequestable = Math.max(0, available - myPending);
  const pendingRiders = riders.filter((r) => r.status === "pending");
  const acceptedRiders = riders.filter((r) => r.status === "accepted");
  // Pickup pins to plot on the route: the driver sees every rider's pickup;
  // a rider sees their own.
  const pickupStops = (isOwner ? riders : myBookings)
    .filter((b) => b.pickup_lat != null && b.pickup_lng != null)
    .map((b) => ({
      lng: b.pickup_lng as number,
      lat: b.pickup_lat as number,
      label: isOwner ? `${b.passenger_name} · pickup` : "Your pickup",
    }));
  const isStarted = !!ride.started && !isCompleted;
  const statusLabel = isCompleted ? "Completed" : isStarted ? "On the way" : "Upcoming";
  const statusKind = isCompleted ? "muted" : isStarted ? "go" : "sign";

  const [clock, meridiem] = splitTime(formatTime(ride.time));
  const two = ride.vehicleType === "2-wheeler";
  const stepBtn =
    "flex h-10 w-10 items-center justify-center rounded-md border border-border-strong text-ink " +
    "transition-colors hover:border-ink hover:bg-sign disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:border-border-strong";
  const riderRow = (r: RideBooking, pending: boolean) => {
    const seatWord = `${r.seats} ${r.seats === 1 ? "seat" : "seats"}`;
    const initial = (r.passenger_name.trim()[0] ?? "?").toUpperCase();
    const stop = (kind: "Pickup" | "Drop", value: string | null, fallback: string) => (
      <div className="grid grid-cols-[3.25rem_1fr] items-baseline gap-2 text-sm">
        <dt className="text-[13px] font-bold text-muted-foreground">{kind}</dt>
        <dd className={`min-w-0 truncate ${value ? "text-ink-2" : "text-muted-foreground"}`}>
          {value ?? fallback}
        </dd>
      </div>
    );
    return (
      <li
        key={r.id}
        className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6 sm:p-5"
      >
        <div className="flex min-w-0 gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink text-base font-extrabold text-sign">
            {initial}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <p className="truncate font-extrabold">{r.passenger_name}</p>
              <span className={tagCls(pending ? "sign" : "muted")}>{seatWord}</span>
            </div>
            <dl className="mt-2 space-y-1">
              {stop("Pickup", r.pickup_label, "From the ride start")}
              {stop("Drop", r.drop_label, "At the ride end")}
            </dl>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:w-auto">
          {pending ? (
            <>
              <button
                onClick={() => handleAcceptRequest(r.id)}
                disabled={r.seats > available}
                title={r.seats > available ? "Not enough seats left" : undefined}
                aria-label={`Accept ${r.passenger_name}`}
                className={`${btn("primary", "sm")} sm:w-24`}
              >
                Accept
              </button>
              <button
                onClick={() => handleRemoveRider(r.id)}
                aria-label={`Decline ${r.passenger_name}`}
                className={`${btn("secondary", "sm")} sm:w-24`}
              >
                Decline
              </button>
            </>
          ) : (
            <>
              {r.passenger_phone ? (
                <a
                  href={`tel:${r.passenger_phone.replace(/[^+\d]/g, "")}`}
                  aria-label={`Call ${r.passenger_name}`}
                  className={`${btn("secondary", "sm")} sm:w-24`}
                >
                  Call
                </a>
              ) : (
                <span className="flex h-9 items-center justify-center text-xs text-muted-foreground sm:w-24">
                  No phone
                </span>
              )}
              <button
                onClick={() => handleRemoveRider(r.id)}
                aria-label={`Remove ${r.passenger_name}`}
                className={`${btn("dangerGhost", "sm")} sm:w-24`}
              >
                Remove
              </button>
            </>
          )}
        </div>
      </li>
    );
  };

  return (
    <div className="pb-20">
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <button
          onClick={() => {
            // React Router numbers its history entries: idx 0 means this ride was
            // the first page opened (a notification or shared link), so going
            // "back" would leave CACommute — go to the rides list instead.
            const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
            if (idx > 0) navigate(-1);
            else navigate("/#rides-leaving-soon", { replace: true });
          }}
          className="inline-flex h-9 items-center gap-1 rounded-md pr-3 text-sm font-bold text-ink-2 hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </button>
      </div>

      <div className="mx-auto mt-4 grid max-w-6xl grid-cols-1 gap-6 px-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:px-8">
        {/* ───────── Left: the trip ───────── */}
        {/* On phones this column dissolves into the grid so the action panel
            can sit right under the ticket instead of below the map. */}
        <div className="min-w-0 max-lg:contents lg:space-y-6">
          {/* Ticket */}
          <section className="overflow-hidden rounded-lg border-2 border-ink bg-card max-lg:-order-2">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-ink px-5 py-3 text-paper sm:px-6">
              <span className="tnum text-[13px] font-bold text-white/60">
                {isOwner ? "Your ride" : "Ride"} · {formatDate(ride.date)}
              </span>
              <span className={tagCls(statusKind)}>{statusLabel}</span>
            </div>

            <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-[auto_1fr] sm:gap-8 sm:p-7">
              <div className="sm:border-r sm:border-border sm:pr-8">
                <p className={caption}>Departs</p>
                <p className="mt-2 tnum text-[56px] font-black leading-none tracking-[-0.045em]">
                  {clock}
                  <span className="ml-1 text-lg font-bold tracking-normal text-ink-2/70">
                    {meridiem}
                  </span>
                </p>
                <p className="mt-2 text-lg font-extrabold">{relativeDay(ride.date)}</p>
              </div>
              <div className="min-w-0 self-center">
                <RouteStops from={ride.from} to={ride.to} size="lg" muted={isCompleted} />
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-border border-t border-border">
              <div className="flex items-center gap-3 px-5 py-4 sm:px-7">
                {two ? <Bike className="h-5 w-5" /> : <Car className="h-5 w-5" />}
                <div>
                  <p className={caption}>Vehicle</p>
                  <p className="font-bold">{two ? "Two-wheeler" : "Car"}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 px-5 py-4 sm:px-7">
                <div className="min-w-0">
                  <p className={caption}>Seats</p>
                  {isFull ? (
                    <p className="font-bold">Fully booked</p>
                  ) : (
                    <p className="flex flex-wrap items-center gap-2 font-bold tnum">
                      {available} of {ride.seats} free
                      <SeatDots total={ride.seats} taken={ride.seats - available} />
                    </p>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Driver: who's on the requests and who's confirmed */}
          {isOwner && (
            <>
              <section className="overflow-hidden rounded-lg border border-border bg-card">
                <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
                  <h2 className="flex items-center gap-2.5 text-xl">
                    <span className="diamond" aria-hidden="true" />
                    Requests
                    {pendingRiders.length > 0 && (
                      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-[4px] bg-sign px-1.5 tnum text-sm ">
                        {pendingRiders.length}
                      </span>
                    )}
                  </h2>
                </header>
                {pendingRiders.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-muted-foreground sm:px-6">
                    No requests waiting. You'll see members here as soon as they ask for a seat.
                  </p>
                ) : (
                  <ul className="divide-y divide-border bg-sign/[0.07]">
                    {pendingRiders.map((r) => riderRow(r, true))}
                  </ul>
                )}
              </section>

              <section className="overflow-hidden rounded-lg border border-border bg-card">
                <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
                  <h2 className="flex items-center gap-2.5 text-xl">
                    <span className="diamond" aria-hidden="true" />
                    Confirmed riders
                  </h2>
                  <span className="tnum text-sm font-semibold text-muted-foreground ">
                    {ride.bookedSeats ?? 0}/{ride.seats} seats
                  </span>
                </header>
                {acceptedRiders.length === 0 ? (
                  <p className="px-5 py-6 text-sm text-muted-foreground sm:px-6">
                    No one confirmed yet.
                  </p>
                ) : (
                  <ul className="divide-y divide-border">
                    {acceptedRiders.map((r) => riderRow(r, false))}
                  </ul>
                )}
              </section>
            </>
          )}

          {/* Route map (private: driver + riders on this trip) */}
          {ride.route && ride.route.length > 1 && (
            <section className="overflow-hidden rounded-lg border border-border bg-card">
              <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
                <h2 className="flex items-center gap-2.5 text-xl">
                  <span className="diamond" aria-hidden="true" />
                  Route
                </h2>
                {pickupStops.length > 0 && (
                  <span className="tnum text-sm font-semibold text-muted-foreground">
                    {pickupStops.length} pickup {pickupStops.length === 1 ? "point" : "points"}
                  </span>
                )}
              </header>
              <div className="p-2">
                <Suspense fallback={<div className="flex h-[320px] w-full items-center justify-center rounded-md bg-muted"><LogoLoader size={56} /></div>}>
                  <RideRouteMap
                    route={ride.route}
                    pickups={pickupStops}
                    completed={isCompleted}
                    reachedAlong={isStarted ? ride.reachedAlong : null}
                    // Dev only: preview progress with ?reached=N on a ride page.
                    reached={
                      import.meta.env.DEV
                        ? Number(new URLSearchParams(window.location.search).get("reached")) || 0
                        : 0
                    }
                  />
                </Suspense>
              </div>
            </section>
          )}

          {/* Driver */}
          {!isOwner && (
            <section className="flex items-center justify-between gap-4 rounded-lg border border-border bg-card p-5 sm:p-6">
              <div className="flex min-w-0 items-center gap-4">
                <Avatar src={ride.driver.avatar} name={ride.driver.name} className="h-14 w-14" />
                <div className="min-w-0">
                  <p className={caption}>Driver</p>
                  <p className="truncate text-xl font-extrabold">{ride.driver.name}</p>
                  <p className="text-sm text-muted-foreground">Verified ICAI member</p>
                </div>
              </div>
              {driverPhone ? (
              <a
                href={`tel:${driverPhone.replace(/[^+\d]/g, "")}`}
                aria-label="Call driver"
                className={`${btn("secondary")} shrink-0`}
              >
                <Phone className="h-4 w-4" />
                <span className="hidden sm:inline">Call</span>
              </a>
              ) : (
                <p className="shrink-0 text-right text-[13px] text-muted-foreground">No phone number shared</p>
              )}
            </section>
          )}
        </div>

        {/* ───────── Right: what you can do ───────── */}
        <aside className="max-lg:-order-1 lg:sticky lg:top-24">
          <div className="overflow-hidden rounded-lg border-2 border-ink bg-card">
            {isOwner ? (
              <div className="p-5 sm:p-6">
                <h2 className="text-xl">Manage your ride</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isCompleted
                    ? "This trip is done. Points have been credited."
                    : isStarted
                      ? "You're on the road. Mark it complete when you arrive to credit points."
                      : hasConfirmed
                        ? canLeaveNow
                          ? `Your ride starts on its own at ${leavesAt}. Setting off early? Let your riders know.`
                          : `Your ride starts on its own at ${leavesAt}. You and your riders get a reminder an hour before.`
                        : `Once you confirm a rider, the ride starts on its own at ${leavesAt}, with a reminder an hour before.`}
                </p>

                {!isCompleted && (
                  <RideAlertsNudge
                    className="mt-5"
                    message="Get notified the moment someone requests a seat, and an hour before you leave."
                  />
                )}

                <div className="mt-5 space-y-2.5">
                  {!isCompleted && !isStarted && canLeaveNow && (
                    <button onClick={handleLeaveNow} className={`${btn("primary", "lg")} w-full`}>
                      Leaving now
                    </button>
                  )}
                  {isStarted && (
                    <>
                      {arrived && (
                        <p className="rounded-md border-2 border-ink bg-sign/25 px-3 py-2.5 text-sm font-bold">
                          You've arrived. Mark the ride complete to credit everyone's points.
                        </p>
                      )}
                      <p className="text-[13px] text-muted-foreground">
                        {gps === "on"
                          ? "Pickups are ticked off automatically as you pass them. Keep this page open while you drive."
                          : gps === "denied"
                            ? "Allow location for this site to tick off pickups automatically."
                            : gps === "unavailable"
                              ? "Location isn't available, so pickups won't update on their own."
                              : "Finding your location…"}
                      </p>
                      <button onClick={handleComplete} className={`${btn("primary", "lg")} w-full`}>
                        Mark as complete
                      </button>
                    </>
                  )}
                </div>

                <div className="mt-6 border-t border-border pt-4">
                  <button onClick={handleRemove} className={`${btn("dangerGhost", "sm")} -ml-3`}>
                    <X className="h-4 w-4" />
                    Remove this ride
                  </button>
                </div>
              </div>
            ) : isCompleted ? (
              <div className="p-6">
                <p className={caption}>Status</p>
                <p className="mt-2 text-xl font-extrabold">This ride is completed.</p>
              </div>
            ) : isStarted ? (
              <div className="p-6">
                <p className={caption}>Status</p>
                <p className="mt-2 text-xl font-extrabold">On the road now.</p>
                {myAccepted > 0 && (
                  <p className="mt-1 text-ink-2">
                    You've booked {myAccepted} {myAccepted === 1 ? "seat" : "seats"}.
                  </p>
                )}
              </div>
            ) : (
              <div>
                {/* Pending */}
                {myPending > 0 && (
                  <div className="border-b border-border bg-sign/15 p-5 sm:p-6">
                    <span className={tagCls("sign")}>
                      <Clock className="h-3.5 w-3.5" />
                      Awaiting driver
                    </span>
                    <p className="mt-3 text-lg font-extrabold">
                      Request sent for {myPending} {myPending === 1 ? "seat" : "seats"}
                    </p>
                    <p className="mt-1 text-sm text-ink-2/80">
                      Your seat isn't held until the driver accepts.
                    </p>
                    <button
                      onClick={() => handleCancelMyBooking(myPending, "pending")}
                      className={`${btn("secondary", "sm")} mt-4`}
                    >
                      Withdraw request
                    </button>
                  </div>
                )}
                {myPending > 0 && (
                  <div className="border-b border-border p-5 sm:p-6">
                    <RideAlertsNudge message="Get notified as soon as the driver accepts, an hour before the ride leaves, and when it sets off." />
                  </div>
                )}

                {/* Confirmed */}
                {myAccepted > 0 && (
                  <div className="border-b border-border p-5 sm:p-6">
                    <span className={tagCls("go")}>
                      <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      Confirmed
                    </span>
                    <p className="mt-3 text-lg font-extrabold">
                      You're in — {myAccepted} {myAccepted === 1 ? "seat" : "seats"} booked
                    </p>
                    <p className="mt-1 text-sm text-ink-2/80">
                      The driver accepted your request.
                    </p>
                    {myAccepted > 1 && (
                      <div className="mt-4 flex items-center justify-between">
                        <span className="text-sm font-bold">Seats to cancel</span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => setCancelCount((n) => Math.max(1, n - 1))}
                            disabled={cancelCount <= 1}
                            aria-label="Cancel fewer seats"
                            className={stepBtn}
                          >
                            <Minus className="h-4 w-4" strokeWidth={3} />
                          </button>
                          <span className="w-6 text-center tnum text-xl font-bold ">
                            {Math.min(cancelCount, myAccepted)}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCancelCount((n) => Math.min(myAccepted, n + 1))}
                            disabled={cancelCount >= myAccepted}
                            aria-label="Cancel more seats"
                            className={stepBtn}
                          >
                            <Plus className="h-4 w-4" strokeWidth={3} />
                          </button>
                        </div>
                      </div>
                    )}
                    <button
                      onClick={() =>
                        handleCancelMyBooking(
                          myAccepted === 1 ? 1 : Math.min(cancelCount, myAccepted),
                          "accepted"
                        )
                      }
                      className={`${btn("danger", "sm")} mt-4`}
                    >
                      {myAccepted === 1
                        ? "Cancel booking"
                        : cancelCount >= myAccepted
                          ? "Cancel all seats"
                          : `Cancel ${cancelCount} ${cancelCount === 1 ? "seat" : "seats"}`}
                    </button>
                  </div>
                )}

                {/* Request form */}
                {maxRequestable <= 0 ? (
                  <div className="p-5 sm:p-6">
                    <button disabled className={`${btn("secondary", "lg")} w-full`}>
                      {isFull ? "Fully booked" : "Request limit reached"}
                    </button>
                    <p className="mt-3 text-center text-sm text-muted-foreground">
                      {isFull
                        ? mySeats === 0
                          ? "Every seat on this ride is taken."
                          : "You hold the last seats on this ride."
                        : "You've asked for every free seat. Withdraw a request to change it."}
                    </p>
                  </div>
                ) : mySeats > 0 && !wantMore ? (
                  // Already booked: keep the panel about *your* seat; asking
                  // for another is a rarer case, one tap away.
                  <div className="px-5 py-4 sm:px-6">
                    <button type="button" onClick={() => setWantMore(true)} className={link}>
                      Need another seat?
                    </button>
                  </div>
                ) : (
                  <div className="p-5 sm:p-6">
                    <h2 className="text-xl">{mySeats > 0 ? "Request more seats" : "Ask for a seat"}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      The driver reviews every request.
                    </p>

                    <div className="mt-5 flex items-center justify-between rounded-md border border-border p-3">
                      <span className="font-bold">Seats</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPassengers((n) => Math.max(1, n - 1))}
                          disabled={passengers <= 1}
                          aria-label="Remove passenger"
                          className={stepBtn}
                        >
                          <Minus className="h-4 w-4" strokeWidth={3} />
                        </button>
                        <span className="w-6 text-center tnum text-xl font-bold ">
                          {Math.min(passengers, maxRequestable)}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPassengers((n) => Math.min(maxRequestable, n + 1))}
                          disabled={passengers >= maxRequestable}
                          aria-label="Add passenger"
                          className={stepBtn}
                        >
                          <Plus className="h-4 w-4" strokeWidth={3} />
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 space-y-3">
                      <div>
                        <label className={label}>
                          Pickup point <span className="font-normal text-muted-foreground">(optional)</span>
                        </label>
                        <PlaceAutocomplete
                          placeholder="Where should the driver pick you up?"
                          value={pickupText}
                          onChange={(t) => {
                            setPickupText(t);
                            setPickup(null);
                          }}
                          onSelect={({ label, coords }) => {
                            setPickupText(label);
                            setPickup({ label, lat: coords.lat, lng: coords.lng });
                          }}
                          className={field}
                        />
                      </div>
                      <div>
                        <label className={label}>
                          Drop-off point <span className="font-normal text-muted-foreground">(optional)</span>
                        </label>
                        <PlaceAutocomplete
                          placeholder="Where do you want to get off?"
                          value={dropText}
                          onChange={(t) => {
                            setDropText(t);
                            setDrop(null);
                          }}
                          onSelect={({ label, coords }) => {
                            setDropText(label);
                            setDrop({ label, lat: coords.lat, lng: coords.lng });
                          }}
                          className={field}
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleRequest}
                      disabled={booking}
                      className={`${btn("primary", "lg")} mt-5 w-full`}
                    >
                      {booking
                        ? "Sending request…"
                        : `Request ${Math.min(passengers, maxRequestable)} ${
                            Math.min(passengers, maxRequestable) === 1 ? "seat" : "seats"
                          }`}
                    </button>
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                      <Shield className="h-3.5 w-3.5" />
                      Free for members · earns you 1 point when completed
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
