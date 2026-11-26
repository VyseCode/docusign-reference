import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { listTemplates } from "@/lib/queries";
import { PageHeading, EmptyState } from "@/components/Ui";
import { DocumentIcon, PlusIcon, SearchIcon, TemplateIcon } from "@/components/Icons";

export const metadata = { title: "Templates" };

type Search = { q?: string; sort?: string; page?: string };

export default async function TemplatesPage({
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
  const sort = params.sort ?? "recent";
  const result = await listTemplates(session.userId, {
    q: q || undefined,
    sort,
    page,
    limit: 10,
  });

  const queryFor = (nextPage: number) => {
    const search = new URLSearchParams();
    if (q) search.set("q", q);
    if (sort !== "recent") search.set("sort", sort);
    search.set("page", String(nextPage));
    return `/templates?${search.toString()}`;
  };

  return (
    <div>
      <PageHeading
        eyebrow="Reusable documents"
        title="Templates"
        description="Keep a signed-ready copy of every agreement you send often. Fields carry over to each new envelope."
        action={
          <Link href="/templates/new" className="btn btn-primary">
            <PlusIcon className="h-4 w-4" /> New template
          </Link>
        }
      />

      <form method="get" className="card mt-8 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="template-q">
            Search templates
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
              <SearchIcon className="h-4 w-4" />
            </span>
            <input
              id="template-q"
              name="q"
              defaultValue={q}
              className="input pl-9"
              placeholder="e.g. NDA, services, lease"
            />
          </div>
        </div>
        <div className="w-40">
          <label className="label" htmlFor="template-sort">
            Sort
          </label>
          <select
            id="template-sort"
            name="sort"
            defaultValue={sort}
            className="input"
          >
            <option value="recent">Newest first</option>
            <option value="name">Name A–Z</option>
            <option value="used">Most used</option>
          </select>
        </div>
        <button type="submit" className="btn btn-secondary">
          Apply
        </button>
      </form>

      <div className="mt-6">
        {result.items.length === 0 ? (
          <EmptyState
            title={q ? "No templates match that search" : "No templates yet"}
            description={
              q
                ? "Try a different term, or build a new template for this agreement."
                : "Add a document and place your fields once, then reuse it for every send."
            }
            action={
              <Link href="/templates/new" className="btn btn-primary">
                New template
              </Link>
            }
          />
        ) : (
          <div className="card overflow-hidden">
            <div className="hidden grid-cols-[1.6fr_0.8fr_0.6fr_0.7fr] gap-4 border-b border-line px-5 py-3 text-xs font-semibold uppercase tracking-wider text-muted md:grid">
              <span>Template</span>
              <span>Document</span>
              <span>Fields</span>
              <span>Uses</span>
            </div>
            <ul className="divide-y divide-line">
              {result.items.map((template) => (
                <li key={template.id}>
                  <Link
                    href={`/templates/${template.id}`}
                    className="grid gap-3 px-5 py-4 hover:bg-paper md:grid-cols-[1.6fr_0.8fr_0.6fr_0.7fr] md:items-center md:gap-4"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-paper text-accent">
                        <TemplateIcon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">
                          {template.name}
                        </span>
                        <span className="block truncate text-xs text-muted">
                          {template.description || "No description"}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 truncate text-xs text-muted">
                      <DocumentIcon className="h-4 w-4 shrink-0" />
                      {template.documentName}
                    </span>
                    <span className="text-xs text-muted">
                      {template.fieldCount} fields
                    </span>
                    <span className="text-xs text-muted">
                      {template.useCount} uses ·{" "}
                      {new Date(template.createdAt).toLocaleDateString()}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {result.pages > 1 && (
        <nav className="mt-5 flex items-center justify-center gap-3 text-sm" aria-label="Template pages">
          {page > 1 && (
            <Link href={queryFor(page - 1)} className="btn btn-secondary px-3 py-1.5">
              Previous
            </Link>
          )}
          <span className="text-muted">
            Page {result.page} of {result.pages} · {result.total} templates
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
