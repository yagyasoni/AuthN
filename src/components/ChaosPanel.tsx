import { useState } from "react";
import { X, RotateCcw } from "lucide-react";
import { cn } from "@ui-halo/ui";
import { CHAOS_ENABLED, CHAOS_OPTIONS, useChaos } from "../chaos";

// Flip a switch and the app breaks on purpose, then recovers.
//
// This panel has no failure logic in it. It sets one string. api.ts sends that
// string as a header, and the SERVER misbehaves. Everything you see afterwards
// is the app's real behaviour against real HTTP.

export function ChaosPanel() {
  const { mode, setMode } = useChaos();
  const [open, setOpen] = useState(false);

  if (!CHAOS_ENABLED) return null;

  const armed = mode !== "off";
  const active = CHAOS_OPTIONS.find((option) => option.mode === mode);

  // The mock database survives reloads — it has to, because email links open in
  // a fresh page load. So it needs a way back to clean.
  function resetEverything() {
    Object.keys(localStorage)
      .filter((key) => key.startsWith("halo:"))
      .forEach((key) => localStorage.removeItem(key));

    sessionStorage.clear();
    window.location.assign("/login");
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
      {open ? (
        <div className="w-[18.5rem] overflow-hidden rounded-xl border border-app-chaos-line bg-app-chaos text-app-chaos-ink shadow-2xl">
          <div className="flex items-center gap-2 border-b border-app-chaos-line px-3.5 py-3">
            <div className="flex-1">
              <p className="text-[13px] font-semibold leading-none text-white">
                Break something
              </p>
              <p className="mt-1 text-[11px] leading-none text-app-chaos-ink/60">
                Real HTTP. Real failures.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close"
              className="grid size-6 place-items-center rounded-md text-app-chaos-ink/60 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </button>
          </div>

          <div className="max-h-[22rem] overflow-y-auto p-2">
            {CHAOS_OPTIONS.map((option) => {
              const on = option.mode === mode;

              return (
                <button
                  key={option.mode}
                  type="button"
                  onClick={() => setMode(option.mode)}
                  aria-pressed={on}
                  className={cn(
                    "flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left",
                    on ? "bg-white/10" : "hover:bg-white/5",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      !on
                        ? "bg-white/20"
                        : option.mode === "off"
                          ? "bg-success"
                          : "bg-app-chaos-armed",
                    )}
                  />

                  <span>
                    <span
                      className={cn(
                        "block text-[13px] leading-tight",
                        on ? "font-semibold text-white" : "text-app-chaos-ink",
                      )}
                    >
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-app-chaos-ink/50">
                      {option.hint}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-app-chaos-line px-3.5 py-2.5">
            <p className="text-[11px] leading-snug text-app-chaos-ink/50">
              Stays on until you turn it off, so you can watch the same failure on
              different screens.
            </p>

            <button
              type="button"
              onClick={resetEverything}
              className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-app-chaos-ink/70 underline underline-offset-2 hover:text-white hover:no-underline"
            >
              <RotateCcw aria-hidden className="size-3" />
              Reset everything (accounts, drafts, chaos)
            </button>
          </div>
        </div>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className={cn(
          "rounded-full border px-4 py-2.5 text-[13px] font-medium shadow-lg",
          armed
            ? "border-app-chaos-armed bg-app-chaos-armed text-white"
            : "border-app-chaos-line bg-app-chaos text-app-chaos-ink hover:text-white",
        )}
      >
        {armed ? active?.label : "Break something"}
      </button>
    </div>
  );
}
