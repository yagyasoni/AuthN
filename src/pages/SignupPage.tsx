import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { UserPlus, MailCheck } from "lucide-react";
import { Button, Check, Field } from "@ui-halo/ui";

import { api } from "../api";
import { AuthCard } from "../components/AuthCard";
import { secondaryButton, ghostButton } from "../components/buttonStyle";
import { notifyError } from "../notify";
import { PasswordMeter } from "../components/PasswordMeter";
import { SlowNotice } from "../components/SlowNotice";
import { SubmitButton } from "../components/SubmitButton";
import { useDraft } from "../hooks/useDraft";
import { useSlowRequest } from "../hooks/useSlowRequest";
import { useSubmit } from "../hooks/useSubmit";

// EMAIL_TAKEN and WEAK_PASSWORD, plus the usual network failures.
//
// And the one nobody builds for: the double submit. The button disables itself
// while in flight, AND the request carries an idempotency key. Click "Create
// account" as fast as you like — you get one account.
//
// Note that a successful signup does NOT sign you in. It sends a verification
// email. Signing people in on signup means a typo'd address gets a working
// account it can never recover.

type SignupForm = {
  name: string;
  email: string;
  password: string;
  confirm: string;
  terms: boolean;
};

export function SignupPage() {
  const navigate = useNavigate();

  // One key for this signup. Retries of the same submit reuse it, so the server
  // can tell a retry apart from a genuinely new account.
  const idempotencyKey = useRef(crypto.randomUUID());

  // Set once the account exists, which flips this page to the "check your inbox"
  // view.
  const [createdEmail, setCreatedEmail] = useState("");

  const form = useForm<SignupForm>({
    mode: "onBlur",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirm: "",
      terms: false,
    },
  });

  const errors = form.formState.errors;
  const clearDraft = useDraft("signup", form.watch, form.reset);

  const submit = useSubmit();
  const phase = useSlowRequest(submit.pending);

  function onSubmit(values: SignupForm) {
    submit.run(
      async () => {
        const result = await api.signup(
          {
            name: values.name,
            email: values.email,
            password: values.password,
          },
          idempotencyKey.current,
        );

        clearDraft();
        setCreatedEmail(result.user.email);
      },
      (error) => {
        // The server checked a breach list the browser can't see and said no. Its
        // objection belongs ON the password field, not in a red box at the top
        // where the user has to work out which input it's about.
        if (error.fieldErrors) {
          for (const field in error.fieldErrors) {
            form.setError(field as keyof SignupForm, {
              message: error.fieldErrors[field],
            });
          }

          if (error.fieldErrors.password) form.setFocus("password");
          return;
        }

        if (error.code === "EMAIL_TAKEN") form.setFocus("email");

        notifyError(error, () =>
          navigate("/login?email=" + encodeURIComponent(form.getValues("email"))),
        );
      },
    );
  }

  // "Check your email" is the most important sentence in this flow, and in most
  // products it gets four seconds in the corner of the screen. Give it a page.
  if (createdEmail) {
    return (
      <AuthCard
        icon={<MailCheck />}
        title="Check your inbox"
        description={"We sent a confirmation link to " + createdEmail + "."}
      >
        <p className="text-[13px] leading-relaxed text-ink-soft">
          Not there? Check spam — confirmation mail is the most over-filtered
          category there is. If it's genuinely missing, we'll send another.
        </p>

        <div className="mt-4 flex gap-2">
          <Button
            className={`flex-1 ${secondaryButton}`}
            onClick={() => api.resendVerification({ email: createdEmail }).catch(() => {})}
          >
            Resend link
          </Button>

          <Button
            className={`flex-1 ${ghostButton}`}
            onClick={() => navigate("/login")}
          >
            Back to sign in
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<UserPlus />}
      title="Create an account"
      description="Takes about thirty seconds."
      footer={
        <>
          Already have one?{" "}
          <Link to="/login" className="font-medium text-ink underline underline-offset-2">
            Sign in
          </Link>
        </>
      }
    >
      <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
        <div className="flex flex-col gap-4">
          <Field
            type="name"
            label="Name"
            placeholder="Ada Lovelace"
            autoComplete="name"
            state={errors.name ? "error" : undefined}
            message={errors.name?.message}
            {...form.register("name", {
              required: "Enter your name.",
              minLength: { value: 2, message: "That's a little short." },
            })}
          />

          <Field
            type="email"
            label="Email"
            placeholder="you@company.com"
            autoComplete="email"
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
              placeholder="At least 10 characters"
              autoComplete="new-password"
              state={errors.password ? "error" : undefined}
              message={errors.password?.message || "Longer beats weirder."}
              {...form.register("password", {
                required: "Choose a password.",
                minLength: { value: 10, message: "Use at least 10 characters." },
              })}
            />

            <PasswordMeter value={form.watch("password")} />
          </div>

          <Field
            type="password"
            label="Confirm password"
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

          <div>
            <Check
              label="I accept the terms"
              {...form.register("terms", { required: "You'll need to accept the terms." })}
            />

            {errors.terms ? (
              <p className="mt-1.5 text-[13px] text-error-fg">{errors.terms.message}</p>
            ) : null}
          </div>
        </div>

        <div className="mt-6">
          <SubmitButton phase={phase} pendingLabel="Creating your account…">
            Create account
          </SubmitButton>

          <SlowNotice phase={phase} />
        </div>
      </form>
    </AuthCard>
  );
}
