import { getSession } from "@/lib/auth";
import { fail, handleError, ok, paginate } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { getEnvelopeForUser, getAuditPage } from "@/lib/queries";
import { listNotifications } from "@/lib/notify";

type Context = RouteContext<"/api/envelopes/[id]/audit">;

export async function GET(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const envelope = await getEnvelopeForUser(id, session.userId);
    if (!envelope) return fail("Envelope not found", 404);

    const { page, limit } = paginate(new URL(request.url).searchParams);
    const audit = await getAuditPage(id, page, limit);
    const notifications = await listNotifications(envelope._id);
    return ok({ audit, notifications });
  } catch (error) {
    return handleError(error);
  }
}
