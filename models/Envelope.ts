import { Schema, model, models, type Model, type Types } from "mongoose";
import {
  ENVELOPE_STATUSES,
  FIELD_TYPES,
  RECIPIENT_ROLES,
  RECIPIENT_STATUSES,
} from "@/lib/constants";
import type { ITemplateField } from "@/models/Template";

export interface IRecipient {
  _id: Types.ObjectId;
  email: string;
  name: string;
  role: (typeof RECIPIENT_ROLES)[number];
  signingOrder: number;
  status: (typeof RECIPIENT_STATUSES)[number];
  tokenHash: string;
  tokenIssuedAt: Date | null;
  tokenExpiresAt: Date | null;
  signedAt: Date | null;
  declinedAt: Date | null;
  lastViewedAt: Date | null;
  reassignedFrom: string;
}

export interface IEnvelope {
  _id: Types.ObjectId;
  sender: Types.ObjectId;
  title: string;
  subject: string;
  message: string;
  status: (typeof ENVELOPE_STATUSES)[number];
  documentName: string;
  storageKey: string;
  documentHash: string;
  documentBytes: number;
  contentType: string;
  fields: ITemplateField[];
  recipients: IRecipient[];
  signedCount: number;
  completedAt: Date | null;
  voidedAt: Date | null;
  voidReason: string;
  certificateId: string;
  createdAt: Date;
  updatedAt: Date;
}

const envelopeFieldSchema = new Schema<ITemplateField>(
  {
    key: { type: String, required: true, trim: true, maxlength: 60 },
    type: { type: String, enum: FIELD_TYPES, required: true },
    label: { type: String, default: "", maxlength: 80 },
    page: { type: Number, required: true, min: 1, max: 50 },
    x: { type: Number, required: true, min: 0, max: 100 },
    y: { type: Number, required: true, min: 0, max: 100 },
    width: { type: Number, required: true, min: 1, max: 100 },
    height: { type: Number, required: true, min: 1, max: 100 },
    required: { type: Boolean, default: true },
  },
  { _id: true },
);

const recipientSchema = new Schema<IRecipient>(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    role: { type: String, enum: RECIPIENT_ROLES, default: "signer" },
    signingOrder: { type: Number, required: true, min: 1, max: 50 },
    status: {
      type: String,
      enum: RECIPIENT_STATUSES,
      default: "pending",
    },
    tokenHash: { type: String, default: "" },
    tokenIssuedAt: { type: Date, default: null },
    tokenExpiresAt: { type: Date, default: null },
    signedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
    lastViewedAt: { type: Date, default: null },
    reassignedFrom: { type: String, default: "" },
  },
  { _id: true },
);

const envelopeSchema = new Schema<IEnvelope>(
  {
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    subject: { type: String, required: true, trim: true, maxlength: 180 },
    message: { type: String, default: "", maxlength: 1000 },
    status: {
      type: String,
      enum: ENVELOPE_STATUSES,
      default: "draft",
    },
    documentName: { type: String, required: true, trim: true, maxlength: 160 },
    storageKey: { type: String, required: true, maxlength: 120 },
    documentHash: { type: String, required: true, maxlength: 64 },
    documentBytes: { type: Number, required: true, min: 0 },
    contentType: { type: String, required: true, default: "text/plain" },
    fields: { type: [envelopeFieldSchema], default: [] },
    recipients: { type: [recipientSchema], default: [] },
    signedCount: { type: Number, default: 0, min: 0 },
    completedAt: { type: Date, default: null },
    voidedAt: { type: Date, default: null },
    voidReason: { type: String, default: "", maxlength: 400 },
    certificateId: { type: String, default: "" },
  },
  { timestamps: true },
);

envelopeSchema.index({ sender: 1, status: 1, createdAt: -1 });
envelopeSchema.index({ sender: 1, createdAt: -1 });
envelopeSchema.index({ status: 1, createdAt: -1 });
envelopeSchema.index({ "recipients.tokenHash": 1 });
envelopeSchema.index({ "recipients.email": 1 });
envelopeSchema.index({ title: "text", subject: "text" });

export const Envelope: Model<IEnvelope> =
  (models.Envelope as Model<IEnvelope>) ||
  model<IEnvelope>("Envelope", envelopeSchema);
