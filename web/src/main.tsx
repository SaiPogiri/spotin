import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { AuthProvider } from "./lib/auth";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root container element not found.");
}

createRoot(rootElement).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>
);

if (typeof window !== "undefined" && "serviceWorker" in navigator) {
  if (import.meta.env.PROD) {
    if (
      window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1"
    ) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("/sw.js").catch(() => {
          // Ignore registration issues in restricted or private browsing sandboxes
        });
      });
    }
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((reg) => {
          void reg.unregister();
        });
      })
      .catch(() => {});
    if ("caches" in window) {
      caches
        .keys()
        .then((keys) => {
          keys
            .filter((key) => key.startsWith("spotin-"))
            .forEach((key) => {
              void caches.delete(key);
            });
        })
        .catch(() => {});
    }
  }
}
