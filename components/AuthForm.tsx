"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertIcon, Badge, CheckIcon } from "@/components/Icons";

type AuthFormProps = { mode: "login" | "register" };

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const payload =
      mode === "register"
        ? {
            name: String(form.get("name") ?? ""),
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
          }
        : {
            email: String(form.get("email") ?? ""),
            password: String(form.get("password") ?? ""),
          };

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Something went wrong");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const isRegister = mode === "register";

  return (
    <main className="flex min-h-screen flex-col">
      <header className="flex items-center gap-3 border-b border-line bg-surface px-6 py-4">
        <Badge />
        <span className="font-display text-xl font-semibold">Accord</span>
        <span className="ml-auto hidden text-xs text-muted sm:block">
          Agreements, settled.
        </span>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-accent">
            {isRegister ? "Create your workspace" : "Welcome back"}
          </p>
          <h1 className="font-display text-4xl font-semibold text-ink">
            {isRegister ? "Start sending agreements" : "Sign in to Accord"}
          </h1>
          <p className="mt-3 text-sm text-muted">
            {isRegister
              ? "Prepare documents, invite signers and keep a complete audit record."
              : "Your envelopes, templates and signing activity are waiting."}
          </p>

          <form
            onSubmit={submit}
            className="card mt-8 space-y-5 p-6 shadow-[0_12px_40px_-24px_rgba(22,33,31,0.35)]"
          >
            {isRegister && (
              <div>
                <label className="label" htmlFor="name">
                  Full name
                </label>
                <input
                  id="name"
                  name="name"
                  required
                  minLength={2}
                  autoComplete="name"
                  className="input"
                  placeholder="Avery Stone"
                />
              </div>
            )}

            <div>
              <label className="label" htmlFor="email">
                Work email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                autoComplete="email"
                className="input"
                placeholder="you@company.com"
              />
            </div>

            <div>
              <label className="label" htmlFor="password">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={isRegister ? 8 : 1}
                autoComplete={isRegister ? "new-password" : "current-password"}
                className="input"
                placeholder={isRegister ? "At least 8 characters" : "Your password"}
              />
            </div>

            {error && (
              <p
                role="alert"
                className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger"
              >
                <AlertIcon className="h-4 w-4 shrink-0" />
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full disabled:opacity-60"
            >
              {loading
                ? "Please wait…"
                : isRegister
                  ? "Create account"
                  : "Sign in"}
              {!loading && <CheckIcon className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {isRegister ? "Already have an account? " : "New to Accord? "}
            <Link
              href={isRegister ? "/login" : "/register"}
              className="font-semibold text-accent hover:underline"
            >
              {isRegister ? "Sign in" : "Create an account"}
            </Link>
          </p>

          {!isRegister && (
            <div className="mt-6 rounded-lg border border-line bg-surface/60 px-4 py-3 text-center text-xs text-muted">
              Demo account:{" "}
              <strong className="text-ink">avery@northstar.example</strong> /{" "}
              <strong className="text-ink">password123</strong>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
