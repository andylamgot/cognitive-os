import { requireViewer, jsonHeaders } from "../../../../../lib/auth";
import { addMemories, appendFile, getCompanion, listMemories } from "../../../../../lib/store";
import { reflect } from "../../../../../lib/memory/reflect";
import { enforceRateLimit } from "../../../../../lib/rateLimit";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await ctx.params;
  const companion = await getCompanion(id, identity.sub);
  if (!companion) return Response.json({ error: "not found" }, { status: 404, headers: jsonHeaders() });
  const limited = await enforceRateLimit(identity.sub, "chat");
  if (limited) return limited;
  const memories = await listMemories(id);
  const result = reflect(memories, memories);
  const stored = result.insights.map((ins) => ({ ...ins, id: randomUUID() }));
  await addMemories(id, stored);
  for (const cand of result.candidates) {
    if (!cand.accepted) continue;
    const stamp = `\n- [${new Date().toISOString()}] ${cand.body} (confidence ${cand.confidence.toFixed(2)}; logs ${cand.sourceLogIds.join(",")})\n`;
    await appendFile(id, identity.sub, cand.target, stamp);
  }
  return Response.json({ insights: stored.length, promotions: result.candidates }, { headers: jsonHeaders() });
}
