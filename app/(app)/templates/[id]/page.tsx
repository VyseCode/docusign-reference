import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { getTemplateForUser, fieldToDTO } from "@/lib/queries";
import { TemplateForm } from "@/components/TemplateForm";
import { ArrowLeftIcon, ShieldIcon } from "@/components/Icons";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  return { title: `Template ${id.slice(0, 6)}` };
}

export default async function TemplateDetailPage({ params }: Props) {
  const session = await getSession();
  if (!session) return null;
  const { id } = await params;
  await connectDB();

  const template = await getTemplateForUser(id, session.userId);
  if (!template) notFound();

  return (
    <div>
      <Link href="/templates" className="mb-5 inline-flex items-center gap-2 text-sm text-muted hover:text-accent">
        <ArrowLeftIcon className="h-4 w-4" /> All templates
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold">{template.name}</h1>
          <p className="mt-2 text-sm text-muted">
            Used {template.useCount ?? 0} times · field layout is copied to each
            new envelope.
          </p>
        </div>
        <a
          href={`/api/templates/${template._id.toString()}/document`}
          className="btn btn-secondary"
          target="_blank"
          rel="noreferrer"
        >
          <ShieldIcon className="h-4 w-4" /> View source document
        </a>
      </div>
      <p className="mt-3 font-mono text-[11px] text-muted">
        sha256 {template.documentHash}
      </p>
      <div className="mt-8">
        <TemplateForm
          initial={{
            id: template._id.toString(),
            name: template.name,
            description: template.description,
            documentName: template.documentName,
            documentHash: template.documentHash,
            fields: template.fields.map(fieldToDTO),
            useCount: template.useCount ?? 0,
            fieldCount: template.fields.length,
            createdAt: template.createdAt.toISOString(),
            updatedAt: template.updatedAt.toISOString(),
          }}
        />
      </div>
    </div>
  );
}
