import Link from "next/link";

export default function ChatEvaluationLink({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="shrink-0 px-4 pb-2 text-center">
      <Link
        href="/chat/evaluation"
        onClick={onNavigate}
        className="inline-flex min-h-9 items-center rounded px-2 py-2 text-[11px] leading-4 underline-offset-4 hover:underline focus-visible:underline"
        style={{ color: "var(--muted)" }}
      >
        Model &amp; test notes
      </Link>
    </div>
  );
}

