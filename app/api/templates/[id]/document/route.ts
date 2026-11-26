import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { fail, handleError } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getTemplateForUser } from "@/lib/queries";
import { storage } from "@/lib/storage";

type Context = RouteContext<"/api/templates/[id]/document">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const template = await getTemplateForUser(id, session.userId);
    if (!template) return fail("Template not found", 404);
    const bytes = await storage.get(template.storageKey);
    if (!bytes) return fail("Document is no longer available", 404);

    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": template.contentType,
        "Content-Disposition": `inline; filename="${template.documentName.replace(/["\r\n]/g, "")}"`,
        "Cache-Control": "no-store",
        "X-Document-Hash": template.documentHash,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
