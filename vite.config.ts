import { defineConfig } from "vite";
import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  resolve: {
    // Route lucide-react imports through the Study Space icon set.
    alias: { "lucide-react": fileURLToPath(new URL("./src/icons/index.tsx", import.meta.url)) },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.svg", "student-icon-192.png", "student-icon-512.png"],
      manifest: {
        name: "StudySpace — Student Academic Planner",
        short_name: "SS Student",
        id: "https://mayendzeke.github.io/planner/",
        description: "An offline-first planner for school, college and university.",
        theme_color: "#0A1931",
        background_color: "#0A1931",
        display: "standalone",
        display_override: ["standalone", "minimal-ui"],
        orientation: "portrait",
        start_url: "/planner/",
        scope: "/planner/",
        prefer_related_applications: false,
        icons: [
          { src: "/planner/student-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/planner/student-icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "/planner/student-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/planner/student-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
          { src: "/planner/favicon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }
        ]
      },
      workbox: {
        // Activate the new worker promptly so previously installed copies
        // receive the repaired offline shell instead of staying on stale assets.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: "/planner/index.html",
        globPatterns: ["**/*.{js,css,html,svg,png,ico,woff2,mjs,wasm,webmanifest,json,webp,jpg,jpeg,avif,gif}"],
        // Large feature chunks and document engines are fetched only when used,
        // then cached for repeat/offline access instead of blocking first install.
        globIgnores: [
          "**/StudentProfileEditor-*.js",
          "**/StudentProfileEngagementCard-*.js",
          "**/StudentAccountSecurity-*.js",
          "**/StudentLibrary-*.js",
          "**/LearningStudio-*.js",
          "**/AcademicCalendar-*.js",
          "**/UpcomingCalendar-*.js",
          "**/StudyReminders-*.js",
          "**/SubjectManager-*.js",
          "**/SubjectLabs-*.js",
          "**/TodaySession-*.js",
          "**/StudentFeedback-*.js",
          "**/MiaChat-*.js",
          "**/LanguageLearningHub-*.js",
          "**/StudentTimetable-*.js",
          "**/StudentMessagesPage-*.js",
          "**/StudentFriendsPage-*.js",
          "**/StudentNotificationCenter-*.js",
          "**/StudentSubscription-*.js",
          "**/pptx_wasm_bg-*.wasm",
          "**/PowerPointDocumentViewer-*.js",
          "**/DocxViewer-*.js",
          "**/SpreadsheetViewer-*.js",
          "**/region-map-atlas-*.js"
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request, url }) =>
              (request.destination === "script" || request.destination === "worker")
              && !/(?:MiaChat|MiaStudio|MiaMessageContent)/i.test(url.pathname),
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "studyspace-on-demand-code-v2",
              // Retain enough independently loaded sections and game chunks for offline sessions.
              // Retain enough independently loaded sections and game chunks for offline sessions.
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 30 }
            }
          },
          {
            urlPattern: ({ url }) => /\.(wasm|mjs)$/i.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "studyspace-learning-engines",
              expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 90 }
            }
          }
        ],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024
      }
    })
  ],
  base: "/planner/"
});
