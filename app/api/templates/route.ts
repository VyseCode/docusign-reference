import { getSession } from "@/lib/auth";
import { fail, handleError, isDuplicateKey, ok, paginate, readJson } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { schemas } from "@/lib/schemas";
import { fieldToDTO, listTemplates } from "@/lib/queries";
import { Template } from "@/models/Template";
import { prepareDocument } from "@/lib/documents";
import { storage } from "@/lib/storage";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);
    await connectDB();

    const { searchParams } = new URL(request.url);
    const result = await listTemplates(session.userId, {
      q: searchParams.get("q")?.trim() || undefined,
      sort: searchParams.get("sort") ?? undefined,
      ...paginate(searchParams),
    });
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSession();
    if (!session) return fail("You must be signed in", 401);

    const body = schemas.templateCreate.parse(await readJson(request));
    const prepared = prepareDocument(body.document);
    if (!prepared) {
      return fail("Document must be valid and no larger than 2 MB", 400);
    }

    await connectDB();
    if (await Template.exists({ owner: session.userId, name: body.name })) {
      return fail("A template with that name already exists", 409);
    }

    await storage.put(prepared.storageKey, prepared.bytes);
    let template;
    try {
      template = await Template.create({
        owner: session.userId,
        name: body.name,
        description: body.description,
        documentName: prepared.name,
        storageKey: prepared.storageKey,
        documentHash: prepared.documentHash,
        documentBytes: prepared.documentBytes,
        contentType: prepared.contentType,
        fields: body.fields,
        useCount: 0,
      });
    } catch (error) {
      await storage.delete(prepared.storageKey);
      if (isDuplicateKey(error)) {
        return fail("A template with that name already exists", 409);
      }
      throw error;
    }

    return ok(
      {
        template: {
          id: template._id.toString(),
          name: template.name,
          description: template.description,
          documentName: template.documentName,
          documentHash: template.documentHash,
          fields: template.fields.map(fieldToDTO),
          useCount: 0,
          createdAt: template.createdAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    return handleError(error);
  }
}
