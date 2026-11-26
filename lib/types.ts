import type {
  ENVELOPE_STATUSES,
  FIELD_TYPES,
  NOTIFICATION_TYPES,
  RECIPIENT_ROLES,
  RECIPIENT_STATUSES,
} from "@/lib/constants";

export type UserDTO = { id: string; name: string; email: string };

export type EnvelopeStatus = (typeof ENVELOPE_STATUSES)[number];
export type FieldType = (typeof FIELD_TYPES)[number];
export type RecipientStatus = (typeof RECIPIENT_STATUSES)[number];
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type NotificationInput = {
  envelope: string;
  recipientEmail: string;
  type: NotificationType;
  idempotencyKey: string;
  subject?: string;
  linkPath?: string;
};

export type FieldDTO = {
  key: string;
  type: FieldType;
  label: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
};

export type FieldValueDTO = {
  fieldKey: string;
  type: FieldType;
  value: string;
  drawnDataUrl: string;
  signedAt: string;
};

export type TemplateDTO = {
  id: string;
  name: string;
  description: string;
  documentName: string;
  documentHash: string;
  fields: FieldDTO[];
  useCount: number;
  fieldCount: number;
  createdAt: string;
  updatedAt: string;
};

export type ListDTO<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
};

export type RecipientDTO = {
  id: string;
  email: string;
  name: string;
  role: (typeof RECIPIENT_ROLES)[number];
  signingOrder: number;
  status: RecipientStatus;
  tokenIssuedAt: string | null;
  tokenExpiresAt: string | null;
  signedAt: string | null;
  declinedAt: string | null;
  lastViewedAt: string | null;
  reassignedFrom: string;
};

export type EnvelopeListItemDTO = {
  id: string;
  title: string;
  subject: string;
  status: EnvelopeStatus;
  documentName: string;
  recipientCount: number;
  signedCount: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EnvelopeDetailDTO = EnvelopeListItemDTO & {
  message: string;
  documentHash: string;
  documentBytes: number;
  contentType: string;
  fields: FieldDTO[];
  recipients: RecipientDTO[];
  certificateId: string;
  voidReason: string;
  voidedAt: string | null;
  notificationCount: number;
  auditCount: number;
};

export type AuditDTO = {
  id: string;
  type: string;
  actor: string;
  actorRole: "sender" | "signer" | "system";
  ip: string;
  userAgent: string;
  detail: string;
  createdAt: string;
};

export type NotificationDTO = {
  id: string;
  recipientEmail: string;
  type: NotificationType;
  channel: "log";
  subject: string;
  linkPath: string;
  status: "logged" | "failed";
  sentAt: string;
};

export type SigningViewDTO = {
  envelopeId: string;
  title: string;
  subject: string;
  message: string;
  documentName: string;
  documentHash: string;
  documentBytes: number;
  contentType: string;
  documentUrl: string;
  fields: FieldDTO[];
  values: FieldValueDTO[];
  recipient: RecipientDTO;
  signers: Array<{
    name: string;
    email: string;
    role: (typeof RECIPIENT_ROLES)[number];
    status: RecipientStatus;
    signingOrder: number;
    signedAt: string | null;
  }>;
  status: EnvelopeStatus;
  expiresAt: string | null;
  completedAt: string | null;
  certificateId: string;
};

export type CertificateDTO = {
  certificateId: string;
  completedAt: string;
  documentHash: string;
  payloadHash: string;
  combinedHash: string;
  signers: Array<{
    name: string;
    email: string;
    signedAt: string;
  }>;
  fieldCount: number;
  envelopeTitle: string;
  documentName: string;
};

export type StatsDTO = {
  total: number;
  draft: number;
  sent: number;
  completed: number;
  voided: number;
  declined: number;
  signedCount: number;
  completionRate: number;
  recent: EnvelopeListItemDTO[];
  activity: AuditDTO[];
};
