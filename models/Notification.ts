import { Schema, model, models, type Model, type Types } from "mongoose";
import { NOTIFICATION_TYPES } from "@/lib/constants";

export interface INotification {
  _id: Types.ObjectId;
  envelope: Types.ObjectId;
  recipientEmail: string;
  type: (typeof NOTIFICATION_TYPES)[number];
  channel: "log";
  idempotencyKey: string;
  subject: string;
  linkPath: string;
  status: "logged" | "failed";
  sentAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    envelope: {
      type: Schema.Types.ObjectId,
      ref: "Envelope",
      required: true,
      index: true,
    },
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    channel: { type: String, enum: ["log"], default: "log" },
    idempotencyKey: { type: String, required: true, maxlength: 200 },
    subject: { type: String, default: "", maxlength: 200 },
    linkPath: { type: String, default: "", maxlength: 300 },
    status: { type: String, enum: ["logged", "failed"], default: "logged" },
    sentAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationSchema.index({ idempotencyKey: 1 }, { unique: true });
notificationSchema.index({ envelope: 1, type: 1, sentAt: -1 });
notificationSchema.index({ recipientEmail: 1, sentAt: -1 });

export const Notification: Model<INotification> =
  (models.Notification as Model<INotification>) ||
  model<INotification>("Notification", notificationSchema);
