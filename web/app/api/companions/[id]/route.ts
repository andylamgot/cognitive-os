import { requireViewer, jsonHeaders } from "../../../../lib/auth";
import { deleteCompanion, getCompanion, listMessages } from "../../../../lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await ctx.params;
  const companion = await getCompanion(id, identity.sub);
  if (!companion) return Response.json({ error: "not found" }, { status: 404, headers: jsonHeaders() });
  const messages = await listMessages(id);
  return Response.json({ companion, messages }, { headers: jsonHeaders() });
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await ctx.params;
  const ok = await deleteCompanion(id, identity.sub);
  if (!ok) return Response.json({ error: "not found" }, { status: 404, headers: jsonHeaders() });
  return Response.json({ deleted: true }, { headers: jsonHeaders() });
}
