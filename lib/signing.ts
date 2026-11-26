import type { Types } from "mongoose";
import { Envelope } from "@/models/Envelope";
import type { IEnvelope, IRecipient } from "@/models/Envelope";
import { AuditEvent } from "@/models/AuditEvent";
import { hashToken, randomToken, tokensMatch } from "@/lib/hash";
import type { AUDIT_EVENTS } from "@/lib/constants";

export const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type ResolvedRecipient = {
  envelope: IEnvelope;
  recipient: IRecipient;
};

export async function resolveToken(
  token: string,
): Promise<ResolvedRecipient | null> {
  const hash = hashToken(token);
  const envelope = await Envelope.findOne({ "recipients.tokenHash": hash });
  if (!envelope) return null;
  const recipient = envelope.recipients.find((item) =>
    tokensMatch(token, item.tokenHash),
  );
  if (!recipient) return null;
  return { envelope, recipient };
}

export function tokenStatus(
  resolved: ResolvedRecipient,
): "ok" | "expired" | "closed" | "responded" {
  const { envelope, recipient } = resolved;
  if (
    envelope.status !== "sent" ||
    recipient.status === "completed" ||
    recipient.status === "declined"
  ) {
    return envelope.status === "completed" && recipient.status === "completed"
      ? "responded"
      : "closed";
  }
  if (!recipient.tokenExpiresAt || recipient.tokenExpiresAt.getTime() < Date.now()) {
    return "expired";
  }
  return "ok";
}

export function newTokenData() {
  const token = randomToken();
  return {
    token,
    tokenHash: hashToken(token),
    tokenIssuedAt: new Date(),
    tokenExpiresAt: new Date(Date.now() + TOKEN_TTL_MS),
  };
}

export async function appendAudit(input: {
  envelope: Types.ObjectId | string;
  type: (typeof AUDIT_EVENTS)[number];
  actor: string;
  actorRole: "sender" | "signer" | "system";
  detail: string;
  ip?: string;
  userAgent?: string;
}) {
  return AuditEvent.create({
    envelope: input.envelope,
    type: input.type,
    actor: input.actor,
    actorRole: input.actorRole,
    detail: input.detail.slice(0, 400),
    ip: (input.ip ?? "").slice(0, 64),
    userAgent: (input.userAgent ?? "").slice(0, 200),
  });
}
