import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LogIn } from "lucide-react";
import { Check, Field } from "@ui-halo/ui";

import { api } from "../api";
import { useAuth } from "../auth";
import { AuthCard } from "../components/AuthCard";
import { notifyError } from "../notify";
import { SlowNotice } from "../components/SlowNotice";
import { SubmitButton } from "../components/SubmitButton";
import { useDraft } from "../hooks/useDraft";
import { useSlowRequest } from "../hooks/useSlowRequest";
import { useSubmit } from "../hooks/useSubmit";

// Six of the ten failures can land on this one screen:
//
//   INVALID_CREDENTIALS   wrong password
//   EMAIL_NOT_VERIFIED    account exists but isn't confirmed
//   RATE_LIMITED          too many attempts, live countdown
//   SERVER_ERROR          our fault
//   TIMEOUT               nobody's fault
//   OFFLINE               their train went into a tunnel
//
// Plus SESSION_EXPIRED, which happens on another page and lands here.

type LoginForm = {
  email: string;
  password: string;
  remember: boolean;
};

export function LoginPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { signIn } = useAuth();

  // Where they were headed before they got bounced here.
  const next = params.get("next") || "/dashboard";

  const form = useForm<LoginForm>({
    // Check on blur, then on every change once a field has failed. Telling
    // someone their email is invalid when they've typed "j" is useless.
    mode: "onBlur",
    defaultValues: {
      email: params.get("email") || "",
      password: "",
      remember: false,
    },
  });

  const errors = form.formState.errors;
  const clearDraft = useDraft("login", form.watch, form.reset);

  const submit = useSubmit();
  const phase = useSlowRequest(submit.pending);

  function onSubmit(values: LoginForm) {
    submit.run(
      async () => {
        const session = await api.login({
          email: values.email,
          password: values.password,
        });

        clearDraft();
        signIn(session);
        navigate(next, { replace: true });
      },
      (error) => {
        // Put the cursor where the fix is, then say what went wrong.
        if (error.code === "INVALID_CREDENTIALS") form.setFocus("password");
        notifyError(error, recover);
      },
    );
  }

  // The recovery link. Its label comes from MESSAGES; what it DOES is this page's
  // decision, because "reset password" means something different on every screen.
  function recover() {
    const email = form.getValues("email");

    if (submit.error?.code === "EMAIL_NOT_VERIFIED") {
      api.resendVerification({ email }).catch(() => {});
      submit.clear();
      return;
    }

    navigate("/forgot-password?email=" + encodeURIComponent(email));
  }

  return (
    <AuthCard
      icon={<LogIn />}
      title="Sign in"
      description="Welcome back."
      footer={
        <>
          No account?{" "}
          <Link to="/signup" className="font-medium text-ink underline underline-offset-2">
            Create one
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-4">
          <Field
            type="email"
            label="Email"
            placeholder="you@company.com"
            autoComplete="username"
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

          <div>
            <Field
              type="password"
              label="Password"
              placeholder="Your password"
              autoComplete="current-password"
              state={errors.password ? "error" : undefined}
              message={errors.password?.message}
              {...form.register("password", { required: "Enter your password." })}
            />

            <div className="mt-2 flex items-center justify-between">
              <Check label="Keep me signed in" {...form.register("remember")} />
              <Link
                to="/forgot-password"
                className="text-[13px] text-ink-soft underline underline-offset-2 hover:text-ink"
              >
                Forgot password?
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <SubmitButton
            phase={phase}
            lockedFor={submit.error?.isLocked ? submit.error.retryAfter : 0}
            onUnlock={submit.clear}
            pendingLabel="Signing in…"
          >
            Sign in
          </SubmitButton>

          <SlowNotice phase={phase} />
        </div>
      </form>
    </AuthCard>
  );
}
