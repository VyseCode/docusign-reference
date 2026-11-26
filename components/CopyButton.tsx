"use client";

import { useState } from "react";
import { CopyIcon } from "@/components/Icons";

export function CopyButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        value.startsWith("http") ? value : `${window.location.origin}${value}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="btn btn-secondary px-2.5 py-1.5 text-xs"
      aria-label={`${label} to clipboard`}
    >
      <CopyIcon className="h-3.5 w-3.5" />
      {copied ? "Copied" : label}
    </button>
  );
}
