"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { readApiError, readSse } from "../../../lib/client/api";
import { PRODUCT } from "../../../lib/brand";

type Trait = {
  id: string;
  label: string;
  layer: string;
  confidence: number;
  guessing: boolean;
  evidence: { quote: string; sourceKind: string }[];
};

type Companion = {
  id: string;
  name: string;
  handle: string | null;
  avatar_url: string | null;
  source_kind: string;
  disclosure: string;
  traits: Trait[];
  files: Record<string, string>;
};

type ChatMsg = {
  id: string;
  role: string;
  body: string;
  confidence: number | null;
  guessing: boolean;
};

const FILE_ORDER = [
  "WORKFLOW.md",
  "KNOWLEDGE.md",
  "SKILL.md",
  "TOOLS.md",
  "CONTEXT.md",
  "HANDOFF.md",
  "EVALS.md",
  "USER.md",
  "CONSCIENCE.md",
  "COMMITMENTS.md",
  "LESSONS.md",
  "SUBJECT.md",
  "SOUL.md",
  "PERSONA.md",
  "MEMORY.md",
  "GUARDRAILS.md",
];

export default function CompanionPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [companion, setCompanion] = useState<Companion | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState("SOUL.md");
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);

  async function load() {
    const res = await fetch(`/api/companions/${params.id}`, { cache: "no-store" });
    if (res.status === 404) {
      setError("Companion not found.");
      return;
    }
    const data = await res.json();
    setCompanion(data.companion);
    setMessages(data.messages ?? []);
  }

  useEffect(() => {
    void load();
  }, [params.id]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [messages, draft]);

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setBusy(true);
    setDraft("");
    setMessages((m) => [...m, { id: "local", role: "user", body: text, confidence: null, guessing: false }]);
    const res = await fetch(`/api/companions/${params.id}/chat`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) {
      setError(await readApiError(res));
      setBusy(false);
      return;
    }
    let acc = "";
    await readSse(res, (event, data) => {
      const payload = data as { token?: string; message?: ChatMsg; error?: string };
      if (event === "token" && payload.token) {
        acc += payload.token;
        setDraft(acc);
      }
      if (event === "done" && payload.message) {
        setMessages((m) => [...m, payload.message!]);
        setDraft("");
      }
      if (event === "error") setError(payload.error || "Chat failed");
    });
    setBusy(false);
  }

  async function destroy() {
    if (!confirm("Delete this companion and all of its data?")) return;
    await fetch(`/api/companions/${params.id}`, { method: "DELETE" });
    router.push("/");
  }

  if (error && !companion) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p>{error}</p>
        <button className="mt-4 underline" onClick={() => router.push("/")}>
          Back
        </button>
      </main>
    );
  }
  if (!companion) {
    return <main className="px-6 py-16 font-mono text-sm">Loading companion…</main>;
  }

  return (
    <main className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 gap-6 px-4 py-6 lg:grid-cols-[320px_1fr_300px]">
      <aside className="paper-card h-fit rounded-3xl p-5">
        <button className="font-mono text-[11px] uppercase text-ink/50" onClick={() => router.push("/")}>
          ← {PRODUCT.name}
        </button>
        <div className="mt-4 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={companion.avatar_url || "/avatar.svg"} alt="" className="h-16 w-16 rounded-full object-cover" />
          <div>
            <h1 className="font-serif text-3xl leading-none">{companion.name}</h1>
            <p className="mt-1 font-mono text-[11px] uppercase text-copper">{companion.handle || companion.source_kind}</p>
          </div>
        </div>
        <p className="sim-banner mt-4 rounded-full bg-ink px-3 py-1 text-center font-mono text-[10px] uppercase text-paper">
          {PRODUCT.simulationLabel}
        </p>
        <p className="mt-4 text-sm text-ink/70">{companion.disclosure}</p>
        <div className="mt-6 space-y-3">
          {companion.traits.map((t) => (
            <div key={t.id} className="rounded-2xl bg-paper2/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[10px] uppercase text-ink/50">{t.layer}</p>
                <p className="font-mono text-[10px]">{Math.round(t.confidence * 100)}%</p>
              </div>
              <p className="mt-1 text-sm">{t.label}</p>
              {t.guessing ? <p className="mt-1 text-xs text-copper">Guessing</p> : null}
              <p className="mt-2 font-mono text-[11px] text-ink/60">“{t.evidence[0]?.quote}”</p>
            </div>
          ))}
        </div>
        <button onClick={() => void destroy()} className="mt-6 w-full rounded-full border border-copper/40 py-2 text-sm text-copper">
          Delete companion and all data
        </button>
      </aside>

      <section className="paper-card flex min-h-[70vh] flex-col rounded-3xl">
        <div ref={scroller} className="flex-1 space-y-4 overflow-y-auto p-5">
          {messages.map((m) => (
            <div key={m.id} className={m.role === "user" ? "ml-10" : "mr-6"}>
              <p className="font-mono text-[10px] uppercase text-ink/40">
                {m.role === "user" ? "You" : companion.name}
                {m.guessing ? " · guessing" : ""}
                {m.confidence != null ? ` · ${Math.round(m.confidence * 100)}%` : ""}
              </p>
              <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{m.body}</p>
            </div>
          ))}
          {draft ? (
            <div className="mr-6">
              <p className="font-mono text-[10px] uppercase text-ink/40">{companion.name} · streaming</p>
              <p className="mt-1 whitespace-pre-wrap text-[15px] leading-relaxed">{draft}</p>
            </div>
          ) : null}
        </div>
        <form
          className="border-t border-ink/10 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask this simulation of ${companion.name}…`}
              className="flex-1 rounded-full border border-ink/10 bg-white/80 px-4 py-3 outline-none"
            />
            <button disabled={busy} className="rounded-full bg-ink px-4 py-3 text-sm text-paper">
              Send
            </button>
          </div>
        </form>
      </section>

      <aside className="paper-card flex max-h-[80vh] flex-col rounded-3xl p-4">
        <p className="font-mono text-[11px] uppercase text-ink/50">Auditable layers</p>
        <div className="mt-3 flex flex-wrap gap-1">
          {FILE_ORDER.map((name) => (
            <button
              key={name}
              onClick={() => setFile(name)}
              className={`rounded-full px-2 py-1 font-mono text-[10px] ${file === name ? "bg-ink text-paper" : "bg-paper2"}`}
            >
              {name.replace(".md", "")}
            </button>
          ))}
        </div>
        <pre className="mt-3 flex-1 overflow-auto whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-ink/80">
          {companion.files[file] || "—"}
        </pre>
      </aside>
    </main>
  );
}
