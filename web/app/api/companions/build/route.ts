import { randomUUID } from "node:crypto";
import { requireViewer, jsonHeaders } from "../../../../lib/auth";
import { ingestPublicInput } from "../../../../lib/ingest/public";
import { parseUpload } from "../../../../lib/ingest/parsers";
import { runPipeline } from "../../../../lib/engine/pipeline";
import { adaCompile, adaMemories, ADA_AVATAR, ADA_HANDLE, ADA_NAME } from "../../../../lib/demo/ada";
import { addLog, addMemories, addMessage, insertCompanion } from "../../../../lib/store";
import { enforceRateLimit } from "../../../../lib/rateLimit";
import type { NormalizedMessage, SourceKind } from "../../../../lib/engine/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function sse(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const limited = await enforceRateLimit(identity.sub, "build");
  if (limited) return limited;

  const form = await request.formData();
  const demo = form.get("demo") === "1";
  const source = String(form.get("source") ?? "").trim();
  const uploaderName = String(form.get("uploaderName") ?? "").trim();
  const file = form.get("file");

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(new TextEncoder().encode(sse(event, data)));
      };
      try {
        send("progress", { stage: "consent", progress: 8, detail: "Checking sources and consent" });
        if (demo) {
          send("progress", { stage: "demo", progress: 40, detail: "Loading Ada Vale demo persona" });
          const compiled = adaCompile();
          const row = await insertCompanion({
            ownerSub: identity.sub,
            name: ADA_NAME,
            handle: ADA_HANDLE,
            avatarUrl: ADA_AVATAR,
            sourceKind: "demo",
            compiled,
            ingestMeta: { demo: true },
          });
          await addMemories(row.id, adaMemories());
          await addMessage({
            companionId: row.id,
            role: "companion",
            body: `I'm an AI simulation of ${ADA_NAME}, not a real person. Ask about values, voice, or how the extraction pipeline works.`,
            confidence: 0.99,
            guessing: false,
          });
          send("progress", { stage: "done", progress: 100, detail: "Demo companion ready" });
          send("done", { id: row.id });
          controller.close();
          return;
        }

        const messages: NormalizedMessage[] = [];
        let name = "Companion";
        let handle: string | undefined;
        let avatarUrl: string | undefined;
        let sourceKind: SourceKind = "public_trace";
        const notes: string[] = [];

        if (file instanceof File && file.size > 0) {
          if (file.size > 8_000_000) throw new Error("File too large (8MB max).");
          const text = await file.text();
          const parsed = parseUpload(file.name, text, uploaderName || undefined);
          if (parsed.error) throw new Error(parsed.error);
          if (!parsed.messages.length) {
            throw new Error("No uploader messages found. Set your name in the export.");
          }
          messages.push(...parsed.messages);
          sourceKind = parsed.sourceKind;
          name = uploaderName || parsed.participants[0] || file.name;
          notes.push(`Upload ${file.name}: modelled ${parsed.messages.length} uploader messages.`);
        }

        if (source) {
          send("progress", { stage: "fetch", progress: 20, detail: "Fetching public traces" });
          const trace = await ingestPublicInput(source);
          messages.push(...trace.messages);
          name = trace.name || name;
          handle = trace.handle;
          avatarUrl = trace.avatarUrl;
          if (!file) sourceKind = "public_trace";
          if (trace.note) notes.push(trace.note);
        }

        if (!messages.length) throw new Error("Provide a URL, @username, upload, or use the demo.");

        const compiled = await runPipeline({
          messages,
          sourceKind,
          subjectName: name,
          onProgress: (p) => send("progress", p),
        });
        const row = await insertCompanion({
          ownerSub: identity.sub,
          name,
          handle,
          avatarUrl,
          sourceKind,
          compiled,
          ingestMeta: { notes, messageCount: messages.length },
        });
        const memories = messages.slice(0, 40).map((m, i) => ({
          id: randomUUID(),
          body: m.text.slice(0, 500),
          createdAt: m.timestamp || new Date().toISOString(),
          lastAccess: new Date().toISOString(),
          importance: sourceKind === "ai_chat" ? 7 : 5,
          kind: "observation" as const,
          sourceLogId: m.source,
        }));
        await addMemories(row.id, memories);
        await addLog(row.id, "compile", { notes, count: messages.length });
        await addMessage({
          companionId: row.id,
          role: "companion",
          body: `I'm an AI simulation of ${name}, not the real person. ${compiled.disclosure}`,
          confidence: 0.99,
          guessing: false,
        });
        send("done", { id: row.id });
      } catch (error) {
        send("error", { error: error instanceof Error ? error.message : "Build failed" });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      ...jsonHeaders(),
      "content-type": "text/event-stream",
    },
  });
}
