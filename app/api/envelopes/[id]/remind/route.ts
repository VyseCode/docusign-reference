import { getSession } from "@/lib/auth";
import { clientIp, fail, handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getEnvelopeForUser } from "@/lib/queries";
import { appendAudit } from "@/lib/signing";
import { notifier } from "@/lib/notify";
import { rateLimit, rateLimitResponse } from "@/lib/ratelimit";

type Context = RouteContext<"/api/envelopes/[id]/remind">;

export async function POST(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const limited = rateLimit(`remind:${id}:${clientIp(request)}`, 5, 3_600_000);
    if (!limited.ok) {
      return fail(rateLimitResponse(limited.retryAfter).error, 429, {
        retryAfter: limited.retryAfter,
      });
    }

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    if (envelope.status !== "sent") {
      return fail("Only open envelopes can be reminded", 409);
    }

    const pending = envelope.recipients.filter(
      (recipient) => recipient.status === "pending" || recipient.status === "viewed",
    );
    if (pending.length === 0) {
      return fail("Everyone has already responded", 409);
    }

    const day = new Date().toISOString().slice(0, 10);
    const results = await Promise.all(
      pending.map((recipient) =>
        notifier.deliver({
          envelope: envelope._id.toString(),
          recipientEmail: recipient.email,
          type: "reminder",
          idempotencyKey: `reminder:${envelope._id}:${recipient.email}:${day}`,
          subject: `Reminder: ${envelope.title}`,
          linkPath: "",
        }),
      ),
    );

    if (results.some((result) => result.created)) {
      await appendAudit({
        envelope: envelope._id,
        type: "reminder_sent",
        actor: session.email,
        actorRole: "sender",
        detail: `Reminded ${pending.length} recipient(s)`,
        ip: clientIp(request),
      });
    }

    return ok({
      reminded: pending.length,
      newlyLogged: results.filter((result) => result.created).length,
    });
  } catch (error) {
    return handleError(error);
  }
}
