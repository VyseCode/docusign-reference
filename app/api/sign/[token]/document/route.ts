import { NextResponse } from "next/server";
import { clientIp, fail, handleError } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { tokenParam } from "@/lib/schemas";
import { storage } from "@/lib/storage";
import { sha256 } from "@/lib/hash";
import { appendAudit, resolveToken } from "@/lib/signing";
import { rateLimit, rateLimitResponse } from "@/lib/ratelimit";

type Context = RouteContext<"/api/sign/[token]/document">;

export async function GET(request: Request, context: Context) {
  try {
    const limited = rateLimit(`sign-doc:${clientIp(request)}`, 50, 60_000);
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

    const bytes = await storage.get(resolved.envelope.storageKey);
    if (!bytes) return fail("Document is no longer available", 404);

    if (sha256(bytes) !== resolved.envelope.documentHash) {
      await appendAudit({
        envelope: resolved.envelope._id,
        type: "hash_mismatch",
        actor: resolved.recipient.email,
        actorRole: "signer",
        detail: "Stored document bytes failed SHA-256 verification",
        ip: clientIp(request),
      });
      return fail("Document integrity check failed", 409);
    }

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": resolved.envelope.contentType,
        "Content-Disposition": `inline; filename="${resolved.envelope.documentName.replace(/["\r\n]/g, "")}"`,
        "Cache-Control": "no-store",
        "X-Document-Hash": resolved.envelope.documentHash,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
