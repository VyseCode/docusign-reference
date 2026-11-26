import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { fail, handleError, ok, readJson } from "@/lib/api";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { schemas } from "@/lib/schemas";
import { rateLimit, rateLimitResponse } from "@/lib/ratelimit";
import { clientIp } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const limited = rateLimit(`login:${clientIp(request)}`, 12, 60_000);
    if (!limited.ok) {
      return fail(rateLimitResponse(limited.retryAfter).error, 429, {
        retryAfter: limited.retryAfter,
      });
    }

    const body = schemas.login.parse(await readJson(request));
    await connectDB();

    const user = await User.findOne({ email: body.email }).select("+password");
    if (!user || !(await bcrypt.compare(body.password, user.password))) {
      return fail("Incorrect email or password", 401);
    }

    const token = await signSession({
      userId: user._id.toString(),
      email: user.email,
      name: user.name,
    });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());

    return ok({
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
