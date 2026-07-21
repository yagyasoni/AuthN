import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { KeyRound, Send } from "lucide-react";
import { Field, ping } from "@ui-halo/ui";

import { api } from "../api";
import { AuthCard } from "../components/AuthCard";
import { notifyError } from "../notify";
import { SlowNotice } from "../components/SlowNotice";
import { SubmitButton } from "../components/SubmitButton";
import { useSlowRequest } from "../hooks/useSlowRequest";
import { useSubmit } from "../hooks/useSubmit";

// This screen has the most interesting rule in the app: it must NOT tell you
// whether the account exists.
//
// "No account with that email" feels helpful. It's also a free lookup service —
// type in ten thousand addresses, keep the ones that come back "we sent a link",
// and now you know who has an account here.
//
// So the success screen is identical either way, and the copy is written to be
// true either way: "if that address has an account, a link is on its way."

type ForgotForm = {
  email: string;
};

export function ForgotPasswordPage() {
  const [params] = useSearchParams();

  const form = useForm<ForgotForm>({
    mode: "onBlur",
    // Arrived from a failed login? We already know the address.
    defaultValues: { email: params.get("email") || "" },
  });

  const errors = form.formState.errors;

  const submit = useSubmit();
  const phase = useSlowRequest(submit.pending);

  function onSubmit(values: ForgotForm) {
    submit.run(
      async () => {
        await api.forgotPassword({ email: values.email });
        ping.show({
          id: "notice",
          title: "Link sent",
          description: "It expires in 30 minutes, and it works exactly once.",
        });
      },
      (error) => notifyError(error),
    );
  }

  if (submit.done) {
    return (
      <AuthCard
        icon={<Send />}
        title="Check your email"
        description="If that address has an account, a reset link is on its way."
        footer={
          <Link to="/login" className="font-medium text-ink underline underline-offset-2">
            Back to sign in
          </Link>
        }
      >
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Notice we didn't say whether{" "}
          <span className="font-medium text-ink">{form.getValues("email")}</span> has an
          account. We can't — that would let anyone use this form to find out.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<KeyRound />}
      title="Reset your password"
      description="We'll email you a link. It's good for 30 minutes."
      footer={
        <>
          Remembered it?{" "}
          <Link to="/login" className="font-medium text-ink underline underline-offset-2">
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <Field
          type="email"
          label="Email"
          placeholder="you@company.com"
          autoComplete="email"
          autoFocus
          state={errors.email ? "error" : undefined}
          message={errors.email?.message}
          {...form.register("email", {
            required: "Enter your email address.",
            pattern: {
              value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
              message: "That doesn't look like an email address.",
            },
          })}
        />

        <div className="mt-6">
          <SubmitButton
            phase={phase}
            lockedFor={submit.error?.isLocked ? submit.error.retryAfter : 0}
            onUnlock={submit.clear}
            pendingLabel="Sending…"
          >
            Send reset link
          </SubmitButton>

          <SlowNotice phase={phase} />
        </div>
      </form>
    </AuthCard>
  );
}
