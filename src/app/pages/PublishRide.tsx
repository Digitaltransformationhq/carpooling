import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { LocateFixed, ChevronDown, Bike, Car } from "lucide-react";
import { createRide } from "../data/rides";
import { detectCurrentLocation, type LatLng } from "../lib/geo";
import { PlaceAutocomplete } from "../components/PlaceAutocomplete";
import { EventDatePicker } from "../components/EventDatePicker";
import { useAuth } from "../context/AuthContext";
import { btn, caption, field, label } from "../lib/ui";
import { PageHead } from "../components/Road";
import { RideCard } from "../components/RideCard";
import type { Ride } from "../data/mockData";
import { LogoLoader } from "../components/LogoLoader";
import { ToLogin } from "./Login";
import { notify, notifyError } from "../components/Feedback";

// local YYYY-MM-DD (today) — used as the earliest selectable date
function todayLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

// 12-hour (hour + AM/PM) → 24-hour, so we can compare against the current time.
function to24(hour: string, ampm: string): number {
  const n = Number(hour) % 12;
  return ampm === "PM" ? n + 12 : n;
}

export function PublishRide() {
  const navigate = useNavigate();
  const { user, profile, loading, configured, refreshProfile } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [locating, setLocating] = useState(false);
  // Exact coordinates captured when a place is picked from the dropdown / detected.
  const [fromCoords, setFromCoords] = useState<LatLng | null>(null);
  const [toCoords, setToCoords] = useState<LatLng | null>(null);
  // Pre-fill destination + date when arriving from a calendar event.
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState({
    from: "",
    to: searchParams.get("to") ?? "",
    date: searchParams.get("date") ?? "",
    hour: "",
    minute: "",
    ampm: "AM",
    vehicleType: "4-wheeler" as "2-wheeler" | "4-wheeler",
    seats: "1",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.date) {
      notify("Please pick a travel date.", "error");
      return;
    }
    // For a ride today, block a departure time that's already in the past.
    if (formData.date === todayLocal() && formData.hour && formData.minute) {
      const depart = new Date();
      depart.setHours(to24(formData.hour, formData.ampm), Number(formData.minute), 0, 0);
      if (depart.getTime() < Date.now()) {
        notify("Please pick a departure time later than now.", "error");
        return;
      }
    }
    setSubmitting(true);
    try {
      const ride = await createRide({
        from: formData.from.trim(),
        to: formData.to.trim(),
        date: formData.date,
        // store a 12-hour value (e.g. "7:05 PM") — what formatTime + search filtering expect
        time: `${formData.hour}:${formData.minute} ${formData.ampm}`,
        vehicleType: formData.vehicleType,
        seats: Number(formData.seats),
        fromCoords,
        toCoords,
      });
      refreshProfile(); // keep the navbar profile fresh (points are earned on completion)
      notify("Your ride is published.", "success");
      navigate(`/ride/${ride.id}`);
    } catch (err) {
      notifyError(err, "Could not publish ride");
    } finally {
      setSubmitting(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleDetectLocation = async () => {
    setLocating(true);
    try {
      const { label, coords, accuracy } = await detectCurrentLocation();
      setFormData((f) => ({ ...f, from: label }));
      setFromCoords(coords);
      if (accuracy > 1000) {
        notify(
          `Your location is only accurate to about ${Math.round(accuracy / 1000)} km on this device. ` +
            `Please check the "Leaving from" field.`
        );
      }
    } catch (err) {
      notifyError(err, "Could not determine your location");
    } finally {
      setLocating(false);
    }
  };

  const minDate = todayLocal();

  // When the ride is today, grey out (disable) times that have already passed
  // so users can't publish a ride in the past.
  const isToday = formData.date === todayLocal();
  const now = new Date();
  const nowH = now.getHours();
  const nowM = now.getMinutes();
  const amDisabled = isToday && nowH >= 12; // no AM slot left once it's noon
  const hourDisabled = (h: string) => isToday && to24(h, formData.ampm) < nowH;
  const minuteDisabled = (mm: string) =>
    isToday &&
    formData.hour !== "" &&
    to24(formData.hour, formData.ampm) === nowH &&
    Number(mm) < nowM;

  // If AM is no longer valid (afternoon, ride today), don't leave it selected —
  // that would disable every hour and lock the form.
  useEffect(() => {
    if (amDisabled && formData.ampm === "AM") {
      setFormData((f) => ({ ...f, ampm: "PM", hour: "", minute: "" }));
    }
  }, [amDisabled, formData.ampm]);

  // Must be signed in to publish, so the ride is tied to your account
  // (and shows up under "My Rides"). Kept after every hook above, so the
  // page doesn't crash when you sign in or out while on it.
  if (configured && !loading && !user) {
    return <ToLogin />;
  }

  const two = formData.vehicleType === "2-wheeler";
  const timeLabel =
    formData.hour && formData.minute ? `${formData.hour}:${formData.minute} ${formData.ampm}` : "";
  const previewRide: Ride = {
    id: "preview",
    driver: {
      name: profile?.full_name || "You",
      avatar: profile?.avatar_url ?? "",
      rating: 5,
      reviewCount: 0,
    },
    from: formData.from || "Leaving from…",
    to: formData.to || "Going to…",
    date: formData.date || minDate,
    time: timeLabel || "--:--",
    price: 0,
    seats: Number(formData.seats),
    distance: "",
    duration: "",
    vehicleType: formData.vehicleType,
    preferences: [],
  };
  const sel = `${field} appearance-none pr-9 tnum`;
  const step = (n: string, title: string, sub?: string) => (
    <div className="mb-5 flex items-start gap-3">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-ink bg-sign text-sm font-black tnum">
        {n}
      </span>
      <div>
        <h2 className="text-xl">{title}</h2>
        {sub && <p className="mt-0.5 text-sm text-muted-foreground">{sub}</p>}
      </div>
    </div>
  );
  const seg = (active: boolean) =>
    `h-12 rounded-md border text-[15px] font-bold transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
      active ? "border-ink bg-ink text-paper" : "border-input bg-card hover:border-ink"
    }`;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 pb-20 sm:px-6 lg:px-8">
      <PageHead
        eyebrow="Offer a ride"
        title="Put your trip on the road"
        sub="Tell members where you're going and when. You'll approve every request before anyone joins."
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <form onSubmit={handleSubmit} className="space-y-10">
          {/* 1 — Route */}
          <section>
            {step("1", "Route")}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className={label}>Leaving from</label>
                  <button
                    type="button"
                    onClick={handleDetectLocation}
                    disabled={locating}
                    className="mb-1.5 inline-flex items-center gap-1 text-xs font-bold text-ink-2 underline decoration-sign decoration-2 underline-offset-4 hover:decoration-ink disabled:opacity-60"
                  >
                    {locating ? <LogoLoader tone="current" size={15} /> : <LocateFixed className="h-3.5 w-3.5" />}
                    {locating ? "Detecting…" : "Use my location"}
                  </button>
                </div>
                <PlaceAutocomplete
                  name="from"
                  value={formData.from}
                  onChange={(text) => {
                    setFormData((f) => ({ ...f, from: text }));
                    setFromCoords(null);
                  }}
                  onSelect={({ label, coords }) => {
                    setFormData((f) => ({ ...f, from: label }));
                    setFromCoords(coords);
                  }}
                  placeholder="Home, office, area…"
                  className={field}
                  required
                />
              </div>
              <div>
                <label className={label}>Going to</label>
                <PlaceAutocomplete
                  name="to"
                  value={formData.to}
                  onChange={(text) => {
                    setFormData((f) => ({ ...f, to: text }));
                    setToCoords(null);
                  }}
                  onSelect={({ label, coords }) => {
                    setFormData((f) => ({ ...f, to: label }));
                    setToCoords(coords);
                  }}
                  placeholder="Client, office, venue…"
                  className={field}
                  required
                />
              </div>
            </div>
          </section>

          {/* 2 — When */}
          <section className="border-t border-border pt-10">
            {step("2", "When")}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={label}>Date</label>
                <EventDatePicker
                  value={formData.date}
                  onChange={(d) => setFormData((f) => ({ ...f, date: d }))}
                  min={minDate}
                  placeholder="Pick a day"
                  className={field}
                />
              </div>
              <div>
                <label className={label}>Departure time</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      name: "hour",
                      aria: "Hour",
                      opts: Array.from({ length: 12 }, (_, i) => String(i + 1)),
                      ph: "Hour",
                      dis: hourDisabled,
                    },
                    {
                      name: "minute",
                      aria: "Minute",
                      opts: Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, "0")),
                      ph: "Min",
                      dis: minuteDisabled,
                    },
                  ].map((f) => (
                    <div key={f.name} className="relative">
                      <select
                        name={f.name}
                        value={formData[f.name as "hour" | "minute"]}
                        onChange={handleChange}
                        aria-label={f.aria}
                        className={sel}
                        required
                      >
                        <option value="" disabled>
                          {f.ph}
                        </option>
                        {f.opts.map((o) => (
                          <option key={o} value={o} disabled={f.dis(o)}>
                            {o}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1" role="radiogroup" aria-label="AM or PM">
                    {(["AM", "PM"] as const).map((v) => (
                      <button
                        key={v}
                        type="button"
                        role="radio"
                        aria-checked={formData.ampm === v}
                        disabled={v === "AM" && amDisabled}
                        onClick={() => setFormData((f) => ({ ...f, ampm: v, hour: "", minute: "" }))}
                        className={`rounded-[5px] text-sm font-bold transition-colors disabled:opacity-35 ${
                          formData.ampm === v ? "bg-card text-ink shadow-sm" : "text-muted-foreground hover:text-ink"
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* 3 — Vehicle & seats */}
          <section className="border-t border-border pt-10">
            {step("3", "Vehicle and seats", "How many members can ride with you?")}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-[auto_1fr]">
              <div>
                <label className={label}>Vehicle</label>
                <div className="grid grid-cols-2 gap-2">
                  {(["4-wheeler", "2-wheeler"] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={formData.vehicleType === v}
                      onClick={() =>
                        setFormData((f) => ({
                          ...f,
                          vehicleType: v,
                          seats: v === "2-wheeler" ? "1" : f.seats,
                        }))
                      }
                      className={`${seg(formData.vehicleType === v)} inline-flex items-center justify-center gap-2 px-4`}
                    >
                      {v === "2-wheeler" ? <Bike className="h-4 w-4" /> : <Car className="h-4 w-4" />}
                      {v === "2-wheeler" ? "Two-wheeler" : "Car"}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={label}>Free seats</label>
                <div className="grid grid-cols-6 gap-2">
                  {["1", "2", "3", "4", "5", "6"].map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={formData.seats === n}
                      disabled={two && n !== "1"}
                      onClick={() => setFormData((f) => ({ ...f, seats: n }))}
                      className={`${seg(formData.seats === n)} tnum`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                {two && (
                  <p className="mt-2 text-xs text-muted-foreground">A two-wheeler takes one passenger.</p>
                )}
              </div>
            </div>
          </section>

          <div className="border-t-2 border-ink pt-8">
            <button type="submit" disabled={submitting} className={`${btn("primary", "lg")} w-full sm:w-auto sm:min-w-[16rem]`}>
              {submitting ? "Publishing…" : "Publish ride"}
            </button>
            <p className="mt-3 text-sm text-muted-foreground">
              By publishing, you agree to our terms and conditions.
            </p>
          </div>
        </form>

        {/* Live preview */}
        <aside className="lg:sticky lg:top-24">
          <p className={`${caption} mb-3`}>How members will see it</p>
          <RideCard ride={previewRide} preview />
          <div className="mt-6 rounded-lg border border-border bg-card p-5">
            <h3 className="flex items-center gap-2.5 text-base">
              <span className="diamond" aria-hidden="true" />
              Before you go
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-2/85">
              <li>Name a clear pickup and drop — a landmark beats an area.</li>
              <li>Call riders you've accepted the evening before.</li>
              <li>Plans changed? Remove the ride so nobody waits on you.</li>
              <li>Mark it complete on arrival — that's when points are credited.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
