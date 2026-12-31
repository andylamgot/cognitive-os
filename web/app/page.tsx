"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { readApiError, readSse } from "../lib/client/api";
import { LAYERS, MIND_FRAME, PRODUCT } from "../lib/brand";

type CompanionCard = {
  id: string;
  name: string;
  handle: string | null;
  avatar_url: string | null;
  source_kind: string;
  disclosure: string;
};

type Progress = { stage: string; progress: number; detail: string };

export default function HomePage() {
  const router = useRouter();
  const [source, setSource] = useState("");
  const [uploaderName, setUploaderName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [companions, setCompanions] = useState<CompanionCard[]>([]);
  const [llm, setLlm] = useState<{ available: boolean } | null>(null);
  const [me, setMe] = useState<string>("");

  useEffect(() => {
    void (async () => {
      const [list, status, who] = await Promise.all([
        fetch("/api/companions", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/health", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/me", { cache: "no-store" }).then((r) => r.json()),
      ]);
      setCompanions(list.companions ?? []);
      setLlm(status.llm);
      setMe(who.name || who.email || "local preview");
    })();
  }, []);

  const canBuild = useMemo(
    () => consent && Boolean(source.trim() || file),
    [consent, source, file],
  );

  async function build(demo = false) {
    setError(null);
    setProgress({ stage: "start", progress: 5, detail: "Starting compile" });
    const body = new FormData();
    if (demo) body.set("demo", "1");
    if (source.trim()) body.set("source", source.trim());
    if (uploaderName.trim()) body.set("uploaderName", uploaderName.trim());
    if (file) body.set("file", file);
    const res = await fetch("/api/companions/build", { method: "POST", body });
    if (!res.ok) {
      setError(await readApiError(res));
      setProgress(null);
      return;
    }
    let companionId = "";
    try {
      await readSse(res, (event, data) => {
        const payload = data as { stage?: string; progress?: number; detail?: string; id?: string; error?: string };
        if (event === "progress") {
          setProgress({
            stage: payload.stage ?? "work",
            progress: payload.progress ?? 0,
            detail: payload.detail ?? "",
          });
        }
        if (event === "error") {
          setError(payload.error || "Build failed");
        }
        if (event === "done" && payload.id) companionId = payload.id;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Build failed");
      setProgress(null);
      return;
    }
    if (companionId) router.push(`/companions/${companionId}`);
    else setProgress(null);
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <header className="flex items-start justify-between gap-6">
        <div>
          <p className="sim-banner font-mono text-[11px] uppercase text-copper">{PRODUCT.poweredBy}</p>
          <h1 className="mt-3 font-serif text-5xl leading-tight tracking-tight">{PRODUCT.tagline}</h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink/75">
            Compile a public URL, an @handle, or a chat export into an auditable companion. Public
            traces for voice. Private exports for conscience signals. Everything runs through PII
            scrubbing, denoising, and the MindOS 12-module engine. The result is a simulation — never
            the real person.
          </p>
        </div>
        <div className="hidden min-w-44 paper-card rounded-2xl p-4 text-sm sm:block">
          <p className="font-mono text-[11px] uppercase text-ink/50">Viewer</p>
          <p className="mt-1">{me}</p>
          <p className="mt-3 font-mono text-[11px] uppercase text-ink/50">LLM</p>
          <p className="mt-1">{llm?.available ? "Live model bound" : "Demo heuristics (no key)"}</p>
        </div>
      </header>

      <section className="paper-card mt-10 rounded-3xl p-4 md:p-5">
        <div className="rounded-2xl border border-ink/10 bg-paper2/60 px-4 py-3">
          <p className="font-serif text-lg">{MIND_FRAME.label}</p>
          <p className="font-mono text-[11px] uppercase text-ink/50">{MIND_FRAME.subtitle}</p>
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {LAYERS.filter((layer) => layer.id === "cognition" || layer.id === "consciousness").map((layer) => (
            <div key={layer.id} className="rounded-2xl border border-ink/10 px-4 py-3">
              <p className="font-serif text-lg">{layer.label}</p>
              <p className="font-mono text-[11px] uppercase text-ink/50">{layer.subtitle}</p>
            </div>
          ))}
        </div>
        {LAYERS.filter((layer) => layer.id === "conscience" || layer.id === "soul").map((layer) => (
          <div key={layer.id} className="mt-3 rounded-2xl border border-ink/10 px-4 py-3">
            <p className="font-serif text-lg">{layer.label}</p>
            <p className="font-mono text-[11px] uppercase text-ink/50">{layer.subtitle}</p>
          </div>
        ))}
        {LAYERS.filter((layer) => layer.id === "guardrails").map((layer) => (
          <div key={layer.id} className="mt-3 rounded-2xl border-2 border-ink/30 bg-ink/[0.03] px-4 py-3">
            <p className="font-serif text-lg">{layer.label}</p>
            <p className="font-mono text-[11px] uppercase text-ink/50">{layer.subtitle}</p>
          </div>
        ))}
      </section>

      <section className="paper-card mt-10 rounded-3xl p-6 md:p-8">
        <label className="font-mono text-[11px] uppercase tracking-wide text-ink/50">
          URL or @username
        </label>
        <input
          value={source}
          onChange={(e) => setSource(e.target.value)}
          placeholder="https://github.com/andylamgot  ·  @handle  ·  a blog post"
          className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/70 px-4 py-3 outline-none ring-copper/30 focus:ring-2"
        />

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <label
            className="flex min-h-40 cursor-pointer flex-col items-start justify-center rounded-2xl border border-dashed border-ink/20 bg-paper2/50 px-5 py-4"
          >
            <span className="font-mono text-[11px] uppercase text-ink/50">Upload export</span>
            <span className="mt-2 text-sm text-ink/70">
              WhatsApp .txt, Messenger JSON, ChatGPT conversations.json, Claude export. Not encrypted
              Google Drive backups.
            </span>
            <input
              type="file"
              className="mt-3 text-sm"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file ? <span className="mt-2 font-mono text-xs">{file.name}</span> : null}
          </label>
          <div>
            <label className="font-mono text-[11px] uppercase text-ink/50">Your name in the export</label>
            <input
              value={uploaderName}
              onChange={(e) => setUploaderName(e.target.value)}
              placeholder="Only this speaker is modelled"
              className="mt-2 w-full rounded-2xl border border-ink/10 bg-white/70 px-4 py-3 outline-none"
            />
            <p className="mt-3 text-sm text-ink/65">
              Others’ messages are local context, then discarded. PII and pasted secrets are scrubbed
              before indexing.
            </p>
          </div>
        </div>

        <label className="mt-6 flex items-start gap-3 text-sm">
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" />
          <span>
            I am modelling myself or a public figure from public traces / my own exports. I understand
            this companion is an AI simulation, not the person.
          </span>
        </label>

        {error ? <p className="mt-4 text-sm text-copper">{error}</p> : null}
        {progress ? (
          <div className="mt-6">
            <div className="flex justify-between font-mono text-[11px] uppercase text-ink/50">
              <span>{progress.stage}</span>
              <span>{progress.progress}%</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full bg-copper" style={{ width: `${progress.progress}%` }} />
            </div>
            <p className="mt-2 text-sm text-ink/70">{progress.detail}</p>
          </div>
        ) : null}

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            disabled={!canBuild || Boolean(progress)}
            onClick={() => void build(false)}
            className="rounded-full bg-ink px-5 py-3 text-sm text-paper disabled:opacity-40"
          >
            Compile companion
          </button>
          <button
            disabled={Boolean(progress)}
            onClick={() => {
              setConsent(true);
              void build(true);
            }}
            className="rounded-full border border-ink/20 px-5 py-3 text-sm"
          >
            Try the Ada Vale demo
          </button>
        </div>
      </section>

      {companions.length ? (
        <section className="mt-12">
          <h2 className="font-serif text-2xl">Your companions</h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {companions.map((c) => (
              <button
                key={c.id}
                onClick={() => router.push(`/companions/${c.id}`)}
                className="paper-card flex items-center gap-4 rounded-2xl p-4 text-left"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={c.avatar_url || "/avatar.svg"}
                  alt=""
                  className="h-12 w-12 rounded-full object-cover"
                />
                <div>
                  <p className="font-serif text-xl">{c.name}</p>
                  <p className="font-mono text-[11px] uppercase text-ink/50">{c.handle || c.source_kind}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  );
}
