/**
 * Shared class strings for the "Road-sign yellow" system.
 *
 * Class strings rather than components because the app uses <button>, <a> and
 * react-router's <Link> interchangeably. Append extra classes freely:
 *
 *     <button className={`${btn("primary", "lg")} w-full`}>Save</button>
 *
 * Rules of the system:
 *  - Yellow is flat. No gradients, no glow, no lift on hover.
 *  - One yellow button per view. Everything else is ink, outline or text.
 *  - Corners are a little rounded (like a sign plate), never pills.
 */

const BASE =
  "inline-flex items-center justify-center gap-2 rounded-md font-bold tracking-[-0.005em] " +
  "transition-[background-color,border-color,color,transform] duration-150 ease-out " +
  "active:translate-y-px select-none whitespace-nowrap " +
  "disabled:opacity-45 disabled:cursor-not-allowed disabled:active:translate-y-0 " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

const VARIANTS = {
  /** The one action that matters on this view — road-sign yellow, ink text. */
  primary:
    "bg-sign text-ink border border-ink/90 hover:bg-sign-deep",

  /** Strong but not the headline: solid ink. Also the primary on yellow bands. */
  ink: "bg-ink text-paper border border-ink hover:bg-ink-2",

  /** Sits next to a primary. */
  secondary:
    "bg-card text-ink border border-border-strong hover:border-ink",

  /** Outline for dark (asphalt) surfaces. */
  inverse:
    "bg-transparent text-paper border border-white/35 hover:border-white hover:bg-white/5",

  /** Low emphasis — dismissals, tertiary links, "Not now". */
  ghost: "text-ink-2 border border-transparent hover:bg-accent hover:text-ink",

  /** Destructive, quiet until hovered. */
  danger:
    "bg-card text-destructive border border-destructive/35 hover:bg-destructive hover:text-white hover:border-destructive",

  /** Destructive text-only — for utilities that shouldn't shout. */
  dangerGhost:
    "text-destructive border border-transparent hover:bg-destructive/10",
} as const;

const SIZES = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-[15px]",
  lg: "h-13 px-6 text-base",
} as const;

export type BtnVariant = keyof typeof VARIANTS;
export type BtnSize = keyof typeof SIZES;

export function btn(variant: BtnVariant = "primary", size: BtnSize = "md"): string {
  return `${BASE} ${SIZES[size]} ${VARIANTS[variant]}`;
}

/** Text input / select / date trigger. */
export const field =
  "w-full h-12 px-3.5 rounded-md bg-card border border-input text-ink text-[15px] " +
  "placeholder:text-muted-foreground/80 transition-[border-color,box-shadow] duration-150 " +
  "hover:border-border-strong focus:outline-none focus:border-ink focus:shadow-[0_0_0_3px_var(--sign)] " +
  "disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed";

/** Field label. */
export const label = "block text-[13px] font-bold text-ink-2 mb-1.5";

/** Small field caption — "Departs", "Seats". Sentence case, like road-sign text. */
export const caption = "text-[13px] font-bold text-muted-foreground";

/** A white surface on paper. */
export const card = "bg-card border border-border rounded-lg";

/** Status / role tags. Square-ish, small, readable. */
export const tag = {
  base: "inline-flex items-center gap-1.5 h-6 px-2 rounded-[4px] text-xs font-bold whitespace-nowrap",
  sign: "bg-sign text-ink",
  ink: "bg-ink text-paper",
  go: "bg-go/10 text-go",
  muted: "bg-muted text-muted-foreground",
  outline: "border border-border-strong text-ink-2",
  danger: "bg-destructive/10 text-destructive",
} as const;

export function tagCls(kind: Exclude<keyof typeof tag, "base">): string {
  return `${tag.base} ${tag[kind]}`;
}

/** Inline text link. */
export const link =
  "font-bold text-ink underline decoration-sign decoration-[3px] underline-offset-[5px] hover:decoration-ink transition-colors";
