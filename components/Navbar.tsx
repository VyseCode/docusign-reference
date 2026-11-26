"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Badge,
  EnvelopeIcon,
  GridIcon,
  LogoutIcon,
  SearchIcon,
  TemplateIcon,
} from "@/components/Icons";

const links = [
  { href: "/dashboard", label: "Overview", Icon: GridIcon },
  { href: "/envelopes", label: "Envelopes", Icon: EnvelopeIcon },
  { href: "/templates", label: "Templates", Icon: TemplateIcon },
];

export function Navbar({ user }: { user: { name: string; email: string } }) {
  const router = useRouter();
  const pathname = usePathname();
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-6">
        <Link href="/dashboard" className="flex shrink-0 items-center gap-2">
          <Badge />
          <span className="hidden font-display text-xl font-semibold text-ink sm:block">
            Accord
          </span>
        </Link>

        <form
          className="relative ml-2 hidden max-w-xs flex-1 md:block"
          onSubmit={(event) => {
            event.preventDefault();
            const term = query.trim();
            router.push(term ? `/envelopes?q=${encodeURIComponent(term)}` : "/envelopes");
          }}
        >
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            <SearchIcon className="h-4 w-4" />
          </span>
          <input
            aria-label="Search envelopes"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search envelopes"
            className="input py-2 pl-9 text-sm"
          />
        </form>

        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          {links.map(({ href, label, Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex flex-col items-center gap-0.5 border-b-2 px-2 py-1 text-[11px] transition-colors sm:min-w-20 sm:text-xs ${
                  active
                    ? "border-accent text-accent"
                    : "border-transparent text-muted hover:text-ink"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </Link>
            );
          })}

          <div className="relative ml-1">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-line bg-paper text-xs font-bold text-accent"
              aria-label="Account menu"
              aria-expanded={menuOpen}
            >
              {initials}
            </button>
            {menuOpen && (
              <div className="absolute right-0 top-full mt-2 w-60 overflow-hidden rounded-lg border border-line bg-surface shadow-lg">
                <div className="border-b border-line px-4 py-3">
                  <p className="truncate text-sm font-semibold text-ink">
                    {user.name}
                  </p>
                  <p className="truncate text-xs text-muted">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-muted hover:bg-paper hover:text-ink"
                >
                  <LogoutIcon className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
}
