import { Link } from "react-router";
import { ArrowUpRight } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export function Footer() {
  const { profile } = useAuth();
  const isAdmin = Boolean(profile?.is_admin);

  const col = "tnum text-[13px] font-bold text-white/45 mb-4";
  const a = "text-[15px] text-white/80 hover:text-sign transition-colors";

  return (
    <footer className="asphalt mt-auto">
      <div className="lane opacity-90" aria-hidden="true" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-2 gap-10 md:grid-cols-12">
          <div className="col-span-2 md:col-span-6">
            <div className="flex items-center gap-2.5">
              <img src="/logo.png" alt="" className="h-9 w-9 rounded-md object-cover" />
              <span className="text-xl leading-none tracking-[-0.015em] text-paper">
                <span className="font-black">CA</span><span className="font-medium">Commute</span>
              </span>
            </div>
            <p className="mt-4 max-w-sm text-white/60">
              The carpool for Chartered Accountants. Share the seats on trips you already make,
              and ride along with members heading your way.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className={col}>Ride</p>
            <ul className="space-y-2.5">
              <li>
                <Link to="/search" className={a}>
                  Find a ride
                </Link>
              </li>
              <li>
                <Link to="/publish" className={a}>
                  Offer a ride
                </Link>
              </li>
              <li>
                <Link to="/profile" className={a}>
                  My Rides
                </Link>
              </li>
              <li>
                <Link to="/events" className={a}>
                  Events
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className={col}>Community</p>
            <ul className="space-y-2.5">
              <li>
                <Link to="/connect" className={a}>
                  Peer Connect
                </Link>
              </li>
              <li>
                <a
                  href="https://baroda-icai.org/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${a} inline-flex items-center gap-1`}
                >
                  Baroda Branch of ICAI
                  <ArrowUpRight className="h-4 w-4" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-6 text-sm text-white/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 CACommute. All rights reserved.</p>
          <Link
            to={isAdmin ? "/admin" : "/admin/login"}
            className="hover:text-white/80 transition-colors"
          >
            {isAdmin ? "Admin panel" : "Admin login"}
          </Link>
        </div>
      </div>
    </footer>
  );
}
