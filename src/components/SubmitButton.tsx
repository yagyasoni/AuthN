import { Button } from "@ui-halo/ui";
import { useCountdown } from "../hooks/useCountdown";
import type { Phase } from "../hooks/useSlowRequest";

// A submit button that can't lie about what it's doing.
//
// It disables itself while the request is in flight, which is also the
// double-click guard. While rate limited it shows a live countdown and unlocks
// itself. Its label changes with its state, so a screen reader user gets what a
// sighted user gets from the spinner.

type Props = {
  phase: Phase;
  lockedFor?: number; // seconds left on a rate limit, or 0
  onUnlock?: () => void;
  pendingLabel?: string;
  children: string;
};

export function SubmitButton({
  phase,
  lockedFor = 0,
  onUnlock,
  pendingLabel = "Working…",
  children,
}: Props) {
  const left = useCountdown(lockedFor, onUnlock);
  const pending = phase !== "idle";

  let label = children;
  if (pending) label = pendingLabel;
  if (left > 0) label = `Try again in ${left}s`;

  return (
    <Button
      type="submit"
      size="lg"
      className="w-full"
      loading={pending}
      disabled={pending || left > 0}
    >
      {label}
    </Button>
  );
}
