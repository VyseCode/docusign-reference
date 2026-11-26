import { randomUUID } from "node:crypto";
import { MAX_DOCUMENT_BYTES } from "@/lib/constants";
import { sha256 } from "@/lib/hash";

export type DocumentInput = {
  name: string;
  contentType: "text/plain" | "application/pdf" | "application/octet-stream";
  base64: string;
};

export type PreparedDocument = {
  name: string;
  contentType: string;
  bytes: Buffer;
  storageKey: string;
  documentHash: string;
  documentBytes: number;
};

export function prepareDocument(input: DocumentInput): PreparedDocument | null {
  const base64 = input.base64.replace(/\s/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return null;
  const bytes = Buffer.from(base64, "base64");
  if (bytes.length < 1 || bytes.length > MAX_DOCUMENT_BYTES) return null;
  if (bytes.toString("base64") !== base64) return null;

  const extension =
    input.contentType === "application/pdf"
      ? "pdf"
      : input.contentType === "text/plain"
        ? "txt"
        : "bin";

  return {
    name: input.name,
    contentType: input.contentType,
    bytes,
    storageKey: `${randomUUID()}.${extension}`,
    documentHash: sha256(bytes),
    documentBytes: bytes.length,
  };
}
