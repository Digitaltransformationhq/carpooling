import { useState } from "react";
import { useNavigate } from "react-router";
import { Search, LocateFixed, Minus, Plus } from "lucide-react";
import { detectCurrentLocation, type LatLng } from "../lib/geo";
import { PlaceAutocomplete } from "./PlaceAutocomplete";
import { EventDatePicker } from "./EventDatePicker";
import { btn } from "../lib/ui";
import { LogoLoader } from "./LogoLoader";
import { notify, notifyError } from "./Feedback";

export interface SearchValues {
  from: string;
  to: string;
  date: string;
  passengers: number;
  fromCoords: LatLng | null;
  toCoords: LatLng | null;
}

interface SearchBarProps {
  variant?: "hero" | "compact";
  /** Start filled in — the results page passes the search you just ran. */
  initial?: Partial<SearchValues>;
}

// Rides carry at most 6 seats (see PublishRide), so searching for more than
// that could never match anything.
const MIN_PASSENGERS = 1;
const MAX_PASSENGERS = 6;

export function SearchBar({ variant = "hero", initial }: SearchBarProps) {
  const navigate = useNavigate();
  const [from, setFrom] = useState(initial?.from ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [date, setDate] = useState(initial?.date ?? "");
  const [passengers, setPassengers] = useState(
    String(Math.min(MAX_PASSENGERS, Math.max(MIN_PASSENGERS, initial?.passengers || 1)))
  );
  const [locating, setLocating] = useState(false);
  // Exact coordinates of the picked places, so route-corridor matching uses
  // the precise point (not a re-geocode of the text label).
  const [fromCoords, setFromCoords] = useState<LatLng | null>(initial?.fromCoords ?? null);
  const [toCoords, setToCoords] = useState<LatLng | null>(initial?.toCoords ?? null);
  // `passengers` stays a string (it goes straight into the query string);
  // this is the clamped number the stepper reads and writes.
  const seatCount = Math.min(
    MAX_PASSENGERS,
    Math.max(MIN_PASSENGERS, Number(passengers) || MIN_PASSENGERS)
  );

  // earliest selectable date — today (local), so past dates can't be searched
  const today = new Date();
  const minDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(
    today.getDate()
  ).padStart(2, "0")}`;

  const handleDetectLocation = async () => {
    setLocating(true);
    try {
      const { label, coords, accuracy } = await detectCurrentLocation();
      setFrom(label);
      setFromCoords(coords);
      if (accuracy > 1000) {
        notify(
          `Your location is only accurate to about ${Math.round(accuracy / 1000)} km on this device. ` +
            `Please check the "From" field.`
        );
      }
    } catch (err) {
      notifyError(err, "Could not determine your location");
    } finally {
      setLocating(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      from: from || "",
      to: to || "",
      date: date || "",
      passengers: passengers || "1",
    });
    if (fromCoords) {
      params.set("flat", String(fromCoords.lat));
      params.set("flng", String(fromCoords.lng));
    }
    if (toCoords) {
      params.set("tlat", String(toCoords.lat));
      params.set("tlng", String(toCoords.lng));
    }
    navigate(`/search?${params.toString()}`);
  };

  const stepperButton =
    "flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border-strong " +
    "text-ink transition-colors hover:border-ink hover:bg-sign disabled:opacity-35 disabled:hover:bg-transparent";

  const big = variant === "hero";
  // Borderless inputs inside the bar's segments — the bar itself is the field.
  const seg =
    "w-full bg-transparent border-0 p-0 text-[16px] font-bold text-ink placeholder:font-normal " +
    "placeholder:text-muted-foreground/80 focus:outline-none";
  const cell =
    "relative min-w-0 px-4 py-3 transition-colors focus-within:bg-sign/15 " +
    (big ? "md:py-4" : "");
  const cap = "block tnum text-xs font-semibold text-muted-foreground mb-1";

  return (
    <form
      onSubmit={handleSearch}
      className="rounded-lg border-2 border-ink bg-card text-ink shadow-[0_18px_40px_-24px_rgba(0,0,0,0.6)]"
    >
      <div className="grid grid-cols-1 divide-y divide-border md:grid-cols-[1.25fr_1.25fr_1fr_auto_auto] md:divide-y-0 md:divide-x">
        <div className={`${cell} rounded-t-[6px] md:rounded-l-[6px] md:rounded-tr-none`}>
          <label className={cap}>From</label>
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full border-[3px] border-ink" />
            <div className="min-w-0 flex-1">
              <PlaceAutocomplete
                placeholder="Pickup area or address"
                value={from}
                onChange={(t) => {
                  setFrom(t);
                  setFromCoords(null);
                }}
                onSelect={({ label, coords }) => {
                  setFrom(label);
                  setFromCoords(coords);
                }}
                className={seg}
                required={big}
              />
            </div>
            <button
              type="button"
              onClick={handleDetectLocation}
              disabled={locating}
              title="Use my current location"
              aria-label="Use my current location"
              className="-mr-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-ink-2 hover:bg-sign disabled:opacity-60"
            >
              {locating ? <LogoLoader tone="current" size={16} /> : <LocateFixed className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className={cell}>
          <label className={cap}>To</label>
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-[2px] bg-ink" />
            <div className="min-w-0 flex-1">
              <PlaceAutocomplete
                placeholder="Office, client, venue…"
                value={to}
                onChange={(t) => {
                  setTo(t);
                  setToCoords(null);
                }}
                onSelect={({ label, coords }) => {
                  setTo(label);
                  setToCoords(coords);
                }}
                className={seg}
                required={big}
              />
            </div>
          </div>
        </div>

        <div className={cell}>
          <label className={cap}>Date</label>
          <EventDatePicker
            value={date}
            onChange={setDate}
            min={minDate}
            placeholder="Any day"
            className={`${seg} h-6`}
          />
        </div>

        <div className={`${cell} md:w-[9.5rem]`}>
          <label className={cap}>Seats</label>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setPassengers(String(Math.max(MIN_PASSENGERS, seatCount - 1)))}
              disabled={seatCount <= MIN_PASSENGERS}
              aria-label="Fewer seats"
              className={stepperButton}
            >
              <Minus className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
            <span className="tnum text-[17px] font-bold " aria-live="polite">
              {seatCount}
            </span>
            <button
              type="button"
              onClick={() => setPassengers(String(Math.min(MAX_PASSENGERS, seatCount + 1)))}
              disabled={seatCount >= MAX_PASSENGERS}
              aria-label="More seats"
              className={stepperButton}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={3} />
            </button>
          </div>
        </div>

        <div className="p-2 md:flex md:items-stretch">
          <button
            type="submit"
            className={`${btn("primary", big ? "lg" : "md")} h-full w-full md:min-w-[9rem] md:w-auto`}
          >
            <Search className="h-5 w-5" strokeWidth={2.5} />
            Search
          </button>
        </div>
      </div>
    </form>
  );
}
