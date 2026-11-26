"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { AlertIcon, CheckIcon, PlusIcon, TrashIcon } from "@/components/Icons";
import { FIELD_TYPES, MAX_FIELDS } from "@/lib/constants";
import { SAMPLE_AGREEMENT, SAMPLE_TEMPLATE_FIELDS } from "@/lib/sample";
import type { FieldDTO, FieldType, TemplateDTO } from "@/lib/types";

type DraftField = FieldDTO & { localId: string };

function stripLocal(field: DraftField): FieldDTO {
  return {
    key: field.key,
    type: field.type,
    label: field.label,
    page: field.page,
    x: field.x,
    y: field.y,
    width: field.width,
    height: field.height,
    required: field.required,
  };
}

function encodeText(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function decodeText(base64: string): string {
  try {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
}

export function TemplateForm({
  initial,
}: {
  initial?: TemplateDTO;
}) {
  const router = useRouter();
  const editing = Boolean(initial);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [fields, setFields] = useState<DraftField[]>(
    (initial?.fields ?? SAMPLE_TEMPLATE_FIELDS).map((field, index) => ({
      ...field,
      localId: `seed-${index}`,
    })),
  );
  const [documentBase64, setDocumentBase64] = useState("");
  const [documentName, setDocumentName] = useState(
    initial?.documentName ?? "Master Services Agreement.txt",
  );
  const [contentType, setContentType] = useState("text/plain");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const previewText = documentBase64
    ? decodeText(documentBase64)
    : SAMPLE_AGREEMENT;

  function updateField(localId: string, patch: Partial<DraftField>) {
    setFields((current) =>
      current.map((field) =>
        field.localId === localId ? { ...field, ...patch } : field,
      ),
    );
  }

  function addField() {
    if (fields.length >= MAX_FIELDS) return;
    setFields((current) => [
      ...current,
      {
        localId: `new-${Date.now()}`,
        key: `field_${current.length + 1}`,
        type: "text",
        label: "New field",
        page: 1,
        x: 20,
        y: 40,
        width: 20,
        height: 8,
        required: true,
      },
    ]);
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
    setContentType(
      file.type === "application/pdf" ? "application/pdf" : "text/plain",
    );
    setError("");
  }

  function useSample() {
    setDocumentBase64(encodeText(SAMPLE_AGREEMENT));
    setDocumentName("Master Services Agreement.txt");
    setContentType("text/plain");
    setFields(
      SAMPLE_TEMPLATE_FIELDS.map((field, index) => ({
        ...field,
        localId: `sample-${index}`,
      })),
    );
    setError("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const keys = fields.map((field) => field.key);
    if (new Set(keys).size !== keys.length) {
      setError("Each field needs a unique key.");
      return;
    }
    if (!editing && !documentBase64) {
      setError("Upload a document or use the sample agreement.");
      return;
    }

    setSaving(true);
    try {
      const payload = editing
        ? {
            name,
            description,
            fields: fields.map(stripLocal),
          }
        : {
            name,
            description,
            document: { name: documentName, contentType, base64: documentBase64 },
            fields: fields.map(stripLocal),
          };
      const response = await fetch(
        editing ? `/api/templates/${initial?.id}` : "/api/templates",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await response.json()) as {
        error?: string;
        template?: TemplateDTO;
      };
      if (!response.ok || !data.template) {
        setError(data.error ?? "Could not save the template.");
        return;
      }
      router.push(`/templates/${data.template.id}`);
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <div className="space-y-5">
        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Template details</h2>
          <div className="mt-4 space-y-4">
            <div>
              <label className="label" htmlFor="template-name">
                Template name
              </label>
              <input
                id="template-name"
                className="input"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                minLength={2}
                maxLength={100}
                placeholder="Mutual Non-Disclosure Agreement"
              />
            </div>
            <div>
              <label className="label" htmlFor="template-description">
                Internal description
              </label>
              <textarea
                id="template-description"
                className="input min-h-20"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={600}
                placeholder="When should your team reach for this template?"
              />
            </div>
          </div>
        </section>

        {!editing && (
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Document</h2>
            <p className="mt-1 text-xs text-muted">
              Text and PDF files up to 2 MB are stored by the local adapter.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <label className="btn btn-secondary cursor-pointer">
                Upload document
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
            <p className="mt-3 truncate text-xs text-muted">
              {documentBase64 ? `Ready: ${documentName}` : "No document selected"}
            </p>
          </section>
        )}

        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Fields</h2>
            <button
              type="button"
              onClick={addField}
              className="btn btn-secondary px-3 py-1.5 text-xs"
            >
              <PlusIcon className="h-4 w-4" /> Add field
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">
            Positions are percentages of the page, so fields stay aligned at any
            width.
          </p>
          <div className="mt-4 space-y-3">
            {fields.length === 0 && (
              <p className="text-sm text-muted">No fields yet. Add one below.</p>
            )}
            {fields.map((field) => (
              <div
                key={field.localId}
                className="rounded-lg border border-line bg-paper p-3"
              >
                <div className="flex flex-wrap items-end gap-2">
                  <div className="min-w-32 flex-1">
                    <label className="label">Key</label>
                    <input
                      aria-label={`Key for ${field.label}`}
                      className="input py-1.5"
                      value={field.key}
                      onChange={(event) =>
                        updateField(field.localId, { key: event.target.value })
                      }
                    />
                  </div>
                  <div className="min-w-28 flex-1">
                    <label className="label">Type</label>
                    <select
                      aria-label={`Type for ${field.label}`}
                      className="input py-1.5"
                      value={field.type}
                      onChange={(event) =>
                        updateField(field.localId, {
                          type: event.target.value as FieldType,
                        })
                      }
                    >
                      {FIELD_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setFields((current) =>
                        current.filter((item) => item.localId !== field.localId),
                      )
                    }
                    className="btn btn-secondary px-2 py-1.5 text-danger"
                    aria-label={`Remove ${field.label}`}
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap items-end gap-2">
                  <div className="min-w-28 flex-1">
                    <label className="label">Label</label>
                    <input
                      aria-label={`Label for ${field.key}`}
                      className="input py-1.5"
                      value={field.label}
                      onChange={(event) =>
                        updateField(field.localId, { label: event.target.value })
                      }
                    />
                  </div>
                  {(["x", "y", "width", "height"] as const).map((key) => (
                    <div key={key} className="w-20">
                      <label className="label">{key}</label>
                      <input
                        aria-label={`${key} for ${field.key}`}
                        type="number"
                        min={key === "x" || key === "y" ? 0 : 1}
                        max={100}
                        step={1}
                        className="input py-1.5"
                        value={field[key]}
                        onChange={(event) =>
                          updateField(field.localId, {
                            [key]: Number(event.target.value),
                          })
                        }
                      />
                    </div>
                  ))}
                  <label className="flex items-center gap-1.5 pb-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(event) =>
                        updateField(field.localId, {
                          required: event.target.checked,
                        })
                      }
                    />
                    Required
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="space-y-5">
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <h2 className="font-display text-lg font-semibold">Placement preview</h2>
            <span className="font-mono text-[10px] text-muted">
              {documentName}
            </span>
          </div>
          <div className="relative m-4 min-h-96 overflow-hidden rounded-md border border-line bg-white p-5">
            <pre className="whitespace-pre-wrap font-sans text-[11px] leading-5 text-ink/80">
              {previewText.slice(0, 1800)}
            </pre>
            {fields.map((field) => (
              <div
                key={field.localId}
                title={`${field.label} (${field.type})`}
                className={`absolute flex items-center justify-center overflow-hidden rounded border border-dashed px-1 text-center text-[9px] ${
                  field.required
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-muted/50 bg-paper text-muted"
                }`}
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
            {saving ? "Saving…" : editing ? "Save template" : "Create template"}
            {!saving && <CheckIcon className="h-4 w-4" />}
          </button>
          <Link href="/templates" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </div>
    </form>
  );
}
