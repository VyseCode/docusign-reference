"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertIcon, CheckIcon, PlusIcon, SendIcon, TrashIcon } from "@/components/Icons";
import { CopyButton } from "@/components/CopyButton";
import { SAMPLE_AGREEMENT } from "@/lib/sample";
import type { FieldDTO, TemplateDTO } from "@/lib/types";

type RecipientDraft = {
  email: string;
  name: string;
  signingOrder: number;
};

type SigningLink = { email: string; url: string };

function encodeText(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function EnvelopeForm({ templates }: { templates: TemplateDTO[] }) {
  const router = useRouter();
  const [source, setSource] = useState(templates.length ? "template" : "upload");
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState(
    "Please review this agreement and add your signature where indicated.",
  );
  const [documentBase64, setDocumentBase64] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [fields, setFields] = useState<FieldDTO[]>(
    templates[0]?.fields ?? [
      {
        key: "signature",
        type: "signature",
        label: "Signature",
        page: 1,
        x: 10,
        y: 72,
        width: 32,
        height: 10,
        required: true,
      },
    ],
  );
  const [recipients, setRecipients] = useState<RecipientDraft[]>([
    { email: "", name: "", signingOrder: 1 },
  ]);
  const [status, setStatus] = useState<"draft" | "sent">("sent");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [links, setLinks] = useState<SigningLink[]>([]);
  const [createdId, setCreatedId] = useState("");

  const selected = templates.find((template) => template.id === templateId);

  function selectTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((item) => item.id === id);
    if (template) {
      setFields(template.fields);
      if (!title) setTitle(template.name);
      if (!subject) setSubject(`Please sign: ${template.name}`);
    }
  }

  function updateRecipient(index: number, patch: Partial<RecipientDraft>) {
    setRecipients((current) =>
      current.map((recipient, position) =>
        position === index ? { ...recipient, ...patch } : recipient,
      ),
    );
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError("Documents must be 2 MB or smaller.");
      return;
    }
    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(String(reader.result).split(",")[1] ?? String(reader.result));
      reader.onerror = () => reject(new Error("Could not read that file"));
      reader.readAsDataURL(file);
    });
    setDocumentBase64(base64);
    setDocumentName(file.name);
    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
    setError("");
  }

  function useSample() {
    setDocumentBase64(encodeText(SAMPLE_AGREEMENT));
    setDocumentName("Master Services Agreement.txt");
    setFields([
      {
        key: "signature",
        type: "signature",
        label: "Signature",
        page: 1,
        x: 10,
        y: 72,
        width: 32,
        height: 10,
        required: true,
      },
      {
        key: "date",
        type: "date",
        label: "Date signed",
        page: 1,
        x: 50,
        y: 72,
        width: 20,
        height: 7,
        required: true,
      },
    ]);
    if (!title) setTitle("Master Services Agreement");
    if (!subject) setSubject("Please sign: Master Services Agreement");
    setError("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const emails = recipients.map((recipient) => recipient.email.trim().toLowerCase());
    if (emails.some((email) => !email) || new Set(emails).size !== emails.length) {
      setError("Every recipient needs a unique email address.");
      return;
    }
    if (source === "upload" && !documentBase64) {
      setError("Upload a document or use the sample agreement.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title,
        subject,
        message,
        recipients,
        status,
        ...(source === "template"
          ? { templateId }
          : {
              document: {
                name: documentName || "Agreement.txt",
                contentType: "text/plain",
                base64: documentBase64,
              },
              fields,
            }),
      };
      const response = await fetch("/api/envelopes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        error?: string;
        envelope?: { id: string };
        signingLinks?: SigningLink[];
      };
      if (!response.ok || !data.envelope) {
        setError(data.error ?? "Could not create the envelope.");
        return;
      }
      setCreatedId(data.envelope.id);
      setLinks(data.signingLinks ?? []);
      if (data.signingLinks?.length === 0) {
        router.push(`/envelopes/${data.envelope.id}`);
      }
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (links.length > 0) {
    return (
      <section className="card p-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
          Envelope sent
        </p>
        <h2 className="mt-2 font-display text-2xl font-semibold">
          Share these signing links
        </h2>
        <p className="mt-2 text-sm text-muted">
          Each link belongs to one recipient. Delivery is logged locally; no
          external email is sent.
        </p>
        <ul className="mt-5 space-y-2">
          {links.map((link) => (
            <li
              key={link.email}
              className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-paper p-3"
            >
              <span className="min-w-0 flex-1 text-sm">
                <strong className="block text-ink">{link.email}</strong>
                <span className="block truncate font-mono text-[11px] text-muted">
                  {link.url}
                </span>
              </span>
              <CopyButton value={link.url} label="Copy link" />
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/envelopes/${createdId}`} className="btn btn-primary">
            Open envelope
          </Link>
          <Link href="/envelopes" className="btn btn-secondary">
            Back to envelopes
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <div className="space-y-5">
        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Agreement details</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="label" htmlFor="envelope-title">
                Internal title
              </label>
              <input
                id="envelope-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
                minLength={2}
                placeholder="Avery — Consulting Agreement"
              />
            </div>
            <div>
              <label className="label" htmlFor="envelope-subject">
                Subject line
              </label>
              <input
                id="envelope-subject"
                className="input"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                required
                minLength={2}
                placeholder="Please sign: Consulting Agreement"
              />
            </div>
            <div>
              <label className="label" htmlFor="envelope-message">
                Message to signers
              </label>
              <textarea
                id="envelope-message"
                className="input min-h-20"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                maxLength={1000}
              />
            </div>
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Document source</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSource("template")}
              disabled={templates.length === 0}
              className={`btn ${source === "template" ? "btn-primary" : "btn-secondary"}`}
            >
              Use a template
            </button>
            <button
              type="button"
              onClick={() => setSource("upload")}
              className={`btn ${source === "upload" ? "btn-primary" : "btn-secondary"}`}
            >
              Upload a document
            </button>
          </div>
          {source === "template" ? (
            <div className="mt-4">
              <label className="label" htmlFor="template-select">
                Template
              </label>
              <select
                id="template-select"
                className="input"
                value={templateId}
                onChange={(event) => selectTemplate(event.target.value)}
              >
                {templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))}
              </select>
              <p className="mt-2 text-xs text-muted">
                {fields.length} fields will be placed on the document.
              </p>
              {selected && (
                <a
                  href={`/api/templates/${selected.id}/document`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs font-semibold text-accent hover:underline"
                >
                  Preview source document
                </a>
              )}
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-3">
                <label className="btn btn-secondary cursor-pointer">
                  Choose file
                  <input
                    type="file"
                    accept=".txt,.pdf"
                    className="sr-only"
                    onChange={(event) => onFile(event.target.files?.[0])}
                  />
                </label>
                <button type="button" onClick={useSample} className="btn btn-secondary">
                  Use sample agreement
                </button>
              </div>
              <p className="truncate text-xs text-muted">
                {documentBase64 ? `Ready: ${documentName}` : "No document selected"}
              </p>
            </div>
          )}
        </section>

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recipients</h2>
            <button
              type="button"
              onClick={() =>
                setRecipients((current) => [
                  ...current,
                  { email: "", name: "", signingOrder: current.length + 1 },
                ])
              }
              className="btn btn-secondary px-3 py-1.5 text-xs"
            >
              <PlusIcon className="h-4 w-4" /> Add
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            Signing order is advisory: any recipient can sign at any time.
          </p>
          <div className="mt-4 space-y-3">
            {recipients.map((recipient, index) => (
              <div key={index} className="grid gap-2 sm:grid-cols-[1.3fr_1fr_0.5fr_auto]">
                <div>
                  <label className="label">Email</label>
                  <input
                    aria-label={`Recipient ${index + 1} email`}
                    type="email"
                    className="input py-1.5"
                    value={recipient.email}
                    onChange={(event) => updateRecipient(index, { email: event.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Name</label>
                  <input
                    aria-label={`Recipient ${index + 1} name`}
                    className="input py-1.5"
                    value={recipient.name}
                    onChange={(event) => updateRecipient(index, { name: event.target.value })}
                    required
                  />
                </div>
                <div>
                  <label className="label">Order</label>
                  <input
                    aria-label={`Recipient ${index + 1} signing order`}
                    type="number"
                    min={1}
                    className="input py-1.5"
                    value={recipient.signingOrder}
                    onChange={(event) =>
                      updateRecipient(index, { signingOrder: Number(event.target.value) })
                    }
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setRecipients((current) =>
                      current.length === 1
                        ? current
                        : current.filter((_, position) => position !== index),
                    )
                  }
                  className="btn btn-secondary mt-5 px-2 py-1.5 text-danger"
                  aria-label={`Remove recipient ${index + 1}`}
                >
                  <TrashIcon className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-5">
        <section className="card overflow-hidden">
          <div className="border-b border-line px-5 py-3">
            <h2 className="font-display text-lg font-semibold">Field placement</h2>
          </div>
          <div className="relative m-4 min-h-80 rounded-md border border-line bg-white p-4">
            <pre className="whitespace-pre-wrap font-sans text-[10px] leading-5 text-ink/70">
              {source === "template"
                ? selected?.name ?? "Select a template"
                : documentName || "Your document preview will appear here"}
            </pre>
            {fields.map((field) => (
              <div
                key={field.key}
                title={field.label}
                className="absolute flex items-center justify-center rounded border border-dashed border-accent bg-accent/10 px-1 text-center text-[9px] text-accent"
                style={{
                  left: `${field.x}%`,
                  top: `${field.y}%`,
                  width: `${field.width}%`,
                  height: `${field.height}%`,
                }}
              >
                {field.label || field.key}
              </div>
            ))}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">When to send</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setStatus("draft")}
              className={`rounded-lg border p-4 text-left ${status === "draft" ? "border-accent bg-accent/5" : "border-line"}`}
            >
              <span className="block text-sm font-semibold">Save as draft</span>
              <span className="mt-1 block text-xs text-muted">
                Edit recipients later. Nothing is sent.
              </span>
            </button>
            <button
              type="button"
              onClick={() => setStatus("sent")}
              className={`rounded-lg border p-4 text-left ${status === "sent" ? "border-accent bg-accent/5" : "border-line"}`}
            >
              <span className="block text-sm font-semibold">Send for signature</span>
              <span className="mt-1 block text-xs text-muted">
                Issue a private link for each signer.
              </span>
            </button>
          </div>
        </section>

        {error && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-danger"
          >
            <AlertIcon className="h-4 w-4 shrink-0" /> {error}
          </p>
        )}

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? "Creating…" : status === "sent" ? "Create and send" : "Create draft"}
            {!saving && (status === "sent" ? <SendIcon className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />)}
          </button>
          <Link href="/envelopes" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
