import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/instrument-sans";
import { MotionConfig } from "framer-motion";
import "./index.css";

// After a redeploy an open tab may ask for a page file that no longer exists: reload once.
window.addEventListener("vite:preloadError", () => {
  if (Date.now() - Number(sessionStorage.getItem("reloaded-at")) < 10_000) return;
  sessionStorage.setItem("reloaded-at", String(Date.now()));
  window.location.reload();
});
import App from "./App.tsx";

if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "manual";
}
window.scrollTo(0, 0);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* framer-motion ignores the CSS rule, so it needs its own reduced-motion setting */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>
);