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
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true });

function StudentRootSuspenseFallback() {
  const [theme] = React.useState<"dark" | "light">(() => {
    try { return localStorage.getItem("studyspace-theme") === "light" ? "light" : "dark"; }
    catch { return "dark"; }
  });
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
