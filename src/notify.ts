import { ping } from "@ui-halo/ui";
import { MESSAGES, type ApiError } from "./errors";

// Every failure in the app turns into one of these toasts. Field errors are the
// exception: they already show under the input they belong to, so a toast would
// only repeat the same sentence somewhere less useful.
//
// The page passes what the recovery button should do, because "Reset password"
// means one thing on the login screen and something else on signup.
export function notifyError(error: ApiError, onAction?: () => void) {
  if (error.fieldErrors) return;

  const message = MESSAGES[error.code];

  ping.show({
    id: "error",
    title: message.title,
    description: message.body,
    duration: Infinity, // an error stays until it's dealt with
    accept:
      message.action && onAction
        ? { label: message.action, onClick: onAction }
        : undefined,
  });
}
