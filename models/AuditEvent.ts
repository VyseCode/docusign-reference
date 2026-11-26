import { Schema, model, models, type Model, type Types } from "mongoose";
import { AUDIT_EVENTS } from "@/lib/constants";

export interface IAuditEvent {
  _id: Types.ObjectId;
  envelope: Types.ObjectId;
  type: (typeof AUDIT_EVENTS)[number];
  actor: string;
  actorRole: "sender" | "signer" | "system";
  ip: string;
  userAgent: string;
  detail: string;
  createdAt: Date;
}

const auditEventSchema = new Schema<IAuditEvent>(
  {
    envelope: {
      type: Schema.Types.ObjectId,
      ref: "Envelope",
      required: true,
      index: true,
    },
    type: { type: String, enum: AUDIT_EVENTS, required: true },
    actor: { type: String, required: true, maxlength: 160 },
    actorRole: {
      type: String,
      enum: ["sender", "signer", "system"],
      required: true,
    },
    ip: { type: String, default: "", maxlength: 64 },
    userAgent: { type: String, default: "", maxlength: 200 },
    detail: { type: String, default: "", maxlength: 400 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

auditEventSchema.index({ envelope: 1, createdAt: 1 });
auditEventSchema.index({ envelope: 1, type: 1, createdAt: -1 });
auditEventSchema.index({ createdAt: -1 });

export const AuditEvent: Model<IAuditEvent> =
  (models.AuditEvent as Model<IAuditEvent>) ||
  model<IAuditEvent>("AuditEvent", auditEventSchema);
