import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getEnvelopeForUser, getEnvelopeDetail } from "@/lib/queries";
import { appendAudit } from "@/lib/signing";
import { notifier } from "@/lib/notify";

type Context = RouteContext<"/api/envelopes/[id]/void">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    const { reason } = schemas.void.parse(await readJson(request));
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    if (envelope.status === "completed") {
      return fail("A completed envelope cannot be voided", 409);
    }
    if (envelope.status === "voided") {
      return ok({ status: "voided", alreadyVoided: true });
    }
    if (envelope.status === "declined") {
      return fail("A declined envelope cannot be voided", 409);
    }
    if (envelope.status === "draft") {
      return fail("Draft envelopes should be deleted instead", 409);
    }

    const hadSignature = envelope.signedCount > 0;
    envelope.status = "voided";
    envelope.voidedAt = new Date();
    envelope.voidReason = reason;
    await envelope.save();

    await appendAudit({
      envelope: envelope._id,
      type: "envelope_voided",
      actor: session.email,
      actorRole: "sender",
      detail: hadSignature
        ? `Voided after ${envelope.signedCount} signature(s): ${reason}`
        : `Voided: ${reason}`,
    });
    await Promise.all(
      envelope.recipients.map((recipient) =>
        notifier.deliver({
          envelope: envelope._id.toString(),
          recipientEmail: recipient.email,
          type: "voided",
          idempotencyKey: `voided:${envelope._id}:${recipient.email}`,
          subject: `Cancelled: ${envelope.title}`,
          linkPath: "",
        }),
      ),
    );

    return ok({
      status: "voided",
      hadSignature,
      envelope: await getEnvelopeDetail(id, session.userId),
    });
  } catch (error) {
    return handleError(error);
  }
}
