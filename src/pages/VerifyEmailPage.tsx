import { useEffect, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MailCheck, MailX } from "lucide-react";
import { ping } from "@ui-halo/ui";

import { api } from "../api";
import { AuthCard } from "../components/AuthCard";
import { notifyError } from "../notify";
import { useSubmit } from "../hooks/useSubmit";

// The page everyone forgets, because it has no form on it.
//
// The `sent` ref matters more than it looks. In StrictMode, effects run twice in
// development — without it, this page would use up the single-use token, then
// immediately try to use it again and report "this link doesn't work any more".
// A bug that only exists in development is the worst kind to chase.

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const sent = useRef(false);

  const submit = useSubmit();
  const { run } = submit;

  useEffect(() => {
    // A link with no token can't work — say so and stop.
    if (!token) {
      ping.show({
        id: "notice",
        title: "No token in the link",
        description:
          "Some email clients cut long URLs in half. Ask for a new link from the sign-in screen.",
      });
      return;
    }

    if (sent.current) return;
    sent.current = true;

    run(
      async () => {
        await api.verifyEmail({ token });
        ping.show({
          id: "notice",
          title: "All done",
          description: "Your account is active. Nothing else to do.",
        });
      },
      (error) => notifyError(error),
    );
  }, [token, run]);

  const failed = !token || Boolean(submit.error);

  let title = "Confirming…";
  if (submit.done) title = "Email confirmed";
  if (failed) title = "We couldn't confirm that";

  return (
    <AuthCard
      icon={failed ? <MailX /> : <MailCheck />}
      title={title}
      description="Confirmation links expire, and they only work once."
      footer={
        <Link to="/login" className="font-medium text-ink underline underline-offset-2">
          Go to sign in
        </Link>
      }
    />
  );
}
