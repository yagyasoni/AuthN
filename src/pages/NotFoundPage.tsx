import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { AuthCard } from "../components/AuthCard";

export function NotFoundPage() {
  return (
    <AuthCard
      icon={<Compass />}
      title="Nothing here"
      description="That URL doesn't exist — or it did, and doesn't any more."
      footer={
        <Link to="/login" className="font-medium text-ink underline underline-offset-2">
          Back to sign in
        </Link>
      }
    >
      <p className="text-[13px] leading-relaxed text-ink-soft">
        Even the 404 tells you what happened and where to go next. That's the whole
        idea of this repo, applied to its least glamorous page.
      </p>
    </AuthCard>
  );
}
