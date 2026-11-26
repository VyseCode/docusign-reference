import { NextResponse } from "next/server";
import { clientIp, fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { tokenParam, schemas } from "@/lib/schemas";
import { Envelope } from "@/models/Envelope";
import { FieldValue } from "@/models/FieldValue";
import { Certificate } from "@/models/Certificate";
import { storage } from "@/lib/storage";
import {
  canonicalPayload,
  combinedHash,
  hashToken,
  sha256,
} from "@/lib/hash";
import { appendAudit, resolveToken, tokenStatus } from "@/lib/signing";
import { buildSigningView } from "@/lib/signing-view";
import { notifier } from "@/lib/notify";
import { rateLimit, rateLimitResponse } from "@/lib/ratelimit";
import { isDuplicateKey } from "@/lib/api";

type Context = RouteContext<"/api/sign/[token]">;

export async function GET(request: Request, context: Context) {
  try {
    const limited = rateLimit(`sign-view:${clientIp(request)}`, 40, 60_000);
    if (!limited.ok) {
      return fail(rateLimitResponse(limited.retryAfter).error, 429, {
        retryAfter: limited.retryAfter,
      });
    }

    const params = await context.params;
    const token = tokenParam.parse(params.token);
    await connectDB();

    const resolved = await resolveToken(token);
    if (!resolved) return fail("This signing link is not valid", 404);

    const state = tokenStatus(resolved);
    if (state === "expired") return fail("This signing link has expired", 410);
    if (state === "closed") {
      return fail("This envelope is no longer open for signing", 410);
    }

    if (state === "ok" && resolved.recipient.status === "pending") {
      const result = await Envelope.updateOne(
        {
          _id: resolved.envelope._id,
          recipients: {
            $elemMatch: {
              _id: resolved.recipient._id,
              status: "pending",
            },
          },
        },
        {
          $set: {
            "recipients.$.status": "viewed",
            "recipients.$.lastViewedAt": new Date(),
          },
        },
      );
      if (result.modifiedCount > 0) {
        resolved.recipient.status = "viewed";
        resolved.recipient.lastViewedAt = new Date();
        await appendAudit({
          envelope: resolved.envelope._id,
          type: "recipient_viewed",
          actor: resolved.recipient.email,
          actorRole: "signer",
          detail: "Opened the signing link",
          ip: clientIp(request),
          userAgent: request.headers.get("user-agent") ?? "",
        });
      }
    }

    return ok({
      view: await buildSigningView(resolved, token),
      readOnly: state === "responded",
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Invalid signing link")) {
      return fail("This signing link is not valid", 404);
    }
    return handleError(error);
  }
}

export async function POST(request: Request, context: Context) {
  try {
    const ip = clientIp(request);
    const params = await context.params;
    const token = tokenParam.parse(params.token);
    const limited = rateLimit(`sign-post:${hashToken(token).slice(0, 12)}:${ip}`, 15, 60_000);
    if (!limited.ok) {
      return fail(rateLimitResponse(limited.retryAfter).error, 429, {
        retryAfter: limited.retryAfter,
      });
    }

    const body = schemas.submission.parse(await readJson(request));
    await connectDB();

    const resolved = await resolveToken(token);
    if (!resolved) return fail("This signing link is not valid", 404);

    const state = tokenStatus(resolved);
    if (state === "expired") return fail("This signing link has expired", 410);
    if (state === "closed") {
      return fail("This envelope is no longer open for signing", 410);
    }
    if (state === "responded") {
      return ok({
        alreadySigned: true,
        status: resolved.envelope.status,
        certificateId: resolved.envelope.certificateId,
      });
    }

    const { envelope, recipient } = resolved;
    const bytes = await storage.get(envelope.storageKey);
    if (!bytes) return fail("Document is no longer available", 404);
    if (sha256(bytes) !== envelope.documentHash) {
      await appendAudit({
        envelope: envelope._id,
        type: "hash_mismatch",
        actor: recipient.email,
        actorRole: "signer",
        detail: "Refused signature: document hash did not match stored bytes",
        ip,
      });
      return fail("Document integrity check failed", 409);
    }

    const fieldMap = new Map(envelope.fields.map((field) => [field.key, field]));
    const submitted = new Map<
      string,
      { value: string; drawnDataUrl: string; type: string }
    >();
    for (const value of body.values) {
      const field = fieldMap.get(value.fieldKey);
      if (!field) return fail(`Unknown field: ${value.fieldKey}`, 400);
      if (field.type !== value.type) {
        return fail(`Field ${value.fieldKey} expects type ${field.type}`, 400);
      }
      submitted.set(value.fieldKey, {
        value: value.value,
        drawnDataUrl: value.drawnDataUrl,
        type: value.type,
      });
    }

    const missing: string[] = [];
    for (const field of envelope.fields) {
      if (!field.required) continue;
      const value = submitted.get(field.key);
      const filled =
        field.type === "checkbox"
          ? value?.value === "true" || Boolean(value?.drawnDataUrl)
          : Boolean(value?.value.trim() || value?.drawnDataUrl.trim());
      if (!filled) missing.push(field.key);
    }
    if (missing.length > 0) {
      return fail(`Required fields missing: ${missing.join(", ")}`, 400, {
        missing,
      });
    }

    const now = new Date();
    await Promise.all(
      body.values.map((value) =>
        FieldValue.updateOne(
          {
            envelope: envelope._id,
            recipientId: recipient._id.toString(),
            fieldKey: value.fieldKey,
          },
          {
            $set: {
              type: value.type,
              value: value.value,
              drawnDataUrl: value.drawnDataUrl,
              signedAt: now,
            },
          },
          { upsert: true },
        ),
      ),
    );

    await appendAudit({
      envelope: envelope._id,
      type: "hash_verified",
      actor: recipient.email,
      actorRole: "signer",
      detail: "SHA-256 of document bytes verified before signing",
      ip,
      userAgent: request.headers.get("user-agent") ?? "",
    });
    await appendAudit({
      envelope: envelope._id,
      type: "field_saved",
      actor: recipient.email,
      actorRole: "signer",
      detail: `Saved ${body.values.length} field value(s)`,
      ip,
    });

    const signed = await Envelope.updateOne(
      {
        _id: envelope._id,
        recipients: {
          $elemMatch: {
            _id: recipient._id,
            status: { $in: ["pending", "viewed"] },
          },
        },
      },
      {
        $set: {
          "recipients.$.status": "completed",
          "recipients.$.signedAt": now,
        },
      },
    );
    const newlySigned = signed.modifiedCount > 0;
    if (newlySigned) {
      await Envelope.updateOne(
        { _id: envelope._id },
        { $inc: { signedCount: 1 } },
      );
      await appendAudit({
        envelope: envelope._id,
        type: "recipient_signed",
        actor: recipient.email,
        actorRole: "signer",
        detail: "Completed all required fields",
        ip,
      });
    }

    const completion = await Envelope.updateOne(
      {
        _id: envelope._id,
        status: "sent",
        $nor: [
          {
            recipients: {
              $elemMatch: { role: "signer", status: { $ne: "completed" } },
            },
          },
        ],
      },
      { $set: { status: "completed", completedAt: now } },
    );

    let certificateId = envelope.certificateId;
    if (completion.modifiedCount > 0) {
      const allValues = await FieldValue.find({ envelope: envelope._id })
        .select("recipientId fieldKey type value drawnDataUrl signedAt")
        .sort({ recipientId: 1, fieldKey: 1 })
        .limit(200)
        .lean();
      const payload = canonicalPayload(
        allValues.map((value) => ({
          recipientId: value.recipientId,
          fieldKey: value.fieldKey,
          type: value.type,
          value: value.value ?? "",
          drawnDataUrl: value.drawnDataUrl ?? "",
          signedAt: value.signedAt.toISOString(),
        })),
      );
      const payloadHash = sha256(payload);
      const completedAt = now;
      const signerEmails = envelope.recipients
        .filter((item) => item.role === "signer")
        .map((item) => item.email);
      certificateId = `ACRD-${sha256(`${envelope._id}:${completedAt.toISOString()}`)
        .slice(0, 18)
        .toUpperCase()}`;

      try {
        await Certificate.create({
          envelope: envelope._id,
          certificateId,
          completedAt,
          documentHash: envelope.documentHash,
          payloadHash,
          combinedHash: combinedHash(
            envelope.documentHash,
            payloadHash,
            completedAt.toISOString(),
            signerEmails,
          ),
          signers: envelope.recipients
            .filter((item) => item.role === "signer")
            .map((item) => ({
              name: item.name,
              email: item.email,
              recipientId: item._id.toString(),
              signedAt: now,
            })),
          fieldCount: allValues.length,
        });
      } catch (error) {
        if (!isDuplicateKey(error)) throw error;
        const existing = await Certificate.findOne({ envelope: envelope._id })
          .select("certificateId")
          .lean();
        certificateId = existing?.certificateId ?? certificateId;
      }

      await Envelope.updateOne(
        { _id: envelope._id, certificateId: "" },
        { $set: { certificateId } },
      );
      await appendAudit({
        envelope: envelope._id,
        type: "envelope_completed",
        actor: "system",
        actorRole: "system",
        detail: "All signers completed; envelope sealed",
      });
      await appendAudit({
        envelope: envelope._id,
        type: "certificate_issued",
        actor: "system",
        actorRole: "system",
        detail: `Certificate ${certificateId} issued`,
      });
      await Promise.all(
        envelope.recipients.map((item) =>
          notifier.deliver({
            envelope: envelope._id.toString(),
            recipientEmail: item.email,
            type: "completed",
            idempotencyKey: `completed:${envelope._id}:${item.email}`,
            subject: `Completed: ${envelope.title}`,
            linkPath: `/c/${certificateId}`,
          }),
        ),
      );
    }

    const finalState = await Envelope.findById(envelope._id)
      .select("status signedCount certificateId")
      .lean();
    return ok({
      status: finalState?.status ?? "sent",
      signedCount: finalState?.signedCount ?? 0,
      certificateId: finalState?.certificateId || certificateId,
      completed: finalState?.status === "completed",
      newlySigned,
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Invalid signing link")) {
      return fail("This signing link is not valid", 404);
    }
    return handleError(error);
  }
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: { Allow: "GET, POST, OPTIONS" },
  });
}
