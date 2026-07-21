import type { FieldErrors } from "./types";

// The ten ways this app can fail.
//
// If the UI reacts to something, it is in this file. There is no
// "something went wrong" anywhere in the codebase.

export type ErrorCode =
  | "INVALID_CREDENTIALS" // 401  wrong email or password
  | "EMAIL_NOT_VERIFIED" // 403  account exists but isn't confirmed
  | "EMAIL_TAKEN" // 409  signup with an existing email
  | "WEAK_PASSWORD" // 422  server rejects a password the client allowed
  | "RATE_LIMITED" // 429  too many attempts
  | "BAD_LINK" // 410  reset or verify link is expired or used
  | "SERVER_ERROR" // 500  our fault
  | "SESSION_EXPIRED" // 401  the session is gone, sign in again
  | "TIMEOUT" //      no response in 15 seconds
  | "OFFLINE" //      no network
  | "UNKNOWN"; //     a bug. Shouldn't happen, so it's loud when it does.

// The user never sees this one. The access token died but the session is fine,
// so the client quietly gets a new token and sends the request again.
export const TOKEN_EXPIRED = "TOKEN_EXPIRED";

export class ApiError extends Error {
  code: ErrorCode;
  status: number;
  retryAfter: number; // seconds, from the Retry-After header
  fieldErrors?: FieldErrors;
  requestId?: string;

  constructor(code: ErrorCode, status: number) {
    super(code);
    this.code = code;
    this.status = status;
    this.retryAfter = 0;
  }

  // Is it worth sending the exact same request again?
  get canRetry() {
    return this.code === "SERVER_ERROR" || this.code === "TIMEOUT";
  }

  // Should the submit button stay locked until a timer runs out?
  get isLocked() {
    return this.code === "RATE_LIMITED";
  }
}

// Everything thrown in this app comes out of here as an ApiError.
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  return new ApiError("UNKNOWN", 0);
}

// What the user actually reads.
//
// Two rules: say what happened in their words, and end with what to do next.
// Never a dead end, never a raw error code.

export type Message = {
  title: string;
  body: string;
  tone: "error" | "warning" | "info";
  action?: string; // label for the recovery link. Each page decides what it does.
};

export const MESSAGES: { [code in ErrorCode]: Message } = {
  INVALID_CREDENTIALS: {
    title: "That email and password don't match",
    // Deliberately vague. If a wrong password and an unknown email gave
    // different answers, anyone could use this form to find out who has an
    // account here.
    body: "Check for typos, or reset your password if you'd rather not guess.",
    tone: "error",
    action: "Reset password",
  },
  EMAIL_NOT_VERIFIED: {
    title: "Confirm your email first",
    body: "We sent a link when you signed up. If it never arrived, we can send another.",
    tone: "warning",
    action: "Resend the link",
  },
  EMAIL_TAKEN: {
    title: "That email already has an account",
    body: "You can sign in instead, or reset the password if you've forgotten it.",
    tone: "warning",
    action: "Sign in",
  },
  WEAK_PASSWORD: {
    title: "That password is too easy to guess",
    body: "It shows up in known breach lists. A few unrelated words beats a short password with symbols in it.",
    tone: "error",
  },
  RATE_LIMITED: {
    title: "Too many tries, too fast",
    body: "We've paused sign-in for a moment. The button unlocks itself, so there's no need to reload.",
    tone: "warning",
  },
  BAD_LINK: {
    title: "This link doesn't work any more",
    body: "Links expire, and they only work once. Ask for a fresh one and we'll email it right away.",
    tone: "warning",
    action: "Send a new link",
  },
  SERVER_ERROR: {
    title: "That's on us, not you",
    body: "Something broke on our side. Nothing you typed was lost.",
    tone: "error",
    action: "Try again",
  },
  SESSION_EXPIRED: {
    title: "You were signed out",
    body: "Sessions expire for security. We saved what you typed, so sign in and you'll land right back where you were.",
    tone: "info",
  },
  TIMEOUT: {
    title: "The server stopped responding",
    body: "We waited 15 seconds and gave up. Your details are still here.",
    tone: "error",
    action: "Try again",
  },
  OFFLINE: {
    title: "You're offline",
    body: "We couldn't reach the internet. Everything you typed is safe.",
    tone: "warning",
  },
  UNKNOWN: {
    title: "Something unexpected happened",
    body: "Which is a bug, and it's been logged. Nothing you typed is lost.",
    tone: "error",
    action: "Try again",
  },
};
