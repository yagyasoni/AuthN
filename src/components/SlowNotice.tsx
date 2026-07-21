import type { Phase } from "../hooks/useSlowRequest";

// Under 2.5 seconds the spinner is enough. After that, say something.
export function SlowNotice({ phase }: { phase: Phase }) {
  if (phase !== "slow" && phase !== "verySlow") return null;

  return (
    <p
      role="status"
      aria-live="polite"
      className="mt-2.5 text-center text-[13px] text-ink-muted"
    >
      {phase === "verySlow"
        ? "This is taking longer than usual. Hang tight — don't refresh."
        : "Still working…"}
    </p>
  );
}
