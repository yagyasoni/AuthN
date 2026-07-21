import { cn } from "@ui-halo/ui";

// Length matters far more than symbols. The usual meter rewards P@ssw0rd! and
// punishes "correct horse battery staple", which is backwards.
//
// This is a rough guess on purpose — the client's opinion is only advice. The
// server has the last word, and this UI is built to be overruled.

const LEVELS = [
  { label: "Too short", bar: "bg-error", text: "text-error-fg" },
  { label: "Weak", bar: "bg-error", text: "text-error-fg" },
  { label: "Okay", bar: "bg-warning", text: "text-warning-fg" },
  { label: "Strong", bar: "bg-success", text: "text-success-fg" },
  { label: "Excellent", bar: "bg-success", text: "text-success-fg" },
];

function score(password: string) {
  if (password.length < 10) return 0;

  let points = 1;
  if (password.length >= 14) points += 1;
  if (password.length >= 20) points += 1;

  const kinds = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/];
  const variety = kinds.filter((kind) => kind.test(password)).length;
  if (variety >= 3) points += 1;

  // The things that fool a naive meter.
  if (/^(.)\1+$/.test(password)) points = 0;
  if (/^[0-9]+$/.test(password)) points = Math.min(points, 1);
  if (/password|qwerty|letmein/i.test(password)) points = Math.min(points, 1);

  return Math.min(points, 4);
}

export function PasswordMeter({ value }: { value: string }) {
  if (!value) return null;

  const points = score(value);
  const level = LEVELS[points];

  return (
    <div className="mt-1.5">
      <div className="flex gap-1" aria-hidden>
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={cn(
              "h-1 flex-1 rounded-full",
              index < points ? level.bar : "bg-track",
            )}
          />
        ))}
      </div>

      <p className={cn("mt-1 text-[12px]", level.text)} aria-live="polite">
        {level.label}
        {points >= 1 && points < 3 ? (
          <span className="text-ink-muted"> — try a few unrelated words.</span>
        ) : null}
      </p>
    </div>
  );
}
