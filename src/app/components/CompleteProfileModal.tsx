import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { BadgeCheck, Mail, Phone, User as UserIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { fetchProfile, updateProfile } from "../data/profiles";
import { btn, field, label } from "../lib/ui";
import { LogoLoader } from "./LogoLoader";

/**
 * Shown once, over whatever page a member lands on, the first time they sign in
 * (e.g. via Google) before their profile is complete. Collects the CA's
 * Membership ID and phone; name + email are auto-filled from the account.
 * Disappears as soon as both required fields are saved.
 */
export function CompleteProfileModal() {
  const { user, configured, refreshProfile } = useAuth();
  // A recovery link signs the member in before they've set their new password.
  // This full-screen modal would otherwise cover the reset form.
  const onResetPage = useLocation().pathname === "/reset-password";
  const [needed, setNeeded] = useState(false);
  const [form, setForm] = useState({ membership_id: "", full_name: "", phone: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const email = user?.email ?? "";

  useEffect(() => {
    if (!configured || !user) {
      setNeeded(false);
      return;
    }
    fetchProfile(user.id)
      .then((p) => {
        // admins don't need the member onboarding form
        const complete = Boolean(p?.is_admin) || Boolean(p?.membership_id && p?.phone);
        setForm({
          membership_id: p?.membership_id ?? "",
          full_name:
            p?.full_name ||
            (user.user_metadata?.full_name as string) ||
            (user.user_metadata?.name as string) ||
            "",
          phone: p?.phone ?? "",
        });
        setNeeded(!complete);
      })
      .catch(() => setNeeded(false));
  }, [user, configured]);

  if (!needed || !user || onResetPage) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await updateProfile(user.id, {
        membership_id: form.membership_id.trim(),
        full_name: form.full_name.trim(),
        phone: form.phone.trim(),
      });
      await refreshProfile();
      setNeeded(false);
    } catch (err) {
      // Supabase returns a PostgrestError object (not an Error instance), so
      // pull the message off whatever shape we got — otherwise the real DB
      // reason is lost behind a generic "could not save".
      console.error("Profile save failed:", err);
      const msg =
        err instanceof Error
          ? err.message
          : err && typeof err === "object" && typeof (err as { message?: unknown }).message === "string"
            ? (err as { message: string }).message
            : "Could not save your details";
      setError(
        /duplicate|unique/i.test(msg)
          ? "That Membership ID is already registered. Please check and try again."
          : msg
      );
    } finally {
      setSaving(false);
    }
  };

  const input = `${field} pl-10`;
  const icon = "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 px-4 py-8 overflow-y-auto">
      <div className="w-full max-w-[440px] my-auto overflow-hidden rounded-lg border border-ink bg-card shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)]">
        <div className="asphalt px-7 pt-7 pb-6">
          <p className="tnum text-[13px] font-bold text-white/55">
            One last step
          </p>
          <h2 className="mt-4 text-[28px] font-black tracking-[-0.03em] text-paper">
            Add your CA details
          </h2>
          <p className="mt-1.5 text-white/60">
            Your ICAI membership ID is what keeps this carpool members-only.
          </p>
        </div>
        <div className="lane" aria-hidden="true" />

        <div className="p-7">
          {error && (
            <div className="mb-4 rounded-md border-l-4 border-destructive bg-destructive/8 p-3 text-sm text-destructive">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className={label}>ICAI membership ID</label>
              <div className="relative">
                <BadgeCheck className={icon} />
                <input
                  type="text"
                  value={form.membership_id}
                  onChange={(e) => setForm({ ...form, membership_id: e.target.value })}
                  placeholder="e.g. 123456"
                  inputMode="numeric"
                  required
                  className={`${input} tnum `}
                />
              </div>
            </div>

            <div>
              <label className={label}>Full name</label>
              <div className="relative">
                <UserIcon className={icon} />
                <input
                  type="text"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Your name"
                  required
                  className={input}
                />
              </div>
            </div>

            <div>
              <label className={label}>Email</label>
              <div className="relative">
                <Mail className={icon} />
                <input type="email" value={email} disabled className={input} />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">From your account.</p>
            </div>

            <div>
              <label className={label}>Mobile number</label>
              <div className="relative">
                <Phone className={icon} />
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91 98xxx xxxxx"
                  required
                  pattern="[0-9+\-\s()]{7,}"
                  title="Enter a valid mobile number"
                  className={input}
                />
              </div>
            </div>

            <button type="submit" disabled={saving} className={`${btn("primary", "lg")} w-full !mt-6`}>
              {saving && <LogoLoader tone="current" size={18} label="" />}
              {saving ? "Saving…" : "Save and continue"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
