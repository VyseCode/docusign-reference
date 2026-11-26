import { Schema, model, models, type Model, type Types } from "mongoose";

export interface ICertificateSigner {
  name: string;
  email: string;
  recipientId: string;
  signedAt: Date;
}

export interface ICertificate {
  _id: Types.ObjectId;
  envelope: Types.ObjectId;
  certificateId: string;
  completedAt: Date;
  documentHash: string;
  payloadHash: string;
  combinedHash: string;
  signers: ICertificateSigner[];
  fieldCount: number;
  createdAt: Date;
}

const certificateSignerSchema = new Schema<ICertificateSigner>(
  {
    name: { type: String, required: true, maxlength: 80 },
    email: { type: String, required: true, maxlength: 160 },
    recipientId: { type: String, required: true, maxlength: 40 },
    signedAt: { type: Date, required: true },
  },
  { _id: false },
);

const certificateSchema = new Schema<ICertificate>(
  {
    envelope: {
      type: Schema.Types.ObjectId,
      ref: "Envelope",
      required: true,
      unique: true,
    },
    certificateId: { type: String, required: true, unique: true, maxlength: 60 },
    completedAt: { type: Date, required: true },
    documentHash: { type: String, required: true, maxlength: 64 },
    payloadHash: { type: String, required: true, maxlength: 64 },
    combinedHash: { type: String, required: true, maxlength: 64 },
    signers: { type: [certificateSignerSchema], default: [] },
    fieldCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

certificateSchema.index({ createdAt: -1 });

export const Certificate: Model<ICertificate> =
  (models.Certificate as Model<ICertificate>) ||
  model<ICertificate>("Certificate", certificateSchema);
