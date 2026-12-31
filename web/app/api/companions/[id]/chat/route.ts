import { requireViewer, jsonHeaders } from "../../../../../lib/auth";
import { addMessage, getCompanion, listMemories, listMessages, touchMemories } from "../../../../../lib/store";
import { replyAsCompanion } from "../../../../../lib/companion/runtime";
import { enforceRateLimit } from "../../../../../lib/rateLimit";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await ctx.params;
  const companion = await getCompanion(id, identity.sub);
  if (!companion) return Response.json({ error: "not found" }, { status: 404, headers: jsonHeaders() });
  const body = (await request.json()) as { text?: string };
  const text = (body.text ?? "").trim();
  if (!text) return Response.json({ error: "empty" }, { status: 400, headers: jsonHeaders() });
  if (text.length > 4000) {
    return Response.json({ error: "Message is too long." }, { status: 400, headers: jsonHeaders() });
  }
  const limited = await enforceRateLimit(identity.sub, "chat");
  if (limited) return limited;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(new TextEncoder().encode(sse(event, data)));
      };
      try {
        await addMessage({ companionId: id, role: "user", body: text });
        const memories = await listMemories(id);
        const history = (await listMessages(id)).map((m) => ({
          role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
          content: m.body,
        }));
        const turn = await replyAsCompanion(companion, text, memories, history.slice(0, -1));
        await touchMemories(turn.retrievedIds);
        const parts = turn.text.split(/(\s+)/);
        let acc = "";
        for (const part of parts) {
          acc += part;
          send("token", { token: part });
        }
        await addMessage({
          companionId: id,
          role: "companion",
          body: turn.text,
          confidence: turn.confidence,
          guessing: turn.guessing,
        });
        send("done", {
          message: {
            id: `done-${Date.now()}`,
            role: "companion",
            body: turn.text,
            confidence: turn.confidence,
            guessing: turn.guessing,
          },
          conscience: turn.conscience,
        });
        void acc;
      } catch (error) {
        send("error", { error: error instanceof Error ? error.message : "chat failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { ...jsonHeaders(), "content-type": "text/event-stream" },
  });
}
