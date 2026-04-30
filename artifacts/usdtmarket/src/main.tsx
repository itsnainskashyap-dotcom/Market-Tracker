import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerServiceWorker, installGlobalPwaListeners } from "./lib/pwa";

// Capture the install-prompt event before React renders, otherwise it can fire
// on the landing page and be lost by the time the user navigates to /download.
installGlobalPwaListeners();
registerServiceWorker();

createRoot(document.getElementById("root")!).render(<App />);
