import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { startMocks } from "./mocks/browser";
import "./styles.css";

// The mock backend has to be listening before React mounts, or the session
// check on boot fires into a void and the first paint is wrong.
startMocks().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
