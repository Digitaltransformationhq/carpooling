import { Outlet } from "react-router";
import { Header } from "../components/Header";
import { Footer } from "../components/Footer";
import { CompleteProfileModal } from "../components/CompleteProfileModal";
import { LoginModal } from "../components/LoginModal";
import { FeedbackHost } from "../components/Feedback";

export function Root() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <CompleteProfileModal />
      <LoginModal />
      <FeedbackHost />
    </div>
  );
}
