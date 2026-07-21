import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Frame } from "@ui-halo/ui";
import { useAuth } from "../auth";

export function Protected({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const location = useLocation();

  // Still checking. Don't show the login screen yet — a signed-in user would see
  // it flash past on every reload.
  if (status === "loading") {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <Frame
          className="w-full max-w-auth-card shadow-sm"
          loading
          loadingLabel="Restoring your session…"
        />
      </main>
    );
  }

  if (status === "signedOut") {
    // Remember where they were going, so signing in brings them back here.
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={"/login?next=" + next} replace />;
  }

  return <>{children}</>;
}
