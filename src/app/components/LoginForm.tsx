import { useState } from "react";
import { useNavigate } from "react-router";
import { Mail, Lock, User as UserIcon, Phone, Eye, EyeOff } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useAuthModal } from "../context/AuthModalContext";
import { btn, field, label } from "../lib/ui";
import { GoogleSignInButton } from "./GoogleSignInButton";

/**
 * The sign-in / sign-up card. Rendered both as a full page (`/login`) and
 * inside the login modal. When `onSuccess` is provided (modal use) it fires
 * after a successful sign-in instead of navigating, so the modal can just
 * close and leave the user where they were.
 */
export function LoginForm({
  onSuccess,
  initialMode = "signin",
}: {
  onSuccess?: () => void;
  initialMode?: "signin" | "signup";
}) {
  const navigate = useNavigate();
  const { signIn, signUp, resendConfirmation, sendPasswordReset, configured } =
    useAuth();

  const [mode, setMode] = useState<"signin" | "signup" | "forgot">(initialMode);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsConfirm, setNeedsConfirm] = useState(false); // show "resend" helper
  const [showPassword, setShowPassword] = useState(false);

  const isSignup = mode === "signup";
  const isForgot = mode === "forgot";

  const switchTo = (next: typeof mode) => {
    setMode(next);
    setError("");
    setInfo("");
    setNeedsConfirm(false);
  };

  // On success: close the modal and go back to the page you were on (a ride,
  // your account…). From the home page, land on "Rides Leaving Soon".
  const { returnTo } = useAuthModal();
  const target =
    returnTo && returnTo !== "/" && !returnTo.startsWith("/login") ? returnTo : "/#rides-leaving-soon";
  const done = () => {
    onSuccess?.();
    navigate(target);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setNeedsConfirm(false);
    setBusy(true);
    try {
      if (isForgot) {
        await sendPasswordReset(email);
        // Deliberately the same message whether or not the address exists, so
        // the form can't be used to discover who's registered.
        setInfo(
          `If an account exists for ${email}, a password reset link is on its way. Check your inbox — and your spam folder.`
        );
      } else if (isSignup) {
        const { needsConfirmation } = await signUp(email, password, name, phone.trim());
        if (needsConfirmation) {
          setMode("signin");
          setNeedsConfirm(true);
          setInfo("Account created! Confirm your email, then sign in.");
        } else {
          done();
        }
      } else {
        await signIn(email, password);
        done();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Something went wrong";
      const code = (err as { code?: string })?.code ?? "";
      if (/already.*regist|already.*exist/i.test(msg)) {
        setMode("signin");
        setPassword("");
        setInfo("This email is already registered. Please sign in instead.");
      } else if (code === "email_not_confirmed" || /not confirmed/i.test(msg)) {
        setNeedsConfirm(true);
        setError("Your email isn't confirmed yet. Confirm it, or resend the link below.");
      } else if (/invalid login credentials/i.test(msg)) {
        setError("Incorrect email or password.");
        setNeedsConfirm(true);
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setError("Enter your email above first, then resend.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      await resendConfirmation(email);
      setInfo(`Confirmation email resent to ${email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resend email");
    } finally {
      setBusy(false);
    }
  };

  const input = `${field} pl-10`;
  const icon = "absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground";

  return (
    <div className="overflow-hidden rounded-lg border border-ink bg-card shadow-[0_24px_60px_-20px_rgba(0,0,0,0.55)]">
      {/* Ink header band with the road-sign stripe */}
      <div className="asphalt px-7 pt-7 pb-6">
        <div className="flex items-center gap-2.5">
          <img src="/logo.png" alt="" className="h-8 w-8 rounded-md object-cover" />
          <span className="tnum text-[13px] font-bold text-white/55">
            CACommute · Members
          </span>
        </div>
        <h1 className="mt-5 text-[28px] font-black tracking-[-0.03em] text-paper">
          {isForgot ? "Reset your password" : isSignup ? "Join the carpool" : "Welcome back"}
        </h1>
        <p className="mt-1.5 text-white/60">
          {isForgot
            ? "We'll email you a link to set a new one."
            : isSignup
              ? "For ICAI members. You'll add your membership ID next."
              : "Sign in to book and offer rides."}
        </p>
      </div>
      <div className="lane" aria-hidden="true" />

      <div className="p-7">
        {!isForgot && (
          <div className="mb-6 grid grid-cols-2 rounded-md bg-muted p-1" role="tablist">
            {(["signin", "signup"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchTo(m)}
                className={`h-9 rounded-[5px] text-sm font-bold transition-colors ${
                  mode === m ? "bg-card text-ink shadow-sm" : "text-muted-foreground hover:text-ink"
                }`}
              >
                {m === "signin" ? "Sign in" : "Create account"}
              </button>
            ))}
          </div>
        )}

        {!configured && (
          <div className="mb-4 rounded-md border border-sign-deep/50 bg-sign/15 p-3 text-sm text-ink-2">
            Supabase isn't connected yet. Add your keys to <code>.env</code> and restart the dev
            server to enable accounts.
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-md border-l-4 border-destructive bg-destructive/8 p-3 text-sm text-destructive">
            {error}
          </div>
        )}
        {info && (
          <div className="mb-4 rounded-md border-l-4 border-go bg-go/8 p-3 text-sm text-go">
            {info}
          </div>
        )}

        {!isForgot && (
          <>
            <GoogleSignInButton
              text={isSignup ? "signup_with" : "continue_with"}
              disabled={busy || !configured}
              onSignedIn={done}
              fallbackRedirect={target}
              onError={(m) => {
                setInfo("");
                setError(m);
              }}
            />
            <div className="my-5 flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="tnum text-xs text-muted-foreground">or email</span>
              <span className="h-px flex-1 bg-border" />
            </div>
          </>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignup && (
            <div>
              <label className={label}>Full name</label>
              <div className="relative">
                <UserIcon className={icon} />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="As on your ICAI record"
                  autoComplete="name"
                  required
                  className={input}
                />
              </div>
            </div>
          )}

          {isSignup && (
            <div>
              <label className={label}>Mobile number</label>
              <div className="relative">
                <Phone className={icon} />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98xxx xxxxx"
                  autoComplete="tel"
                  required
                  pattern="[0-9+\-\s()]{7,}"
                  title="Enter a valid mobile number"
                  className={input}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Shared only with members you ride with.
              </p>
            </div>
          )}

          <div>
            <label className={label}>Email</label>
            <div className="relative">
              <Mail className={icon} />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@firm.in"
                autoComplete="email"
                required
                className={input}
              />
            </div>
          </div>

          {!isForgot && (
            <div>
              <div className="flex items-center justify-between">
                <label className={label}>Password</label>
                {!isSignup && (
                  <button
                    type="button"
                    onClick={() => switchTo("forgot")}
                    className="mb-1.5 text-xs font-bold text-ink-2 underline decoration-sign decoration-2 underline-offset-4 hover:decoration-ink"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className={icon} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isSignup ? "At least 6 characters" : "Your password"}
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  required
                  minLength={6}
                  className={`${input} pr-11`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded text-muted-foreground hover:text-ink"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <button type="submit" disabled={busy} className={`${btn("primary", "lg")} w-full !mt-6`}>
            {busy
              ? "Please wait…"
              : isForgot
                ? "Send reset link"
                : isSignup
                  ? "Create account"
                  : "Sign in"}
          </button>

          {needsConfirm && !isSignup && (
            <button
              type="button"
              onClick={handleResend}
              disabled={busy}
              className="w-full text-sm font-bold text-ink-2 underline decoration-sign decoration-2 underline-offset-4 disabled:opacity-60"
            >
              Resend confirmation email
            </button>
          )}
        </form>

        {isForgot && (
          <p className="mt-6 text-center text-sm">
            <button
              type="button"
              onClick={() => switchTo("signin")}
              className="font-bold underline decoration-sign decoration-2 underline-offset-4"
            >
              ← Back to sign in
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
