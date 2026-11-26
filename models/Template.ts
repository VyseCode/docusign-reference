import { Schema, model, models, type Model, type Types } from "mongoose";
import { FIELD_TYPES } from "@/lib/constants";

export interface ITemplateField {
  _id: Types.ObjectId;
  key: string;
  type: (typeof FIELD_TYPES)[number];
  label: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  required: boolean;
}

export interface ITemplate {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  name: string;
  description: string;
  documentName: string;
  storageKey: string;
  documentHash: string;
  documentBytes: number;
  contentType: string;
  fields: ITemplateField[];
  useCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const templateFieldSchema = new Schema<ITemplateField>(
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

const templateSchema = new Schema<ITemplate>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, default: "", maxlength: 600 },
    documentName: { type: String, required: true, trim: true, maxlength: 160 },
    storageKey: { type: String, required: true, maxlength: 120 },
    documentHash: { type: String, required: true, maxlength: 64 },
    documentBytes: { type: Number, required: true, min: 0 },
    contentType: { type: String, required: true, default: "text/plain" },
    fields: { type: [templateFieldSchema], default: [] },
    useCount: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

templateSchema.index({ owner: 1, name: 1 }, { unique: true });
templateSchema.index({ owner: 1, createdAt: -1 });
templateSchema.index({ name: "text", description: "text" });

export const Template: Model<ITemplate> =
  (models.Template as Model<ITemplate>) ||
  model<ITemplate>("Template", templateSchema);
