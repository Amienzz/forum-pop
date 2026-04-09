import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";

const TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes

export function SessionTimeout() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // Only run this if the user is authenticated (they have 'user' in localStorage)
    // and they aren't already on the login or register page
    const isAuthPage = location.pathname === "/login" || location.pathname === "/register";
    if (isAuthPage || !localStorage.getItem("user")) return;

    let timeoutId: ReturnType<typeof setTimeout>;

    const handleTimeout = async () => {
      // Execute local logout sequence
      localStorage.removeItem("user");
      try {
        await fetch("/api/logout", { method: "POST", credentials: "include" });
      } catch (e) {
        console.error("Logout timeout failed", e);
      }
      navigate("/login");
      alert("You have been securely logged out due to inactivity.");
    };

    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(handleTimeout, TIMEOUT_MS);
    };

    // Events to reset the timer
    const events = ["mousemove", "keydown", "scroll", "click", "touchstart"];
    events.forEach(event => window.addEventListener(event, resetTimer));

    // Initial set
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach(event => window.removeEventListener(event, resetTimer));
    };
  }, [location.pathname, navigate]);

  return null;
}
