import type { ReactNode } from "react";
import {
  AlertIcon,
  BellIcon,
  CheckIcon,
  ClockIcon,
  PenIcon,
  SendIcon,
  ShieldIcon,
} from "@/components/Icons";
import type { EnvelopeStatus } from "@/lib/types";

const statusStyles: Record<EnvelopeStatus, string> = {
  draft: "bg-paper text-muted",
  sent: "bg-amber/10 text-amber",
  completed: "bg-accent/10 text-accent",
  voided: "bg-danger/10 text-danger",
  declined: "bg-danger/10 text-danger",
};

export function StatusBadge({ status }: { status: EnvelopeStatus }) {
  return (
    <span className={`badge ${statusStyles[status]}`}>{status}</span>
  );
}

export function AuditIconSet({ type }: { type: string }) {
  if (type === "envelope_sent" || type === "reminder_sent") {
    return <SendIcon className="h-4 w-4" />;
  }
  if (type.includes("complete") || type === "recipient_signed" || type === "hash_verified") {
    return <CheckIcon className="h-4 w-4" />;
  }
  if (type.includes("void") || type.includes("declin") || type === "hash_mismatch") {
    return <AlertIcon className="h-4 w-4" />;
  }
  if (type === "certificate_issued") return <ShieldIcon className="h-4 w-4" />;
  if (type === "recipient_reassigned") return <BellIcon className="h-4 w-4" />;
  if (type === "field_saved" || type === "recipient_viewed") {
    return <PenIcon className="h-4 w-4" />;
  }
  return <ClockIcon className="h-4 w-4" />;
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
          {eyebrow}
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="card px-5 py-14 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
