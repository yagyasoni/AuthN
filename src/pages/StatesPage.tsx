import { Link } from "react-router-dom";
import { ListChecks } from "lucide-react";
import {
  Frame,
  FrameContent,
  FrameDescription,
  FrameHeader,
  FrameIcon,
  FrameTitle,
} from "@ui-halo/ui";
import { MESSAGES, type ErrorCode } from "../errors";

// Built from MESSAGES, which is the same object the app runs on. Add an eleventh
// failure and it shows up here whether you remember to update this page or not.

type Row = {
  code: ErrorCode;
  status: string;
  where: string;
  handling: string;
};

const ROWS: Row[] = [
  {
    code: "INVALID_CREDENTIALS",
    status: "401",
    where: "Login",
    handling:
      "An unknown email and a wrong password give the SAME answer. Otherwise the form tells you who has an account here. Focus returns to the password.",
  },
  {
    code: "EMAIL_NOT_VERIFIED",
    status: "403",
    where: "Login",
    handling: "A warning, not an error — the account is fine. One click to resend.",
  },
  {
    code: "EMAIL_TAKEN",
    status: "409",
    where: "Signup",
    handling: "Offers the door they were looking for: sign in, email carried across.",
  },
  {
    code: "WEAK_PASSWORD",
    status: "422",
    where: "Signup · Reset",
    handling:
      "The server checks a breach list the browser can't see. When it overrules the client, the error lands on the password field and takes focus with it.",
  },
  {
    code: "RATE_LIMITED",
    status: "429",
    where: "Login · Forgot",
    handling:
      "Honours Retry-After. The button shows a live countdown and unlocks itself at zero. No reload.",
  },
  {
    code: "BAD_LINK",
    status: "410",
    where: "Reset · Verify",
    handling:
      "Links expire and work exactly once. A second click gets 410 Gone, not a silent success.",
  },
  {
    code: "SERVER_ERROR",
    status: "500",
    where: "Everywhere",
    handling:
      "Retried twice with backoff. Takes the blame, and shows a request id worth reading out to support.",
  },
  {
    code: "SESSION_EXPIRED",
    status: "401",
    where: "Any signed-in page",
    handling:
      "Bounced to login with ?next=, and the draft restored. Sign in and you land exactly where you were.",
  },
  {
    code: "TIMEOUT",
    status: "client",
    where: "Everywhere",
    handling:
      "AbortController fires at 15 seconds. A request that will never answer stops being the user's problem.",
  },
  {
    code: "OFFLINE",
    status: "client",
    where: "Everywhere",
    handling:
      "Caught before we send, and again if fetch throws. Persistent banner, draft kept.",
  },
];

const INVISIBLE = [
  {
    title: "Double submit",
    body: "The button disables itself in flight, and the request carries an idempotency key that survives retries. Two clicks cannot create two accounts.",
  },
  {
    title: "Silent token refresh",
    body: "The access token dies mid-request. The client gets a new one and sends the request again. The user sees nothing at all — which is the point.",
  },
  {
    title: "Slow request",
    body: "Under 2.5 seconds the spinner is enough. After that we say so, and at 8 we admit it's unusual — because at 8 seconds the user is reaching for reload.",
  },
];

export function StatesPage() {
  return (
    <main id="main" className="mx-auto max-w-3xl px-4 py-12">
      <Frame className="shadow-sm">
        <FrameHeader>
          <FrameIcon>
            <ListChecks />
          </FrameIcon>

          <div className="min-w-0">
            <FrameTitle className="text-base">Ten failures, three invisible saves</FrameTitle>
            <FrameDescription>
              Every way this app can fail, what the user reads, and what the code does.
            </FrameDescription>
          </div>
        </FrameHeader>

        <FrameContent>
          <ol className="flex flex-col gap-3">
            {ROWS.map((row, index) => {
              const message = MESSAGES[row.code];

              return (
                <li key={row.code} className="rounded-lg border border-line bg-canvas p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid size-5 place-items-center rounded-md bg-primary font-mono text-[11px] font-semibold text-primary-foreground">
                      {index + 1}
                    </span>

                    <code className="font-mono text-[12px] font-semibold text-ink">
                      {row.code}
                    </code>

                    <span className="rounded-md bg-track px-1.5 py-0.5 font-mono text-[11px] text-ink-soft">
                      {row.status}
                    </span>

                    <span className="ml-auto text-[11px] text-ink-muted">{row.where}</span>
                  </div>

                  <p className="mt-2.5 text-[13px] font-medium text-ink">“{message.title}”</p>
                  <p className="mt-0.5 text-[13px] leading-snug text-ink-soft">{message.body}</p>

                  <p className="mt-2 border-t border-line pt-2 text-[12px] leading-relaxed text-ink-muted">
                    {row.handling}
                  </p>
                </li>
              );
            })}
          </ol>

          <h2 className="mt-8 text-[13px] font-semibold text-ink">
            And three things you should never notice
          </h2>

          <div className="mt-3 flex flex-col gap-3">
            {INVISIBLE.map((item) => (
              <div key={item.title} className="rounded-lg border border-line bg-canvas p-4">
                <p className="text-[13px] font-medium text-ink">{item.title}</p>
                <p className="mt-1 text-[13px] leading-snug text-ink-soft">{item.body}</p>
              </div>
            ))}
          </div>

          <p className="mt-6 border-t border-line pt-4 text-center text-[13px] text-ink-soft">
            Open the chaos panel and trigger any of them yourself.{" "}
            <Link to="/login" className="font-medium text-ink underline underline-offset-2">
              Back to sign in
            </Link>
          </p>
        </FrameContent>
      </Frame>
    </main>
  );
}
