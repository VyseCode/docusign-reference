import { clientIp, fail, handleError, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { tokenParam, schemas } from "@/lib/schemas";
import { Envelope } from "@/models/Envelope";
import { User } from "@/models/User";
import { resolveToken, tokenStatus, appendAudit } from "@/lib/signing";
import { notifier } from "@/lib/notify";
import { rateLimit, rateLimitResponse } from "@/lib/ratelimit";

type Context = RouteContext<"/api/sign/[token]/decline">;

export async function POST(request: Request, context: Context) {
  try {
    const ip = clientIp(request);
    const limited = rateLimit(`sign-decline:${ip}`, 15, 60_000);
    if (!limited.ok) {
      return fail(rateLimitResponse(limited.retryAfter).error, 429, {
        retryAfter: limited.retryAfter,
      });
    }

    const params = await context.params;
    const token = tokenParam.parse(params.token);
    const { reason } = schemas.decline.parse(await readJson(request));
    await connectDB();

    const resolved = await resolveToken(token);
    if (!resolved) return fail("This signing link is not valid", 404);

    const state = tokenStatus(resolved);
    if (state === "expired") return fail("This signing link has expired", 410);
    if (state !== "ok") {
      return fail("You have already responded to this envelope", 409);
    }

    const { envelope, recipient } = resolved;
    const result = await Envelope.updateOne(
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
          "recipients.$.status": "declined",
          "recipients.$.declinedAt": new Date(),
        },
      },
    );

    if (result.modifiedCount > 0) {
      await appendAudit({
        envelope: envelope._id,
        type: "recipient_declined",
        actor: recipient.email,
        actorRole: "signer",
        detail: `Declined: ${reason.slice(0, 300)}`,
        ip,
        userAgent: request.headers.get("user-agent") ?? "",
      });
      await Envelope.updateOne(
        { _id: envelope._id, status: "sent" },
        { $set: { status: "declined" } },
      );
      const sender = await User.findById(envelope.sender)
        .select("email")
        .lean();
      if (sender) {
        await notifier.deliver({
          envelope: envelope._id.toString(),
          recipientEmail: sender.email,
          type: "declined",
          idempotencyKey: `declined:${envelope._id}:${recipient.email}`,
          subject: `Declined: ${envelope.title}`,
          linkPath: "",
        });
      }
    }

    return ok({ status: "declined", alreadyResponded: result.modifiedCount === 0 });
  } catch (error) {
    if (error instanceof Error && error.message.includes("Invalid signing link")) {
      return fail("This signing link is not valid", 404);
    }
    return handleError(error);
  }
}
