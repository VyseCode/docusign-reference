import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { getSession } from "@/lib/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen">
      <Navbar user={{ name: session.name, email: session.email }} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8">{children}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-muted">
        Accord · local reference implementation ·{" "}
        <Link href="/dashboard" className="text-accent hover:underline">
          back to overview
        </Link>
      </footer>
    </div>
  );
}
