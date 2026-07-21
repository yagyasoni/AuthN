import type { ReactNode } from "react";
import {
  Frame,
  FrameContent,
  FrameDescription,
  FrameHeader,
  FrameIcon,
  FrameTitle,
} from "@ui-halo/ui";
import { OfflineBar } from "./OfflineBar";

// The card every auth page sits in. Frame, FrameHeader and FrameIcon all come
// from the component library — this app defines no new primitives.

type Props = {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
  footer?: ReactNode;
};

export function AuthCard({ icon, title, description, children, footer }: Props) {
  return (
    <>
      <OfflineBar />

      <main id="main" className="flex min-h-dvh items-center justify-center px-4 py-12">
        <div className="w-full max-w-auth-card">
          <Frame className="shadow-sm">
            <FrameHeader>
              <FrameIcon>{icon}</FrameIcon>
              <div className="min-w-0">
                <FrameTitle className="text-base">{title}</FrameTitle>
                <FrameDescription>{description}</FrameDescription>
              </div>
            </FrameHeader>

            <FrameContent>{children}</FrameContent>
          </Frame>

          {footer ? (
            <p className="mt-5 text-center text-[13px] text-ink-soft">{footer}</p>
          ) : null}
        </div>
      </main>
    </>
  );
}
