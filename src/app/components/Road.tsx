import type { ReactNode } from "react";

/**
 * Small pieces of the road-sign visual language, shared across pages.
 */

/** Two stops joined by a lane marking — origin (ring) and destination (solid). */
export function RouteStops({
  from,
  to,
  size = "md",
  muted = false,
  fromNote,
  toNote,
}: {
  from: string;
  to: string;
  size?: "sm" | "md" | "lg";
  /** Completed / past rides — grey line instead of yellow. */
  muted?: boolean;
  fromNote?: ReactNode;
  toNote?: ReactNode;
}) {
  const text =
    size === "lg"
      ? "text-xl sm:text-2xl font-extrabold tracking-tight"
      : size === "sm"
        ? "text-sm font-bold"
        : "text-base sm:text-[17px] font-bold tracking-[-0.01em]";
  const gap = size === "lg" ? "gap-5" : size === "sm" ? "gap-2" : "gap-3";
  return (
    <div className={`relative grid grid-cols-[14px_1fr] ${gap} min-w-0`}>
      {/* line behind the markers */}
      <span
        aria-hidden="true"
        className={`absolute left-[6px] top-[10px] bottom-[10px] ${muted ? "lane-v-still" : "lane-v"}`}
      />
      <span
        aria-hidden="true"
        className="relative z-10 mt-[5px] h-3.5 w-3.5 rounded-full border-[3px] border-ink bg-card"
      />
      <div className="min-w-0">
        <p className={`${text} ${size === "lg" ? "break-words" : "truncate"} leading-snug`} title={from}>
          {from}
        </p>
        {fromNote}
      </div>
      <span
        aria-hidden="true"
        className="relative z-10 mt-[5px] h-3.5 w-3.5 rounded-[3px] bg-ink"
      />
      <div className="min-w-0">
        <p className={`${text} ${size === "lg" ? "break-words" : "truncate"} leading-snug`} title={to}>
          {to}
        </p>
        {toNote}
      </div>
    </div>
  );
}

/** One square per seat — filled = taken, open = still free. */
export function SeatDots({
  total,
  taken,
  className = "",
}: {
  total: number;
  taken: number;
  className?: string;
}) {
  const n = Math.max(0, Math.min(total, 8));
  return (
    <span className={`inline-flex gap-1 ${className}`} aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rounded-[2px] ${
            i < taken ? "bg-ink-2/25" : "bg-sign border border-ink/70"
          }`}
        />
      ))}
    </span>
  );
}

/** Section heading: diamond marker, title, optional aside (a "View all" link). */
export function SectionHead({
  title,
  sub,
  aside,
  className = "",
  as: Tag = "h2",
}: {
  title: ReactNode;
  sub?: ReactNode;
  aside?: ReactNode;
  className?: string;
  as?: "h1" | "h2" | "h3";
}) {
  return (
    <div className={`flex items-end justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <Tag className="flex items-center gap-3 text-2xl sm:text-[28px]">
          <span className="diamond" aria-hidden="true" />
          {title}
        </Tag>
        {sub && <p className="mt-1.5 pl-[1.35rem] text-muted-foreground">{sub}</p>}
      </div>
      {aside && <div className="shrink-0">{aside}</div>}
    </div>
  );
}

/** A page's title block on the paper background. */
export function PageHead({
  eyebrow,
  title,
  sub,
  actions,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between border-b-2 border-ink pb-6 mb-8">
      <div className="min-w-0">
        {eyebrow && (
          <p className="tnum text-[13px] font-bold text-muted-foreground mb-3">
            {eyebrow}
          </p>
        )}
        <h1 className="text-4xl sm:text-5xl font-black tracking-[-0.035em]">{title}</h1>
        {sub && <p className="mt-3 max-w-xl text-ink-2/80 text-[17px]">{sub}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Short date like "Tue 12 Dec" from "YYYY-MM-DD". */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

/** "Today" / "Tomorrow" / "Tue 12 Dec". */
export function relativeDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  const day = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((day.getTime() - today.getTime()) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return shortDate(iso);
}

/** Split "7:05 PM" into ["7:05", "PM"] for typographic treatment. */
export function splitTime(t: string): [string, string] {
  const m = t.trim().match(/^(\d{1,2}:\d{2})\s*([AaPp]\.?[Mm]\.?)?$/);
  if (!m) return [t, ""];
  return [m[1], (m[2] ?? "").replace(/\./g, "").toLowerCase()];
}
