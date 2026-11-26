import { fail, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return fail("Not signed in", 401);
  return ok({ user: session });
}
