import { FieldValue } from "@/models/FieldValue";
import { fieldToDTO } from "@/lib/queries";
import type { ResolvedRecipient } from "@/lib/signing";
import type { FieldValueDTO, RecipientDTO, SigningViewDTO } from "@/lib/types";

function iso(value: Date | null | undefined): string | null {
  return value ? new Date(value).toISOString() : null;
}

export async function buildSigningView(
  resolved: ResolvedRecipient,
  token: string,
): Promise<SigningViewDTO> {
  const { envelope, recipient } = resolved;

  const savedValues = await FieldValue.find({
    envelope: envelope._id,
    recipientId: recipient._id.toString(),
  })
    .select("fieldKey type value drawnDataUrl signedAt")
    .sort({ fieldKey: 1 })
    .limit(200)
    .lean();

  const values: FieldValueDTO[] = savedValues.map((value) => ({
    fieldKey: value.fieldKey,
    type: value.type,
    value: value.value ?? "",
    drawnDataUrl: value.drawnDataUrl ?? "",
    signedAt: value.signedAt.toISOString(),
  }));

  const recipientDTO: RecipientDTO = {
    id: recipient._id.toString(),
    email: recipient.email,
    name: recipient.name,
    role: recipient.role,
    signingOrder: recipient.signingOrder,
    status: recipient.status,
    tokenIssuedAt: iso(recipient.tokenIssuedAt),
    tokenExpiresAt: iso(recipient.tokenExpiresAt),
    signedAt: iso(recipient.signedAt),
    declinedAt: iso(recipient.declinedAt),
    lastViewedAt: iso(recipient.lastViewedAt),
    reassignedFrom: recipient.reassignedFrom ?? "",
  };

  return {
    envelopeId: envelope._id.toString(),
    title: envelope.title,
    subject: envelope.subject,
    message: envelope.message,
    documentName: envelope.documentName,
    documentHash: envelope.documentHash,
    documentBytes: envelope.documentBytes,
    contentType: envelope.contentType,
    documentUrl: `/api/sign/${token}/document`,
    fields: envelope.fields.map(fieldToDTO),
    values,
    recipient: recipientDTO,
    signers: envelope.recipients
      .filter((item) => item.role === "signer")
      .map((item) => ({
        name: item.name,
        email: item.email,
        role: item.role,
        status: item.status,
        signingOrder: item.signingOrder,
        signedAt: iso(item.signedAt),
      })),
    status: envelope.status,
    expiresAt: iso(recipient.tokenExpiresAt),
    completedAt: iso(envelope.completedAt),
    certificateId: envelope.certificateId ?? "",
  };
}
