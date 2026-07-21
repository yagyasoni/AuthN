import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LayoutDashboard, RefreshCw, LogOut } from "lucide-react";
import {
  Button,
  Frame,
  FrameContent,
  FrameDescription,
  FrameHeader,
  FrameIcon,
  FrameTitle,
} from "@ui-halo/ui";

import { api } from "../api";
import { useAuth } from "../auth";
import { secondaryButton, ghostButton } from "../components/buttonStyle";
import { notifyError } from "../notify";
import { OfflineBar } from "../components/OfflineBar";
import { useSubmit } from "../hooks/useSubmit";
import type { User } from "../types";

// There's nothing on this page. That's fine — it isn't the product, it's the
// proof. It exists so the two session failures have somewhere to happen.

export function DashboardPage() {
  const { user, signOut } = useAuth();
  const [me, setMe] = useState<User | null>(user);

  const load = useSubmit();
  const { run } = load;

  // `run` is stable (useSubmit wraps it in useCallback), so this fires once on
  // mount. If it weren't, run() would set state, the state would re-render, the
  // re-render would make a new run(), and the effect would fire again. Forever.
  const refresh = useCallback(() => {
    run(
      async () => {
        setMe(await api.me());
      },
      (error) => notifyError(error, refresh),
    );
  }, [run]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <>
      <OfflineBar />

      <main id="main" className="mx-auto flex min-h-dvh max-w-2xl items-center px-4 py-12">
        <Frame className="w-full shadow-sm">
          <FrameHeader>
            <FrameIcon>
              <LayoutDashboard />
            </FrameIcon>

            <div className="min-w-0">
              <FrameTitle className="text-base">Signed in as {me?.name}</FrameTitle>
              <FrameDescription>{me?.email}</FrameDescription>
            </div>
          </FrameHeader>

          <FrameContent>
            <div className="rounded-lg border border-line bg-canvas p-4">
              <p className="text-[13px] font-semibold text-ink">
                This page exists to be broken.
              </p>

              <ol className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-ink-soft">
                <li>
                  <span className="font-medium text-ink">1.</span> Chaos panel →{" "}
                  <span className="font-medium text-ink">Expire access token</span>, then
                  press Refresh. Watch carefully: <em>nothing should happen.</em> The token
                  died, the client quietly got a new one and sent your request again.
                </li>
                <li>
                  <span className="font-medium text-ink">2.</span> Now{" "}
                  <span className="font-medium text-ink">Kill session</span> and press
                  Refresh. There's no way back this time, so we say so — and we bring you
                  straight back here afterwards.
                </li>
              </ol>
            </div>

            <div className="mt-4 flex gap-2">
              <Button
                className={`flex-1 ${secondaryButton}`}
                icon={<RefreshCw />}
                loading={load.pending}
                onClick={refresh}
              >
                Refresh session
              </Button>

              <Button className={ghostButton} icon={<LogOut />} onClick={signOut}>
                Sign out
              </Button>
            </div>

            <p className="mt-4 border-t border-line pt-3 text-[12px] text-ink-muted">
              <Link to="/states" className="underline underline-offset-2">
                See all ten failures
              </Link>
            </p>
          </FrameContent>
        </Frame>
      </main>
    </>
  );
}
