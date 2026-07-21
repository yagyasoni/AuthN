import type { Session, User } from "./types";

// Where the access token lives: in a variable, not in localStorage.
//
// Any script that ends up on your page can read localStorage. None of them
// can read a module variable. The cost is that a page reload wipes it, so the
// app calls /auth/refresh on boot to get a new one (see restoreSession).
//
// The refresh token isn't here at all — it's an httpOnly cookie, which
// JavaScript can't touch.

let accessToken: string | null = null;
let user: User | null = null;

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((fn) => fn());
}

export function getAccessToken() {
  return accessToken;
}

export function getUser() {
  return user;
}

export function saveSession(session: Session) {
  accessToken = session.accessToken;
  user = session.user;
  notify();
}

export function clearSession() {
  accessToken = null;
  user = null;
  notify();
}

/** Lets AuthProvider re-render when the session changes from inside api.ts. */
export function onSessionChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
