/**
 * Google Identity Services (GIS) sign-in.
 *
 * Why not supabase.auth.signInWithOAuth? That sends the member to Google with
 * Supabase's callback URL, so Google's consent screen says "to continue to
 * <project>.supabase.co". GIS runs on our own page instead: Google shows
 * "Sign in to cacommute.com", hands back an ID token, and we exchange it with
 * Supabase via signInWithIdToken — no redirect through supabase.co at all.
 *
 * Needs VITE_GOOGLE_CLIENT_ID (a "Web application" OAuth client whose
 * Authorized JavaScript origins include this site). Without it, callers fall
 * back to the old redirect flow so sign-in never breaks.
 */

export const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim();
export const isGoogleIdConfigured = Boolean(GOOGLE_CLIENT_ID);

interface CredentialResponse {
  credential: string;
}

interface GsiButtonOptions {
  type?: "standard" | "icon";
  theme?: "outline" | "filled_blue" | "filled_black";
  size?: "large" | "medium" | "small";
  text?: "signin_with" | "signup_with" | "continue_with" | "signin";
  shape?: "rectangular" | "pill" | "circle" | "square";
  logo_alignment?: "left" | "center";
  width?: number;
}

interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (res: CredentialResponse) => void;
    nonce?: string;
    ux_mode?: "popup" | "redirect";
    auto_select?: boolean;
    use_fedcm_for_prompt?: boolean;
    itp_support?: boolean;
    context?: "signin" | "signup" | "use";
  }): void;
  renderButton(el: HTMLElement, options: GsiButtonOptions): void;
  cancel(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let loading: Promise<GoogleAccountsId> | null = null;

/** Load the GIS script once and resolve with google.accounts.id. */
export function loadGoogleIdentity(): Promise<GoogleAccountsId> {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () =>
      window.google?.accounts?.id
        ? resolve(window.google.accounts.id)
        : reject(new Error("Google sign-in failed to load."));
    script.onerror = () => {
      loading = null;
      reject(new Error("Couldn't reach Google. Check your connection and try again."));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * A fresh nonce pair. Google gets the SHA-256 hash (it ends up inside the ID
 * token); Supabase gets the raw value and checks that the two match, so a
 * stolen token can't be replayed.
 */
export async function makeNonce(): Promise<{ raw: string; hashed: string }> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const raw = btoa(String.fromCharCode(...bytes)).replace(/[^a-zA-Z0-9]/g, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
  const hashed = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return { raw, hashed };
}
