import { createContext, useContext, useState, type ReactNode } from "react";

// The chaos panel writes one string here. api.ts puts it in an `x-chaos`
// header. The mock backend reads that header and misbehaves — a real 429, a
// real 500, a real 12-second delay.
//
// So the app's reaction is its real reaction, to real HTTP. There isn't a
// single `if (chaos)` check anywhere outside this file. Delete it and the app
// behaves identically.

export type ChaosMode =
  | "off"
  | "slow"
  | "very-slow"
  | "timeout"
  | "offline"
  | "server-error"
  | "rate-limit"
  | "weak-password"
  | "expire-token"
  | "kill-session";

export const CHAOS_OPTIONS: { mode: ChaosMode; label: string; hint: string }[] = [
  { mode: "off", label: "Everything works", hint: "The happy path." },
  { mode: "slow", label: "Slow server (4s)", hint: "The button admits it's still working." },
  { mode: "very-slow", label: "Very slow (12s)", hint: "The copy escalates. Nothing freezes." },
  { mode: "timeout", label: "Never responds", hint: "We give up at 15s and offer a retry." },
  { mode: "offline", label: "Kill the network", hint: "Banner appears, your draft is kept." },
  { mode: "server-error", label: "500 Server error", hint: "Retried twice with backoff." },
  { mode: "rate-limit", label: "429 Rate limited", hint: "Live countdown. Unlocks itself." },
  { mode: "weak-password", label: "Server rejects password", hint: "Signup and reset only. Lands ON the field." },
  { mode: "expire-token", label: "Expire access token", hint: "Signed-in pages only. Silent refresh." },
  { mode: "kill-session", label: "Kill session", hint: "Signed-in pages only. Bounced to login." },
];

const KEY = "halo:chaos";

// api.ts needs to read this outside of React, so it lives in a module variable
// as well as in state. They're kept in sync by setMode below.
let current: ChaosMode = (localStorage.getItem(KEY) as ChaosMode) || "off";

export function getChaosMode() {
  return current;
}

// Used by check.ts, which runs in Node with no React around it.
export function setChaosForTests(mode: ChaosMode) {
  current = mode;
}

type ChaosContextValue = {
  mode: ChaosMode;
  setMode: (mode: ChaosMode) => void;
};

const ChaosContext = createContext<ChaosContextValue>({
  mode: "off",
  setMode: () => {},
});

export function ChaosProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ChaosMode>(current);

  const setMode = (next: ChaosMode) => {
    current = next;
    localStorage.setItem(KEY, next);
    setModeState(next);
  };

  return (
    <ChaosContext value={{ mode, setMode }}>{children}</ChaosContext>
  );
}

export function useChaos() {
  return useContext(ChaosContext);
}

/** Off in production unless you turn it on. The live demo turns it on. */
export const CHAOS_ENABLED =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_CHAOS === "true";
