import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getStats } from "@/lib/queries";
import { AuditIconSet, StatusBadge } from "@/components/Ui";
import { AlertIcon, ArrowLeftIcon, EnvelopeIcon, PenIcon, ShieldIcon } from "@/components/Icons";

export const metadata = { title: "Overview" };

function StatCard({
  label,
  value,
  note,
  icon,
}: {
  label: string;
  value: string | number;
  note: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">
          {label}
        </span>
        <span className="text-accent">{icon}</span>
      </div>
      <p className="mt-3 font-display text-3xl font-semibold text-ink">{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) return null;
  await connectDB();
  const stats = await getStats(session.userId);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Workspace overview
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold">
            Good to see you, {session.name.split(" ")[0]}.
          </h1>
          <p className="mt-2 text-sm text-muted">
            A clear view of what is waiting on a signature and what is already
            settled.
          </p>
        </div>
        <Link href="/envelopes/new" className="btn btn-primary">
          New envelope
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="All envelopes"
          value={stats.total}
          note={`${stats.signedCount} signature fields captured`}
          icon={<EnvelopeIcon />}
        />
        <StatCard
          label="Awaiting signatures"
          value={stats.sent}
          note="Sent and still open"
          icon={<PenIcon />}
        />
        <StatCard
          label="Completed"
          value={stats.completed}
          note={`${stats.completionRate}% completion rate`}
          icon={<ShieldIcon />}
        />
        <StatCard
          label="Need attention"
          value={stats.voided + stats.declined}
          note="Voided or declined"
          icon={<AlertIcon />}
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">Recent envelopes</h2>
            <Link
              href="/envelopes"
              className="flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              View all <ArrowLeftIcon className="h-3.5 w-3.5 rotate-180" />
            </Link>
          </div>
          {stats.recent.length === 0 ? (
            <div className="px-5 py-14 text-center">
              <p className="font-display text-lg">Nothing on the table yet.</p>
              <p className="mt-1 text-sm text-muted">
                Create an envelope or copy a template to send your first
                agreement.
              </p>
              <Link href="/envelopes/new" className="btn btn-primary mt-5">
                Create envelope
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {stats.recent.map((envelope) => (
                <li key={envelope.id}>
                  <Link
                    href={`/envelopes/${envelope.id}`}
                    className="flex items-center gap-4 px-5 py-3.5 hover:bg-paper"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-paper text-accent">
                      <EnvelopeIcon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-ink">
                        {envelope.title}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {envelope.recipientCount} recipient(s) ·{" "}
                        {new Date(envelope.createdAt).toLocaleDateString()}
                      </span>
                    </span>
                    <StatusBadge status={envelope.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-4">
            <h2 className="font-display text-lg font-semibold">Latest activity</h2>
          </div>
          {stats.activity.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted">
              System events will appear here.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {stats.activity.map((event) => (
                <li key={event.id} className="flex gap-3 px-5 py-3.5">
                  <span className="mt-0.5 shrink-0 text-accent">
                    <AuditIconSet type={event.type} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm text-ink">{event.detail}</span>
                    <span className="block text-xs text-muted">
                      {event.actor} ·{" "}
                      {new Date(event.createdAt).toLocaleString()}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
