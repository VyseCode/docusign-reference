import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export function sha256(input: Buffer | string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function randomToken(): string {
  return randomBytes(24).toString("base64url");
}

export function hashToken(token: string): string {
  return sha256(token);
}

export function tokensMatch(token: string, hash: string): boolean {
  if (!/^[a-f0-9]{64}$/.test(hash)) return false;
  const supplied = Buffer.from(hashToken(token), "hex");
  const stored = Buffer.from(hash, "hex");
  return supplied.length === stored.length && timingSafeEqual(supplied, stored);
}

export type PayloadEntry = {
  recipientId: string;
  fieldKey: string;
  type: string;
  value: string;
  drawnDataUrl: string;
  signedAt: string;
};

export function canonicalPayload(entries: PayloadEntry[]): string {
  const sorted = [...entries].sort((a, b) => {
    const left = `${a.recipientId}:${a.fieldKey}`;
    const right = `${b.recipientId}:${b.fieldKey}`;
    return left < right ? -1 : left > right ? 1 : 0;
  });
  return JSON.stringify(
    sorted.map((entry) => ({
      recipientId: entry.recipientId,
      fieldKey: entry.fieldKey,
      type: entry.type,
      value: entry.value,
      drawnDataUrl: entry.drawnDataUrl ? "[drawn]" : "",
      signedAt: entry.signedAt,
    })),
  );
}

export function combinedHash(
  documentHash: string,
  payloadHash: string,
  completedAt: string,
  signerEmails: string[],
): string {
  return sha256(
    [
      documentHash,
      payloadHash,
      completedAt,
      [...signerEmails].sort().join(","),
    ].join("|"),
  );
}
