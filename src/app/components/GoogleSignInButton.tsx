import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  GOOGLE_CLIENT_ID,
  isGoogleIdConfigured,
  loadGoogleIdentity,
  makeNonce,
} from "../lib/googleIdentity";
import { useAuth } from "../context/AuthContext";
import { btn } from "../lib/ui";

interface Props {
  /** Runs after Supabase has a session for the Google account. */
  onSignedIn: () => void | Promise<void>;
  onError: (message: string) => void;
  /** Wording on Google's button. */
  text?: "continue_with" | "signup_with" | "signin_with";
  /** Where the redirect fallback returns to when GIS isn't configured. */
  fallbackRedirect?: string;
  disabled?: boolean;
}

const GoogleG = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
  </svg>
);

/**
 * "Continue with Google", run on our own domain.
 *
 * With VITE_GOOGLE_CLIENT_ID set, this renders Google's official button (GIS):
 * the popup reads "Sign in to cacommute.com" and the ID token is exchanged
 * with Supabase directly. Without it, it falls back to the Supabase redirect
 * flow (whose consent screen names the supabase.co project).
 */
export function GoogleSignInButton({
  onSignedIn,
  onError,
  text = "continue_with",
  fallbackRedirect = "/",
  disabled = false,
}: Props) {
  const { signInWithGoogle } = useAuth();
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  // Keep the latest callbacks without re-initialising GIS on every render.
  const cb = useRef({ onSignedIn, onError });
  cb.current = { onSignedIn, onError };

  useEffect(() => {
    if (!isGoogleIdConfigured || !supabase || disabled) return;
    let cancelled = false;

    (async () => {
      try {
        const [gid, nonce] = await Promise.all([loadGoogleIdentity(), makeNonce()]);
        if (cancelled || !slot.current) return;

        gid.initialize({
          client_id: GOOGLE_CLIENT_ID!,
          nonce: nonce.hashed,
          ux_mode: "popup",
          itp_support: true,
          context: text === "signup_with" ? "signup" : "signin",
          callback: async ({ credential }) => {
            setBusy(true);
            try {
              const { error } = await supabase!.auth.signInWithIdToken({
                provider: "google",
                token: credential,
                nonce: nonce.raw,
              });
              if (error) throw error;
              await cb.current.onSignedIn();
            } catch (err) {
              cb.current.onError(
                err instanceof Error ? err.message : "Could not sign in with Google"
              );
            } finally {
              setBusy(false);
            }
          },
        });

        // Google's button has a fixed max width of 400px; match our column.
        const width = Math.min(400, Math.max(220, Math.floor(slot.current.offsetWidth)));
        slot.current.innerHTML = "";
        gid.renderButton(slot.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text,
          shape: "rectangular",
          logo_alignment: "center",
          width,
        });
        setReady(true);
      } catch (err) {
        if (!cancelled) cb.current.onError(err instanceof Error ? err.message : String(err));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [text, disabled]);

  // Fallback: no client ID configured → the old Supabase redirect.
  if (!isGoogleIdConfigured) {
    return (
      <button
        type="button"
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await signInWithGoogle(fallbackRedirect);
          } catch (err) {
            onError(err instanceof Error ? err.message : "Could not sign in with Google");
            setBusy(false);
          }
        }}
        className={`${btn("secondary")} w-full`}
      >
        <GoogleG />
        Continue with Google
      </button>
    );
  }

  return (
    <div className="relative">
      {/* Placeholder at the same height until Google's iframe arrives. */}
      {!ready && (
        <div className={`${btn("secondary")} pointer-events-none w-full`} aria-hidden="true">
          <GoogleG />
          Continue with Google
        </div>
      )}
      <div
        ref={slot}
        className={`flex w-full justify-center ${ready ? "" : "absolute inset-0 opacity-0"} ${
          busy || disabled ? "pointer-events-none opacity-50" : ""
        }`}
      />
    </div>
  );
}
