import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";
import { load } from "./db";

// Mocks are on by default, so `pnpm dev` works with no backend and no .env.
// Set VITE_API_URL and they turn themselves off — every request then goes to
// your real server, and nothing else in the app changes.
const useMocks = !import.meta.env.VITE_API_URL;

export async function startMocks() {
  if (!useMocks) return;

  // Restore the fake database BEFORE the worker starts listening, or the first
  // request arrives at an empty one.
  load();

  const worker = setupWorker(...handlers);
  await worker.start({
    onUnhandledRequest: "bypass",
    serviceWorker: { url: `${import.meta.env.BASE_URL}mockServiceWorker.js` },
  });

  console.info(
    "%c[mock backend] running — demo@halo.dev / correct-horse-battery",
    "color:#1a8a4f;font-weight:600",
  );
}
