import { useEffect, useState } from "react";

import { Search, Phone, Mail, Award, EyeOff, Undo2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { searchProfiles, setMemberVisibility } from "../data/profiles";
import type { DirectoryProfile } from "../data/profiles";
import { Avatar } from "../components/Avatar";
import { EmptyState, MemberPreview } from "../components/EmptyState";
import { btn, field } from "../lib/ui";
import { PageHead } from "../components/Road";
import { LogoLoader, PageLoader } from "../components/LogoLoader";
import { ToLogin } from "./Login";
import { confirmAction, notifyError } from "../components/Feedback";

function memberSince(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function PeerConnect() {
  const { user, loading, configured, profile } = useAuth();
  const isAdmin = Boolean(profile?.is_admin);
  const [query, setQuery] = useState("");
  const [members, setMembers] = useState<DirectoryProfile[]>([]);
  const [searching, setSearching] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Debounced directory search — re-runs as the query changes. Admins also
  // see delisted members (dimmed, with a Restore button) so a removal can be
  // undone; everyone else only ever gets the visible ones.
  useEffect(() => {
    if (configured && !user) return;
    setSearching(true);
    const handle = setTimeout(() => {
      searchProfiles(query, user?.id, isAdmin)
        .then(setMembers)
        .catch(() => setMembers([]))
        .finally(() => setSearching(false));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, user, configured, isAdmin]);

  /** Delist a member from the directory, or put them back. */
  const toggleVisibility = async (m: DirectoryProfile) => {
    const hide = !m.directory_hidden;
    const who = m.full_name || "this member";
    if (
      hide &&
      !(await confirmAction({
        title: `Remove ${who} from Peer Connect?`,
        body:
          "They stay a member — their account, rides and points are untouched — " +
          "they just stop appearing in the directory. You can restore them here.",
        confirmLabel: "Remove",
        danger: true,
      }))
    ) {
      return;
    }
    setBusyId(m.id);
    try {
      await setMemberVisibility(m.id, hide);
      setMembers((list) =>
        // Keep the row in place so the admin can immediately undo.
        list.map((x) => (x.id === m.id ? { ...x, directory_hidden: hide } : x))
      );
    } catch (err) {
      notifyError(err, "Could not update the member");
    } finally {
      setBusyId(null);
    }
  };

  if (configured && loading) {
    return (
      <PageLoader className="min-h-screen" />
    );
  }
  if (configured && !user) {
    return <ToLogin />;
  }

  return (
    <div className="pb-20">
      <div className="max-w-6xl mx-auto px-4 pt-10 sm:px-6 lg:px-8">
        <PageHead
          title="Peer Connect"
          sub="The member directory. Find a fellow CA by name or ICAI membership ID."
        />

        {/* Search */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name or membership ID"
            className={`${field} h-14 pl-12 pr-4 text-[17px] border-2 border-ink`}
          />
        </div>

        {/* Results */}
        {searching ? (
          <PageLoader caption="Searching members…" />
        ) : members.length === 0 ? (
          <EmptyState
            title={query.trim() ? "No matches" : "No members yet"}
            body={
              query.trim()
                ? `Nothing matches "${query.trim()}". Try a different name or membership ID.`
                : "You're early. As fellow CAs join, they'll be listed here to call or email."
            }
            preview={<MemberPreview />}
            actions={
              query.trim() ? (
                <button onClick={() => setQuery("")} className={btn("secondary")}>
                  Clear search
                </button>
              ) : undefined
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {members.map((m) => (
              <article
                key={m.id}
                className={`group relative flex h-full flex-col rounded-lg border bg-card p-5 transition-colors ${
                  m.directory_hidden
                    ? "border-dashed border-border opacity-60"
                    : "border-border hover:border-ink"
                }`}
              >
                {/* Points sit in the corner instead of interrupting the column. */}
                <span
                  title="Reward points"
                  className={`absolute right-4 top-4 inline-flex h-6 items-center gap-1 rounded-[4px] px-1.5 text-xs font-bold tnum ${
                    m.points > 0 ? "border border-ink/80 bg-sign text-ink" : "text-muted-foreground"
                  }`}
                >
                  {m.points}
                  <span className="font-bold">pts</span>
                </span>

                {m.directory_hidden && (
                  <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-[4px] bg-muted px-2 py-1 text-xs font-bold text-muted-foreground">
                    <EyeOff className="w-3 h-3" />
                    Removed from directory
                  </span>
                )}

                {/* Identity reads left-to-right like a directory entry, rather
                    than a centred stack. pr-12 keeps it clear of the chip. */}
                <div className="flex items-start gap-3.5 pr-12">
                  <Avatar
                    src={m.avatar_url}
                    name={m.full_name}
                    className="w-14 h-14"
                  />
                  <div className="min-w-0 pt-0.5">
                    <h2
                      className="truncate text-[17px] font-extrabold leading-snug"
                      title={m.full_name ?? undefined}
                    >
                      {m.full_name}
                    </h2>
                    {m.membership_id && (
                      <p className="mt-0.5 tnum text-sm font-bold text-ink-2">
                        ICAI {m.membership_id}
                      </p>
                    )}
                    {m.created_at && (
                      <p className="mt-1 text-xs text-muted-foreground/80">
                        Joined {memberSince(m.created_at)}
                      </p>
                    )}
                  </div>
                </div>

                {m.bio && (
                  <p className="mt-3.5 line-clamp-2 break-words text-sm leading-relaxed text-muted-foreground">
                    {m.bio}
                  </p>
                )}

                {/* mt-auto pins the actions to the bottom, so the buttons line
                    up across the row however much content each card has. */}
                <div className="mt-auto pt-4">
                  <div className="flex items-center gap-2 border-t border-border pt-3.5">
                    {m.phone || m.email ? (
                      <>
                        {m.phone && (
                          <a href={`tel:${m.phone}`} className={`${btn("secondary", "sm")} flex-1`}>
                            <Phone className="w-4 h-4" />
                            Call
                          </a>
                        )}
                        {m.email && (
                          <a
                            href={`mailto:${m.email}`}
                            className={`${btn("secondary", "sm")} flex-1`}
                          >
                            <Mail className="w-4 h-4" />
                            Email
                          </a>
                        )}
                      </>
                    ) : (
                      <span className="py-1 text-xs text-muted-foreground">
                        No contact details shared
                      </span>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="mt-2.5 flex justify-end">
                      <button
                        onClick={() => toggleVisibility(m)}
                        disabled={busyId === m.id}
                        className={btn(
                          m.directory_hidden ? "secondary" : "dangerGhost",
                          "sm"
                        )}
                      >
                        {busyId === m.id ? (
                          <LogoLoader tone="current" size={16} />
                        ) : m.directory_hidden ? (
                          <Undo2 className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        {m.directory_hidden ? "Restore" : "Remove"}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
