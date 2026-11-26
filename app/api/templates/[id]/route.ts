import { getSession } from "@/lib/auth";
import { fail, handleError, isDuplicateKey, ok, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { fieldToDTO, getTemplateForUser } from "@/lib/queries";
import { Template } from "@/models/Template";

type Context = RouteContext<"/api/templates/[id]">;

export async function GET(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const template = await getTemplateForUser(id, session.userId);
    if (!template) return fail("Template not found", 404);

    return ok({
      template: {
        id: template._id.toString(),
        name: template.name,
        description: template.description,
        documentName: template.documentName,
        documentHash: template.documentHash,
        fields: template.fields.map(fieldToDTO),
        useCount: template.useCount ?? 0,
        createdAt: template.createdAt.toISOString(),
        updatedAt: template.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    const body = schemas.templateUpdate.parse(await readJson(request));
    await connectDB();

    const template = await getTemplateForUser(id, session.userId);
    if (!template) return fail("Template not found", 404);

    if (body.name && body.name !== template.name) {
      if (await Template.exists({ owner: session.userId, name: body.name })) {
        return fail("A template with that name already exists", 409);
      }
    }

    if (body.name !== undefined) template.name = body.name;
    if (body.description !== undefined) template.description = body.description;
    if (body.fields !== undefined) template.set("fields", body.fields);
    try {
      await template.save();
    } catch (error) {
      if (isDuplicateKey(error)) {
        return fail("A template with that name already exists", 409);
      }
      throw error;
    }

    return ok({
      template: {
        id: template._id.toString(),
        name: template.name,
        description: template.description,
        documentName: template.documentName,
        documentHash: template.documentHash,
        fields: template.fields.map(fieldToDTO),
        useCount: template.useCount ?? 0,
        createdAt: template.createdAt.toISOString(),
        updatedAt: template.updatedAt.toISOString(),
      },
    });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: Context) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    const { id } = schemas.idParam.parse(await context.params);
    await connectDB();

    const template = await getTemplateForUser(id, session.userId);
    if (!template) return fail("Template not found", 404);
    await template.deleteOne();
    return ok({ ok: true });
  } catch (error) {
    return handleError(error);
  }
}
