# Unhappy Path Auth

**Every auth starter shows you the happy path. This one shows you the other ten.**

An open-source authentication flow built on [Halo UI](../../packages/ui). Clone it, change one CSS file, point it at your backend.

The interesting part isn't the login form. It's what happens when the login form **doesn't work** — and you can trigger every one of those failures yourself, in the live demo, by flipping a switch.

```bash
git clone <this repo> && cd opensource-auth
pnpm install
pnpm dev          # http://localhost:5173
pnpm check        # drives the real client against the real mock, in Node
```

No database. No `.env`. No backend. It just runs.

Sign up with any email — the mock backend prints the verification link to the browser console instead of emailing it. Or sign in with the seeded account, `demo@halo.dev` / `correct-horse-battery`.

---

## The chaos panel

Bottom-right of every screen. Flip a switch and the server starts misbehaving — for real.

> **Break something** ⚡
> Slow server · Very slow · Never responds · Kill the network · 500 Server error · 429 Rate limited · Server rejects password · Expire access token · Kill session

These aren't fake. There is no `if (chaos)` check anywhere in `api.ts` or `pages/`. The panel sets one string. `api.ts` sends it as an `x-chaos` header. The **server** reads that header and returns a genuine 429 with a genuine `Retry-After`, or hangs for twelve seconds, or dies with a 500.

Everything the UI does in response is its real behaviour, against real HTTP. Delete `chaos.tsx` and the app is identical.

**Start here:** turn on *429 Rate limited*, try to sign in, and watch the button count itself down and unlock without a reload.

Modes are scoped to the endpoints they make sense on. "Server rejects password" does nothing on the login screen — there's no password to choose there. "Expire access token" does nothing on a request that doesn't carry one. So you can leave a switch on and move between screens without getting nonsense.

---

## The ten failures

Live version at `/states`, built from the same `MESSAGES` object the app runs on — so it can't go out of date.

| Code | HTTP | What the code does |
|---|---|---|
| `INVALID_CREDENTIALS` | 401 | An unknown email and a wrong password give the **same** answer. Otherwise the form tells you who has an account here. Focus returns to the password. |
| `EMAIL_NOT_VERIFIED` | 403 | A warning, not an error. The account is fine. One click to resend. |
| `EMAIL_TAKEN` | 409 | Offers the door they were looking for: sign in, email carried across. |
| `WEAK_PASSWORD` | 422 | The server checks a breach list the browser can't see. When it overrules the client, the error lands **on the password field**. |
| `RATE_LIMITED` | 429 | Honours `Retry-After`. Live countdown on the button; unlocks itself. |
| `BAD_LINK` | 400/410 | Links expire and work exactly once. A second click gets 410 Gone, not a silent success. |
| `SERVER_ERROR` | 500 | Retried twice with backoff. Takes the blame. Shows a request id. |
| `SESSION_EXPIRED` | 401 | Bounced to login with `?next=` **and the draft restored**. |
| `TIMEOUT` | — | `AbortController` fires at 15s. |
| `OFFLINE` | — | Caught before we send, and again if `fetch` throws. Banner, draft kept. |

### And three you should never notice

- **Double submit.** Idempotency key, stable across retries. Click "Create account" as fast as you can — you get one account.
- **Silent token refresh.** The token dies mid-request → the client gets a new one → sends the request again. You see nothing. Try it: chaos → *Expire access token* → Refresh on the dashboard.
- **Slow request.** Under 2.5s the spinner is enough. After that we say so, and at 8s we admit it's unusual — because at 8s the user is reaching for reload.

---

## Swap in your backend

```bash
echo "VITE_API_URL=https://api.yourcompany.com" > .env.local
rm -rf src/mocks
```

That's it. Nothing in `api.ts`, `pages/` or `components/` knows the mock exists.

Your server needs seven endpoints:

```
POST /auth/login              → { accessToken, expiresIn, user }
POST /auth/signup             → { user }
POST /auth/forgot-password    → { ok: true }   ← always, even for unknown emails
POST /auth/reset-password     → { ok: true }
POST /auth/refresh            → { accessToken, expiresIn, user }
POST /auth/logout             → { ok: true }
GET  /me                      → user
```

Every error returns `{ code, requestId?, fieldErrors? }`. The `code` is what the UI branches on — never the bare status, never a human-readable string. Shapes are in `types.ts`, codes in `errors.ts`.

### Keeping the chaos panel against a real server

Port the middleware. About twenty lines:

```ts
app.use((req, res, next) => {
  if (process.env.NODE_ENV === "production") return next();

  switch (req.get("x-chaos")) {
    case "slow":         return setTimeout(next, 4000);
    case "timeout":      return; // never answer; the client's abort wins
    case "server-error": return res.status(500).json({ code: "SERVER_ERROR" });
    case "rate-limit":   return res.set("Retry-After", "30")
                                   .status(429).json({ code: "RATE_LIMITED" });
    default:             return next();
  }
});
```

---

## Theming

One file: `src/styles.css`. Change `--color-primary` and the submit button, the checkbox fill and the focus rings all move together. Change `--font-sans` and the whole product changes typeface.

```css
@theme {
  --font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
  --color-primary: #1d4ed8;
  --spacing-auth-card: 26rem;
}
```

---

## How it's laid out

```
src/
├── api.ts          the only file that calls fetch()
├── errors.ts       the ten failures + the words the user reads
├── session.ts      access token in memory, not localStorage
├── auth.tsx        loading / signedIn / signedOut  (three states, not two)
├── chaos.tsx       delete this file; nothing else breaks
├── types.ts        what the API sends back
├── hooks/          useSubmit, useCountdown, useSlowRequest, useDraft
├── components/     composed from @halo-ui/ui — no new primitives
├── mocks/          delete this too, once you have a server
└── pages/          six screens + a dashboard + /states
```

**Three decisions worth defending:**

1. **`api.ts` is the only file that touches the network.** Timeouts, retries, token refresh and offline checks are the same for every request. Solve them once, and no screen has to think about them again.

2. **The access token lives in memory, not `localStorage`.** Any script on your page can read `localStorage`; none can read a module variable. The refresh token is an `httpOnly` cookie JavaScript can't touch. The cost is a `/auth/refresh` on boot. Worth it.

3. **Only 500s and timeouts are retried.** A global `retry: 3` would happily send a wrong password three times and walk the user straight into the rate limiter.

Every request logs one line to the console in development: `[api] /auth/login -> 401 INVALID_CREDENTIALS`. If a screen ever shows something you don't expect, that line tells you whether the problem is in the client, the server, or the page.

---

## Notes on the mock

The fake database **persists to `localStorage`**, because verification links arrive by email and open in a fresh page load — without persistence, the account the link points at would be gone by the time the link opened.

Use **Reset everything** in the chaos panel to wipe accounts, drafts and chaos state.

Links (verify and reset) are random, expire in 30 minutes, and work exactly once. A resend invalidates the previous one.

**Deploying?** Static hosts 404 on `/verify-email?token=…` because they look for a file called `verify-email`. `vercel.json` and `public/_redirects` are both included.

---

## Stack

React 19 · TypeScript · Vite · react-hook-form · MSW · Tailwind v4 · **[Halo UI](../../packages/ui)**

Six runtime dependencies. No state library, no data-fetching library, no validation library — `useSubmit` is thirty lines, and retries live in `api.ts` because whether a request is worth retrying depends on why it failed, not on which form sent it.

Every visible element — `Button`, `Field`, `Status`, `Check`, `Frame` — comes from the component library in this monorepo. This app adds no new primitives.

---

## Accessibility

Not a checklist item — part of what "handled" means.

- Errors get `role="alert"`. Ambient notices (offline, still working) get `role="status"`, because interrupting a screen reader mid-sentence to say "we're offline" is rude.
- Focus moves to the field that needs fixing.
- The submit button's label changes with its state, so a screen reader user gets what a sighted user gets from the spinner.
- `prefers-reduced-motion` respected. Spinners keep spinning — a frozen spinner is worse than none.
- Skip link, real labels, `noValidate` so our messages win instead of the browser's.

## License

MIT.
