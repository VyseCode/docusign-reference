import Link from "next/link";
import { notFound } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getCertificateByPublicId } from "@/lib/queries";
import { Badge, CheckIcon, DocumentIcon, ShieldIcon } from "@/components/Icons";

type Props = { params: Promise<{ certificateId: string }> };

export const metadata = { title: "Completion certificate" };

function HashRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-line py-3 last:border-0">
      <dt className="text-xs font-semibold uppercase tracking-wider text-muted">
        {label}
      </dt>
      <dd className="mt-1 break-all font-mono text-[11px] text-ink">{value}</dd>
    </div>
  );
}

export default async function CertificatePage({ params }: Props) {
  const { certificateId } = await params;
  await connectDB();
  const certificate = await getCertificateByPublicId(certificateId);
  if (!certificate) notFound();

  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-4xl items-center px-5">
          <Link href="/" className="flex items-center gap-2">
            <Badge />
            <span className="font-display text-xl font-semibold">Accord</span>
          </Link>
          <span className="ml-auto text-xs text-muted">Public verification</span>
        </div>
      </header>

      <div className="mx-auto max-w-4xl px-5 py-12">
        <div className="card relative overflow-hidden p-8 sm:p-10">
          <div className="absolute right-6 top-6 text-accent/15">
            <ShieldIcon className="h-24 w-24" />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-accent">
            Completion certificate
          </p>
          <h1 className="mt-3 font-display text-4xl font-semibold">
            {certificate.envelopeTitle}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {certificate.documentName} · completed{" "}
            {new Date(certificate.completedAt).toLocaleString()}
          </p>

          <div className="mt-8 flex items-center gap-3 rounded-lg border border-accent/30 bg-accent/5 px-4 py-3 text-sm text-accent">
            <CheckIcon className="h-5 w-5 shrink-0" />
            All required signers completed their fields. Hashes below bind the
            original document bytes to the signed payload.
          </div>

          <dl className="mt-8 divide-y divide-line rounded-lg border border-line px-5">
            <HashRow label="Certificate ID" value={certificate.certificateId} />
            <HashRow label="Document SHA-256" value={certificate.documentHash} />
            <HashRow label="Signed payload SHA-256" value={certificate.payloadHash} />
            <HashRow label="Combined seal SHA-256" value={certificate.combinedHash} />
          </dl>

          <div className="mt-8">
            <h2 className="font-display text-lg font-semibold">Signers</h2>
            <ul className="mt-3 divide-y divide-line">
              {certificate.signers.map((signer) => (
                <li
                  key={signer.email}
                  className="flex flex-wrap items-center justify-between gap-2 py-3"
                >
                  <span className="flex items-center gap-2 text-sm">
                    <DocumentIcon className="h-4 w-4 text-accent" />
                    <strong>{signer.name}</strong>
                    <span className="text-muted">{signer.email}</span>
                  </span>
                  <span className="text-xs text-muted">
                    {new Date(signer.signedAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-8 text-xs text-muted">
            {certificate.fieldCount} signed field value(s) are included in the
            payload hash. This page is the verification view — no signature
            material is hidden.
          </p>
        </div>
      </div>
    </main>
  );
}
