import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router";
import { Car } from "lucide-react";
import { SearchBar } from "../components/SearchBar";
import { RideCard } from "../components/RideCard";
import { EmptyState } from "../components/EmptyState";
import { Ride } from "../data/mockData";
import { searchRides } from "../data/rides";
import { btn, caption } from "../lib/ui";
import { relativeDay } from "../components/Road";
import { PageLoader } from "../components/LogoLoader";

export function SearchResults() {
  const [searchParams] = useSearchParams();
  const from = searchParams.get("from") || "";
  const to = searchParams.get("to") || "";
  const date = searchParams.get("date") || "";
  const passengers = Number(searchParams.get("passengers") || "0");
  // Precise coordinates of the picked places (from the search form), if present.
  const flat = searchParams.get("flat");
  const flng = searchParams.get("flng");
  const tlat = searchParams.get("tlat");
  const tlng = searchParams.get("tlng");
  const fromCoords = flat && flng ? { lat: Number(flat), lng: Number(flng) } : null;
  const toCoords = tlat && tlng ? { lat: Number(tlat), lng: Number(tlng) } : null;

  const [results, setResults] = useState<Ride[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    searchRides({ from, to, date, minSeats: passengers, fromCoords, toCoords })
      .then(setResults)
      .catch(() => setResults([]))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from, to, date, passengers, flat, flng, tlat, tlng]);

  const title =
    from && to ? null : from ? `Rides from ${from}` : to ? `Rides to ${to}` : "All rides";

  return (
    <div className="pb-20">
      <div className="asphalt relative z-10">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {/* Keyed on the URL so a new search (or Back) refills the boxes. */}
          <SearchBar
            key={searchParams.toString()}
            variant="compact"
            initial={{ from, to, date, passengers, fromCoords, toCoords }}
          />
        </div>
        <div className="lane" aria-hidden="true" />
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-3 border-b-2 border-ink pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className={`${caption} mb-2`}>
              {date ? relativeDay(date) : "Any day"}
              {passengers > 1 ? ` · ${passengers} seats` : ""}
            </p>
            {title ? (
              <h1 className="text-3xl font-black tracking-[-0.03em] sm:text-4xl break-words">{title}</h1>
            ) : (
              <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-3xl font-black tracking-[-0.03em] sm:text-4xl">
                <span className="break-words">{from}</span>
                <span aria-hidden="true" className="text-sign-deep">→</span>
                <span className="break-words">{to}</span>
              </h1>
            )}
          </div>
          <p className="shrink-0 tnum text-sm font-semibold text-muted-foreground">
            {loading ? "Searching…" : `${results.length} ${results.length === 1 ? "ride" : "rides"}`}
          </p>
        </div>

        {loading ? (
          <PageLoader />
        ) : results.length > 0 ? (
          <div className="space-y-3">
            {results.map((ride) => (
              <RideCard key={ride.id} ride={ride} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No one's driving this way yet"
            body="Try another day, or search with just your pickup to see every ride passing by. Making the trip yourself? Post it and let members ask for a seat."
            actions={
              <>
                <Link
                  to={`/publish${to ? `?to=${encodeURIComponent(to)}${date ? `&date=${date}` : ""}` : ""}`}
                  className={btn("primary")}
                >
                  Offer this ride
                </Link>
                <Link to="/search" className={btn("ghost")}>
                  See all rides
                </Link>
              </>
            }
          />
        )}
      </div>
    </div>
  );
}
