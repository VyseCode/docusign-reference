import { getSession } from "@/lib/auth";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getEnvelopeForUser, getEnvelopeDetail } from "@/lib/queries";
import { appendAudit, newTokenData } from "@/lib/signing";
import { notifier } from "@/lib/notify";

type Context = RouteContext<"/api/envelopes/[id]/reassign">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    const body = schemas.reassign.parse(await readJson(request));
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    if (envelope.status !== "sent") {
      return fail("Only open envelopes can be reassigned", 409);
    }

    const recipient = envelope.recipients.find(
      (item) => item._id.toString() === body.recipientId,
    );
    if (!recipient) return fail("Recipient not found on this envelope", 404);
    if (recipient.status === "completed" || recipient.status === "declined") {
      return fail("Only pending recipients can be reassigned", 409);
    }

    const duplicate = envelope.recipients.some(
      (item) =>
        item._id.toString() !== body.recipientId &&
        item.email.toLowerCase() === body.email,
    );
    if (duplicate) return fail("That email is already a recipient", 409);

    const previousEmail = recipient.email;
    const issued = newTokenData();
    recipient.email = body.email;
    recipient.name = body.name;
    recipient.reassignedFrom = previousEmail;
    recipient.status = "pending";
    recipient.tokenHash = issued.tokenHash;
    recipient.tokenIssuedAt = issued.tokenIssuedAt;
    recipient.tokenExpiresAt = issued.tokenExpiresAt;
    recipient.signedAt = null;
    recipient.lastViewedAt = null;
    await envelope.save();

    await appendAudit({
      envelope: envelope._id,
      type: "recipient_reassigned",
      actor: session.email,
      actorRole: "sender",
      detail: `${previousEmail} reassigned to ${body.email}; previous link invalidated`,
    });
    await Promise.all([
      notifier.deliver({
        envelope: envelope._id.toString(),
        recipientEmail: body.email,
        type: "reassigned",
        idempotencyKey: `reassigned:${envelope._id}:${body.email}`,
        subject: `You are now a signer: ${envelope.title}`,
        linkPath: `/sign/${issued.token}`,
      }),
      notifier.deliver({
        envelope: envelope._id.toString(),
        recipientEmail: previousEmail,
        type: "voided",
        idempotencyKey: `reassigned-old:${envelope._id}:${previousEmail}`,
        subject: `Your signing link was revoked: ${envelope.title}`,
        linkPath: "",
      }),
    ]);

    return ok({
      status: "reassigned",
      previousEmail,
      envelope: await getEnvelopeDetail(id, session.userId),
      signingLink: `/sign/${issued.token}`,
    });
  } catch (error) {
    return handleError(error);
  }
}
