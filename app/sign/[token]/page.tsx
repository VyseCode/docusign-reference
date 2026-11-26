import Link from "next/link";
import { connectDB } from "@/lib/db";
import { tokenParam } from "@/lib/schemas";
import { resolveToken, tokenStatus } from "@/lib/signing";
import { buildSigningView } from "@/lib/signing-view";
import { SigningPanel } from "@/components/SigningPanel";
import { AlertIcon, Badge, ClockIcon, ShieldIcon } from "@/components/Icons";

type Props = { params: Promise<{ token: string }> };

export const metadata = { title: "Sign document" };

function Notice({
  title,
  body,
  icon,
}: {
  title: string;
  body: string;
  icon: React.ReactNode;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card max-w-md p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-paper text-accent">
          {icon}
        </span>
        <h1 className="mt-4 font-display text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{body}</p>
        <Link href="/" className="btn btn-secondary mt-6">
          Back to Accord
        </Link>
      </div>
    </main>
  );
}

export default async function SignPage({ params }: Props) {
  const { token: rawToken } = await params;
  const parsed = tokenParam.safeParse(rawToken);
  if (!parsed.success) {
    return (
      <Notice
        title="This link is not valid"
        body="Check that you copied the whole signing link. If you still cannot open it, ask the sender to issue a new one."
        icon={<AlertIcon className="h-6 w-6" />}
      />
    );
  }

  await connectDB();
  const resolved = await resolveToken(parsed.data);
  if (!resolved) {
    return (
      <Notice
        title="This link is not valid"
        body="It may have been replaced when a recipient was reassigned. Ask the sender for a fresh link."
        icon={<AlertIcon className="h-6 w-6" />}
      />
    );
  }

  const state = tokenStatus(resolved);
  if (state === "expired") {
    return (
      <Notice
        title="This signing link has expired"
        body="Links are valid for seven days. Contact the sender to have a new link issued."
        icon={<ClockIcon className="h-6 w-6" />}
      />
    );
  }
  if (state === "closed") {
    return (
      <Notice
        title="No longer open for signing"
        body="This envelope was completed, voided or declined and cannot accept further signatures."
        icon={<ShieldIcon className="h-6 w-6" />}
      />
    );
  }

  const view = await buildSigningView(resolved, parsed.data);

  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center px-4">
          <div className="flex items-center gap-2">
            <Badge />
            <span className="font-display text-xl font-semibold">Accord</span>
          </div>
          <span className="ml-auto hidden text-xs text-muted sm:block">
            Private signing link · expires{" "}
            {view.expiresAt ? new Date(view.expiresAt).toLocaleDateString() : "soon"}
          </span>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Signature requested
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold">
            {view.subject}
          </h1>
        </div>
        <SigningPanel
          view={view}
          token={parsed.data}
          readOnly={state === "responded"}
        />
      </div>
    </main>
  );
}
