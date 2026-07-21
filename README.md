# AuthN

> An open-source authentication UI built for the unhappy paths: wrong credentials, rate limits, expired links, offline, and timeouts — the failure states most auth flows ignore.

Most authentication demos handle the happy path: correct email, correct password, everything online. Real sign-in fails constantly, and how an app handles those failures is what users actually feel. AuthN is a complete, production-minded authentication UI where every error state is designed on purpose — with a clear message and a way to recover — not left to a generic "something went wrong."

It ships with a full mock backend, so it runs with **no server and no setup**.

## The unhappy paths

Every failure the UI reacts to is handled deliberately:

- **Wrong credentials** — a deliberately vague message (so the form can't be used to discover who has an account) with a path to reset.
- **Unverified email** — an account exists but isn't confirmed; offer to resend the link.
- **Email already taken** — on signup, point the user to sign in or reset instead.
- **Weak password** — a server-side breach-list rejection, shown on the password field where the fix is.
- **Rate limited** — the submit button locks and counts down, then unlocks itself. No reload needed.
- **Expired or used link** — reset and verification links expire and are single-use; ask for a fresh one.
- **Server error** — an honest "that's on us," with the request id for support.
- **Session expired** — you get bounced to sign in and land back where you were.
- **Timeout** — the request is given up on after 15 seconds; your input is preserved.
- **Offline** — a network drop is caught and explained; nothing you typed is lost.

## Features

- Sign in, sign up, forgot password, reset password, and email verification flows
- A protected dashboard with session refresh
- Toast notifications for every error and confirmation (via Halo UI's `Ping`)
- Inline field validation with recovery actions
- Rate-limit handling with a live, self-unlocking countdown
- Idempotent signup (double-clicking "Create account" still makes one account)
- Draft preservation, so a failed request never loses what you typed
- A `/states` page that showcases the UI components in every state

## Tech stack

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) for dev and build
- [React Router](https://reactrouter.com/) for routing
- [React Hook Form](https://react-hook-form.com/) for forms
- [Tailwind CSS](https://tailwindcss.com/) for styling
- [MSW](https://mswjs.io/) for the in-browser mock backend
- [Halo UI](https://www.npmjs.com/package/@ui-halo/ui) (`@ui-halo/ui`) for every UI component

## Getting started

You'll need [Node.js](https://nodejs.org/) 18 or newer.

```bash
# install dependencies
npm install

# start the dev server
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

The mock backend is on by default, so you can sign in right away:

```
Email:    demo@halo.dev
Password: correct-horse-battery
```

## Scripts

| Command              | What it does                         |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Start the dev server                 |
| `npm run build`      | Type-check and build for production  |
| `npm run preview`    | Preview the production build locally |
| `npm run type-check` | Type-check without building          |

## Using a real backend

The mock backend turns itself off the moment you point AuthN at a real API. Create a `.env.local` file:

```
VITE_API_URL=https://api.your-backend.com
```

With that set, every request goes to your server instead of the mock, and nothing else in the app changes. Leave it unset for the mock demo.

## Project structure

```
src/
├── pages/        # one file per screen (login, signup, reset, verify, dashboard…)
├── components/   # app-level pieces built on Halo UI (AuthCard, SubmitButton…)
├── hooks/        # useSubmit, useCountdown, useDraft, useSlowRequest…
├── mocks/        # the MSW mock backend and its fake database
├── errors.ts     # every failure the app can show, and the words for each
├── notify.ts     # turns an error into a toast
└── App.tsx       # routes
```

The single most important file is `errors.ts` — if the UI reacts to a failure, it's defined there. There is no stray "something went wrong" anywhere in the codebase.

## Deployment (Vercel)

AuthN deploys as a static site with no backend, because the mock runs in the browser.

1. Push this folder to a GitHub repository.
2. In [Vercel](https://vercel.com/), choose **Add New → Project** and import the repo.
3. Vercel detects Vite automatically — keep the defaults and click **Deploy**.

Two files in the repo make this work:

- `vercel.json` rewrites unknown routes to `index.html`, so refreshing `/login` or opening a `/verify-email?token=…` link doesn't 404.
- `.gitignore` keeps `node_modules`, build output, and `.env` files off GitHub.

To deploy against a real backend, add `VITE_API_URL` in the Vercel project's **Environment Variables**.

## Built with Halo UI

Every component — buttons, fields, checkboxes, the card frame, and the `Ping` toasts — comes from [`@ui-halo/ui`](https://www.npmjs.com/package/@ui-halo/ui). AuthN defines no UI primitives of its own; it's a real-world example of building a complete product on the library.

## License

[MIT](./LICENSE) — free to use, modify, and learn from.
