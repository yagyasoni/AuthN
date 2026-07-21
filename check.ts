// Run with: pnpm check
//
// Drives the REAL client (src/api.ts) against the REAL mock backend
// (src/mocks/handlers.ts) in Node. No browser, no test framework, no mocking of
// our own code — the only thing stubbed is localStorage, which Node doesn't have.
//
// If a screen ever shows an error you didn't expect, run this first. It tells you
// whether the problem is in the client, the server, or the page.

const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, value: string) => void store.set(key, value),
  removeItem: (key: string) => void store.delete(key),
};
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: true },
  configurable: true,
});

const { setupServer } = await import("msw/node");
const { handlers } = await import("./src/mocks/handlers");
const { load } = await import("./src/mocks/db");

load();
setupServer(...handlers).listen({ onUnhandledRequest: "error" });

// api.ts uses relative URLs, which Node can't resolve. Give them an origin.
const inner = globalThis.fetch;
globalThis.fetch = ((input: any, init?: any) =>
  inner(
    typeof input === "string" && input.startsWith("/") ? "http://app.test" + input : input,
    init,
  )) as any;

// Catch the mock's "email" so we can follow the links.
const out = console.log;
let link = "";
console.info = (...args: any[]) => {
  const match = String(args[0]).match(/token=([\w-]+)/);
  if (match) link = match[1];
};

const { api, restoreSession } = await import("./src/api");
const { getUser } = await import("./src/session");

let failures = 0;

function check(name: string, passed: boolean, note = "") {
  if (!passed) failures++;
  out(`  [${passed ? "PASS" : "FAIL"}] ${name.padEnd(46)} ${note}`);
}

// Run something and report the error code it produced, or "none".
async function codeOf(action: () => Promise<unknown>) {
  try {
    await action();
    return "none";
  } catch (error: any) {
    return error.code as string;
  }
}

out("SIGNUP -> VERIFY -> LOGIN");
link = "";
const created = await api.signup(
  { name: "Ada", email: "ada@halo.dev", password: "correct-horse-battery-2" },
  "key-1",
);
check("signup emits a verification link", link !== "");
const verifyToken = link;

const repeat = await api.signup(
  { name: "Ada", email: "ada@halo.dev", password: "correct-horse-battery-2" },
  "key-1",
);
check("double submit creates one account", repeat.user.id === created.user.id);

check(
  "login is blocked before verifying",
  (await codeOf(() =>
    api.login({ email: "ada@halo.dev", password: "correct-horse-battery-2" }),
  )) === "EMAIL_NOT_VERIFIED",
);
check("the link verifies the account", (await codeOf(() => api.verifyEmail({ token: verifyToken }))) === "none");
check("the link only works once", (await codeOf(() => api.verifyEmail({ token: verifyToken }))) === "BAD_LINK");
check(
  "login works after verifying",
  (await codeOf(() =>
    api.login({ email: "ada@halo.dev", password: "correct-horse-battery-2" }),
  )) === "none",
);

out("\nSESSION SURVIVES A RELOAD");
check("restoreSession() finds the session", (await restoreSession()) === true);
check("and brings back the right user", getUser()?.email === "ada@halo.dev");
check(
  "a bad link is BAD_LINK, not SESSION_EXPIRED",
  (await codeOf(() => api.verifyEmail({ token: "lnk_fake" }))) === "BAD_LINK",
);

out("\nFORGOT PASSWORD");
link = "";
await api.forgotPassword({ email: "demo@halo.dev" });
check("a known email gets a link", link !== "");
const resetToken = link;

link = "";
await api.forgotPassword({ email: "nobody@halo.dev" });
check("an unknown email gets no link, but the same 200", link === "", "no account enumeration");

check(
  "the reset link changes the password",
  (await codeOf(() => api.resetPassword({ token: resetToken, password: "brand-new-passphrase" }))) === "none",
);
check(
  "the reset link only works once",
  (await codeOf(() => api.resetPassword({ token: resetToken, password: "another-passphrase" }))) === "BAD_LINK",
);

out("\nWRONG CREDENTIALS SAY SO, UNTIL THE RATE LIMIT BITES");
const seen: string[] = [];
for (let i = 0; i < 5; i++) {
  seen.push(await codeOf(() => api.login({ email: "demo@halo.dev", password: "wrong" })));
}
check(
  "the first four say INVALID_CREDENTIALS",
  seen.slice(0, 4).every((code) => code === "INVALID_CREDENTIALS"),
  seen.slice(0, 4).join(", "),
);
check("the fifth trips the rate limit", seen[4] === "RATE_LIMITED");

let limited: any;
try {
  await api.login({ email: "demo@halo.dev", password: "brand-new-passphrase" });
} catch (error) {
  limited = error;
}
check(
  "and it carries a countdown",
  limited?.code === "RATE_LIMITED" && limited?.retryAfter > 0,
  `unlocks in ${limited?.retryAfter}s`,
);

// The bug: counting failures with no clock meant an account, once limited, stayed
// limited for ever. The button would count down, unlock, and get a 429 again.
const { db } = await import("./src/mocks/db");
const attempt = db.attempts.get("demo@halo.dev");
if (attempt) attempt.until = Date.now() - 1;

check(
  "the rate limit EXPIRES and the right password works",
  (await codeOf(() =>
    api.login({ email: "demo@halo.dev", password: "brand-new-passphrase" }),
  )) === "none",
);

out("\nCHAOS IS SCOPED TO THE ENDPOINTS IT MAKES SENSE ON");
const { setChaosForTests } = await import("./src/chaos");

setChaosForTests("weak-password");
check(
  "'server rejects password' does nothing on login",
  (await codeOf(() =>
    api.login({ email: "demo@halo.dev", password: "wrong-again" }),
  )) === "INVALID_CREDENTIALS",
  "not WEAK_PASSWORD",
);

let weak: any;
try {
  await api.signup({ name: "Bo", email: "bo@halo.dev", password: "anything-at-all" }, "key-2");
} catch (error) {
  weak = error;
}
check(
  "but it does fire on signup, on the field",
  weak?.code === "WEAK_PASSWORD" && Boolean(weak?.fieldErrors?.password),
);

setChaosForTests("rate-limit");
let forced: any;
try {
  await api.forgotPassword({ email: "demo@halo.dev" });
} catch (error) {
  forced = error;
}
check(
  "'429 rate limited' fires anywhere, with a Retry-After",
  forced?.code === "RATE_LIMITED" && forced?.retryAfter === 30,
);

setChaosForTests("off");
check(
  "turning chaos off restores normal service",
  (await codeOf(() => api.forgotPassword({ email: "demo@halo.dev" }))) === "none",
);

out(failures === 0 ? "\nAll checks passed.\n" : `\n${failures} failed.\n`);
process.exit(failures === 0 ? 0 : 1);
