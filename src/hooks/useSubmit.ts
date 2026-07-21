import { useCallback, useState } from "react";
import { ApiError, toApiError } from "../errors";

// Every form in this app submits through here.
//
// It does three things: track whether we're waiting, hold the error if there is
// one, and remember whether we finished.
//
// `run` and `clear` are wrapped in useCallback so they keep the same identity
// between renders. That matters more than it looks: a page that puts `run` in a
// useEffect dependency list gets an infinite loop without it — run() sets state,
// state causes a re-render, the re-render makes a new run(), and the effect fires
// again. Forever.
//
// Retries and backoff are NOT here. They're in api.ts, because whether a request
// is worth retrying depends on why it failed, not on which form sent it.

export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState(false);

  // `onError` lets a page put a server error on the right input, or move focus.
  const run = useCallback(
    async (task: () => Promise<unknown>, onError?: (error: ApiError) => void) => {
      setPending(true);
      setError(null);

      try {
        await task();
        setDone(true);
      } catch (thrown) {
        const failure = toApiError(thrown);
        setError(failure);
        if (onError) onError(failure);
      } finally {
        setPending(false);
      }
    },
    [],
  );

  const clear = useCallback(() => setError(null), []);

  return { pending, error, done, run, clear };
}
