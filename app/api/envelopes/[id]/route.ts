import { getSession } from "@/lib/auth";
import { clientIp, fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import {
  getEnvelopeDetail,
  getEnvelopeForUser,
} from "@/lib/queries";
import { FieldValue } from "@/models/FieldValue";
import { AuditEvent } from "@/models/AuditEvent";
import { Notification } from "@/models/Notification";
import { Certificate } from "@/models/Certificate";
import { appendAudit } from "@/lib/signing";

type Context = RouteContext<"/api/envelopes/[id]">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const detail = await getEnvelopeDetail(id, session.userId);
    if (!detail) return fail("Envelope not found", 404);
    return ok({ envelope: detail });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    const body = schemas.envelopeUpdate.parse(await readJson(request));
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    if (envelope.status !== "draft") {
      return fail("Only draft envelopes can be edited", 409);
    }

    if (body.title !== undefined) envelope.title = body.title;
    if (body.subject !== undefined) envelope.subject = body.subject;
    if (body.message !== undefined) envelope.message = body.message;
    if (body.recipients !== undefined) {
      envelope.set(
        "recipients",
        body.recipients.map((recipient, index) => ({
          email: recipient.email,
          name: recipient.name,
          role: recipient.role,
          signingOrder: recipient.signingOrder || index + 1,
          status: "pending",
          tokenHash: "",
          tokenIssuedAt: null,
          tokenExpiresAt: null,
          signedAt: null,
          declinedAt: null,
          lastViewedAt: null,
          reassignedFrom: "",
        })),
      );
    }
    await envelope.save();

    await appendAudit({
      envelope: envelope._id,
      type: "envelope_updated",
      actor: session.email,
      actorRole: "sender",
      detail: "Updated draft envelope",
      ip: clientIp(request),
    });

    const detail = await getEnvelopeDetail(id, session.userId);
    return ok({ envelope: detail });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    if (envelope.status !== "draft") {
      return fail("Only draft envelopes can be deleted", 409);
    }

    await Promise.all([
      FieldValue.deleteMany({ envelope: envelope._id }),
      AuditEvent.deleteMany({ envelope: envelope._id }),
      Notification.deleteMany({ envelope: envelope._id }),
      Certificate.deleteMany({ envelope: envelope._id }),
    ]);
    await envelope.deleteOne();
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
