"use client";

import { ChangeAction, EventStatus } from "@/lib/types";
import {
  ArrowRightLeft,
  Ban,
  CheckCircle2,
  Lock,
  MoveRight,
  RotateCcw,
  TrendingDown,
  Users,
} from "lucide-react";

export function EventStatusBadge({ status }: { status: EventStatus }) {
  switch (status) {
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-tint px-2.5 py-0.5 text-[11px] font-semibold text-slate-lock border border-slate-lock/15">
          <Lock className="h-2.5 w-2.5" />
          Locked
        </span>
      );
    case "moved":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-tint px-2.5 py-0.5 text-[11px] font-semibold text-amber border border-amber/20">
          <MoveRight className="h-2.5 w-2.5" />
          Moved
        </span>
      );
    case "cancelled":
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-brick-tint px-2.5 py-0.5 text-[11px] font-semibold text-brick border border-brick/20">
          <Ban className="h-2.5 w-2.5" />
          Cancelled
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-tint px-2.5 py-0.5 text-[11px] font-semibold text-emerald border border-emerald/20">
          <CheckCircle2 className="h-2.5 w-2.5" />
          Scheduled
        </span>
      );
  }
}

export function ChangeActionBadge({ action }: { action: ChangeAction }) {
  const map: Record<
    ChangeAction,
    { label: string; cls: string; icon: React.ReactNode }
  > = {
    cancelled: {
      label: "Cancelled",
      cls: "bg-brick-tint text-brick border-brick/20",
      icon: <Ban className="h-2.5 w-2.5" />,
    },
    moved: {
      label: "Rescheduled",
      cls: "bg-amber-tint text-amber border-amber/20",
      icon: <MoveRight className="h-2.5 w-2.5" />,
    },
    venue_swapped: {
      label: "Room Swap",
      cls: "bg-brand-tint text-brand border-brand/20",
      icon: <ArrowRightLeft className="h-2.5 w-2.5" />,
    },
    downgraded: {
      label: "Downgraded",
      cls: "bg-amber-tint text-amber border-amber/20",
      icon: <TrendingDown className="h-2.5 w-2.5" />,
    },
    restaffed: {
      label: "Restaffed",
      cls: "bg-slate-tint text-slate-lock border-slate-lock/20",
      icon: <Users className="h-2.5 w-2.5" />,
    },
    restored: {
      label: "Restored",
      cls: "bg-emerald-tint text-emerald border-emerald/20",
      icon: <RotateCcw className="h-2.5 w-2.5" />,
    },
    locked_completed: {
      label: "Locked",
      cls: "bg-slate-tint text-slate-lock border-slate-lock/20",
      icon: <Lock className="h-2.5 w-2.5" />,
    },
    scheduled: {
      label: "Scheduled",
      cls: "bg-emerald-tint text-emerald border-emerald/20",
      icon: <CheckCircle2 className="h-2.5 w-2.5" />,
    },
    kept: {
      label: "Kept",
      cls: "bg-subtle text-ink-muted border-line",
      icon: <CheckCircle2 className="h-2.5 w-2.5" />,
    },
  };

  const item = map[action];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.cls}`}
    >
      {item.icon}
      {item.label}
    </span>
  );
}
