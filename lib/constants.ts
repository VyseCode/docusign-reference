export const FIELD_TYPES = [
  "signature",
  "initials",
  "date",
  "text",
  "checkbox",
] as const;

export const ENVELOPE_STATUSES = [
  "draft",
  "sent",
  "completed",
  "voided",
  "declined",
] as const;

export const RECIPIENT_STATUSES = [
  "pending",
  "viewed",
  "completed",
  "declined",
] as const;

export const RECIPIENT_ROLES = ["signer", "cc"] as const;

export const AUDIT_EVENTS = [
  "envelope_created",
  "envelope_updated",
  "envelope_sent",
  "recipient_viewed",
  "field_saved",
  "recipient_signed",
  "recipient_declined",
  "envelope_completed",
  "envelope_voided",
  "reminder_sent",
  "recipient_reassigned",
  "hash_verified",
  "hash_mismatch",
  "certificate_issued",
] as const;

export const NOTIFICATION_TYPES = [
  "invite",
  "reminder",
  "completed",
  "declined",
  "voided",
  "reassigned",
] as const;

export const MAX_FIELDS = 200;
export const MAX_RECIPIENTS = 50;
export const MAX_DOCUMENT_BYTES = 2 * 1024 * 1024;
