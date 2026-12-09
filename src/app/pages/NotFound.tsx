import { Link } from "react-router";
import { btn } from "../lib/ui";

export function NotFound() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col items-start px-4 py-24 sm:px-6 lg:px-8">
      {/* A road sign: wrong way */}
      <div className="mb-10 flex h-28 w-28 rotate-45 items-center justify-center rounded-md border-[5px] border-ink bg-sign">
        <span className="-rotate-45 text-3xl font-black tnum">404</span>
      </div>
      <h1 className="text-5xl font-black tracking-[-0.04em]">Wrong turn.</h1>
      <p className="mt-3 max-w-md text-lg text-ink-2/75">
        This road doesn't go anywhere. The page may have moved, or the link is incomplete.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className={btn("primary", "lg")}>
          Back to home
        </Link>
        <Link to="/search" className={btn("secondary", "lg")}>
          Find a ride
        </Link>
      </div>
    </div>
  );
}
