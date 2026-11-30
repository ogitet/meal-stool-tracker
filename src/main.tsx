import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { applyStoredTheme } from "./hooks/useTheme";
import { registerUpdates } from "./pwa";
import "./styles/global.css";

applyStoredTheme();
registerUpdates();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
