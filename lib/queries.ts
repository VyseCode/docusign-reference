import { Types, type HydratedDocument } from "mongoose";
import { Template } from "@/models/Template";
import { Envelope } from "@/models/Envelope";
import { AuditEvent } from "@/models/AuditEvent";
import { Certificate } from "@/models/Certificate";
import { Notification } from "@/models/Notification";
import type { ITemplateField, ITemplate } from "@/models/Template";
import type { IEnvelope } from "@/models/Envelope";
import type {
  AuditDTO,
  CertificateDTO,
  EnvelopeDetailDTO,
  EnvelopeListItemDTO,
  FieldDTO,
  ListDTO,
  RecipientDTO,
  StatsDTO,
  TemplateDTO,
} from "@/lib/types";

type LeanTemplate = {
  _id: Types.ObjectId;
  name: string;
  description: string;
  documentName: string;
  documentHash: string;
  fields: ITemplateField[];
  useCount: number;
  createdAt: Date;
  updatedAt: Date;
};

type LeanRecipient = {
  _id: Types.ObjectId;
  email: string;
  name: string;
  role: "signer" | "cc";
  signingOrder: number;
  status: "pending" | "viewed" | "completed" | "declined";
  tokenIssuedAt: Date | null;
  tokenExpiresAt: Date | null;
  signedAt: Date | null;
  declinedAt: Date | null;
  lastViewedAt: Date | null;
  reassignedFrom: string;
};

type LeanEnvelope = {
  _id: Types.ObjectId;
  title: string;
  subject: string;
  message: string;
  status: "draft" | "sent" | "completed" | "voided" | "declined";
  documentName: string;
  documentHash: string;
  documentBytes: number;
  contentType: string;
  fields: ITemplateField[];
  recipients: LeanRecipient[];
  signedCount: number;
  certificateId: string;
  voidReason: string;
  voidedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  sender?: { name?: string } | null;
};

type LeanAudit = {
  _id: Types.ObjectId;
  type: string;
  actor: string;
  actorRole: "sender" | "signer" | "system";
  ip: string;
  userAgent: string;
  detail: string;
  createdAt: Date;
};

function iso(value: Date | null | undefined): string | null {
  return value ? new Date(value).toISOString() : null;
}

export function fieldToDTO(field: ITemplateField): FieldDTO {
  return {
    key: field.key,
    type: field.type,
    label: field.label ?? "",
    page: field.page,
    x: field.x,
    y: field.y,
    width: field.width,
    height: field.height,
    required: Boolean(field.required),
  };
}

export function recipientToDTO(recipient: LeanRecipient): RecipientDTO {
  return {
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
}

export function envelopeToListItem(
  envelope: LeanEnvelope,
): EnvelopeListItemDTO {
  return {
    id: envelope._id.toString(),
    title: envelope.title,
    subject: envelope.subject,
    status: envelope.status,
    documentName: envelope.documentName,
    recipientCount: envelope.recipients?.length ?? 0,
    signedCount: envelope.signedCount ?? 0,
    completedAt: iso(envelope.completedAt),
    createdAt: envelope.createdAt.toISOString(),
    updatedAt: envelope.updatedAt.toISOString(),
  };
}

function templateToDTO(template: LeanTemplate): TemplateDTO {
  return {
    id: template._id.toString(),
    name: template.name,
    description: template.description ?? "",
    documentName: template.documentName,
    documentHash: template.documentHash,
    fields: (template.fields ?? []).map(fieldToDTO),
    useCount: template.useCount ?? 0,
    fieldCount: (template.fields ?? []).length,
    createdAt: template.createdAt.toISOString(),
    updatedAt: template.updatedAt.toISOString(),
  };
}

export function auditToDTO(audit: LeanAudit): AuditDTO {
  return {
    id: audit._id.toString(),
    type: audit.type,
    actor: audit.actor,
    actorRole: audit.actorRole,
    ip: audit.ip ?? "",
    userAgent: audit.userAgent ?? "",
    detail: audit.detail ?? "",
    createdAt: audit.createdAt.toISOString(),
  };
}

function paginated<T>(
  items: T[],
  total: number,
  page: number,
  limit: number,
): ListDTO<T> {
  return {
    items,
    total,
    page,
    limit,
    pages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function listTemplates(
  ownerId: string,
  options: { q?: string; page: number; limit: number; sort?: string },
): Promise<ListDTO<TemplateDTO>> {
  const filter: Record<string, unknown> = { owner: new Types.ObjectId(ownerId) };
  if (options.q) filter.$text = { $search: options.q };
  const sort: Record<string, 1 | -1> =
    options.sort === "name"
      ? { name: 1 }
      : options.sort === "used"
        ? { useCount: -1, createdAt: -1 }
        : { createdAt: -1 };

  const [docs, total] = await Promise.all([
    Template.find(filter)
      .select("name description documentName documentHash fields useCount createdAt updatedAt")
      .sort(sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),
    Template.countDocuments(filter),
  ]);

  return paginated(
    (docs as unknown as LeanTemplate[]).map(templateToDTO),
    total,
    options.page,
    options.limit,
  );
}

export async function getTemplateForUser(
  id: string,
  ownerId: string,
): Promise<HydratedDocument<ITemplate> | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Template.findOne({ _id: id, owner: ownerId });
}

export async function listEnvelopes(
  senderId: string,
  options: {
    q?: string;
    status?: string;
    page: number;
    limit: number;
    sort?: string;
  },
): Promise<ListDTO<EnvelopeListItemDTO>> {
  const filter: Record<string, unknown> = {
    sender: new Types.ObjectId(senderId),
  };
  if (options.status) filter.status = options.status;
  if (options.q) filter.$text = { $search: options.q };

  const sort: Record<string, 1 | -1> =
    options.sort === "title"
      ? { title: 1 }
      : options.sort === "status"
        ? { status: 1, createdAt: -1 }
        : { createdAt: -1 };

  const [docs, total] = await Promise.all([
    Envelope.find(filter)
      .select(
        "title subject status documentName recipients signedCount completedAt createdAt updatedAt",
      )
      .sort(sort)
      .skip((options.page - 1) * options.limit)
      .limit(options.limit)
      .lean(),
    Envelope.countDocuments(filter),
  ]);

  return paginated(
    (docs as unknown as LeanEnvelope[]).map(envelopeToListItem),
    total,
    options.page,
    options.limit,
  );
}

export async function getEnvelopeForUser(
  id: string,
  senderId: string,
): Promise<HydratedDocument<IEnvelope> | null> {
  if (!Types.ObjectId.isValid(id)) return null;
  return Envelope.findOne({ _id: id, sender: senderId });
}

export async function getEnvelopeDetail(
  id: string,
  senderId: string,
): Promise<EnvelopeDetailDTO | null> {
  const envelope = (await Envelope.findOne({ _id: id, sender: senderId })
    .select("-recipients.tokenHash")
    .lean()) as unknown as LeanEnvelope | null;
  if (!envelope) return null;

  const [notificationCount, auditCount] = await Promise.all([
    Notification.countDocuments({ envelope: envelope._id }),
    AuditEvent.countDocuments({ envelope: envelope._id }),
  ]);

  return {
    ...envelopeToListItem(envelope),
    message: envelope.message ?? "",
    documentHash: envelope.documentHash,
    documentBytes: envelope.documentBytes,
    contentType: envelope.contentType,
    fields: (envelope.fields ?? []).map(fieldToDTO),
    recipients: (envelope.recipients ?? []).map(recipientToDTO),
    certificateId: envelope.certificateId ?? "",
    voidReason: envelope.voidReason ?? "",
    voidedAt: iso(envelope.voidedAt),
    notificationCount,
    auditCount,
  };
}

export async function getAuditPage(
  envelopeId: string,
  page: number,
  limit: number,
): Promise<ListDTO<AuditDTO>> {
  const filter = { envelope: new Types.ObjectId(envelopeId) };
  const [docs, total] = await Promise.all([
    AuditEvent.find(filter)
      .select("type actor actorRole ip userAgent detail createdAt")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditEvent.countDocuments(filter),
  ]);
  return paginated(
    (docs as unknown as LeanAudit[]).map(auditToDTO),
    total,
    page,
    limit,
  );
}

export async function getStats(senderId: string): Promise<StatsDTO> {
  const sender = new Types.ObjectId(senderId);
  const [rows, signedCount, recent, activity] = await Promise.all([
    Envelope.aggregate<{ _id: string; count: number }>([
      { $match: { sender } },
      { $group: { _id: "$status", count: { $sum: 1 } } },
    ]),
    sumSignedCounts(sender),
    Envelope.find({ sender })
      .select(
        "title subject status documentName recipients signedCount completedAt createdAt updatedAt",
      )
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
    AuditEvent.find({ actorRole: "system" })
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
  ]);

  const counts = { draft: 0, sent: 0, completed: 0, voided: 0, declined: 0 };
  for (const row of rows) {
    if (row._id in counts) {
      counts[row._id as keyof typeof counts] = row.count;
    }
  }
  const total = Object.values(counts).reduce((sum, value) => sum + value, 0);

  return {
    total,
    ...counts,
    signedCount,
    completionRate: total === 0 ? 0 : Math.round((counts.completed / total) * 100),
    recent: (recent as unknown as LeanEnvelope[]).map(envelopeToListItem),
    activity: (activity as unknown as LeanAudit[]).map(auditToDTO),
  };
}

async function sumSignedCounts(sender: Types.ObjectId): Promise<number> {
  const rows = await Envelope.aggregate<{ total: number }>([
    { $match: { sender } },
    { $group: { _id: null, total: { $sum: "$signedCount" } } },
  ]);
  return rows[0]?.total ?? 0;
}

export async function getCertificateByPublicId(
  certificateId: string,
): Promise<CertificateDTO | null> {
  if (!/^[A-Za-z0-9_-]{12,60}$/.test(certificateId)) return null;
  const doc = await Certificate.findOne({ certificateId })
    .populate("envelope", "title documentName")
    .lean();
  if (!doc) return null;
  const envelope = doc.envelope as unknown as
    | { title: string; documentName: string }
    | null;
  return {
    certificateId: doc.certificateId,
    completedAt: doc.completedAt.toISOString(),
    documentHash: doc.documentHash,
    payloadHash: doc.payloadHash,
    combinedHash: doc.combinedHash,
    signers: doc.signers.map((signer) => ({
      name: signer.name,
      email: signer.email,
      signedAt: signer.signedAt.toISOString(),
    })),
    fieldCount: doc.fieldCount,
    envelopeTitle: envelope?.title ?? "Agreement",
    documentName: envelope?.documentName ?? "Document",
  };
}
