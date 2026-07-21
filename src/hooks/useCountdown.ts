import { useEffect, useRef, useState } from "react";

// A rate limit that disables the button forever is worse than no rate limit at
// all. The countdown has to be live, and the button has to unlock itself.
//
// `onFinish` is kept in a ref so that a caller passing an inline arrow function
// doesn't restart the timer on every render — which would leave the countdown
// stuck, never reaching zero, and the button locked forever.
export function useCountdown(seconds: number, onFinish?: () => void) {
  const [left, setLeft] = useState(seconds);
  const finish = useRef(onFinish);

  finish.current = onFinish;

  useEffect(() => {
    setLeft(seconds);
  }, [seconds]);

  useEffect(() => {
    if (left <= 0) return;

    const timer = setTimeout(() => {
      const next = left - 1;
      setLeft(next);
      if (next === 0 && finish.current) finish.current();
    }, 1000);

    return () => clearTimeout(timer);
  }, [left]);

  return left;
}
