import { getSession } from "@/lib/auth";
import { fail, handleError, isDuplicateKey, ok, paginate, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { listEnvelopes, getEnvelopeDetail } from "@/lib/queries";
import { Envelope } from "@/models/Envelope";
import { Template } from "@/models/Template";
import { prepareDocument } from "@/lib/documents";
import { storage } from "@/lib/storage";
import { appendAudit, newTokenData } from "@/lib/signing";
import { notifier } from "@/lib/notify";
import { clientIp } from "@/lib/api";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    await connectDB();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const result = await listEnvelopes(session.userId, {
      q: searchParams.get("q")?.trim() || undefined,
      status: status && schemas.statusEnum.safeParse(status).success ? status : undefined,
      sort: searchParams.get("sort") ?? undefined,
      ...paginate(searchParams),
    });
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  let storedKey = "";
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);

    const body = schemas.envelopeCreate.parse(await readJson(request));
    const recipients = body.recipients.map((recipient, index) => ({
      email: recipient.email,
      name: recipient.name,
      role: recipient.role,
      signingOrder: recipient.signingOrder || index + 1,
      status: "pending" as const,
      tokenHash: "",
      tokenIssuedAt: null as Date | null,
      tokenExpiresAt: null as Date | null,
      signedAt: null as Date | null,
      declinedAt: null as Date | null,
      lastViewedAt: null as Date | null,
      reassignedFrom: "",
    }));

    let document: {
      name: string;
      storageKey: string;
      documentHash: string;
      documentBytes: number;
      contentType: string;
    };
    let fields = body.fields ?? [];

    if (body.templateId) {
      await connectDB();
      const template = await Template.findOne({
        _id: body.templateId,
        owner: session.userId,
      });
      if (!template) return fail("Template not found", 404);
      document = {
        name: template.documentName,
        storageKey: template.storageKey,
        documentHash: template.documentHash,
        documentBytes: template.documentBytes,
        contentType: template.contentType,
      };
      fields = template.fields.map((field) => ({
        key: field.key,
        type: field.type,
        label: field.label,
        page: field.page,
        x: field.x,
        y: field.y,
        width: field.width,
        height: field.height,
        required: field.required,
      }));
    } else {
      if (!body.document) return fail("Provide a document or a template", 400);
      const prepared = prepareDocument(body.document);
      if (!prepared) {
        return fail("Document must be valid and no larger than 2 MB", 400);
      }
      await storage.put(prepared.storageKey, prepared.bytes);
      storedKey = prepared.storageKey;
      document = {
        name: prepared.name,
        storageKey: prepared.storageKey,
        documentHash: prepared.documentHash,
        documentBytes: prepared.documentBytes,
        contentType: prepared.contentType,
      };
    }

    const isSent = body.status === "sent";
    const issuedTokens: Array<{ email: string; token: string }> = [];
    if (isSent) {
      for (const recipient of recipients) {
        const issued = newTokenData();
        recipient.tokenHash = issued.tokenHash;
        recipient.tokenIssuedAt = issued.tokenIssuedAt;
        recipient.tokenExpiresAt = issued.tokenExpiresAt;
        issuedTokens.push({ email: recipient.email, token: issued.token });
      }
    }

    await connectDB();
    const envelope = await Envelope.create({
      sender: session.userId,
      title: body.title,
      subject: body.subject,
      message: body.message,
      status: body.status,
      documentName: document.name,
      storageKey: document.storageKey,
      documentHash: document.documentHash,
      documentBytes: document.documentBytes,
      contentType: document.contentType,
      fields,
      recipients,
      signedCount: 0,
    });

    await appendAudit({
      envelope: envelope._id,
      type: "envelope_created",
      actor: session.email,
      actorRole: "sender",
      detail: `Created envelope with ${recipients.length} recipient(s)`,
      ip: clientIp(request),
      userAgent: request.headers.get("user-agent") ?? "",
    });

    if (body.templateId) {
      await Template.updateOne(
        { _id: body.templateId },
        { $inc: { useCount: 1 } },
      );
    }

    if (isSent) {
      await appendAudit({
        envelope: envelope._id,
        type: "envelope_sent",
        actor: session.email,
        actorRole: "sender",
        detail: `Sent for signature to ${recipients.length} recipient(s)`,
        ip: clientIp(request),
      });
      await Promise.all(
        issuedTokens.map((issued) =>
          notifier.deliver({
            envelope: envelope._id.toString(),
            recipientEmail: issued.email,
            type: "invite",
            idempotencyKey: `invite:${envelope._id}:${issued.email}`,
            subject: body.subject,
            linkPath: `/sign/${issued.token}`,
          }),
        ),
      );
    }

    const detail = await getEnvelopeDetail(envelope._id.toString(), session.userId);
    return ok(
      {
        envelope: detail,
        signingLinks: issuedTokens.map((issued) => ({
          email: issued.email,
          url: `/sign/${issued.token}`,
        })),
      },
      201,
    );
  } catch (error) {
    if (storedKey) await storage.delete(storedKey).catch(() => undefined);
    if (isDuplicateKey(error)) {
      return fail("Could not create the envelope", 409);
    }
    return handleError(error);
  }
}
