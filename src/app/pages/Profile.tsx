import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router";
import { Car, MapPin, Award, Plus, Route } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { fetchUserStats, fetchMyTrips, type UserStats, type Trip } from "../data/account";
import { deleteRide, markRideComplete } from "../data/rides";
import { supabase } from "../lib/supabase";
import { btn, tagCls } from "../lib/ui";
import { PageHead, RouteStops, relativeDay } from "../components/Road";
import { RideAlertsNudge } from "../components/RideAlerts";
import { EmptyState } from "../components/EmptyState";
import { PageLoader } from "../components/LogoLoader";
import { todayIndia } from "../lib/format";
import { ToLogin } from "./Login";
import { confirmAction, notifyError } from "../components/Feedback";

type Filter = "all" | "upcoming" | "completed";

export function Profile() {
  const navigate = useNavigate();
  const { user: authUser, loading, configured, profile: authProfile } = useAuth();

  const [stats, setStats] = useState<UserStats>({
    ridesAsDriver: 0,
    ridesAsPassenger: 0,
    points: 0,
  });
  const [trips, setTrips] = useState<Trip[]>([]);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    if (!authUser) return;
    fetchUserStats(authUser.id).then(setStats).catch(() => {});
    fetchMyTrips(authUser.id).then(setTrips).catch(() => {});
  }, [authUser]);

  // Live: keep "My Rides" and the stats current when rides or bookings change
  // (you publish/complete/delete a ride, a request comes in, etc.).
  useEffect(() => {
    if (!supabase || !authUser) return;
    const client = supabase;
    const reload = () => {
      fetchUserStats(authUser.id).then(setStats).catch(() => {});
      fetchMyTrips(authUser.id).then(setTrips).catch(() => {});
    };
    const channel = client
      .channel(`profile-activity-${authUser.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rides" }, reload)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, reload)
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [authUser]);

  if (configured && loading) {
    return <PageLoader className="min-h-[60vh]" />;
  }
  if (configured && !authUser) {
    return <ToLogin />;
  }

  const todayStr = todayIndia();

  const reloadTrips = () => {
    if (authUser) fetchMyTrips(authUser.id).then(setTrips).catch(() => {});
  };

  const handleComplete = async (rideId: string) => {
    try {
      await markRideComplete(rideId);
      reloadTrips();
    } catch (err) {
      notifyError(err, "Could not update ride");
    }
  };

  const handleRemove = async (rideId: string) => {
    const ok = await confirmAction({
      title: "Remove this ride?",
      body: "It comes off the app, and anyone booked on it is told.",
      confirmLabel: "Remove ride",
      danger: true,
    });
    if (!ok) return;
    try {
      await deleteRide(rideId);
      reloadTrips();
    } catch (err) {
      notifyError(err, "Could not remove ride");
    }
  };

  const isDone = (t: Trip) => t.completed || t.date < todayStr;
  const filtered = trips.filter((t) =>
    filter === "all" ? true : filter === "completed" ? isDone(t) : !isDone(t)
  );
  const upcomingCount = trips.filter((t) => !isDone(t)).length;
  const completedCount = trips.filter((t) => isDone(t)).length;

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: trips.length },
    { key: "upcoming", label: "Upcoming", count: upcomingCount },
    { key: "completed", label: "Completed", count: completedCount },
  ];

  const summary = [
    { label: "As driver", value: stats.ridesAsDriver, icon: Car, accent: false },
    { label: "As passenger", value: stats.ridesAsPassenger, icon: MapPin, accent: false },
    {
      label: "Reward points",
      value: authProfile?.points ?? stats.points,
      icon: Award,
      accent: true,
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 lg:px-8">
      <PageHead
        title="My Rides"
        sub="Every trip you've offered or joined."
        actions={
          <Link to="/publish" className={btn("primary")}>
            <Plus className="h-4 w-4" strokeWidth={2.75} />
            Offer a ride
          </Link>
        }
      />

      <RideAlertsNudge className="mb-8" />

      {/* Tally — reads like the totals line of a statement */}
      <dl className="mb-10 grid grid-cols-3 overflow-hidden rounded-lg border border-border bg-card">
        {summary.map((s, i) => (
          <div
            key={s.label}
            className={`px-4 py-4 sm:px-6 sm:py-5 ${i > 0 ? "border-l border-border" : ""} ${
              s.accent ? "bg-sign" : ""
            }`}
          >
            <dt className={`text-[13px] font-bold ${s.accent ? "text-ink-2" : "text-muted-foreground"}`}>
              {s.label}
            </dt>
            <dd className="mt-1 text-3xl font-black tracking-[-0.03em] tnum sm:text-4xl">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md bg-muted p-1" role="tablist">
          {filters.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`h-9 rounded-[5px] px-4 text-sm font-bold transition-colors ${
                filter === f.key ? "bg-card text-ink shadow-sm" : "text-muted-foreground hover:text-ink"
              }`}
            >
              {f.label}
              <span className="ml-1.5 tnum opacity-60">{f.count}</span>
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "No rides yet" : `No ${filter} rides`}
          body={
            filter === "all"
              ? "Offer a trip or book a seat — it shows up here either way."
              : "Try a different filter to see your other rides."
          }
          actions={
            filter === "all" ? (
              <>
                <Link to="/publish" className={btn("primary")}>
                  <Plus className="h-4 w-4" />
                  Offer a ride
                </Link>
                <Link to="/search" className={btn("ghost")}>
                  <Route className="h-4 w-4" />
                  Find a ride
                </Link>
              </>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {filtered.map((trip) => {
            const isCompleted = isDone(trip);
            const isStarted = trip.started && !isCompleted;
            const statusLabel = isCompleted ? "Completed" : isStarted ? "On the way" : "Upcoming";
            const statusKind = isCompleted ? "muted" : isStarted ? "go" : "outline";
            const open = () => trip.rideId && navigate(`/ride/${trip.rideId}`);
            return (
              <li
                key={trip.key}
                onClick={open}
                role={trip.rideId ? "link" : undefined}
                tabIndex={trip.rideId ? 0 : undefined}
                onKeyDown={(e) => {
                  if (trip.rideId && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    open();
                  }
                }}
                className={`grid grid-cols-1 gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-[7.5rem_1fr_auto] sm:items-center sm:gap-6 sm:p-5 ${
                  trip.rideId ? "cursor-pointer transition-colors hover:border-ink" : ""
                } ${isCompleted ? "opacity-75" : ""}`}
              >
                <div className="flex items-center justify-between gap-3 sm:block sm:border-r sm:border-border sm:pr-5">
                  <p className="text-lg font-black tracking-[-0.02em]">{relativeDay(trip.date)}</p>
                  <div className="flex gap-1.5 sm:mt-2 sm:flex-col sm:items-start">
                    <span className={tagCls(trip.type === "driver" ? "ink" : "outline")}>
                      {trip.type === "driver" ? <Car className="h-3.5 w-3.5" /> : null}
                      {trip.type === "driver" ? "Driving" : "Passenger"}
                    </span>
                    <span className={tagCls(statusKind)}>{statusLabel}</span>
                  </div>
                </div>

                <div className="min-w-0">
                  <RouteStops from={trip.from} to={trip.to} muted={isCompleted} />
                  <p className="mt-2 pl-[26px] text-sm text-muted-foreground">{trip.detail}</p>
                </div>

                {trip.type === "driver" && trip.rideId && !isCompleted ? (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 sm:flex-col sm:items-stretch sm:border-t-0 sm:pt-0">
                    {isStarted && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleComplete(trip.rideId!);
                        }}
                        className={btn("primary", "sm")}
                      >
                        Mark complete
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemove(trip.rideId!);
                      }}
                      className={btn("dangerGhost", "sm")}
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <span className="hidden sm:block" />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
