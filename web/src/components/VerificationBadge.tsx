import {
  AlertCircle,
  BadgeCheck,
  Ban,
  CalendarClock,
  Clock,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import type { ComponentType } from "react";
import type { VerificationStatus } from "../types/spotin";

interface VerificationBadgeProps {
  status: VerificationStatus | string;
}

interface StatusStyle {
  label: string;
  className: string;
  Icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const STATUS_MAP: Record<string, StatusStyle> = {
  officially_listed: {
    label: "Officially Listed",
    className:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    Icon: ShieldCheck,
  },
  source_verified: {
    label: "Source Verified",
    className:
      "bg-violet-500/15 text-violet-700 dark:text-violet-200 border-violet-400/35",
    Icon: BadgeCheck,
  },
  community_submitted: {
    label: "Community Submitted",
    className:
      "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
    Icon: MessageSquareText,
  },
  verification_pending: {
    label: "Verification Pending",
    className:
      "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
    Icon: AlertCircle,
  },
  date_changed: {
    label: "Date Changed",
    className:
      "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/25",
    Icon: CalendarClock,
  },
  cancelled: {
    label: "Cancelled",
    className:
      "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
    Icon: Ban,
  },
  officially_confirmed: {
    label: "Officially Confirmed",
    className:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    Icon: ShieldCheck,
  },
  verified: {
    label: "Officially Confirmed",
    className:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
    Icon: ShieldCheck,
  },
  community_confirmed: {
    label: "Community Confirmed",
    className:
      "bg-purple-500/15 text-purple-700 dark:text-purple-200 border-purple-400/35",
    Icon: BadgeCheck,
  },
  community_reported: {
    label: "Community Reported",
    className:
      "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25",
    Icon: MessageSquareText,
  },
  needs_recheck: {
    label: "Needs Recheck",
    className:
      "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
    Icon: AlertCircle,
  },
  pending: {
    label: "Needs Recheck",
    className:
      "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/25",
    Icon: AlertCircle,
  },
  expired: {
    label: "Expired",
    className:
      "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25",
    Icon: Clock,
  },
};

const FALLBACK_STATUS: StatusStyle = {
  label: "Unverified",
  className:
    "bg-[var(--surface-elevated)] text-[var(--muted)] border-[var(--border)]",
  Icon: AlertCircle,
};

export function VerificationBadge({ status }: VerificationBadgeProps) {
  const normalized = status.trim().toLowerCase();
  const config = STATUS_MAP[normalized] ?? FALLBACK_STATUS;
  const { Icon } = config;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap shrink-0 ${config.className}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
      <span>{config.label}</span>
    </span>
  );
}
