import { HttpResponse, delay, http, type HttpResponseResolver } from "msw";
import {
  ACCESS_TOKEN_TTL,
  BREACHED,
  RATE_LIMIT_SECONDS,
  clearFailures,
  db,
  expireAccessToken,
  findByAccessToken,
  getRefreshToken,
  issueLink,
  issueTokens,
  lockedFor,
  publicUser,
  recordFailure,
  revokeRefreshToken,
  save,
  useLink,
} from "./db";

// The backend. It runs in a service worker and answers real fetch() calls with
// real HTTP — real status codes, real headers, real delays. The React app can't
// tell the difference, which is the whole point: there is no mock-awareness
// anywhere in src/api.ts or src/pages.
//
//   demo@halo.dev        / correct-horse-battery
//   unverified@halo.dev  / correct-horse-battery

function fail(
  code: string,
  status: number,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return HttpResponse.json(
    { code, requestId: `req_${crypto.randomUUID().slice(0, 8)}`, ...extra },
    { status, headers },
  );
}

// THE CHAOS MIDDLEWARE.
//
// About forty lines, and it's the part worth porting to your own server. It
// reads one header and misbehaves. Because the misbehaviour happens here — on
// the server side of the boundary — the client's handling of it is genuine.
// Some failures only make sense on some endpoints. "The server rejected your
// password" is nonsense on a login screen — there is no password to choose there.
// Same for the session modes: you can't expire a token on a request that doesn't
// carry one.
//
// So a mode that doesn't apply to this endpoint simply does nothing, and the real
// handler runs. That way the switch can stay on while you move between screens.
const PASSWORD_ROUTES = ["/auth/signup", "/auth/reset-password"];

function withChaos(handler: HttpResponseResolver): HttpResponseResolver {
  return async (input) => {
    const mode = input.request.headers.get("x-chaos");
    const auth = input.request.headers.get("Authorization");
    const token = auth?.replace("Bearer ", "") ?? null;
    const path = new URL(input.request.url).pathname;

    switch (mode) {
      case "slow":
        await delay(4000);
        break; // then run the real handler

      case "very-slow":
        await delay(12_000);
        break;

      case "timeout":
        // Never answer. The client's 15s AbortController is what saves us.
        await delay("infinite");
        return new HttpResponse(null, { status: 408 });

      case "server-error":
        await delay(400);
        return fail("SERVER_ERROR", 500);

      case "rate-limit":
        await delay(300);
        return fail("RATE_LIMITED", 429, {}, { "Retry-After": String(RATE_LIMIT_SECONDS) });

      case "weak-password":
        // Only where there's a password to choose. On login this does nothing.
        if (!PASSWORD_ROUTES.some((route) => path.endsWith(route))) break;

        await delay(600);
        // A 422 whose error belongs on a FIELD, not at the top of the form.
        return fail("WEAK_PASSWORD", 422, {
          fieldErrors: { password: "This password appears in a known breach list." },
        });

      case "expire-token":
        // Only on a request that actually carries a token. Kill it, then let the
        // request run and 401 by itself — the client should refresh and send it
        // again, in silence.
        if (token) expireAccessToken(token);
        break;

      case "kill-session":
        // Kill the refresh token too. Now there's no way back, and the user has
        // to be told — this is the case the app must not paper over.
        if (!token) break;
        expireAccessToken(token);
        revokeRefreshToken();
        break;

      default:
        await delay(400); // a realistic amount of ordinary latency
    }

    const response = await handler(input);
    save(); // one place, so nothing added later can forget to persist
    return response;
  };
}

export const handlers = [
  http.post(
    "*/auth/login",
    withChaos(async ({ request }) => {
      const { email, password } = (await request.json()) as {
        email: string;
        password: string;
      };
      const address = email.trim().toLowerCase();

      // Already rate limited? Say how long is left — and note that lockedFor()
      // clears the limit by itself once it has run out. Counting failures with no
      // clock means an account, once limited, stays limited for ever.
      const locked = lockedFor(address);
      if (locked > 0) {
        return fail("RATE_LIMITED", 429, {}, { "Retry-After": String(locked) });
      }

      const user = db.users.find((u) => u.email === address);

      // An unknown email and a wrong password return the SAME code. Telling them
      // apart would turn this form into a way to check who has an account here.
      if (!user || user.password !== password) {
        const nowLockedFor = recordFailure(address);

        if (nowLockedFor > 0) {
          return fail("RATE_LIMITED", 429, {}, { "Retry-After": String(nowLockedFor) });
        }

        return fail("INVALID_CREDENTIALS", 401);
      }

      if (!user.emailVerified) return fail("EMAIL_NOT_VERIFIED", 403);

      clearFailures(address);

      return HttpResponse.json({
        accessToken: issueTokens(user),
        expiresIn: ACCESS_TOKEN_TTL,
        user: publicUser(user),
      });
    }),
  ),

  http.post(
    "*/auth/signup",
    withChaos(async ({ request }) => {
      // The double-click case: the same key means the same operation, so send
      // back the response we already sent instead of creating a second account.
      const key = request.headers.get("Idempotency-Key");
      if (key && db.seen.has(key)) {
        return HttpResponse.json(db.seen.get(key) as Record<string, unknown>);
      }

      const { name, email, password } = (await request.json()) as {
        name: string;
        email: string;
        password: string;
      };
      const address = email.trim().toLowerCase();

      if (db.users.some((u) => u.email === address)) {
        return fail("EMAIL_TAKEN", 409);
      }

      // The server knows things the client can't. When it says no, it says
      // which field.
      if (BREACHED.includes(password.toLowerCase())) {
        return fail("WEAK_PASSWORD", 422, {
          fieldErrors: { password: "This password appears in a known breach list." },
        });
      }

      const user = {
        id: `usr_${crypto.randomUUID().slice(0, 8)}`,
        email: address,
        name,
        emailVerified: false, // signup does not sign you in
        password,
      };
      db.users.push(user);

      // A real server emails this. We log it, so the demo is completable.
      const token = issueLink(address);
      console.info(
        `%c[mock mail] Verify link → /verify-email?token=${token}`,
        "color:#1d4ed8",
      );

      const body = { user: publicUser(user) };
      if (key) db.seen.set(key, body);

      return HttpResponse.json(body, { status: 201 });
    }),
  ),

  http.post(
    "*/auth/forgot-password",
    withChaos(async ({ request }) => {
      const { email } = (await request.json()) as { email: string };
      const address = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email === address);

      if (user) {
        const token = issueLink(address);
        console.info(
          `%c[mock mail] Reset link → /reset-password?token=${token}`,
          "color:#1d4ed8",
        );
      } else {
        // Nothing is sent, because there is nobody to send it to. The UI must
        // not reveal that — but in the demo you'd otherwise just see a success
        // screen and no link, and be unable to tell "no account" from "broken".
        console.info(
          `%c[mock mail] No account for ${address} — nothing sent. The screen says the same thing either way, on purpose.`,
          "color:#8f8e86",
        );
      }

      // Always 200, always the same body, whether or not the account exists.
      // Anything else and this becomes a free "is this person a customer?"
      // lookup for anyone who cares to ask.
      return HttpResponse.json({ ok: true });
    }),
  ),

  http.post(
    "*/auth/reset-password",
    withChaos(async ({ request }) => {
      const { token, password } = (await request.json()) as {
        token: string;
        password: string;
      };

      const email = useLink(token);
      if (!email) return fail("BAD_LINK", 410);

      if (BREACHED.includes(password.toLowerCase())) {
        return fail("WEAK_PASSWORD", 422, {
          fieldErrors: { password: "This password appears in a known breach list." },
        });
      }

      const user = db.users.find((u) => u.email === email);
      if (!user) return fail("BAD_LINK", 400);

      user.password = password;
      clearFailures(email); // a reset clears the rate limit
      revokeRefreshToken(); // and signs out every other device

      return HttpResponse.json({ ok: true });
    }),
  ),

  http.post(
    "*/auth/resend-verification",
    withChaos(async ({ request }) => {
      const { email } = (await request.json()) as { email: string };
      const address = email.trim().toLowerCase();
      const user = db.users.find((u) => u.email === address);

      if (user && !user.emailVerified) {
        const token = issueLink(address);
        console.info(
          `%c[mock mail] Verify link → /verify-email?token=${token}`,
          "color:#1d4ed8",
        );
      } else {
        console.info(
          `%c[mock mail] Nothing sent for ${address} (no account, or already verified).`,
          "color:#8f8e86",
        );
      }

      return HttpResponse.json({ ok: true }); // same answer either way
    }),
  ),

  http.post(
    "*/auth/verify-email",
    withChaos(async ({ request }) => {
      const { token } = (await request.json()) as { token: string };

      const email = useLink(token);
      if (!email) return fail("BAD_LINK", 410);

      const user = db.users.find((u) => u.email === email);
      if (!user) return fail("BAD_LINK", 400);

      user.emailVerified = true;
      return HttpResponse.json({ ok: true });
    }),
  ),

  // No chaos on refresh. If the refresh itself misbehaved, the "expire token"
  // mode would be testing the chaos rather than the app.
  http.post("*/auth/refresh", async () => {
    await delay(300);

    const refreshToken = getRefreshToken();
    const userId = refreshToken ? db.refreshTokens.get(refreshToken) : null;
    const user = userId ? db.users.find((u) => u.id === userId) : null;

    if (!user) return fail("SESSION_EXPIRED", 401);

    // Rotate. A refresh token is single-use — if one is ever replayed, it was
    // stolen.
    if (refreshToken) db.refreshTokens.delete(refreshToken);
    const accessToken = issueTokens(user);
    save();

    return HttpResponse.json({
      accessToken,
      expiresIn: ACCESS_TOKEN_TTL,
      user: publicUser(user),
    });
  }),

  http.post("*/auth/logout", async () => {
    await delay(200);
    revokeRefreshToken();
    save();
    return HttpResponse.json({ ok: true });
  }),

  // The protected route. The whole token lifecycle is visible through it.
  http.get(
    "*/me",
    withChaos(async ({ request }) => {
      const auth = request.headers.get("Authorization");
      const { user, expired } = findByAccessToken(auth?.replace("Bearer ", "") ?? null);

      // TOKEN_EXPIRED, not SESSION_EXPIRED. That distinction is the whole game:
      // one is recoverable in silence, the other is not.
      if (expired) return fail("TOKEN_EXPIRED", 401);
      if (!user) return fail("SESSION_EXPIRED", 401);

      return HttpResponse.json(publicUser(user));
    }),
  ),
];
