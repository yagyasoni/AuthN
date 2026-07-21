import { ApiError, TOKEN_EXPIRED, toApiError, type ErrorCode } from "./errors";
import type { ErrorBody, Session, User } from "./types";
import { getChaosMode } from "./chaos";
import { clearSession, getAccessToken, saveSession } from "./session";

// The only file in the app that calls fetch().
//
// Timeouts, offline checks, retries and token refresh are the same for every
// request, so they live here once instead of in every screen.

const BASE_URL = import.meta.env.VITE_API_URL || "";
const TIMEOUT = 15000;
const MAX_RETRIES = 2;

type Options = {
  method?: "GET" | "POST";
  body?: object;
  // Skip the auth header and the refresh logic (login, signup, and so on).
  anonymous?: boolean;
  // Same key across retries of one submit, so a double-click can't double-post.
  idempotencyKey?: string;
  // A 401 here is expected, not a problem. Used by the check on page load.
  expect401?: boolean;
};

type Reply = {
  status: number;
  ok: boolean;
  retryAfter: number; // seconds
  data: unknown;
};

// Send one request and read the reply.
//
// Throws only for a timeout or a dead network. An HTTP error is a normal reply
// and comes back as ok: false.
async function send(path: string, options: Options): Promise<Reply> {
  // Give up after 15 seconds. Without this, a request that never answers just
  // spins forever and the user reloads the page.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT);

  const headers: { [name: string]: string } = {};
  if (options.body) headers["Content-Type"] = "application/json";
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;

  const token = options.anonymous ? null : getAccessToken();
  if (token) headers.Authorization = "Bearer " + token;

  // Tells the mock backend to misbehave on purpose. See chaos.tsx.
  const chaos = getChaosMode();
  if (chaos !== "off" && chaos !== "offline") headers["x-chaos"] = chaos;

  try {
    const response = await fetch(BASE_URL + path, {
      method: options.method || "GET",
      headers,
      credentials: "include", // sends the refresh cookie
      signal: controller.signal,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });

    const reply: Reply = {
      status: response.status,
      ok: response.ok,
      retryAfter: readRetryAfter(response),
      data: await response.json().catch(() => null),
    };

    logRequest(path, reply, options.expect401 === true);
    return reply;
  } catch (error) {
    // fetch() throws when the request is aborted, and when there is no network.
    // Nothing else.
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("TIMEOUT", 0);
    }
    throw new ApiError("OFFLINE", 0);
  } finally {
    clearTimeout(timer);
  }
}

// Retry-After can be seconds ("30") or an HTTP date. Handle both — a backend
// will eventually send the one you didn't handle.
function readRetryAfter(response: Response): number {
  const header = response.headers.get("Retry-After");
  if (!header) return 0;

  const seconds = Number(header);
  if (!isNaN(seconds)) return seconds;

  const ms = new Date(header).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 1000) : 0;
}

// One line per request, in development only. If a screen ever shows an error you
// didn't expect, this says exactly what the server sent.
function logRequest(path: string, reply: Reply, expected: boolean) {
  if (!import.meta.env.DEV) return;

  const body = reply.data as ErrorBody | null;

  // The check on page load asks "is anyone signed in?". For a visitor who isn't,
  // the answer is a 401 — which is the correct answer, not a failure. Logging it
  // in red on every single page load is how you teach people to ignore red.
  if (!reply.ok && expected) {
    console.info(`%c[api] ${path} -> nobody signed in (normal)`, "color:#8f8e86");
    return;
  }

  const label = reply.ok ? "ok" : body?.code || "no code";
  const colour = reply.ok ? "#1a8a4f" : "#c0362c";

  console.info(`%c[api] ${path} -> ${reply.status} ${label}`, `color:${colour}`);
}

// Only one refresh at a time.
//
// If three requests all get a 401 at once and each starts its own refresh, the
// refresh token rotates three times, two of them lose the race, and the user is
// signed out for no reason. So the first one starts a refresh and the others
// wait for the same promise.
let refreshing: Promise<boolean> | null = null;

function refresh(onBoot = false): Promise<boolean> {
  if (!refreshing) refreshing = runRefresh(onBoot);
  return refreshing;
}

async function runRefresh(onBoot: boolean): Promise<boolean> {
  try {
    const reply = await send("/auth/refresh", {
      method: "POST",
      anonymous: true,
      expect401: onBoot,
    });
    if (!reply.ok) return false;

    saveSession(reply.data as Session);
    return true;
  } catch {
    return false;
  } finally {
    refreshing = null;
  }
}

// Send a request. Refresh the token or retry when that's the right thing to do,
// and turn every failure into an ApiError with a code the UI knows.
async function request(path: string, options: Options = {}): Promise<unknown> {
  // Don't send anything if we already know we can't. Fifteen seconds of spinner
  // followed by "server error" is the wrong answer when the real problem is that
  // the user walked into a lift.
  if (!navigator.onLine || getChaosMode() === "offline") {
    throw new ApiError("OFFLINE", 0);
  }

  for (let attempt = 0; ; attempt++) {
    try {
      return await attemptOnce(path, options);
    } catch (error) {
      const apiError = toApiError(error);

      // Retry only what a retry can fix. A wrong password won't change its mind,
      // and sending it again just walks the user into the rate limiter.
      if (attempt >= MAX_RETRIES || !apiError.canRetry) throw apiError;

      await wait(400 * Math.pow(2, attempt));
    }
  }
}

async function attemptOnce(path: string, options: Options): Promise<unknown> {
  let reply = await send(path, options);
  const body = reply.data as ErrorBody | null;

  // The access token expired. The user is still allowed to be here — they just
  // need a new token. Get one, send the request again, and they notice nothing.
  if (reply.status === 401 && !options.anonymous && body?.code === TOKEN_EXPIRED) {
    const renewed = await refresh();

    if (!renewed) {
      // No way back. Now it IS the user's problem, and they get told.
      clearSession();
      throw new ApiError("SESSION_EXPIRED", 401);
    }

    reply = await send(path, options);
  }

  if (!reply.ok) throw buildError(reply);
  return reply.data;
}

const KNOWN_CODES: ErrorCode[] = [
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_VERIFIED",
  "EMAIL_TAKEN",
  "WEAK_PASSWORD",
  "RATE_LIMITED",
  "BAD_LINK",
  "SERVER_ERROR",
  "SESSION_EXPIRED",
];

function buildError(reply: Reply): ApiError {
  const body = reply.data as ErrorBody | null;

  // A code we don't recognise means the server broke its own contract. It shows
  // as UNKNOWN, which is deliberately loud.
  const code = KNOWN_CODES.find((name) => name === body?.code) || "UNKNOWN";

  const error = new ApiError(code, reply.status);
  error.retryAfter = reply.retryAfter;
  error.fieldErrors = body?.fieldErrors;
  error.requestId = body?.requestId;
  return error;
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// The whole API. Seven calls.
export const api = {
  login(body: { email: string; password: string }) {
    return request("/auth/login", { method: "POST", body, anonymous: true }) as Promise<Session>;
  },

  signup(body: { name: string; email: string; password: string }, idempotencyKey: string) {
    return request("/auth/signup", {
      method: "POST",
      body,
      anonymous: true,
      idempotencyKey,
    }) as Promise<{ user: User }>;
  },

  forgotPassword(body: { email: string }) {
    return request("/auth/forgot-password", { method: "POST", body, anonymous: true });
  },

  resetPassword(body: { token: string; password: string }) {
    return request("/auth/reset-password", { method: "POST", body, anonymous: true });
  },

  resendVerification(body: { email: string }) {
    return request("/auth/resend-verification", { method: "POST", body, anonymous: true });
  },

  verifyEmail(body: { token: string }) {
    return request("/auth/verify-email", { method: "POST", body, anonymous: true });
  },

  logout() {
    return request("/auth/logout", { method: "POST" });
  },

  me() {
    return request("/me") as Promise<User>;
  },
};

// Called once on page load.
//
// The access token lives in memory, so a reload wipes it — but the refresh
// cookie survives. So on boot we ask the server directly whether this visitor
// still has a session. Returns false for a first-time visitor, which is normal,
// not an error.
export function restoreSession(): Promise<boolean> {
  return refresh(true);
}
