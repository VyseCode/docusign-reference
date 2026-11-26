import { z } from "zod";
import {
  ENVELOPE_STATUSES,
  FIELD_TYPES,
  MAX_FIELDS,
  MAX_RECIPIENTS,
  RECIPIENT_ROLES,
} from "@/lib/constants";

const objectId = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, "Invalid identifier");

export const tokenParam = z
  .string()
  .regex(/^[A-Za-z0-9_-]{32}$/, "Invalid signing link");

const fieldSchema = z.object({
  key: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .regex(/^[A-Za-z0-9_-]+$/, "Field keys use letters, numbers, - and _"),
  type: z.enum(FIELD_TYPES),
  label: z.string().trim().max(80).default(""),
  page: z.number().int().min(1).max(50),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  width: z.number().min(1).max(100),
  height: z.number().min(1).max(100),
  required: z.boolean().default(true),
});

const documentSchema = z.object({
  name: z.string().trim().min(1).max(160),
  contentType: z.enum([
    "text/plain",
    "application/pdf",
    "application/octet-stream",
  ]),
  base64: z.string().min(16).max(2_850_000),
});

const recipientSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid recipient email"),
  name: z.string().trim().min(1, "Recipient name is required").max(80),
  role: z.enum(RECIPIENT_ROLES).default("signer"),
  signingOrder: z.number().int().min(1).max(50),
});

const uniqueFieldKeys = (body: { fields?: Array<{ key: string }> }) => {
  if (!body.fields) return true;
  const keys = body.fields.map((field) => field.key);
  return new Set(keys).size === keys.length;
};

const uniqueRecipients = (body: {
  recipients?: Array<{ email: string }>;
}) => {
  if (!body.recipients) return true;
  const emails = body.recipients.map((recipient) => recipient.email);
  return new Set(emails).size === emails.length;
};

export const schemas = {
  register: z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters")
      .max(100),
  }),
  login: z.object({
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(1, "Enter your password"),
  }),
  field: fieldSchema,
  document: documentSchema,
  templateCreate: z.object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(600).default(""),
    document: documentSchema,
    fields: z.array(fieldSchema).min(1).max(MAX_FIELDS),
  }).refine(uniqueFieldKeys, { message: "Duplicate field key" }),
  templateUpdate: z
    .object({
      name: z.string().trim().min(2).max(100).optional(),
      description: z.string().trim().max(600).optional(),
      fields: z.array(fieldSchema).min(1).max(MAX_FIELDS).optional(),
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: "Nothing to update",
    })
    .refine(uniqueFieldKeys, { message: "Duplicate field key" }),
  envelopeCreate: z
    .object({
      title: z.string().trim().min(2).max(120),
      subject: z.string().trim().min(2).max(180),
      message: z.string().trim().max(1000).default(""),
      templateId: objectId.optional(),
      document: documentSchema.optional(),
      fields: z.array(fieldSchema).min(1).max(MAX_FIELDS).optional(),
      recipients: z
        .array(recipientSchema)
        .min(1, "Add at least one recipient")
        .max(MAX_RECIPIENTS, `At most ${MAX_RECIPIENTS} recipients`),
      status: z.enum(["draft", "sent"]).default("draft"),
    })
    .refine(
      (body) => Boolean(body.templateId || (body.document && body.fields)),
      { message: "Choose a template or provide a document with fields" },
    )
    .refine(uniqueRecipients, { message: "Duplicate recipient email" })
    .refine((body) => body.recipients.some((item) => item.role === "signer"), {
      message: "Add at least one signer",
    })
    .refine(uniqueFieldKeys, { message: "Duplicate field key" }),
  envelopeUpdate: z
    .object({
      title: z.string().trim().min(2).max(120).optional(),
      subject: z.string().trim().min(2).max(180).optional(),
      message: z.string().trim().max(1000).optional(),
      recipients: z
        .array(recipientSchema)
        .min(1)
        .max(MAX_RECIPIENTS)
        .optional(),
    })
    .refine((body) => Object.keys(body).length > 0, {
      message: "Nothing to update",
    })
    .refine(uniqueRecipients, { message: "Duplicate recipient email" }),
  submission: z.object({
    values: z
      .array(
        z.object({
          fieldKey: z.string().trim().min(1).max(60),
          type: z.enum(FIELD_TYPES),
          value: z.string().max(4000).default(""),
          drawnDataUrl: z.string().max(700000).default(""),
        }),
      )
      .max(MAX_FIELDS),
  }),
  void: z.object({
    reason: z.string().trim().min(3, "Give a short reason").max(400),
  }),
  decline: z.object({
    reason: z.string().trim().min(1).max(400),
  }),
  reassign: z.object({
    recipientId: z.string().regex(/^[a-fA-F0-9]{24}$/, "Invalid recipient"),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    name: z.string().trim().min(1).max(80),
  }),
  idParam: z.object({ id: objectId }),
  statusEnum: z.enum(ENVELOPE_STATUSES),
};
