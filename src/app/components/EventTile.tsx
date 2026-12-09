import { Link } from "react-router";
import { MapPin } from "lucide-react";
import type { EventItem } from "../data/events";
import { formatTime } from "../lib/format";
import { btn } from "../lib/ui";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * Tear-off calendar date. Stretches to the card's height: month band on top,
 * day number centred in the middle, weekday under it, and the start time in an
 * ink strip along the bottom so the block is never half empty.
 */
export function DateBlock({
  iso,
  time,
  dark = false,
}: {
  iso: string;
  time?: string | null;
  dark?: boolean;
}) {
  const [y, m, d] = iso.split("-").map(Number);
  const wd = new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "short" });
  return (
    <div
      className={`flex min-h-[7.5rem] w-[5rem] shrink-0 flex-col overflow-hidden rounded-md border-2 ${
        dark ? "border-white/25" : "border-ink"
      }`}
    >
      <span className="bg-sign py-1 text-center text-[13px] font-extrabold text-ink">
        {MON[(m || 1) - 1]}
      </span>
      <span className="flex flex-1 flex-col items-center justify-center px-1 py-2">
        <span className="tnum text-[40px] font-black leading-[0.9] tracking-[-0.04em]">{d}</span>
        <span
          className={`mt-1 text-[13px] font-bold ${dark ? "text-white/55" : "text-muted-foreground"}`}
        >
          {wd}
        </span>
        {time && (
          <span
            className={`mt-2 border-t pt-1.5 text-center text-xs font-extrabold tnum ${
              dark ? "border-white/20" : "border-border"
            }`}
          >
            {formatTime(time)}
          </span>
        )}
      </span>
    </div>
  );
}

/** An event with its "Carpool" action. */
export function EventTile({ e, compact = false }: { e: EventItem; compact?: boolean }) {
  return (
    <article className="flex gap-4 rounded-lg border border-border bg-card p-4 sm:p-5">
      <DateBlock iso={e.date} time={e.time} />
      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="text-[17px] font-extrabold leading-snug">{e.title}</h3>
        <div className="mt-1.5 space-y-1 text-sm text-ink-2/80">
          {e.location && (
            <p className="flex items-center gap-1.5 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{e.location}</span>
            </p>
          )}
        </div>
        {!compact && e.description && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{e.description}</p>
        )}
        <div className="mt-auto pt-4">
          <Link
            to={`/publish?to=${encodeURIComponent(e.location ?? "")}&date=${e.date}`}
            className={btn("secondary", "sm")}
          >
            Offer a carpool
          </Link>
        </div>
      </div>
    </article>
  );
}
