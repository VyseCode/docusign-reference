import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";

const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/docusign_ref";
const STORE_DIR = path.join(process.cwd(), "data", "documents");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const tokenFor = (index) =>
  createHash("sha256").update(`accord-demo-token-${index}`).digest("base64url").slice(0, 32);

const fieldSchema = new mongoose.Schema(
  {
    key: String,
    type: String,
    label: String,
    page: Number,
    x: Number,
    y: Number,
    width: Number,
    height: Number,
    required: Boolean,
  },
  { _id: true },
);
const recipientSchema = new mongoose.Schema(
  {
    email: { type: String, lowercase: true },
    name: String,
    role: { type: String, default: "signer" },
    signingOrder: Number,
    status: { type: String, default: "pending" },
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
const userSchema = new mongoose.Schema(
  { name: String, email: { type: String, unique: true, lowercase: true }, password: String },
  { timestamps: true },
);
const templateSchema = new mongoose.Schema(
  {
    owner: mongoose.Schema.Types.ObjectId,
    name: String,
    description: String,
    documentName: String,
    storageKey: String,
    documentHash: String,
    documentBytes: Number,
    contentType: String,
    fields: [fieldSchema],
    useCount: Number,
  },
  { timestamps: true },
);
templateSchema.index({ owner: 1, name: 1 }, { unique: true });
templateSchema.index({ owner: 1, createdAt: -1 });
templateSchema.index({ name: "text", description: "text" });
const envelopeSchema = new mongoose.Schema(
  {
    sender: mongoose.Schema.Types.ObjectId,
    title: String,
    subject: String,
    message: String,
    status: String,
    documentName: String,
    storageKey: String,
    documentHash: String,
    documentBytes: Number,
    contentType: String,
    fields: [fieldSchema],
    recipients: [recipientSchema],
    signedCount: Number,
    completedAt: Date,
    voidedAt: Date,
    voidReason: String,
    certificateId: String,
  },
  { timestamps: true },
);
envelopeSchema.index({ sender: 1, status: 1, createdAt: -1 });
envelopeSchema.index({ sender: 1, createdAt: -1 });
envelopeSchema.index({ status: 1, createdAt: -1 });
envelopeSchema.index({ "recipients.tokenHash": 1 });
envelopeSchema.index({ "recipients.email": 1 });
envelopeSchema.index({ title: "text", subject: "text" });
const fieldValueSchema = new mongoose.Schema(
  {
    envelope: mongoose.Schema.Types.ObjectId,
    recipientId: String,
    fieldKey: String,
    type: String,
    value: String,
    drawnDataUrl: String,
    signedAt: Date,
  },
  { timestamps: true },
);
fieldValueSchema.index({ envelope: 1, recipientId: 1, fieldKey: 1 }, { unique: true });
fieldValueSchema.index({ envelope: 1, recipientId: 1 });
const auditSchema = new mongoose.Schema(
  {
    envelope: mongoose.Schema.Types.ObjectId,
    type: String,
    actor: String,
    actorRole: String,
    ip: String,
    userAgent: String,
    detail: String,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
auditSchema.index({ envelope: 1, createdAt: 1 });
auditSchema.index({ envelope: 1, type: 1, createdAt: -1 });
auditSchema.index({ createdAt: -1 });
const notificationSchema = new mongoose.Schema(
  {
    envelope: mongoose.Schema.Types.ObjectId,
    recipientEmail: String,
    type: String,
    channel: String,
    idempotencyKey: String,
    subject: String,
    linkPath: String,
    status: String,
    sentAt: Date,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
notificationSchema.index({ idempotencyKey: 1 }, { unique: true });
notificationSchema.index({ envelope: 1, type: 1, sentAt: -1 });
notificationSchema.index({ recipientEmail: 1, sentAt: -1 });
const certificateSchema = new mongoose.Schema(
  {
    envelope: mongoose.Schema.Types.ObjectId,
    certificateId: String,
    completedAt: Date,
    documentHash: String,
    payloadHash: String,
    combinedHash: String,
    signers: [{ name: String, email: String, recipientId: String, signedAt: Date }],
    fieldCount: Number,
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
certificateSchema.index({ envelope: 1 }, { unique: true });
certificateSchema.index({ certificateId: 1 }, { unique: true });

const User = mongoose.model("User", userSchema);
const Template = mongoose.model("Template", templateSchema);
const Envelope = mongoose.model("Envelope", envelopeSchema);
const FieldValue = mongoose.model("FieldValue", fieldValueSchema);
const AuditEvent = mongoose.model("AuditEvent", auditSchema);
const Notification = mongoose.model("Notification", notificationSchema);
const Certificate = mongoose.model("Certificate", certificateSchema);

const senders = [
  ["Avery Stone", "avery@northstar.example"],
  ["Dana Reyes", "dana@northstar.example"],
  ["Marcus Webb", "marcus@bridgewater.example"],
  ["Priya Nair", "priya@bridgewater.example"],
  ["Lena Fischer", "lena@atlas.example"],
  ["Tomas Lind", "tomas@atlas.example"],
  ["Grace Park", "grace@meridian.example"],
  ["Omar Haddad", "omar@meridian.example"],
];

const templates = [
  ["Mutual Non-Disclosure Agreement", "Standard two-party NDA with mutual obligations and a three-year term.", "NDA"],
  ["Freelance Services Agreement", "Engagement terms for independent contractors, deliverables and payment.", "Services"],
  ["Consulting Statement of Work", "Scope, milestones and fees for a consulting engagement.", "Consulting"],
  ["Commercial Lease Addendum", "Additional terms for a commercial premises lease.", "Lease"],
  ["Employment Offer Letter", "Offer of employment with compensation and start date.", "HR"],
  ["Vendor Onboarding Packet", "Supplier registration, compliance and payment details.", "Vendor"],
  ["Software License Agreement", "Terms for a perpetual software licence with support.", "License"],
  ["Non-Solicitation Addendum", "Post-engagement non-solicitation obligations.", "HR"],
  ["Project Acceptance Certificate", "Client sign-off that deliverables meet acceptance criteria.", "Delivery"],
  ["Equipment Rental Agreement", "Terms for short-term equipment rental and return.", "Rental"],
  ["Partnership Term Sheet", "Key commercial terms for a strategic partnership.", "Partnership"],
  ["Confidentiality Acknowledgement", "Acknowledgement of confidentiality duties for new team members.", "HR"],
];

const counterparties = [
  ["Jordan Ellis", "jordan.ellis@example.com"],
  ["Riley Chen", "riley.chen@example.com"],
  ["Sam Okafor", "sam.okafor@example.com"],
  ["Taylor Brooks", "taylor.brooks@example.com"],
  ["Casey Nguyen", "casey.nguyen@example.com"],
  ["Morgan Patel", "morgan.patel@example.com"],
  ["Jamie Silva", "jamie.silva@example.com"],
  ["Alex Duarte", "alex.duarte@example.com"],
  ["Robin Kelly", "robin.kelly@example.com"],
  ["Devon Wright", "devon.wright@example.com"],
];

const fieldLayouts = [
  [
    ["signature", "signature", "Your signature", 10, 76, 34, 10, true],
    ["name", "text", "Printed name", 10, 68, 30, 7, true],
    ["date", "date", "Date signed", 45, 68, 20, 7, true],
  ],
  [
    ["signature", "signature", "Authorised signature", 55, 76, 34, 10, true],
    ["initials", "initials", "Initials", 88, 88, 8, 7, false],
    ["acknowledged", "checkbox", "I have read the terms", 55, 68, 6, 5, true],
  ],
  [
    ["signer_name", "text", "Signer name", 10, 60, 32, 7, true],
    ["signature", "signature", "Signature", 10, 76, 34, 10, true],
    ["date", "date", "Date", 55, 76, 18, 7, true],
    ["witness", "text", "Witness", 55, 60, 30, 7, false],
  ],
];

function documentText(name, description, clause) {
  return `${name.toUpperCase()}\n\n${description}\n\n1. PARTIES. This agreement is between the parties whose signatures appear below. Each party confirms it has authority to enter into this agreement.\n\n2. OBLIGATIONS. ${clause}\n\n3. TERM AND TERMINATION. This agreement takes effect on the date of the last signature and remains in force until terminated by either party with thirty (30) days written notice.\n\n4. CONFIDENTIALITY. Each party shall protect the other party's non-public information and use it only to perform this agreement.\n\n5. GOVERNING LAW. This agreement is governed by the laws of the state in which the signatory business is registered.\n\n6. ENTIRE AGREEMENT. This document is the entire agreement between the parties and supersedes all prior discussions on this subject.\n\nSign below to agree to the terms above.\n`;
}

const clause = "Each party shall perform its obligations in a professional manner, meet the agreed deadlines, and promptly notify the other party of any material change that may affect performance.";

function makeFields(layoutIndex) {
  return fieldLayouts[layoutIndex % fieldLayouts.length].map(
    ([key, type, label, x, y, width, height, required], index) => ({
      key,
      type,
      label,
      page: 1,
      x,
      y,
      width,
      height,
      required,
      order: index,
    }),
  );
}

async function main() {
  await mongoose.connect(URI);
  if (mongoose.connection.name !== "docusign_ref") {
    throw new Error(`Refusing to seed database ${mongoose.connection.name}`);
  }
  await Promise.all([
    User.createIndexes(),
    Template.createIndexes(),
    Envelope.createIndexes(),
    FieldValue.createIndexes(),
    AuditEvent.createIndexes(),
    Notification.createIndexes(),
    Certificate.createIndexes(),
  ]);
  await Promise.all([
    User.deleteMany({}),
    Template.deleteMany({}),
    Envelope.deleteMany({}),
    FieldValue.deleteMany({}),
    AuditEvent.deleteMany({}),
    Notification.deleteMany({}),
    Certificate.deleteMany({}),
  ]);
  await rm(STORE_DIR, { recursive: true, force: true });
  await mkdir(STORE_DIR, { recursive: true });

  const password = await bcrypt.hash("password123", 12);
  const users = await User.create(
    senders.map(([name, email]) => ({ name, email, password })),
  );

  const templateDocs = [];
  for (let index = 0; index < templates.length; index += 1) {
    const [name, description, tag] = templates[index];
    const text = documentText(name, description, `${tag}: ${clause}`);
    const bytes = Buffer.from(text, "utf8");
    const storageKey = `${randomUUID()}.txt`;
    await writeFile(path.join(STORE_DIR, storageKey), bytes);
    templateDocs.push(
      await Template.create({
        owner: users[index % users.length]._id,
        name,
        description,
        documentName: `${name.replace(/[^A-Za-z0-9]+/g, "-")}.txt`,
        storageKey,
        documentHash: sha256(bytes),
        documentBytes: bytes.length,
        contentType: "text/plain",
        fields: makeFields(index),
        useCount: 0,
      }),
    );
  }

  const audits = [];
  const notifications = [];
  const values = [];
  let tokenIndex = 0;
  let demoToken = "";
  let demoEnvelopeId = "";
  let demoRecipientId = "";
  let partialToken = "";
  let partialSignatureEnvelopeId = "";
  let expiredToken = "";
  let mismatchToken = "";
  let certificateCount = 0;
  let completedCertificateId = "";

  const statusPlan = [
    ...Array(12).fill("draft"),
    ...Array(26).fill("sent"),
    ...Array(18).fill("completed"),
    ...Array(5).fill("voided"),
    ...Array(3).fill("declined"),
  ];

  for (let index = 0; index < statusPlan.length; index += 1) {
    const status = statusPlan[index];
    const template = templateDocs[index % templateDocs.length];
    const sender = users[index % users.length];
    const recipientCount = 2 + (index % 2);
    const recipients = [];
    const tokens = [];
    for (let slot = 0; slot < recipientCount; slot += 1) {
      const [name, email] = counterparties[(index + slot) % counterparties.length];
      const token = tokenFor(tokenIndex);
      tokens.push(token);
      tokenIndex += 1;
      const signed =
        status === "completed" || (status === "sent" && index % 7 === 0 && slot === 0);
      const declined = status === "declined" && slot === recipientCount - 1;
      const issued = status !== "draft";
      let tokenExpiresAt = null;
      if (issued) {
        tokenExpiresAt = new Date(
          Date.now() + (index === 20 && slot === 0 ? -86400000 : 7 * 86400000),
        );
      }
      const record = {
        _id: new mongoose.Types.ObjectId(),
        email,
        name,
        role: "signer",
        signingOrder: slot + 1,
        status: declined ? "declined" : signed ? "completed" : issued && index % 3 === 0 && slot === 0 ? "viewed" : "pending",
        tokenHash: issued ? sha256(token) : "",
        tokenIssuedAt: issued ? new Date(Date.now() - index * 3600000) : null,
        tokenExpiresAt,
        signedAt: signed ? new Date(Date.now() - index * 3600000 + 60000) : null,
        declinedAt: declined ? new Date(Date.now() - index * 3600000) : null,
        lastViewedAt: issued ? new Date(Date.now() - index * 3600000) : null,
        reassignedFrom: "",
      };
      recipients.push(record);
      if (index === 16 && slot === 0) {
        demoToken = token;
        demoRecipientId = String(record._id);
      }
      if (index === 14 && slot === 1) partialToken = token;
      if (index === 20 && slot === 0) expiredToken = token;
      if (index === 23 && slot === 0) mismatchToken = token;
    }

    const documentHash =
      index === 23
        ? sha256("tampered-document-bytes")
        : template.documentHash;
    const envelope = await Envelope.create({
      sender: sender._id,
      title: `${counterparties[index % counterparties.length][0]} — ${template.name}`,
      subject: `Please sign: ${template.name}`,
      message:
        "Please review the attached agreement and add your signature where indicated.",
      status,
      documentName: template.documentName,
      storageKey: template.storageKey,
      documentHash,
      documentBytes: template.documentBytes,
      contentType: "text/plain",
      fields: template.fields.map((field) => ({
        key: field.key,
        type: field.type,
        label: field.label,
        page: field.page,
        x: field.x,
        y: field.y,
        width: field.width,
        height: field.height,
        required: field.required,
      })),
      recipients,
      signedCount: recipients.filter((recipient) => recipient.status === "completed").length,
      completedAt: status === "completed" ? new Date(Date.now() - index * 3600000) : null,
      voidedAt: status === "voided" ? new Date(Date.now() - index * 3600000) : null,
      voidReason: status === "voided" ? "Commercial terms changed before execution." : "",
      certificateId: "",
    });
    if (index === 16) demoEnvelopeId = String(envelope._id);
    if (index === 14) partialSignatureEnvelopeId = String(envelope._id);

    audits.push({
      envelope: envelope._id,
      type: "envelope_created",
      actor: sender.email,
      actorRole: "sender",
      detail: `Created envelope from ${template.name}`,
      createdAt: new Date(Date.now() - index * 3600000),
    });

    if (status !== "draft") {
      await Template.updateOne({ _id: template._id }, { $inc: { useCount: 1 } });
      audits.push({
        envelope: envelope._id,
        type: "envelope_sent",
        actor: sender.email,
        actorRole: "sender",
        detail: `Sent to ${recipients.length} recipient(s)`,
        createdAt: new Date(Date.now() - index * 3600000 + 120000),
      });
      for (let slot = 0; slot < recipients.length; slot += 1) {
        notifications.push({
          envelope: envelope._id,
          recipientEmail: recipients[slot].email,
          type: "invite",
          channel: "log",
          idempotencyKey: `invite:${envelope._id}:${recipients[slot].email}`,
          subject: `Please sign: ${template.name}`,
          linkPath: `/sign/${tokens[slot]}`,
          status: "logged",
          sentAt: new Date(Date.now() - index * 3600000 + 180000),
        });
      }
      for (const recipient of recipients.filter((item) => item.status !== "pending")) {
        audits.push({
          envelope: envelope._id,
          type: recipient.status === "declined" ? "recipient_declined" : "recipient_viewed",
          actor: recipient.email,
          actorRole: "signer",
          detail:
            recipient.status === "declined"
              ? "Declined to sign"
              : "Opened the signing link",
          createdAt: new Date(Date.now() - index * 3600000 + 300000),
        });
      }
    }

    for (const recipient of recipients.filter((item) => item.status === "completed")) {
      for (const field of template.fields) {
        if (field.key === "acknowledged") {
          values.push({
            envelope: envelope._id,
            recipientId: recipient._id.toString(),
            fieldKey: field.key,
            type: field.type,
            value: "true",
            drawnDataUrl: "",
            signedAt: recipient.signedAt,
          });
        } else if (field.type === "signature" || field.type === "initials") {
          values.push({
            envelope: envelope._id,
            recipientId: recipient._id.toString(),
            fieldKey: field.key,
            type: field.type,
            value: recipient.name,
            drawnDataUrl: "",
            signedAt: recipient.signedAt,
          });
        } else if (field.required) {
          values.push({
            envelope: envelope._id,
            recipientId: recipient._id.toString(),
            fieldKey: field.key,
            type: field.type,
            value: field.type === "date" ? "2026-03-14" : recipient.name,
            drawnDataUrl: "",
            signedAt: recipient.signedAt,
          });
        }
      }
      audits.push({
        envelope: envelope._id,
        type: "recipient_signed",
        actor: recipient.email,
        actorRole: "signer",
        detail: `Completed signature fields`,
        createdAt: recipient.signedAt,
      });
    }

    if (status === "completed") {
      const certificateId = `ACRD-${sha256(String(envelope._id)).slice(0, 18).toUpperCase()}`;
      const payloadHash = sha256(
        values
          .filter((value) => String(value.envelope) === String(envelope._id))
          .map((value) => `${value.fieldKey}:${value.value}`)
          .join("|"),
      );
      await Certificate.create({
        envelope: envelope._id,
        certificateId,
        completedAt: envelope.completedAt,
        documentHash,
        payloadHash,
        combinedHash: sha256(`${documentHash}|${payloadHash}|${envelope.completedAt.toISOString()}`),
        signers: recipients.map((recipient) => ({
          name: recipient.name,
          email: recipient.email,
          recipientId: recipient._id.toString(),
          signedAt: recipient.signedAt || envelope.completedAt,
        })),
        fieldCount: template.fields.length,
      });
      certificateCount += 1;
      if (!completedCertificateId) completedCertificateId = certificateId;
      envelope.certificateId = certificateId;
      await envelope.save();
      audits.push({
        envelope: envelope._id,
        type: "envelope_completed",
        actor: "system",
        actorRole: "system",
        detail: "All signers completed; certificate issued",
        createdAt: envelope.completedAt,
      });
    }
    if (status === "voided" || status === "declined") {
      audits.push({
        envelope: envelope._id,
        type: status === "voided" ? "envelope_voided" : "recipient_declined",
        actor: status === "voided" ? sender.email : recipients[recipients.length - 1].email,
        actorRole: status === "voided" ? "sender" : "signer",
        detail: status === "voided" ? "Voided by sender" : "Declined by recipient",
        createdAt: envelope.voidedAt || new Date(Date.now() - index * 3600000),
      });
    }
  }

  if (audits.length) await AuditEvent.insertMany(audits);
  if (notifications.length) await Notification.insertMany(notifications);
  if (values.length) await FieldValue.insertMany(values);

  const demo = {
    senderEmail: "avery@northstar.example",
    password: "password123",
    token: demoToken,
    envelopeId: demoEnvelopeId,
    recipientId: demoRecipientId,
    partialToken,
    partialSignatureEnvelopeId,
    expiredToken,
    mismatchToken,
    completedCertificateId,
  };
  await writeFile(path.join(process.cwd(), "data", "demo.json"), JSON.stringify(demo, null, 2));

  console.log(
    `Seeded ${users.length} users, ${templateDocs.length} templates, ${statusPlan.length} envelopes, ${values.length} field values, ${audits.length} audit events, ${notifications.length} notifications, ${certificateCount} certificates.`,
  );
  console.log(`Demo sender: ${demo.senderEmail} / password123`);
  console.log(`Demo signing link token: ${demoToken}`);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
