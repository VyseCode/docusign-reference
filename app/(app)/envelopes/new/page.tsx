import Link from "next/link";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { listTemplates } from "@/lib/queries";
import { EnvelopeForm } from "@/components/EnvelopeForm";
import { ArrowLeftIcon } from "@/components/Icons";

export const metadata = { title: "New envelope" };

export default async function NewEnvelopePage() {
  const session = await getSession();
  if (!session) return null;
  await connectDB();

  const templates = await listTemplates(session.userId, {
    page: 1,
    limit: 100,
  });

  return (
    <div>
      <Link href="/envelopes" className="mb-5 inline-flex items-center gap-2 text-sm text-muted hover:text-accent">
        <ArrowLeftIcon className="h-4 w-4" /> All envelopes
      </Link>
      <h1 className="font-display text-3xl font-semibold">New envelope</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Choose a template or bring your own document, add signers, then send or
        keep it as a draft.
      </p>
      <div className="mt-8">
        <EnvelopeForm templates={templates.items} />
      </div>
    </div>
  );
}
