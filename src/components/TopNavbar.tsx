"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays } from "lucide-react";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/overview", label: "Overview" },
  { href: "/schedule", label: "Schedule" },
  { href: "/simulator", label: "Simulator" },
  { href: "/resources", label: "Resources & Audit" },
];

export function TopNavbar() {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3 shrink-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-white shadow-sm">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <div className="text-[15px] font-bold tracking-tight text-ink">
              Tarang &apos;26
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-brand">
              Festival Crisis Manager
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 md:flex">
          {LINKS.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-5 text-sm font-medium transition ${
                  active
                    ? "text-brand"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-brand" />
                )}
              </Link>
            );
          })}
        </nav>

        <Link
          href="/overview"
          className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-hover"
        >
          Open Dashboard
        </Link>
      </div>
    </header>
  );
}
