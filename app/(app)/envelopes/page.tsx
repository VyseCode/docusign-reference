import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { listEnvelopes } from "@/lib/queries";
import { EmptyState, PageHeading, StatusBadge } from "@/components/Ui";
import { EnvelopeIcon, PlusIcon, SearchIcon } from "@/components/Icons";

export const metadata = { title: "Envelopes" };

type Search = {
  q?: string;
  status?: string;
  sort?: string;
  page?: string;
};

const statuses = ["draft", "sent", "completed", "voided", "declined"];

export default async function EnvelopesPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const session = await getSession();
  if (!session) return null;
  const params = await searchParams;
  await connectDB();

  const page = Math.max(1, Number(params.page) || 1);
  const q = params.q?.trim() ?? "";
  const status = statuses.includes(params.status ?? "") ? params.status! : "";
  const sort = params.sort ?? "recent";
  const result = await listEnvelopes(session.userId, {
    q: q || undefined,
    status: status || undefined,
    sort,
    page,
    limit: 10,
  });

  const queryFor = (nextPage: number, nextStatus = status) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (nextStatus) search.set("status", nextStatus);
    if (sort !== "recent") search.set("sort", sort);
    search.set("page", String(nextPage));
    return `/envelopes?${search.toString()}`;
  };

  return (
    <div>
      <PageHeading
        eyebrow="Signature workflow"
        title="Envelopes"
        description="Everything you have sent, including what is open, finished or no longer valid."
        action={
          <Link href="/envelopes/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> New envelope
          </Link>
        }
      />

      <div className="mt-6 grid gap-2 sm:grid-cols-5">
        {[
          ["All", ""],
          ["Draft", "draft"],
          ["Sent", "sent"],
          ["Completed", "completed"],
          ["Closed", "voided"],
        ].map(([label, value]) => {
          const active = status === value;
          const target = queryFor(1, value);
          return (
            <Link
              key={label}
              href={target}
              className={`card px-4 py-2.5 text-center text-sm font-medium ${
                active ? "border-accent text-accent" : "text-muted hover:text-ink"
              }`}
            >
              {label}
            </Link>
          );
        })}
      </div>

      <form method="get" className="card mt-4 flex flex-wrap items-end gap-3 p-4">
        <input type="hidden" name="status" value={status} />
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="envelope-q">
            Search envelopes
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <SearchIcon className="h-4 w-4" />
            </span>
            <input
              id="envelope-q"
              name="q"
              defaultValue={q}
              className="input pl-9"
              placeholder="Title or subject"
            />
          </div>
        </div>
        <input type="hidden" name="sort" value={sort} />
        <button type="submit" className="btn btn-secondary">
          Search
        </button>
      </form>

      <div className="mt-6">
        {result.items.length === 0 ? (
          <EmptyState
            title="No envelopes here"
            description={
              q || status
                ? "Nothing matches this filter. Clear it to see the rest of your workspace."
                : "Send your first agreement and its progress will show up here."
            }
            action={
              <Link href="/envelopes/new" className="btn btn-primary">
                Create envelope
              </Link>
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="hidden grid-cols-[1.8fr_0.9fr_0.8fr_0.7fr] gap-4 border-b border-line px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted md:grid">
              <span>Envelope</span>
              <span>Progress</span>
              <span>Status</span>
              <span>Created</span>
            </div>
            <ul className="divide-y divide-line">
              {result.items.map((envelope) => (
                <li key={envelope.id}>
                  <Link
                    href={`/envelopes/${envelope.id}`}
                    className="grid gap-3 px-5 py-4 hover:bg-paper md:grid-cols-[1.8fr_0.9fr_0.8fr_0.7fr] md:items-center md:gap-4"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-paper text-accent">
                        <EnvelopeIcon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {envelope.title}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {envelope.documentName}
                        </span>
                      </span>
                    </span>
                    <span className="text-xs text-muted">
                      {envelope.signedCount} / {envelope.recipientCount} signed
                    </span>
                    <StatusBadge status={envelope.status} />
                    <span className="text-xs text-muted">
                      {new Date(envelope.createdAt).toLocaleDateString()}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {result.pages > 1 && (
        <nav className="mt-5 flex items-center justify-center gap-3 text-sm" aria-label="Envelope pages">
          {page > 1 && (
            <Link href={queryFor(page - 1)} className="btn btn-secondary px-3 py-1.5">
              Previous
            </Link>
          )}
          <span className="text-muted">
            Page {result.page} of {result.pages} · {result.total} envelopes
          </span>
          {page < result.pages && (
            <Link href={queryFor(page + 1)} className="btn btn-secondary px-3 py-1.5">
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
