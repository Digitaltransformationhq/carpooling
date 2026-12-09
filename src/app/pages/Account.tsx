import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Camera, Award, Car, MapPin, LogOut, BadgeCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  fetchProfile,
  updateProfile,
  uploadAvatar,
  type Profile as DBProfile,
} from "../data/profiles";
import { fetchUserStats, type UserStats } from "../data/account";
import { RideAlertsSettings } from "../components/RideAlerts";
import { Avatar } from "../components/Avatar";
import { btn, field, label } from "../lib/ui";
import { PageHead } from "../components/Road";
import { PageLoader } from "../components/LogoLoader";
import { ToLogin } from "./Login";
import { notifyError } from "../components/Feedback";

const accountField = field;
const accountLabel = label;

export function Account() {
  const navigate = useNavigate();
  const { user: authUser, loading, configured, refreshProfile, signOut, profile: authProfile } =
    useAuth();

  const handleSignOut = async () => {
    await signOut();
    navigate("/");
  };

  const [profile, setProfile] = useState<DBProfile | null>(null);
  const [form, setForm] = useState({ full_name: "", phone: "", membership_id: "" });
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const [stats, setStats] = useState<UserStats>({
    ridesAsDriver: 0,
    ridesAsPassenger: 0,
    points: 0,
  });
  const [avatarUrl, setAvatarUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!authUser) return;
    fetchProfile(authUser.id)
      .then((p) => {
        const fullName =
          p?.full_name ?? (authUser.user_metadata?.full_name as string) ?? "";
        setProfile(p);
        setForm({
          full_name: fullName,
          phone: p?.phone ?? "",
          membership_id: p?.membership_id ?? "",
        });
        if (p?.avatar_url) setAvatarUrl(p.avatar_url);
      })
      .catch(() => {
        setForm((f) => ({
          ...f,
          full_name: (authUser.user_metadata?.full_name as string) ?? "",
        }));
      });

    fetchUserStats(authUser.id).then(setStats).catch(() => {});
  }, [authUser]);

  if (configured && loading) {
    return (
      <PageLoader className="min-h-screen" />
    );
  }
  if (configured && !authUser) {
    return <ToLogin />;
  }

  const displayName =
    form.full_name || profile?.full_name || authUser?.email?.split("@")[0] || "Your name";
  const email = authUser?.email || "";
  const memberSince = authUser?.created_at
    ? new Date(authUser.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : "January 2024";
  const verified = Boolean(authUser?.email_confirmed_at) || !configured;

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !authUser) return;
    setUploading(true);
    try {
      const url = await uploadAvatar(authUser.id, file);
      setAvatarUrl(url);
      refreshProfile();
    } catch (err) {
      notifyError(err, "Could not upload photo");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (!authUser) {
      setSavedMsg("Sign in to save your profile.");
      return;
    }
    setSaving(true);
    setSavedMsg("");
    try {
      const updated = await updateProfile(authUser.id, {
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
        membership_id: form.membership_id.trim(),
      });
      setProfile(updated);
      setSavedMsg("Profile saved!");
      refreshProfile();
    } catch (err) {
      // Supabase throws a PostgrestError (plain object, not an Error), so read
      // .message off whatever shape we got instead of masking it.
      console.error("Profile save failed:", err);
      const msg =
        err instanceof Error
          ? err.message
          : err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string"
            ? (err as { message: string }).message
            : "Could not save profile";
      setSavedMsg(
        /duplicate|unique/i.test(msg)
          ? "That Membership ID is already registered. Please check and try again."
          : msg
      );
    } finally {
      setSaving(false);
    }
  };

  const stat = [
    { label: "Rides as Driver", value: stats.ridesAsDriver, icon: Car, accent: false },
    { label: "Rides as Passenger", value: stats.ridesAsPassenger, icon: MapPin, accent: false },
    {
      label: "Reward Points",
      value: authProfile?.points ?? stats.points,
      icon: Award,
      accent: true,
    },
  ];

  const pts = authProfile?.points ?? stats.points;

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 lg:px-8">
      <PageHead
        title="Your account"
        actions={
          <button onClick={handleSignOut} className={btn("secondary", "sm")}>
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        }
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          {/* ---------- membership card ---------- */}
          <aside className="space-y-4">
            <div className="asphalt overflow-hidden rounded-lg">
              <div className="flex items-center justify-between px-5 pt-5">
                <span className="text-sm font-extrabold tracking-[-0.02em]">
                  CA<span className="text-white/50">Commute</span>
                </span>
                <span className="text-xs font-bold text-white/50">Member card</span>
              </div>
              <div className="flex items-center gap-4 px-5 pt-6 pb-5">
                <div className="relative h-20 w-20 shrink-0">
                  <Avatar src={avatarUrl} name={displayName} className="h-20 w-20 ring-2 ring-sign" />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    aria-label="Change photo"
                    className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-md border-2 border-asphalt bg-sign text-ink transition-colors hover:bg-sign-deep disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4" />
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                  {uploading && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-xs text-white">
                      …
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-xl text-paper" title={displayName}>
                    {displayName}
                  </h2>
                  <p className="mt-1 text-sm text-white/60 tnum">
                    ICAI {form.membership_id || "—"}
                  </p>
                  {verified && (
                    <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-sign">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified email
                    </span>
                  )}
                </div>
              </div>
              <div className="lane" aria-hidden="true" />
              <div className="flex items-end justify-between px-5 py-4">
                <div>
                  <p className="text-xs font-bold text-white/50">Member since</p>
                  <p className="font-bold">{memberSince}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs font-bold text-white/50">Points</p>
                  <p className="text-3xl font-black leading-none text-sign tnum">{pts}</p>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 overflow-hidden rounded-lg border border-border bg-card">
              {stat.slice(0, 2).map((s, i) => (
                <div key={s.label} className={`px-5 py-4 ${i > 0 ? "border-l border-border" : ""}`}>
                  <dt className="text-[13px] font-bold text-muted-foreground">
                    {i === 0 ? "Drove" : "Rode along"}
                  </dt>
                  <dd className="mt-0.5 text-2xl font-black tnum">{s.value}</dd>
                </div>
              ))}
            </dl>
            <p className="px-1 text-xs leading-relaxed text-muted-foreground">
              +2 points when a ride you drove is completed with riders, +1 for each completed
              ride you join.
            </p>
          </aside>

          {/* ---------- settings ---------- */}
          <div className="space-y-6">
            <RideAlertsSettings />

            <div className="rounded-lg border border-border bg-card p-6 md:p-8">
              <h2 className="text-xl">Profile details</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Your name and photo appear on rides you publish.
              </p>

              {/* Two fields per row — four stacked full-width inputs was most
                  of this page's scrolling. */}
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={accountLabel}>Membership ID</label>
                  <input
                    type="text"
                    value={form.membership_id}
                    onChange={(e) => setForm({ ...form, membership_id: e.target.value })}
                    placeholder="Enter your ICAI membership number"
                    className={accountField}
                  />
                </div>
                <div>
                  <label className={accountLabel}>Full name</label>
                  <input
                    type="text"
                    value={form.full_name}
                    onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                    placeholder="Enter your full name"
                    className={accountField}
                  />
                </div>
                <div>
                  <label className={accountLabel}>Phone</label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="Enter your mobile number"
                    className={accountField}
                  />
                </div>
                <div>
                  <label className={accountLabel}>Email</label>
                  <input
                    type="email"
                    value={email}
                    placeholder="Your sign-in email"
                    disabled
                    className={`${accountField} cursor-not-allowed opacity-70`}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your login email can't be changed here.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-border pt-5">
                {savedMsg && (
                  <p
                    className={`mr-auto text-sm ${
                      savedMsg === "Profile saved!" ? "text-go" : "text-destructive"
                    }`}
                  >
                    {savedMsg}
                  </p>
                )}
                <button onClick={handleSave} disabled={saving} className={btn("primary")}>
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </div>
          </div>
      </div>
    </div>
  );
}
