// Entry point. Mounts the root <App /> into #app. All app code is class-based
// Preact (see src/client/app.tsx).
import { render } from "preact";
import { App } from "./app";
import "./styles.css";

const mount = document.getElementById("app");
if (mount) render(<App />, mount);

// Register the service worker so the app can be installed to the home screen
// and launched fullscreen (no browser URL bar). Production only.
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  });
}

