import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, handleError } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getEnvelopeForUser } from "@/lib/queries";
import { storage } from "@/lib/storage";

type Context = RouteContext<"/api/envelopes/[id]/document">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);
    const bytes = await storage.get(envelope.storageKey);
    if (!bytes) return fail("Document is no longer available", 404);

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": envelope.contentType,
        "Content-Disposition": `inline; filename="${envelope.documentName.replace(/["\r\n]/g, "")}"`,
        "Cache-Control": "no-store",
        "X-Document-Hash": envelope.documentHash,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
