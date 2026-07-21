import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ShieldCheck, ShieldAlert } from "lucide-react";
import { Button, Field, ping } from "@ui-halo/ui";

import { api } from "../api";
import { AuthCard } from "../components/AuthCard";
import { notifyError } from "../notify";
import { PasswordMeter } from "../components/PasswordMeter";
import { SlowNotice } from "../components/SlowNotice";
import { SubmitButton } from "../components/SubmitButton";
import { useSlowRequest } from "../hooks/useSlowRequest";
import { useSubmit } from "../hooks/useSubmit";

// BAD_LINK (expired or already used) and WEAK_PASSWORD.

type ResetForm = {
  password: string;
  confirm: string;
};

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token") || "";

  const form = useForm<ResetForm>({
    mode: "onBlur",
    defaultValues: { password: "", confirm: "" },
  });

  const errors = form.formState.errors;

  const submit = useSubmit();
  const phase = useSlowRequest(submit.pending);

  function onSubmit(values: ResetForm) {
    submit.run(
      async () => {
        await api.resetPassword({ token, password: values.password });
        ping.show({
          id: "notice",
          title: "Password changed",
          description:
            "We signed you out everywhere else, and cleared the rate limit if the account had one.",
        });
      },
      (error) => {
        if (error.fieldErrors?.password) {
          form.setError("password", { message: error.fieldErrors.password });
          form.setFocus("password");
        }
        notifyError(error, () => navigate("/forgot-password"));
      },
    );
  }

  // No token in the URL. Don't render a form that can't possibly work.
  if (!token) {
    return (
      <AuthCard
        icon={<ShieldAlert />}
        title="That link looks broken"
        description="There's no reset token in the URL."
      >
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Some email clients cut long links in half. The easiest fix is a fresh one.
        </p>

        <Button size="lg" className="mt-5 w-full" onClick={() => navigate("/forgot-password")}>
          Send a new link
        </Button>
      </AuthCard>
    );
  }

  if (submit.done) {
    return (
      <AuthCard
        icon={<ShieldCheck />}
        title="Password changed"
        description="You're all set."
      >
        <Button size="lg" className="mt-5 w-full" onClick={() => navigate("/login")}>
          Sign in
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<ShieldCheck />}
      title="Choose a new password"
      description="Then we'll sign you out of every other device."
      footer={
        <Link to="/login" className="font-medium text-ink underline underline-offset-2">
          Back to sign in
        </Link>
      }
    >
      <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-4">
          <div>
            <Field
              type="password"
              label="New password"
              placeholder="At least 10 characters"
              autoComplete="new-password"
              autoFocus
              state={errors.password ? "error" : undefined}
              message={errors.password?.message}
              {...form.register("password", {
                required: "Choose a password.",
                minLength: { value: 10, message: "Use at least 10 characters." },
              })}
            />

            <PasswordMeter value={form.watch("password")} />
          </div>

          <Field
            type="password"
            label="Confirm new password"
            placeholder="Type it once more"
            autoComplete="new-password"
            state={errors.confirm ? "error" : undefined}
            message={errors.confirm?.message}
            {...form.register("confirm", {
              required: "Confirm your password.",
              validate: (value) =>
                value === form.getValues("password") || "These don't match.",
            })}
          />
        </div>

        <div className="mt-6">
          <SubmitButton phase={phase} pendingLabel="Changing it…">
            Change password
          </SubmitButton>

          <SlowNotice phase={phase} />
        </div>
      </form>
    </AuthCard>
  );
}
