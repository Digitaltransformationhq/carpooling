import { createContext, useContext, useState, type ReactNode } from "react";

export type AuthMode = "signin" | "signup";

interface AuthModalValue {
  open: boolean;
  /** Which side of the form the modal opens on. */
  mode: AuthMode;
  /** Where to go after signing in (defaults to the page the modal opened on). */
  returnTo: string;
  openLogin: (returnTo?: unknown) => void;
  openSignup: (returnTo?: unknown) => void;
  closeLogin: () => void;
}

const AuthModalContext = createContext<AuthModalValue | undefined>(undefined);

/** Controls the global login modal so any button can open it. */
export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [returnTo, setReturnTo] = useState("/");
  // Buttons pass their click event straight in, so only a string counts.
  const here = (to: unknown) =>
    typeof to === "string" && to.startsWith("/")
      ? to
      : window.location.pathname + window.location.search + window.location.hash;
  return (
    <AuthModalContext.Provider
      value={{
        open,
        mode,
        returnTo,
        openLogin: (to?: unknown) => {
          setReturnTo(here(to));
          setMode("signin");
          setOpen(true);
        },
        openSignup: (to?: unknown) => {
          setReturnTo(here(to));
          setMode("signup");
          setOpen(true);
        },
        closeLogin: () => setOpen(false),
      }}
    >
      {children}
    </AuthModalContext.Provider>
  );
}

export function useAuthModal() {
  const ctx = useContext(AuthModalContext);
  if (!ctx) throw new Error("useAuthModal must be used within an AuthModalProvider");
  return ctx;
}
