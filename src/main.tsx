import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import StudentAppErrorBoundary from "./components/StudentAppErrorBoundary";
import "./styles.css";
import "./student-experience.css";
import "./student-navigation-premium.css";
import { registerSW } from "virtual:pwa-register";

registerSW({ immediate: true });

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <StudentAppErrorBoundary>
      <App />
    </StudentAppErrorBoundary>
  </React.StrictMode>
);
