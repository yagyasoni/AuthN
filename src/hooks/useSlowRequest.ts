import { useEffect, useState } from "react";

// A spinner is a promise that something is happening. After a few seconds the
// user stops believing it, and around ten they reach for reload — which, on a
// signup form, is how you end up with two accounts.
//
// So say something at 2.5 seconds, and say something more honest at 8.
export type Phase = "idle" | "working" | "slow" | "verySlow";

export function useSlowRequest(pending: boolean): Phase {
  const [phase, setPhase] = useState<Phase>("idle");

  useEffect(() => {
    if (!pending) {
      setPhase("idle");
      return;
    }

    setPhase("working");
    const slow = setTimeout(() => setPhase("slow"), 2500);
    const verySlow = setTimeout(() => setPhase("verySlow"), 8000);

    return () => {
      clearTimeout(slow);
      clearTimeout(verySlow);
    };
  }, [pending]);

  return phase;
}
