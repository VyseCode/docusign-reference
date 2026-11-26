import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getEnvelopeDetail } from "@/lib/queries";
import { EnvelopeActions } from "@/components/EnvelopeActions";
import { StatusBadge } from "@/components/Ui";
import {
  ArrowLeftIcon,
  CheckIcon,
  ClockIcon,
  DocumentIcon,
  PenIcon,
  ShieldIcon,
} from "@/components/Icons";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return { title: `Envelope ${id.slice(0, 6)}` };
}

export default async function EnvelopeDetailPage({ params }: Props) {
  const session = await getSession();
  if (!session) return null;
  const { id } = await params;
  await connectDB();

  const envelope = await getEnvelopeDetail(id, session.userId);
  if (!envelope) notFound();

  return (
    <div>
      <Link href="/envelopes" className="mb-5 inline-flex items-center gap-2 text-sm text-muted hover:text-accent">
        <ArrowLeftIcon className="h-4 w-4" /> All envelopes
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="font-display text-3xl font-semibold">{envelope.title}</h1>
            <StatusBadge status={envelope.status} />
          </div>
          <p className="mt-2 max-w-2xl text-sm text-muted">{envelope.subject}</p>
          {envelope.message && (
            <p className="mt-1 max-w-2xl text-xs text-muted italic">
              “{envelope.message}”
            </p>
          )}
        </div>
        <a
          href={`/api/envelopes/${envelope.id}/document`}
          target="_blank"
          rel="noreferrer"
          className="btn btn-secondary"
        >
          <DocumentIcon className="h-4 w-4" /> Open document
        </a>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <EnvelopeActions envelope={envelope} />

          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-lg font-semibold">Recipients</h2>
              <span className="text-xs text-muted">
                {envelope.signedCount} of {envelope.recipientCount} signed
              </span>
            </div>
            <ul className="divide-y divide-line">
              {envelope.recipients.map((recipient) => (
                <li key={recipient.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-paper text-xs font-bold text-accent">
                      {recipient.signingOrder}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">
                        {recipient.name}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {recipient.email}
                      </span>
                    </span>
                    <span
                      className={`badge ${
                        recipient.status === "completed"
                          ? "bg-accent/10 text-accent"
                          : recipient.status === "declined"
                            ? "bg-danger/10 text-danger"
                            : "bg-paper text-muted"
                      }`}
                    >
                      {recipient.status}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 pl-11 text-[11px] text-muted">
                    <span>Expires: {recipient.tokenExpiresAt ? new Date(recipient.tokenExpiresAt).toLocaleString() : "not issued"}</span>
                    {recipient.signedAt && (
                      <span>Signed: {new Date(recipient.signedAt).toLocaleString()}</span>
                    )}
                    {recipient.lastViewedAt && (
                      <span>Viewed: {new Date(recipient.lastViewedAt).toLocaleString()}</span>
                    )}
                    {recipient.reassignedFrom && (
                      <span>Previously: {recipient.reassignedFrom}</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Fields on this document</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase tracking-wider text-muted">
                  <tr>
                    <th className="py-2">Field</th>
                    <th className="py-2">Type</th>
                    <th className="py-2">Page</th>
                    <th className="py-2">Position</th>
                    <th className="py-2">Required</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {envelope.fields.map((field) => (
                    <tr key={field.key}>
                      <td className="py-2 font-medium">{field.label || field.key}</td>
                      <td className="py-2 text-muted">{field.type}</td>
                      <td className="py-2 text-muted">{field.page}</td>
                      <td className="py-2 font-mono text-[11px] text-muted">
                        x {field.x}% · y {field.y}%
                      </td>
                      <td className="py-2">
                        {field.required ? (
                          <CheckIcon className="h-4 w-4 text-accent" />
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Integrity record</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div>
                <dt className="text-xs text-muted">Document SHA-256</dt>
                <dd className="break-all font-mono text-[11px] text-ink">
                  {envelope.documentHash}
                </dd>
              </div>
              <div className="flex items-center gap-2 text-xs text-accent">
                <ShieldIcon className="h-4 w-4" /> Hash verified before each signature
              </div>
              <div>
                <dt className="text-xs text-muted">Created</dt>
                <dd className="text-sm">
                  {new Date(envelope.createdAt).toLocaleString()}
                </dd>
              </div>
              {envelope.completedAt && (
                <div>
                  <dt className="text-xs text-muted">Completed</dt>
                  <dd className="text-sm">
                    {new Date(envelope.completedAt).toLocaleString()}
                  </dd>
                </div>
              )}
              {envelope.voidedAt && (
                <div>
                  <dt className="text-xs text-muted">Void reason</dt>
                  <dd className="text-sm">{envelope.voidReason}</dd>
                </div>
              )}
            </dl>
            {envelope.certificateId && (
              <Link
                href={`/c/${envelope.certificateId}`}
                className="btn btn-secondary mt-5 w-full"
              >
                <ShieldIcon className="h-4 w-4" /> View completion certificate
              </Link>
            )}
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Activity</h2>
            <p className="mt-2 text-xs text-muted">
              {envelope.auditCount} audit event(s) ·{" "}
              {envelope.notificationCount} notification(s) logged
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              <li className="flex gap-2 text-muted">
                <ClockIcon className="h-4 w-4 shrink-0" /> Full history is kept in
                the audit log with actor, address and timestamp.
              </li>
              <li className="flex gap-2 text-muted">
                <PenIcon className="h-4 w-4 shrink-0" /> Signing links are private
                to each recipient and expire after seven days.
              </li>
            </ul>
            <Link
              href={`/envelopes/${envelope.id}/activity`}
              className="btn btn-secondary mt-5 w-full"
            >
              Open audit trail
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
