"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { AlertIcon, CheckIcon, PenIcon, ShieldIcon } from "@/components/Icons";
import type { FieldDTO, SigningViewDTO } from "@/lib/types";

type FieldState = { value: string; drawnDataUrl: string };

function SignaturePad({
  onChange,
}: {
  onChange: (dataUrl: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [hasInk, setHasInk] = useState(false);

  function position(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function start(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!context) return;
    const point = position(event);
    drawing.current = true;
    context.beginPath();
    context.moveTo(point.x, point.y);
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.strokeStyle = "#0b6b62";
    canvas?.setPointerCapture(event.pointerId);
  }

  function move(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    const point = position(event);
    context.lineTo(point.x, point.y);
    context.stroke();
    setHasInk(true);
  }

  function stop() {
    if (!drawing.current) return;
    drawing.current = false;
    const canvas = canvasRef.current;
    if (canvas && hasInk) onChange(canvas.toDataURL("image/png"));
  }

  function clear() {
    const canvas = canvasRef.current;
    canvas?.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
    setHasInk(false);
    onChange("");
  }

  return (
    <div>
      <canvas
        ref={canvasRef}
        width={420}
        height={110}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerLeave={stop}
        className="w-full touch-none rounded-md border border-dashed border-accent/50 bg-white"
        aria-label="Draw your signature"
      />
      <button
        type="button"
        onClick={clear}
        className="mt-2 text-xs font-semibold text-muted hover:text-accent"
      >
        Clear drawing
      </button>
    </div>
  );
}

function FieldControl({
  field,
  state,
  onChange,
}: {
  field: FieldDTO;
  state: FieldState;
  onChange: (state: FieldState) => void;
}) {
  const [mode, setMode] = useState<"type" | "draw">("type");
  const isMark = field.type === "signature" || field.type === "initials";

  if (field.type === "checkbox") {
    return (
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          checked={state.value === "true"}
          onChange={(event) =>
            onChange({ ...state, value: event.target.checked ? "true" : "" })
          }
        />
        I have read and agree to this term
      </label>
    );
  }

  return (
    <div>
      {isMark && (
        <div className="mb-2 flex gap-2">
          {(["type", "draw"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setMode(option)}
              className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                mode === option
                  ? "bg-accent text-white"
                  : "border border-line text-muted"
              }`}
            >
              {option === "type" ? "Type it" : "Draw it"}
            </button>
          ))}
        </div>
      )}
      {isMark && mode === "draw" ? (
        <SignaturePad
          onChange={(drawnDataUrl) =>
            onChange({ value: "", drawnDataUrl })
          }
        />
      ) : (
        <input
          className={`input ${isMark ? "font-display text-xl italic" : ""}`}
          type={field.type === "date" ? "date" : "text"}
          maxLength={field.type === "initials" ? 6 : 200}
          value={state.value}
          onChange={(event) => onChange({ ...state, value: event.target.value })}
          placeholder={
            field.type === "signature"
              ? "Type your full name"
              : field.type === "initials"
                ? "Your initials"
                : field.type === "date"
                  ? ""
                  : "Enter a value"
          }
          aria-label={field.label || field.key}
        />
      )}
    </div>
  );
}

export function SigningPanel({
  view,
  token,
  readOnly,
}: {
  view: SigningViewDTO;
  token: string;
  readOnly: boolean;
}) {
  const router = useRouter();
  const [values, setValues] = useState<Record<string, FieldState>>(() => {
    const initial: Record<string, FieldState> = {};
    for (const field of view.fields) {
      const saved = view.values.find((value) => value.fieldKey === field.key);
      initial[field.key] = {
        value: saved?.value ?? (field.type === "date" ? new Date().toISOString().slice(0, 10) : ""),
        drawnDataUrl: saved?.drawnDataUrl ?? "",
      };
    }
    return initial;
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");
  const [certificateId, setCertificateId] = useState(view.certificateId);
  const [declining, setDeclining] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  function update(fieldKey: string, state: FieldState) {
    setValues((current) => ({ ...current, [fieldKey]: state }));
  }

  async function submit() {
    setError("");
    const missing = view.fields
      .filter((field) => field.required)
      .filter((field) => {
        const state = values[field.key];
        return !state?.value.trim() && !state?.drawnDataUrl;
      });
    if (missing.length > 0) {
      setError(`Please complete: ${missing.map((field) => field.label || field.key).join(", ")}`);
      return;
    }

    setBusy("sign");
    try {
      const response = await fetch(`/api/sign/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          values: view.fields.map((field) => ({
            fieldKey: field.key,
            type: field.type,
            value: values[field.key]?.value ?? "",
            drawnDataUrl: values[field.key]?.drawnDataUrl ?? "",
          })),
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        missing?: string[];
        completed?: boolean;
        certificateId?: string;
        signedCount?: number;
      };
      if (!response.ok) {
        setError(data.error ?? "Could not record your signature.");
        return;
      }
      if (data.certificateId) setCertificateId(data.certificateId);
      setNotice(
        data.completed
          ? "All signers are done. The completion certificate is ready."
          : "Your signature was recorded. Thanks!",
      );
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setBusy("");
    }
  }

  async function decline() {
    setBusy("decline");
    setError("");
    try {
      const response = await fetch(`/api/sign/${token}/decline`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: declineReason || "No reason given" }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(data.error ?? "Could not record your response.");
        return;
      }
      router.refresh();
    } catch {
      setError("Unable to reach the server. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="font-display text-lg font-semibold">Document</h2>
          <span className="font-mono text-[10px] text-muted">
            {view.documentHash.slice(0, 16)}…
          </span>
        </div>
        <iframe
          src={view.documentUrl}
          title={view.documentName}
          className="h-[32rem] w-full bg-white"
        />
        <p className="border-t border-line px-5 py-3 text-xs text-muted">
          {view.documentName} · SHA-256 verified before every signature
        </p>
      </section>

      <div className="space-y-5">
        <section className="card p-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">
            Signature request
          </p>
          <h2 className="mt-2 font-display text-xl font-semibold">
            {view.title}
          </h2>
          <p className="mt-1 text-sm text-muted">
            Signing as <strong className="text-ink">{view.recipient.name}</strong>{" "}
            ({view.recipient.email})
          </p>
          {view.message && (
            <p className="mt-3 rounded-md bg-paper p-3 text-sm italic text-muted">
              “{view.message}”
            </p>
          )}

          <div className="mt-5 space-y-5">
            {view.fields.length === 0 && (
              <p className="text-sm text-muted">This document has no fields.</p>
            )}
            {view.fields.map((field) => (
              <div key={field.key}>
                <label className="label">
                  {field.label || field.key}
                  {field.required && <span className="ml-1 text-danger">*</span>}
                  <span className="ml-2 font-mono text-[10px] font-normal text-muted">
                    {field.type} · page {field.page}
                  </span>
                </label>
                <FieldControl
                  field={field}
                  state={values[field.key] ?? { value: "", drawnDataUrl: "" }}
                  onChange={(state) => update(field.key, state)}
                />
              </div>
            ))}
          </div>

          {readOnly ? (
            <p className="mt-5 rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent">
              You already responded. This envelope is now read-only.
            </p>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={Boolean(busy)}
              className="btn btn-primary mt-6 w-full"
            >
              <PenIcon className="h-4 w-4" />
              {busy === "sign" ? "Recording…" : "Sign document"}
            </button>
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
          {certificateId && (
            <Link
              href={`/c/${certificateId}`}
              className="btn btn-secondary mt-4 w-full"
            >
              <ShieldIcon className="h-4 w-4" /> View completion certificate
            </Link>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Signing order</h2>
          <ul className="mt-3 space-y-2">
            {view.signers.map((signer) => (
              <li
                key={signer.email}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="min-w-0 truncate">
                  <span className="mr-2 font-mono text-[10px] text-muted">
                    {signer.signingOrder}
                  </span>
                  {signer.name}
                </span>
                <span className="badge bg-paper text-muted">
                  {signer.status}
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">
            You can sign out of order; the list shows the intended sequence.
          </p>
        </section>

        {!readOnly && !declining && (
          <button
            type="button"
            onClick={() => setDeclining(true)}
            className="text-xs font-semibold text-danger hover:underline"
          >
            I cannot sign this document
          </button>
        )}
        {declining && (
          <div className="card space-y-3 p-5">
            <label className="label" htmlFor="decline-reason">
              Why are you declining?
            </label>
            <input
              id="decline-reason"
              className="input"
              value={declineReason}
              onChange={(event) => setDeclineReason(event.target.value)}
              placeholder="The terms are not acceptable"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={decline}
                disabled={Boolean(busy)}
                className="btn btn-primary"
              >
                Confirm decline
              </button>
              <button
                type="button"
                onClick={() => setDeclining(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
