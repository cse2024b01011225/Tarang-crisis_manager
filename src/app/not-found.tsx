import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-6 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-tint text-brand">
        <CalendarDays className="h-6 w-6" />
      </div>
      <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-ink">
        Page not found
      </h1>
      <p className="mt-2 max-w-sm text-sm text-ink-muted">
        The operations view you requested doesn&apos;t exist. Head back to the
        home page or open the live festival dashboard.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-ink hover:border-brand hover:text-brand"
        >
          <ArrowLeft className="h-4 w-4" />
          Home
        </Link>
        <Link
          href="/overview"
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
        >
          Open Dashboard
        </Link>
      </div>
    </div>
  );
}
