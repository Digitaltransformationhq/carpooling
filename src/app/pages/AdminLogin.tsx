import { useState } from "react";
import { useNavigate, Navigate } from "react-router";
import { ShieldCheck, Mail, Lock, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { fetchProfile } from "../data/profiles";
import { btn, field } from "../lib/ui";
import { GoogleSignInButton } from "../components/GoogleSignInButton";
import { PageLoader } from "../components/LogoLoader";

export function AdminLogin() {
  const navigate = useNavigate();
  const { signIn, signOut, configured, profile, loading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Wait for the session before deciding — otherwise an admin who is already
  // signed in sees the sign-in form flash before being redirected.
  if (configured && loading) {
    return (
      <PageLoader className="min-h-screen" />
    );
  }

  // Already signed in as an admin: there is nothing to sign in to. Asking
  // again is worse than pointless — signing in here with a non-admin account
  // would sign the current admin straight back out (see verifyAdmin below).
  if (profile?.is_admin) return <Navigate to="/admin" replace />;

  /** After auth, allow through only if the account is an admin. */
  const verifyAdmin = async () => {
    const { data } = await supabase!.auth.getUser();
    const uid = data.user?.id;
    const profile = uid ? await fetchProfile(uid) : null;
    if (profile?.is_admin) {
      navigate("/admin");
    } else {
      await signOut();
      setError("This account doesn't have admin access.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await signIn(email, password);
      await verifyAdmin();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not sign in");
    } finally {
      setBusy(false);
    }
  };


  return (
    <div className="min-h-screen  flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-card border border-border rounded-lg  p-8">
          <div className="flex flex-col items-center mb-6">
            <div className="bg-primary text-primary-foreground p-3 rounded-lg mb-3">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <h1 className="text-3xl font-black tracking-[-0.03em]">Admin Sign In</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Restricted to approved administrators only
            </p>
          </div>

          {!configured && (
            <div className="mb-4 text-sm bg-amber-50 border border-amber-200 text-amber-800 rounded-lg p-3">
              Supabase isn't connected yet. Add your keys to <code>.env</code> and restart the dev
              server.
            </div>
          )}

          {error && (
            <div className="mb-4 text-sm bg-destructive/10 border border-destructive/30 text-destructive rounded-lg p-3">
              {error}
            </div>
          )}

          <GoogleSignInButton
            fallbackRedirect="/admin"
            disabled={busy || !configured}
            onSignedIn={verifyAdmin}
            onError={setError}
          />

          <div className="flex items-center gap-3 mb-4">
            <span className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">or</span>
            <span className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium">Email</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  required
                  className={`${field} pl-10 pr-4`}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className={`${field} pl-10 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className={`${btn("primary", "lg")} w-full`}
            >
              {busy ? "Please wait…" : "Sign in as admin"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
