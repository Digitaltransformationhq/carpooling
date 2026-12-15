import { Link, NavLink, useLocation } from "react-router";
import { Menu, X, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useAuthModal } from "../context/AuthModalContext";
import { Avatar } from "./Avatar";
import { btn } from "../lib/ui";

/** Desktop nav link: ink text, with a yellow lane under the active one. */
const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `relative h-16 inline-flex items-center px-1 text-[15px] font-bold transition-colors ${
    isActive
      ? "text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-[4px] after:bg-sign"
      : "text-ink-2/70 hover:text-ink"
  }`;

const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center justify-between px-5 py-4 text-lg font-extrabold border-b border-border ${
    isActive ? "text-ink bg-sign/25" : "text-ink-2"
  }`;

/** The points plate: a small yellow sign with the number in mono. */
export function PointsPlate({ points, className = "" }: { points: number; className?: string }) {
  return (
    <span
      title="Reward points"
      className={`inline-flex items-center h-8 rounded-md border border-ink/90 bg-sign pl-2 pr-2.5 text-ink ${className}`}
    >
      <span className="tnum text-sm font-bold ">{points}</span>
      <span className="ml-1 text-xs font-bold">pts</span>
    </span>
  );
}

export function Header() {
  const [open, setOpen] = useState(false);
  const { user, profile } = useAuth();
  const { openLogin, openSignup } = useAuthModal();
  const { pathname } = useLocation();
  const displayName =
    profile?.full_name ||
    (user?.user_metadata?.full_name as string) ||
    user?.email?.split("@")[0] ||
    "Account";
  const firstName = displayName.split(" ")[0];
  const points = profile?.points ?? 0;

  // Close the mobile sheet on navigation and lock the page behind it.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const links = [
    ...(user ? [{ to: "/profile", label: "My Rides" }] : []),
    { to: "/search", label: "Find a ride" },
    { to: "/events", label: "Events" },
    { to: "/connect", label: "Peer Connect" },
    ...(profile?.is_admin ? [{ to: "/admin", label: "Admin" }] : []),
  ];

  return (
    <header className="sticky top-0 z-50 bg-paper/95 backdrop-blur-md border-b border-border">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-8 px-4 sm:px-6 md:grid md:grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] md:gap-4 lg:gap-8 lg:px-8">
        {/* Wordmark */}
        <Link to="/" className="flex items-center gap-2.5 shrink-0 md:justify-self-start" aria-label="CACommute home">
          <img src="/logo.png" alt="" className="h-8 w-8 rounded-md object-cover" />
          <span className="text-[20px] leading-none tracking-[-0.015em] text-ink">
            <span className="font-black">CA</span><span className="font-medium">Commute</span>
          </span>
        </Link>

        {/* Desktop nav — equal side columns keep it centred on the page */}
        <nav className="hidden md:flex items-center gap-3 whitespace-nowrap lg:gap-6" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={navLinkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        {/* Desktop actions */}
        <div className="ml-auto hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link to="/publish" className={`${btn("primary", "sm")} max-lg:hidden`}>
                <Plus className="h-4 w-4" strokeWidth={2.75} />
                Offer a ride
              </Link>
              <PointsPlate points={points} />
              <NavLink
                to="/account"
                title="Your account"
                className={({ isActive }) =>
                  `flex items-center gap-2 rounded-md py-1 pl-1 pr-1 lg:pr-2.5 transition-colors ${
                    isActive ? "bg-ink text-paper" : "hover:bg-accent"
                  }`
                }
              >
                <Avatar src={profile?.avatar_url} name={displayName} className="h-7 w-7" />
                <span className="max-w-[7rem] truncate text-sm font-bold max-lg:hidden">{firstName}</span>
              </NavLink>
            </>
          ) : (
            <>
              <button onClick={openLogin} className={btn("ghost", "sm")}>
                Log in
              </button>
              <button onClick={openSignup} className={btn("primary", "sm")}>
                Join with ICAI ID
              </button>
            </>
          )}
        </div>

        {/* Mobile */}
        <div className="ml-auto flex items-center gap-2 md:hidden">
          {user ? (
            <PointsPlate points={points} />
          ) : (
            <button onClick={openLogin} className={btn("secondary", "sm")}>
              Log in
            </button>
          )}
          <button
            className="-mr-2 flex h-10 w-10 items-center justify-center rounded-md hover:bg-accent"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile sheet */}
      {open && (
        <div className="md:hidden fixed inset-x-0 top-16 bottom-0 z-50 overflow-y-auto bg-paper">
          {user && (
            <NavLink
              to="/account"
              className="flex items-center gap-3 px-5 py-5 border-b-2 border-ink"
            >
              <Avatar src={profile?.avatar_url} name={displayName} className="h-11 w-11" />
              <span className="min-w-0">
                <span className="block truncate text-lg font-extrabold">{displayName}</span>
                <span className="block text-sm text-muted-foreground">View account</span>
              </span>
            </NavLink>
          )}
          <nav aria-label="Main">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={mobileLinkClass}>
                {l.label}
                <span aria-hidden="true" className="text-muted-foreground">
                  →
                </span>
              </NavLink>
            ))}
          </nav>
          <div className="p-5 space-y-3">
            {user ? (
              <Link to="/publish" className={`${btn("primary", "lg")} w-full`}>
                <Plus className="h-5 w-5" strokeWidth={2.75} />
                Offer a ride
              </Link>
            ) : (
              <>
                <button
                  onClick={() => {
                    setOpen(false);
                    openSignup();
                  }}
                  className={`${btn("primary", "lg")} w-full`}
                >
                  Join with ICAI ID
                </button>
                <button
                  onClick={() => {
                    setOpen(false);
                    openLogin();
                  }}
                  className={`${btn("secondary", "lg")} w-full`}
                >
                  Log in
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
