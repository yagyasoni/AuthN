// The fake database.
//
// It's an object. It saves itself to localStorage so it survives a page reload —
// which it has to, because verification links arrive by email and open in a
// fresh page load. Without that, the account the link points at would be gone
// by the time the link opened.
//
// IF YOU ARE COPYING THIS FOR A REAL BACKEND, DON'T:
//   - passwords here are plain text. Hash them (argon2id or bcrypt).
//   - the refresh token is in localStorage because a service worker can't set
//     a cookie. A real one must be httpOnly + Secure + SameSite.
//
// Everything else — the status codes, the error codes, the Retry-After header,
// the token expiry — is what a real backend should do.

import type { User } from "../types";

export type Account = User & { password: string };

type Link = { email: string; expiresAt: number; used: boolean };

// A rate limit has to EXPIRE. Counting failures without a clock means that once
// an account is limited it stays limited forever — the button counts down, the
// user tries again, and gets a 429 for the rest of time.
type Attempt = { count: number; until: number };

export const db = {
  users: [] as Account[],
  /** refreshToken -> userId */
  refreshTokens: new Map<string, string>(),
  /** accessToken -> { userId, expiresAt } */
  accessTokens: new Map<string, { userId: string; expiresAt: number }>(),
  /** email -> failed logins, and when the rate limit lifts */
  attempts: new Map<string, Attempt>(),
  /** token -> link (used for both password reset and email verification) */
  links: new Map<string, Link>(),
  /** Idempotency-Key -> the response we already sent for it */
  seen: new Map<string, unknown>(),
};

export const ACCESS_TOKEN_TTL = 15 * 60; // seconds
export const RATE_LIMIT_AFTER = 5; // failed logins
export const RATE_LIMIT_SECONDS = 30;
export const LINK_TTL = 30 * 60; // seconds

const SEED: Account[] = [
  {
    id: "usr_demo",
    email: "demo@halo.dev",
    name: "Demo User",
    emailVerified: true,
    password: "correct-horse-battery",
  },
  {
    id: "usr_unverified",
    email: "unverified@halo.dev",
    name: "Unverified User",
    emailVerified: false,
    password: "correct-horse-battery",
  },
];

// Passwords the server rejects even though the client allowed them.
//
// Not a contrived case: a real backend checks a breach corpus the browser has
// no access to. The client CANNOT know these in advance, which is exactly why
// the UI has to be able to take a field error from the server and pin it to the
// right input.
export const BREACHED = [
  "password123",
  "letmein12345",
  "qwerty123456",
  "iloveyou1234",
  "welcome12345",
];

// --- persistence ---

const KEY = "halo:mock:db";
const REFRESH_KEY = "halo:mock:refresh";

export function save() {
  localStorage.setItem(
    KEY,
    JSON.stringify({
      users: db.users,
      refreshTokens: [...db.refreshTokens],
      accessTokens: [...db.accessTokens],
      attempts: [...db.attempts],
      links: [...db.links],
      seen: [...db.seen],
    }),
  );
}

export function load() {
  const raw = localStorage.getItem(KEY);

  if (!raw) {
    db.users = [...SEED];
    return;
  }

  try {
    const saved = JSON.parse(raw);
    db.users = saved.users?.length ? saved.users : [...SEED];
    db.refreshTokens = new Map(saved.refreshTokens ?? []);
    db.accessTokens = new Map(saved.accessTokens ?? []);
    db.attempts = new Map(saved.attempts ?? []);
    db.links = new Map(saved.links ?? []);
    db.seen = new Map(saved.seen ?? []);
  } catch {
    localStorage.removeItem(KEY);
    db.users = [...SEED];
  }
}

// --- tokens ---

export function issueTokens(user: Account) {
  const accessToken = `at_${crypto.randomUUID()}`;
  const refreshToken = `rt_${crypto.randomUUID()}`;

  db.accessTokens.set(accessToken, {
    userId: user.id,
    expiresAt: Date.now() + ACCESS_TOKEN_TTL * 1000,
  });
  db.refreshTokens.set(refreshToken, user.id);
  localStorage.setItem(REFRESH_KEY, refreshToken); // stands in for the cookie

  return accessToken;
}

export function getRefreshToken() {
  return localStorage.getItem(REFRESH_KEY);
}

export function revokeRefreshToken() {
  const token = getRefreshToken();
  if (token) db.refreshTokens.delete(token);
  localStorage.removeItem(REFRESH_KEY);
}

/** Used by the chaos panel to kill a token on purpose. */
export function expireAccessToken(token: string) {
  const record = db.accessTokens.get(token);
  if (record) db.accessTokens.set(token, { ...record, expiresAt: 0 });
}

// --- rate limit ---

// Seconds until the rate limit lifts, or 0 if it isn't in force.
export function lockedFor(email: string): number {
  const attempt = db.attempts.get(email);
  if (!attempt || attempt.until === 0) return 0;

  const left = attempt.until - Date.now();

  // The limit has run out. Forget the failures and let them try again.
  if (left <= 0) {
    db.attempts.delete(email);
    return 0;
  }

  return Math.ceil(left / 1000);
}

// Record a failed login. Returns the seconds locked for, or 0 if they still have
// attempts left.
export function recordFailure(email: string): number {
  const count = (db.attempts.get(email)?.count || 0) + 1;

  if (count >= RATE_LIMIT_AFTER) {
    db.attempts.set(email, {
      count,
      until: Date.now() + RATE_LIMIT_SECONDS * 1000,
    });
    return RATE_LIMIT_SECONDS;
  }

  db.attempts.set(email, { count, until: 0 });
  return 0;
}

export function clearFailures(email: string) {
  db.attempts.delete(email);
}

// --- tokens ---

export function findByAccessToken(token: string | null) {
  if (!token) return { user: null, expired: false };

  const record = db.accessTokens.get(token);
  if (!record) return { user: null, expired: false };
  if (Date.now() > record.expiresAt) return { user: null, expired: true };

  return {
    user: db.users.find((u) => u.id === record.userId) ?? null,
    expired: false,
  };
}

export function publicUser(account: Account): User {
  const { password: _, ...user } = account;
  return user;
}

// --- links (reset + verify) ---
//
// A link has to be three things: random, expiring, and single-use. Deriving it
// from the user id gives you none of those.

export function issueLink(email: string) {
  // A new link kills the old one. Otherwise "resend" quietly multiplies the
  // number of live keys to the account.
  for (const [token, link] of db.links) {
    if (link.email === email && !link.used) db.links.delete(token);
  }

  const token = `lnk_${crypto.randomUUID()}`;
  db.links.set(token, {
    email,
    expiresAt: Date.now() + LINK_TTL * 1000,
    used: false,
  });

  return token;
}

/** Returns the email, or null if the link is expired, used, or fake. */
export function useLink(token: string): string | null {
  const link = db.links.get(token);
  if (!link || link.used || Date.now() > link.expiresAt) return null;

  link.used = true;
  return link.email;
}
