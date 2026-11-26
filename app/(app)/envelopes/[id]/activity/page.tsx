import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getEnvelopeForUser, getAuditPage } from "@/lib/queries";
import { listNotifications } from "@/lib/notify";
import { AuditIconSet, StatusBadge } from "@/components/Ui";
import { ArrowLeftIcon, BellIcon } from "@/components/Icons";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
};

export const metadata = { title: "Audit trail" };

export default async function ActivityPage({ params, searchParams }: Props) {
  const session = await getSession();
  if (!session) return null;
  const { id } = await params;
  const { page: rawPage } = await searchParams;
  const page = Math.max(1, Number(rawPage) || 1);
  await connectDB();

  const envelope = await getEnvelopeForUser(id, session.userId);
  if (!envelope) notFound();

  const audit = await getAuditPage(id, page, 15);
  const notifications = await listNotifications(envelope._id);

  return (
    <div>
      <Link
        href={`/envelopes/${envelope._id.toString()}`}
        className="mb-5 inline-flex items-center gap-2 text-sm text-muted hover:text-accent"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to envelope
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-semibold">Audit trail</h1>
        <StatusBadge status={envelope.status} />
      </div>
      <p className="mt-2 text-sm text-muted">
        {envelope.title} · every event is stored with actor, address and
        timestamp.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">Events</h2>
            <p className="text-xs text-muted">{audit.total} events recorded</p>
          </div>
          {audit.items.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted">
              No audit events for this envelope yet.
            </p>
          ) : (
            <ol className="divide-y divide-line">
              {audit.items.map((event) => (
                <li key={event.id} className="flex gap-4 px-5 py-4">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-paper text-accent">
                    <AuditIconSet type={event.type} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-ink">
                        {event.detail || event.type.replaceAll("_", " ")}
                      </span>
                      <span className="badge bg-paper text-muted">
                        {event.type.replaceAll("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {new Date(event.createdAt).toLocaleString()} · {event.actor}{" "}
                      ({event.actorRole}){event.ip ? ` · ${event.ip}` : ""}
                    </p>
                    {event.userAgent && (
                      <p className="mt-0.5 truncate text-[10px] text-muted">
                        {event.userAgent}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {audit.pages > 1 && (
            <nav className="flex items-center justify-center gap-3 border-t border-line px-5 py-3 text-sm">
              {page > 1 && (
                <Link
                  href={`/envelopes/${envelope._id.toString()}/activity?page=${page - 1}`}
                  className="btn btn-secondary px-3 py-1.5"
                >
                  Newer
                </Link>
              )}
              <span className="text-muted">
                Page {audit.page} of {audit.pages}
              </span>
              {page < audit.pages && (
                <Link
                  href={`/envelopes/${envelope._id.toString()}/activity?page=${page + 1}`}
                  className="btn btn-secondary px-3 py-1.5"
                >
                  Older
                </Link>
              )}
            </nav>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line px-5 py-4">
            <BellIcon className="h-4 w-4 text-accent" />
            <h2 className="font-display text-lg font-semibold">
              Notification log
            </h2>
          </div>
          {notifications.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-muted">
              No notifications logged for this envelope.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {notifications.map((notification) => (
                <li key={String(notification._id)} className="px-5 py-3.5">
                  <p className="text-sm text-ink">
                    {notification.type}{" "}
                    <span className="text-muted">→ {notification.recipientEmail}</span>
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted">
                    {notification.subject} ·{" "}
                    {new Date(notification.sentAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
          <p className="border-t border-line px-5 py-3 text-[11px] text-muted">
            Delivery is simulated to this log by the notifier adapter.
          </p>
        </section>
      </div>
    </div>
  );
}
