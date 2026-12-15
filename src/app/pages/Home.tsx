import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { SearchBar } from "../components/SearchBar";
import { RideCard } from "../components/RideCard";
import { Ride } from "../data/mockData";
import { fetchRecentRides } from "../data/rides";
import {
  fetchMyTrips,
  fetchIncomingRequests,
  type Trip,
  type IncomingRequest,
} from "../data/account";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useAuthModal } from "../context/AuthModalContext";
import { fetchEvents, type EventItem } from "../data/events";
import { RideAlertsNudge } from "../components/RideAlerts";
import { EmptyState } from "../components/EmptyState";
import { EventTile } from "../components/EventTile";
import { RouteStops, SectionHead, relativeDay } from "../components/Road";
import { btn, link, tagCls } from "../lib/ui";
import { ArrowRight, Car, Plus } from "lucide-react";
import { PageLoader } from "../components/LogoLoader";
import { todayIndia } from "../lib/format";

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Working late";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

export function Home() {
  const { user, profile } = useAuth();
  const { openSignup } = useAuthModal();
  const location = useLocation();
  const [featuredRides, setFeaturedRides] = useState<Ride[]>([]);
  const [loadingRides, setLoadingRides] = useState(true);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [incoming, setIncoming] = useState<IncomingRequest[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);

  // Post-login / deep link: scroll to "Rides Leaving Soon". Email sign-in sets
  // the URL hash; Google sign-in survives the OAuth round-trip via a one-shot
  // sessionStorage flag. Re-runs as content above loads (its position shifts).
  useEffect(() => {
    const wantScroll =
      location.hash === "#rides-leaving-soon" ||
      sessionStorage.getItem("scrollTo") === "rides-leaving-soon";
    if (!wantScroll) return;
    const el = document.getElementById("rides-leaving-soon");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      sessionStorage.removeItem("scrollTo");
    }
  }, [location.hash, loadingRides, trips, incoming, events]);

  useEffect(() => {
    fetchRecentRides(10)
      .then(setFeaturedRides)
      .catch(() => setFeaturedRides([]))
      .finally(() => setLoadingRides(false));
  }, []);

  // Live: refresh the list whenever any ride changes (published, completed,
  // started, deleted) so it stays current without a manual refresh.
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const channel = client
      .channel("home-rides")
      .on("postgres_changes", { event: "*", schema: "public", table: "rides" }, () => {
        fetchRecentRides(10).then(setFeaturedRides).catch(() => {});
      })
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, []);

  // Forthcoming events, kept live — an admin can add one at any time and the
  // home page shouldn't need a refresh to show it.
  useEffect(() => {
    const load = () => {
      fetchEvents()
        .then(setEvents)
        .catch(() => setEvents([]));
    };
    load();
    if (!supabase) return;
    const client = supabase;
    const channel = client
      .channel("home-events")
      .on("postgres_changes", { event: "*", schema: "public", table: "events" }, load)
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, []);

  // Personalized dashboard data (logged-in users), kept live.
  useEffect(() => {
    if (!user) {
      setTrips([]);
      setIncoming([]);
      return;
    }
    const load = () => {
      fetchMyTrips(user.id).then(setTrips).catch(() => {});
      fetchIncomingRequests(user.id).then(setIncoming).catch(() => {});
    };
    load();
    if (!supabase) return;
    const client = supabase;
    const channel = client
      .channel(`home-me-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rides" }, load)
      .on("postgres_changes", { event: "*", schema: "public", table: "bookings" }, load)
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  }, [user]);

  const todayStr = todayIndia();
  const upcoming = trips
    .filter((t) => !t.completed && t.date >= todayStr)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);
  const nextEvents = events.slice(0, 3);
  // Saved name first, then the name from Google sign-in; the email only as a last resort.
  const fullName =
    profile?.full_name?.trim() ||
    (user?.user_metadata?.full_name as string | undefined)?.trim() ||
    (user?.user_metadata?.name as string | undefined)?.trim() ||
    "";
  const firstName = fullName.split(/\s+/)[0] || user?.email?.split("@")[0] || "there";
  const points = profile?.points ?? 0;
  const wrap = "mx-auto max-w-7xl px-4 sm:px-6 lg:px-8";

  return (
    <div>
      {/* ───────────── Hero ───────────── */}
      {/* No overflow-hidden here: the search bar's calendar and address
          dropdowns must be able to hang below the band. The decoration gets
          its own clipping box instead. */}
      <section className="relative z-10 bg-asphalt text-paper lg:flex lg:min-h-[max(620px,min(56.25vw,100svh-64px))] lg:flex-col">
        {/* The whole photo is always shown: above the text on small screens,
            behind it on desktop. There it is as tall as the hero and sits on
            the right; a blurred copy fills any space left over. */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative aspect-video overflow-hidden lg:absolute lg:inset-0 lg:aspect-auto"
        >
          <img
            src="/hero-1280.webp"
            alt=""
            className="absolute inset-0 hidden h-full w-full scale-110 object-cover object-left blur-2xl lg:block"
          />
          <img
            src="/hero-2560.webp"
            srcSet="/hero-1280.webp 1280w, /hero-2560.webp 2560w"
            sizes="100vw"
            alt=""
            fetchPriority="high"
            className="absolute right-0 top-0 h-full w-full object-cover lg:w-auto lg:max-w-none lg:[mask-image:linear-gradient(to_right,transparent,black_14%)]"
          />
          {/* Shade so the headline stays readable over the bright sky */}
          <div className="absolute inset-0 hidden bg-gradient-to-r from-asphalt/90 via-asphalt/65 via-40% to-transparent to-75% lg:block" />
        </div>

        <div
          className={`${wrap} relative w-full pt-8 pb-10 lg:flex lg:flex-1 lg:flex-col lg:pb-7 ${user ? "lg:pt-8" : "lg:pt-12"}`}
        >
          {/* The signed-in greeting is short, so it sits midway between the top
              of the hero and the search bar. */}
          <div className={user ? "lg:my-auto" : ""}>
            {user ? (
              <div className="mb-6 flex flex-col gap-2">
                <p className="tnum text-[13px] font-bold text-white/75">
                  {relativeDay(todayStr)} · {points} {points === 1 ? "point" : "points"} earned
                </p>
                <h1 className="text-4xl font-black tracking-[-0.04em] text-paper sm:text-5xl">
                  {greeting()}, <span className="text-sign">{firstName}.</span>
                </h1>
                <p className="text-lg text-white/85">Where are you headed?</p>
              </div>
            ) : (
              <div className="mb-6 max-w-3xl">
                <p className="mb-6 inline-flex items-center gap-2.5 tnum text-[13px] font-bold text-white/75">
                  <span className="diamond" aria-hidden="true" />
                  For ICAI members · Vadodara
                </p>
                <h1 className="text-[44px] font-black leading-[0.95] tracking-[-0.045em] text-paper sm:text-6xl md:text-[84px]">
                  Same road.
                  <br />
                  <span className="text-sign">Share the seat.</span>
                </h1>
                <p className="mt-6 max-w-xl text-lg text-white/85 md:text-xl">
                  Offer the empty seats on trips you already make — to the office, a client, the
                  branch — or ride along with a fellow CA. No fares. Every completed trip earns
                  reward points.
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
              <Link to="/publish" className={btn("inverse", "sm")}>
                <Plus className="h-4 w-4" strokeWidth={2.75} />
                Offer a ride instead
              </Link>
              {!loadingRides && featuredRides.length > 0 && (
                <a href="#rides-leaving-soon" className="tnum text-white/55 hover:text-sign">
                  {featuredRides.length} {featuredRides.length === 1 ? "ride" : "rides"} leaving soon ↓
                </a>
              )}
            </div>
          </div>

          {/* Along the bottom on desktop, below the passengers' faces */}
          <div className={`mt-8 lg:pt-8 ${user ? "lg:mt-0" : "lg:mt-auto"}`}>
            <SearchBar variant="hero" />
          </div>
        </div>
      </section>

      {/* ───────────── Member dashboard ───────────── */}
      {user && (
        <section className={`${wrap} pt-12`}>
          <RideAlertsNudge className="mb-10" />

          {incoming.length > 0 && (
            <div className="mb-12">
              <SectionHead
                title={
                  <>
                    Needs your answer
                    <span className="ml-1 inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-sign px-2 tnum text-base ">
                      {incoming.length}
                    </span>
                  </>
                }
                sub="Members asking for a seat on your rides."
                className="mb-5"
              />
              <div className="overflow-hidden rounded-lg border-2 border-ink bg-card divide-y divide-border">
                {incoming.map((r) => (
                  <Link
                    key={r.bookingId}
                    to={`/ride/${r.rideId}`}
                    className="group flex items-center gap-4 p-4 transition-colors hover:bg-sign/15 sm:p-5"
                  >
                    <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-md bg-sign tnum text-lg font-bold sm:flex ">
                      {r.seats}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-extrabold">
                        {r.passengerName}
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          wants {r.seats} {r.seats === 1 ? "seat" : "seats"}
                        </span>
                      </p>
                      <p className="mt-0.5 truncate text-sm text-ink-2/80">
                        {relativeDay(r.date)} · {r.from} → {r.to}
                      </p>
                      {r.pickupLabel && (
                        <p className="truncate text-xs text-muted-foreground">
                          Pickup at {r.pickupLabel}
                        </p>
                      )}
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold">
                      Review
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <SectionHead
            title="Your next rides"
            aside={
              <Link to="/profile" className={link}>
                All my rides
              </Link>
            }
            className="mb-5"
          />
          {upcoming.length === 0 ? (
            <div className="flex flex-col items-start gap-4 rounded-lg border border-dashed border-border-strong p-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-ink-2">
                Nothing booked yet. Search above, or put a trip you're already making on the road.
              </p>
              <Link to="/publish" className={btn("secondary", "sm")}>
                <Plus className="h-4 w-4" />
                Offer a ride
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {upcoming.map((t) => (
                <Link
                  key={t.key}
                  to={t.rideId ? `/ride/${t.rideId}` : "/profile"}
                  className="block rounded-lg border border-border bg-card p-4 transition-colors hover:border-ink sm:p-5"
                >
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <span className={tagCls(t.type === "driver" ? "ink" : "outline")}>
                      {t.type === "driver" ? "Driving" : "Passenger"}
                    </span>
                    <span className="tnum text-sm font-bold">{relativeDay(t.date)}</span>
                  </div>
                  <RouteStops from={t.from} to={t.to} size="sm" />
                  <p className="mt-3 truncate border-t border-border pt-3 text-xs text-muted-foreground">
                    {t.detail}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ───────────── Events ───────────── */}
      {nextEvents.length > 0 && (
        <section className={`${wrap} pt-14`}>
          <SectionHead
            title="Coming up for members"
            sub="Seminars and meetups — carpool there with peers."
            aside={
              <Link to="/events" className={link}>
                All events
              </Link>
            }
            className="mb-5"
          />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {nextEvents.map((e) => (
              <EventTile key={e.id} e={e} compact />
            ))}
          </div>
        </section>
      )}

      {/* ───────────── Leaving soon ───────────── */}
      <section id="rides-leaving-soon" className={`${wrap} scroll-mt-20 pt-14 pb-20`}>
        <SectionHead
          title="Leaving soon"
          sub="The next rides members have put on the road."
          aside={
            <Link to="/search" className={link}>
              Browse all
            </Link>
          }
          className="mb-5"
        />

        {loadingRides ? (
          <PageLoader />
        ) : featuredRides.length === 0 ? (
          <EmptyState
            title="The road's clear right now"
            body="Nobody has posted a trip yet. Put yours up and fellow CAs can ask for a seat — you earn 2 points once it's done."
            actions={
              <>
                <Link to="/publish" className={btn("primary")}>
                  Offer a ride
                </Link>
                <Link to="/search" className={btn("ghost")}>
                  Search all rides
                </Link>
              </>
            }
          />
        ) : (
          <div className="space-y-3">
            {featuredRides.map((ride) => (
              <RideCard key={ride.id} ride={ride} />
            ))}
          </div>
        )}
      </section>

      {/* ───────────── For visitors ───────────── */}
      {!user && (
        <>
          {/* How it works — three stops on one road */}
          <section className="border-y border-border bg-card">
            <div className={`${wrap} py-16 md:py-20`}>
              <SectionHead title="How a ride works" className="mb-12" />
              <ol className="relative grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
                <span
                  aria-hidden="true"
                  className="lane absolute left-0 right-0 top-[27px] hidden md:block"
                />
                {[
                  {
                    n: "01",
                    t: "Post the trip you're already making",
                    b: "Where you're leaving from, where you're going, when, and how many seats are free. Takes under a minute.",
                  },
                  {
                    n: "02",
                    t: "Members along your route ask to join",
                    b: "Riders are matched if their pickup and drop lie within 500 m of your route. You accept or decline each request.",
                  },
                  {
                    n: "03",
                    t: "Drive, mark it complete, earn points",
                    b: "Pickup points show on a private map. When the trip's done, points land for you and everyone who rode along.",
                  },
                ].map((s) => (
                  <li key={s.n} className="relative">
                    <span className="relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-md border-2 border-ink bg-sign tnum text-xl font-bold">
                      {s.n}
                    </span>
                    <h3 className="mt-5 text-xl font-extrabold">{s.t}</h3>
                    <p className="mt-2 text-ink-2/75">{s.b}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>

          {/* Points schedule — set out like a ledger, because the audience reads ledgers */}
          <section className={`${wrap} py-16 md:py-20`}>
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.1fr] lg:gap-16">
              <div>
                <SectionHead title="No fares. Just points." className="mb-4" />
                <p className="max-w-md text-lg text-ink-2/80">
                  Nobody pays for a seat. Instead, every trip that actually happens is credited
                  — to the driver and to each member who rode along.
                </p>
                <p className="mt-6 max-w-md text-sm text-muted-foreground">
                  Points are credited only when a ride is marked complete, on or after its travel
                  date. Removing a completed ride keeps the points; un-completing it reverses
                  them.
                </p>
              </div>

              <div className="overflow-hidden rounded-lg border-2 border-ink bg-card">
                <div className="flex items-center justify-between bg-ink px-5 py-3 text-paper">
                  <span className="tnum text-[13px] font-bold">
                    Schedule of points
                  </span>
                  <span className="tnum text-xs text-white/50">
                    Per completed ride
                  </span>
                </div>
                <table className="w-full text-left">
                  <tbody className="divide-y divide-border">
                    {[
                      ["Drive a ride with at least one member", "+2", true],
                      ["Ride along as a passenger", "+1", true],
                      ["Publish a ride (until it's completed)", "0", false],
                      ["Drive with no passengers", "0", false],
                    ].map(([label, pts, earns]) => (
                      <tr key={label as string}>
                        <td className="px-5 py-4 font-semibold">{label}</td>
                        <td className="w-24 px-5 py-4 text-right">
                          <span
                            className={`inline-flex h-8 min-w-12 items-center justify-center rounded-md px-2 tnum text-lg font-bold  ${
                              earns ? "bg-sign border border-ink" : "text-muted-foreground"
                            }`}
                          >
                            {pts}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* Closing call to action */}
          <section className="bg-sign">
            <div className="hazard h-3" aria-hidden="true" />
            <div className={`${wrap} flex flex-col items-start gap-8 py-14 md:flex-row md:items-center md:justify-between md:py-16`}>
              <div className="max-w-2xl">
                <h2 className="text-4xl font-black tracking-[-0.04em] md:text-5xl">
                  Driving to the branch tomorrow?
                </h2>
                <p className="mt-3 text-lg text-ink-2">
                  Members only. Join with your ICAI membership ID and put your empty seats to work.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={openSignup} className={btn("ink", "lg")}>
                  Join with ICAI ID
                </button>
                <Link to="/search" className={`${btn("ghost", "lg")} border-ink/30 hover:bg-ink/5`}>
                  Browse rides
                </Link>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
