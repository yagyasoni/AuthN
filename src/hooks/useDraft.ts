import { useEffect } from "react";

// "Don't worry, we saved what you typed" is the most-promised and
// least-delivered line in error copy. This actually does it.
//
// sessionStorage, not localStorage — a draft should die with the tab.
// Passwords are never written to disk. If a form is restored, you retype the
// password. That's a deliberate papercut, and it's the right one.

const NEVER_SAVE = ["password", "confirm", "token"];

type Values = { [field: string]: unknown };

export function useDraft(
  name: string,
  watch: (callback: (values: Values) => void) => { unsubscribe: () => void },
  reset: (values: Values, options: { keepDefaultValues: boolean }) => void,
) {
  const key = "halo:draft:" + name;

  // Bring the draft back on mount.
  useEffect(() => {
    const saved = sessionStorage.getItem(key);
    if (!saved) return;

    try {
      reset(JSON.parse(saved), { keepDefaultValues: true });
    } catch {
      sessionStorage.removeItem(key);
    }
  }, [key, reset]);

  // Save it on every change.
  useEffect(() => {
    const subscription = watch((values) => {
      const safe: Values = {};

      for (const field in values) {
        if (NEVER_SAVE.includes(field)) continue;
        if (!values[field]) continue;
        safe[field] = values[field];
      }

      sessionStorage.setItem(key, JSON.stringify(safe));
    });

    return () => subscription.unsubscribe();
  }, [watch, key]);

  return () => sessionStorage.removeItem(key);
}
