import { useId } from "react";

// The CACommute mark building itself, on a loop: the road unrolls, the C sweeps
// round under it, the A rises, the destination dot drops in, then it fades and
// starts again. Same paths as brand/logo (build-logo.mjs → kit.json).
const C = "M297.2 123A130 134 0 1 0 178.8 357.4C200 344 246 322 272 306C266 308.5 261 309.5 255.5 308.9A84 84 0 1 1 278 166.7Z";
const A = "M296.4 174Q308.5 151.5 320.6 174L432.5 362L397.9 362L308.5 210.5L258.1 296L224.4 296Z";
const ROAD = "M301 269C314 280 315 296 301 305C270 325 222 348 176 361Q236 368 300 367C318 348 340 324 340 302C339 286 330 275 314 269Q307 266 301 269Z";
const LANE = "M314 278C323 290 325 305 316 316C303 331 282 343 248 354";
// Guide lines the reveals travel along.
const ROAD_LINE = "M160 364C240 360 300 342 322 318C336 302 333 280 304 262";
const C_LINE = "M300 296L262 316Q222 336 184.4 330.5A107 107 0 1 1 295.3 153L330 116";

type Props = {
  /** Rendered width and height in px. */
  size?: number;
  /** "color" is the full-colour mark; "current" is one colour (currentColor), for buttons and small sizes. */
  tone?: "color" | "current";
  /** Spoken to screen readers; pass "" when a visible label sits next to it. */
  label?: string;
  className?: string;
};

export function LogoLoader({ size = 56, tone = "color", label = "Loading", className = "" }: Props) {
  const id = useId().replace(/:/g, "");
  const k = (s: string) => `cal-${s}-${id}`;
  const color = tone === "color";
  const face = color ? `url(#${k("face")})` : "currentColor";
  const rim = `url(#${k("rim")})`;
  const letterA = (fill: string, dx = 0, dy = 0) => (
    <path d={A} fill={fill} stroke={fill} strokeWidth={10} strokeLinejoin="round" transform={dx || dy ? `translate(${dx} ${dy})` : undefined} />
  );

  return (
    <svg
      viewBox="83 52 360 360"
      width={size}
      height={size}
      className={`cal ${className}`}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        {color && (
          <>
            <linearGradient id={k("face")} gradientUnits="userSpaceOnUse" x1="150" y1="90" x2="330" y2="380">
              <stop offset="0" stopColor="#FFE21A" />
              <stop offset="0.55" stopColor="#FFCB05" />
              <stop offset="1" stopColor="#FFB400" />
            </linearGradient>
            <linearGradient id={k("rim")} gradientUnits="userSpaceOnUse" x1="0" y1="90" x2="0" y2="380">
              <stop offset="0" stopColor="#F2A900" />
              <stop offset="1" stopColor="#E08E00" />
            </linearGradient>
          </>
        )}
        <mask id={k("road")} maskUnits="userSpaceOnUse" x="-200" y="-200" width="900" height="900">
          <path className="cal-road" d={ROAD_LINE} fill="none" stroke="#fff" strokeWidth={72} pathLength={1} strokeDasharray="1 1.02" />
        </mask>
        <mask id={k("c")} maskUnits="userSpaceOnUse" x="-200" y="-200" width="900" height="900">
          <path className="cal-c" d={C_LINE} fill="none" stroke="#fff" strokeWidth={86} pathLength={1} strokeDasharray="1 1.02" />
        </mask>
        {/* The thin gap that lifts the road off the letters. */}
        <mask id={k("cut")} maskUnits="userSpaceOnUse" x="-200" y="-200" width="900" height="900">
          <rect x="-200" y="-200" width="900" height="900" fill="#fff" />
          <g mask={`url(#${k("road")})`}>
            <path d={ROAD} fill="#000" stroke="#000" strokeWidth={color ? 10 : 18} />
          </g>
        </mask>
        <clipPath id={k("a")}>
          <rect x="-200" y="-400" width="900" height="768" />
        </clipPath>
      </defs>

      <g className="cal-all">
        <g mask={`url(#${k("cut")})`}>
          <g mask={`url(#${k("c")})`}>
            {color && <path d={C} fill={rim} transform="translate(-5 5)" />}
            <path d={C} fill={face} />
          </g>
          <g clipPath={`url(#${k("a")})`}>
            <g className="cal-a">
              {color && letterA(rim, -5, 5)}
              {letterA(face)}
            </g>
          </g>
        </g>
        <g mask={`url(#${k("road")})`}>
          <path d={ROAD} fill={color ? "#1F1F1D" : "currentColor"} />
          {color && <path className="cal-lane" d={LANE} fill="none" stroke="#FFD21F" strokeWidth={6} strokeDasharray="15 11" />}
        </g>
        <g className="cal-dot">
          {color && <circle cx={350} cy={352} r={16} fill={rim} />}
          <circle cx={353} cy={349} r={16} fill={face} />
        </g>
      </g>
    </svg>
  );
}

/** A centred loader with an optional caption, for whole pages and sections. */
export function PageLoader({ caption, className = "" }: { caption?: string; className?: string }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 py-20 text-sm text-muted-foreground ${className}`} role="status">
      <LogoLoader size={64} label={caption ? "" : "Loading"} />
      {caption && <span>{caption}</span>}
    </div>
  );
}
