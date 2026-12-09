import { useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useAuth } from "../context/AuthContext";
import { useAuthModal } from "../context/AuthModalContext";

/**
 * Deep links / redirects to /login shouldn't show a different-looking full page.
 * Land on the home landing page and open the shared login modal (blurred
 * backdrop), so signing in looks identical everywhere.
 */
export function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { openLogin } = useAuthModal();

  useEffect(() => {
    // Pages that need an account send people here with the page they wanted.
    const from = (location.state as { from?: string } | null)?.from;
    if (!user) openLogin(from);
    navigate("/", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

/** Send a signed-out visitor to sign in, then bring them back to this page. */
export function ToLogin() {
  const location = useLocation();
  return <Navigate to="/login" replace state={{ from: location.pathname + location.search + location.hash }} />;
}
