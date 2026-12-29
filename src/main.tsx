import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import StudentAppErrorBoundary from "./components/StudentAppErrorBoundary";
import StartupStatus from "./components/StartupStatus";
import "./styles.css";
import "./student-experience.css";
import "./student-navigation-premium.css";
import "./motion-system.css";
import "./navigation-experience.css";
import "./app-clarity.css";
import "./student-navigation-finish.css";
import "./student-3d-theme.css";
import "./student-rounded-ui.css";
import "./student-navigation-polish.css";
import "./studyspace-visual-system.css";
import "./mobile-experience-polish.css";
import "./auth-experience.css";
import "./depth-experience.css";
import "./responsive-shell-audit.css";
import "./components/MiaExperienceRefresh.css";
import "./splash-experience.css";
import "./student-entry-finish.css";
import "./student-navigation-unified.css";
import "./auth-neu.css";
/* Final visual authority for authenticated Student pages; auth and MIΛ stay independent. */
import "./student-product-design.css";
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true });

function StudentRootSuspenseFallback() {
  const theme: "dark" = "dark";
  return <StartupStatus theme={theme} message="Preparing your learning space…" detail="Loading the student workspace components." />;
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <StudentAppErrorBoundary>
      <React.Suspense fallback={<StudentRootSuspenseFallback />}>
        <App />
      </React.Suspense>
    </StudentAppErrorBoundary>
  </React.StrictMode>
);
