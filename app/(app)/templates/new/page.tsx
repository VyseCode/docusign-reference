import Link from "next/link";
import { TemplateForm } from "@/components/TemplateForm";
import { ArrowLeftIcon } from "@/components/Icons";

export const metadata = { title: "New template" };

export default function NewTemplatePage() {
  return (
    <div>
      <Link href="/templates" className="mb-5 inline-flex items-center gap-2 text-sm text-muted hover:text-accent">
        <ArrowLeftIcon className="h-4 w-4" /> All templates
      </Link>
      <h1 className="font-display text-3xl font-semibold">New template</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Upload a document, place the fields where signers should interact, and
        save it for repeated use.
      </p>
      <div className="mt-8">
        <TemplateForm />
      </div>
    </div>
  );
}
