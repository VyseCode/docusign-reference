"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertIcon, CheckIcon, SendIcon, ShieldIcon } from "@/components/Icons";
import { CopyButton } from "@/components/CopyButton";
import type { EnvelopeDetailDTO } from "@/lib/types";

type Link = { email: string; url: string };

export function EnvelopeActions({ envelope }: { envelope: EnvelopeDetailDTO }) {
  const router = useRouter();
  const [mode, setMode] = useState<"" | "void" | "reassign">("");
  const [reason, setReason] = useState("");
  const [recipientId, setRecipientId] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [links, setLinks] = useState<Link[]>([]);

  async function post(path: string, body: object, key: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await response.json()) as {
        error?: string;
        signingLinks?: Link[];
        signingLink?: string;
        reminded?: number;
        newlyLogged?: number;
        status?: string;
        hadSignature?: boolean;
      };
      if (!response.ok) {
        setError(data.error ?? "That action could not be completed.");
        return null;
      }
      if (data.signingLinks) setLinks(data.signingLinks);
      return data;
    } catch {
      setError("Unable to reach the server. Please try again.");
      return null;
    } finally {
      setBusy("");
    }
  }

  async function send() {
    const data = await post(`/api/envelopes/${envelope.id}/send`, {}, "send");
    if (data) {
      setNotice("Envelope sent. Share the links below with each signer.");
      router.refresh();
    }
  }

  async function remind() {
    const data = await post(`/api/envelopes/${envelope.id}/remind`, {}, "remind");
    if (data) {
      setNotice(
        data.newlyLogged
          ? `Reminder logged for ${data.reminded} recipient(s).`
          : "A reminder was already logged today.",
      );
      router.refresh();
    }
  }

  async function voidEnvelope() {
    const data = await post(`/api/envelopes/${envelope.id}/void`, { reason }, "void");
    if (data) {
      setNotice(
        data.hadSignature
          ? "Envelope voided after a partial signature; the event was recorded."
          : "Envelope voided.",
      );
      setMode("");
      setReason("");
      router.refresh();
    }
  }

  async function reassign() {
    const data = await post(`/api/envelopes/${envelope.id}/reassign`, {
      recipientId,
      email: newEmail,
      name: newName,
    }, "reassign");
    if (data) {
      setNotice("Recipient reassigned. The previous link is now invalid.");
      setMode("");
      setNewEmail("");
      setNewName("");
      router.refresh();
    }
  }

  if (envelope.status === "completed") {
    return (
      <section className="card border-accent/30 bg-accent/5 p-5">
        <p className="flex items-center gap-2 font-display text-lg font-semibold text-accent">
          <ShieldIcon className="h-5 w-5" /> Completed and sealed
        </p>
        <p className="mt-2 text-sm text-muted">
          All signers have completed their fields. The certificate records the
          document hash and the signed payload.
        </p>
      </section>
    );
  }

  if (envelope.status === "voided" || envelope.status === "declined") {
    return (
      <section className="card p-5">
        <p className="font-display text-lg font-semibold">This envelope is closed</p>
        <p className="mt-1 text-sm text-muted">
          No further signatures can be collected. Review the audit trail for the
          full history.
        </p>
      </section>
    );
  }

  return (
    <section className="card p-5">
      <h2 className="font-display text-lg font-semibold">
        {envelope.status === "draft" ? "Ready to send?" : "Manage this envelope"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {envelope.status === "draft"
          ? "Issuing a private signing link for each recipient."
          : "Reminders are logged once per recipient per day."}
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {envelope.status === "draft" && (
          <button
            type="button"
            onClick={send}
            disabled={busy === "send"}
            className="btn btn-primary"
          >
            <SendIcon className="h-4 w-4" /> Send for signature
          </button>
        )}
        {envelope.status === "sent" && (
          <>
            <button
              type="button"
              onClick={remind}
              disabled={busy === "remind"}
              className="btn btn-secondary"
            >
              Send reminder
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === "void" ? "" : "void")}
              className="btn btn-secondary text-danger"
            >
              Void envelope
            </button>
            <button
              type="button"
              onClick={() => setMode(mode === "reassign" ? "" : "reassign")}
              className="btn btn-secondary"
            >
              Reassign recipient
            </button>
          </>
        )}
      </div>

      {mode === "void" && (
        <div className="mt-4 rounded-lg border border-line bg-paper p-4">
          <label className="label" htmlFor="void-reason">
            Reason for voiding
          </label>
          <input
            id="void-reason"
            className="input"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Commercial terms changed"
          />
          <button
            type="button"
            onClick={voidEnvelope}
            disabled={busy === "void" || reason.trim().length < 3}
            className="btn btn-primary mt-3"
          >
            Confirm void
          </button>
        </div>
      )}

      {mode === "reassign" && (
        <div className="mt-4 space-y-3 rounded-lg border border-line bg-paper p-4">
          <div>
            <label className="label" htmlFor="reassign-recipient">
              Recipient to replace
            </label>
            <select
              id="reassign-recipient"
              className="input"
              value={recipientId}
              onChange={(event) => setRecipientId(event.target.value)}
            >
              <option value="">Choose a recipient</option>
              {envelope.recipients
                .filter((item) => item.status === "pending" || item.status === "viewed")
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} — {item.email}
                  </option>
                ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="reassign-email">
                New email
              </label>
              <input
                id="reassign-email"
                type="email"
                className="input"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
              />
            </div>
            <div>
              <label className="label" htmlFor="reassign-name">
                New name
              </label>
              <input
                id="reassign-name"
                className="input"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={reassign}
            disabled={
              busy === "reassign" ||
              !recipientId ||
              !newEmail ||
              !newName
            }
            className="btn btn-primary"
          >
            Reassign and issue new link
          </button>
        </div>
      )}

      {links.length > 0 && (
        <ul className="mt-4 space-y-2">
          {links.map((link) => (
            <li
              key={link.email}
              className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-paper p-2 text-xs"
            >
              <span className="min-w-0 flex-1">
                <strong>{link.email}</strong>
                <span className="block truncate font-mono text-[10px] text-muted">
                  {link.url}
                </span>
              </span>
              <CopyButton value={link.url} label="Copy" />
            </li>
          ))}
        </ul>
      )}

      {notice && (
        <p className="mt-4 flex items-center gap-2 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent">
          <CheckIcon className="h-4 w-4 shrink-0" /> {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger">
          <AlertIcon className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}
    </section>
  );
}
