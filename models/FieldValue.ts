import { Schema, model, models, type Model, type Types } from "mongoose";
import { FIELD_TYPES } from "@/lib/constants";

export interface IFieldValue {
  _id: Types.ObjectId;
  envelope: Types.ObjectId;
  recipientId: string;
  fieldKey: string;
  type: (typeof FIELD_TYPES)[number];
  value: string;
  drawnDataUrl: string;
  signedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const fieldValueSchema = new Schema<IFieldValue>(
  {
    envelope: {
      type: Schema.Types.ObjectId,
      ref: "Envelope",
      required: true,
      index: true,
    },
    recipientId: { type: String, required: true, maxlength: 40 },
    fieldKey: { type: String, required: true, maxlength: 60 },
    type: { type: String, enum: FIELD_TYPES, required: true },
    value: { type: String, default: "", maxlength: 4000 },
    drawnDataUrl: { type: String, default: "", maxlength: 700000 },
    signedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

fieldValueSchema.index(
  { envelope: 1, recipientId: 1, fieldKey: 1 },
  { unique: true },
);
fieldValueSchema.index({ envelope: 1, recipientId: 1 });
fieldValueSchema.index({ recipientId: 1 });

export const FieldValue: Model<IFieldValue> =
  (models.FieldValue as Model<IFieldValue>) ||
  model<IFieldValue>("FieldValue", fieldValueSchema);
