const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

/** "2026-06-02" → "2 June 2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

/** "19:16" → "7:16 PM"; leaves already-AM/PM values intact. */
export function formatTime(t: string): string {
  if (!t) return t;
  if (/[ap]\.?m/i.test(t)) return t.trim();
  const m = t.match(/^(\d{1,2}):(\d{2})/);
  if (!m) return t;
  let h = parseInt(m[1], 10);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m[2]} ${ampm}`;
}

/** When a ride leaves, as an instant: date "2026-06-02" + time "7:16 PM" or "19:16",
 *  read as Indian time (the same rule the database uses). Null if unreadable. */
export function departsAt(date: string, time: string): Date | null {
  const d = date?.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const t = time?.trim().match(/^(\d{1,2}):(\d{2})\s*([ap])?\.?m?\.?$/i);
  if (!d || !t) return null;
  let h = parseInt(t[1], 10);
  const ap = t[3]?.toLowerCase();
  if (ap === "p" && h < 12) h += 12;
  if (ap === "a" && h === 12) h = 0;
  const at = new Date(`${d[1]}-${d[2]}-${d[3]}T${String(h).padStart(2, "0")}:${t[2]}:00+05:30`);
  return Number.isNaN(at.getTime()) ? null : at;
}

/** A driver can tap "Leaving now" from this many minutes before departure. */
export const EARLY_START_MIN = 30;

/** Today's date in India as "YYYY-MM-DD" — the day rides and events are listed
 *  by, whatever clock the phone or browser runs on. */
export function todayIndia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}
