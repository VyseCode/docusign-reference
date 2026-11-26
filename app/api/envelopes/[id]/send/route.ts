import { getSession } from "@/lib/auth";
import { fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getEnvelopeForUser, getEnvelopeDetail } from "@/lib/queries";
import { appendAudit, newTokenData } from "@/lib/signing";
import { notifier } from "@/lib/notify";

type Context = RouteContext<"/api/envelopes/[id]/send">;

export async function POST(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    if (envelope.status !== "draft") {
      return ok({ alreadySent: true, status: envelope.status });
    }
    if (envelope.recipients.length === 0) {
      return fail("Add at least one recipient before sending", 400);
    }

    const tokens: Array<{ email: string; token: string }> = [];
    for (const recipient of envelope.recipients) {
      const issued = newTokenData();
      recipient.tokenHash = issued.tokenHash;
      recipient.tokenIssuedAt = issued.tokenIssuedAt;
      recipient.tokenExpiresAt = issued.tokenExpiresAt;
      recipient.status = "pending";
      tokens.push({ email: recipient.email, token: issued.token });
    }
    envelope.status = "sent";
    await envelope.save();

    await appendAudit({
      envelope: envelope._id,
      type: "envelope_sent",
      actor: session.email,
      actorRole: "sender",
      detail: `Sent to ${tokens.length} recipient(s)`,
    });
    await Promise.all(
      tokens.map((issued) =>
        notifier.deliver({
          envelope: envelope._id.toString(),
          recipientEmail: issued.email,
          type: "invite",
          idempotencyKey: `invite:${envelope._id}:${issued.email}`,
          subject: envelope.subject,
          linkPath: `/sign/${issued.token}`,
        }),
      ),
    );

    const detail = await getEnvelopeDetail(id, session.userId);
    return ok({
      status: "sent",
      envelope: detail,
      signingLinks: tokens.map((issued) => ({
        email: issued.email,
        url: `/sign/${issued.token}`,
      })),
    });
  } catch (error) {
    return handleError(error);
  }
}
