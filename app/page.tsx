import Link from "next/link";
import {
  Badge,
  CheckIcon,
  DocumentIcon,
  PenIcon,
  ShieldIcon,
} from "@/components/Icons";

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-5">
          <div className="flex items-center gap-2">
            <Badge />
            <span className="font-display text-xl font-semibold">Accord</span>
          </div>
          <nav className="ml-auto flex items-center gap-5 text-sm">
            <Link href="/login" className="text-muted hover:text-ink">
              Sign in
            </Link>
            <Link href="/register" className="btn btn-primary">
              Get started
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 lg:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent">
            Signature workspace
          </p>
          <h1 className="mt-4 font-display text-5xl font-semibold leading-[1.08] text-ink sm:text-6xl">
            Agreements,
            <br />
            settled cleanly.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-muted">
            Prepare a document once, invite signers in order, and watch every
            step land in a tamper-evident record. No chasing, no guesswork.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="btn btn-primary px-6 py-3">
              Create your workspace
            </Link>
            <Link href="/login" className="btn btn-secondary px-6 py-3">
              Use demo account
            </Link>
          </div>
          <p className="mt-6 text-xs text-muted">
            Demo: avery@northstar.example · password123
          </p>
        </div>

        <div className="card relative p-6 shadow-[0_30px_70px_-40px_rgba(22,33,31,0.5)]">
          <div className="mb-5 flex items-center justify-between border-b border-line pb-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <DocumentIcon className="h-4 w-4 text-accent" />
              Mutual Non-Disclosure Agreement
            </div>
            <span className="badge bg-amber/10 text-amber">In progress</span>
          </div>
          <div className="space-y-3 text-xs text-muted">
            <p className="leading-6">
              Each party shall protect the other party&apos;s non-public
              information and use it only to perform this agreement.
            </p>
            <div className="relative mt-4 h-28 rounded-md border border-dashed border-line bg-paper p-3">
              <div className="absolute bottom-3 left-3 w-40 border-b border-accent pb-1 font-display text-sm italic text-accent">
                Avery Stone
              </div>
              <span className="absolute bottom-3 right-3 text-[10px] text-muted">
                field 01 / signature
              </span>
            </div>
          </div>
          <div className="mt-5 flex items-center justify-between border-t border-line pt-4 text-xs">
            <span className="flex items-center gap-1.5 text-muted">
              <CheckIcon className="h-4 w-4 text-accent" /> 1 of 2 signed
            </span>
            <span className="flex items-center gap-1.5 font-mono text-[10px] text-muted">
              <ShieldIcon className="h-4 w-4 text-accent" /> sha256 verified
            </span>
          </div>
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:grid-cols-3">
          {[
            {
              Icon: PenIcon,
              title: "Fields where they belong",
              body: "Place signatures, initials, dates, text and checkboxes directly on the document.",
            },
            {
              Icon: DocumentIcon,
              title: "A record, not a receipt",
              body: "Document bytes and the signed payload are hashed, then sealed into a completion certificate.",
            },
            {
              Icon: ShieldIcon,
              title: "Every event accounted for",
              body: "Sending, viewing, signing, reminders and voids are logged with time, actor and address.",
            },
          ].map(({ Icon, title, body }) => (
            <div key={title}>
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-paper text-accent">
                <Icon className="h-5 w-5" />
              </span>
              <h2 className="mt-4 font-display text-lg font-semibold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
