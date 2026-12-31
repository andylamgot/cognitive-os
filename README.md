# ReverseMind

**Drop an @. Meet their mind.**

ReverseMind compiles a public URL, an @username, or a chat export into an auditable AI companion you can actually inspect. ReverseMind, powered by MindOS.

[Live demo](https://reversemind.apps.grok.bot) · [X @andylamgot](https://x.com/andylamgot)

[![CI](https://github.com/andylamgot/reverse-mind/actions/workflows/checks.yml/badge.svg)](https://github.com/andylamgot/reverse-mind/actions/workflows/checks.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Stars](https://img.shields.io/github/stars/andylamgot/reverse-mind)](https://github.com/andylamgot/reverse-mind)

Most “talk to this person” demos are a prompt and a vibe. ReverseMind is a compile: PII scrub, 12 orthogonal modules, MindOS layers, evidence tags, and a simulation label that never comes off.

## Use it in 30 seconds

1. Open [`skills/reverse-mind/SKILL.md`](skills/reverse-mind/SKILL.md) — the whole skill is ≤ 8,000 characters, identical to root `SKILL.md`.
2. Copy the file.
3. Paste it into ChatGPT Custom GPT instructions, Grok, Muse, Claude, or Gemini.
4. Drop a URL, an `@handle`, or a chat export. If the host has no file tools, ReverseMind prints the modules as fenced blocks in the chat.

Or skip paste and open the studio: **[live demo](https://reversemind.apps.grok.bot)**.

---

## How it works

1. **Drop a source.** A URL, an `@handle`, or a WhatsApp / Messenger / ChatGPT / Claude export.
2. **Meet the compile.** ReverseMind runs the MindOS engine: denoise, extract, then compile inside the Mind frame (Cognition and Consciousness side by side, then Conscience, Soul, and the Guardrails floor).
3. **Chat the simulation.** Stream a reply, read the trait card, open the Markdown. Delete everything in one click.

![Input](docs/screenshots/01-input.png)
![Profile](docs/screenshots/02-profile.png)
![Chat](docs/screenshots/03-chat.png)

---

## MindOS layers, in plain words

ReverseMind is the product. MindOS is the cognitive engine underneath.

Mind is the **frame**, not a peer layer: the live loop perceive → act → reflect. `10_WORKFLOW` (state machine plus human-in-the-loop) belongs to that frame. Fast layers sit at the top; slow layers at the bottom. Reflection flows down through the promotion gates (Cognition executes, Consciousness gates, Soul stores). Authority flows up. Precedence is unchanged: `GUARDRAILS > SOUL > CONTEXT > SKILL > PERSONA`.

```text
+----------------------------- MIND -----------------------------+
|  the live loop: perceive -> act -> reflect   (10_WORKFLOW)      |
|  Cognition (proposes)        <->   Consciousness (monitors)     |
|  06_KNOWLEDGE 07_SKILL 09_TOOLS    04_CONTEXT 11_HANDOFF 12_EVALS|
|                    |                                            |
|  Conscience: USER* CONSCIENCE* COMMITMENTS* LESSONS*            |
|                    |                                            |
|  Soul (me): 01_SUBJECT 02_SOUL 03_PERSONA 05_MEMORY             |
|  ===== 08_GUARDRAILS: hard limits, never weighed (floor) =====  |
+----------------------------------------------------------------+
(* marks runtime files)
```

| Layer | What it actually does |
| --- | --- |
| **Mind** | Frame around everything. Perceive → act → reflect. Owns `10_WORKFLOW`. |
| **Cognition** | Proposes: `06_KNOWLEDGE`, `07_SKILL`, `09_TOOLS`. Carries out reflection. |
| **Consciousness** | Monitors: `04_CONTEXT` (workspace), `11_HANDOFF`, `12_EVALS` (critic), plus confidence. Says it is guessing below 0.7. |
| **Conscience** | Where the self meets the other. Runtime `USER.md` (the visitor), `CONSCIENCE.md`, `COMMITMENTS.md`, `LESSONS.md`. |
| **Soul** | The “me”: `01_SUBJECT.md` (modelled person), `02_SOUL.md`, `03_PERSONA.md` (voice), `05_MEMORY.md`. |
| **Guardrails** | Floor under everything. `08_GUARDRAILS.md` holds the hard limits and is never weighed. |

`01_SUBJECT.md` is the modelled person. Runtime `USER.md` is the visitor. They are not the same file.

Memory retrieval ranks by recency, importance, and **lexical overlap**. Embeddings are stubbed, so relevance is not semantic yet.

---

## What you can drop in

| Source | What ReverseMind uses it for |
| --- | --- |
| Public URL | Voice and stated principles. Performative; low confidence for ranked values. |
| `@username` | Public GitHub profile and events today. X timeline ingest is planned; it is not built. |
| WhatsApp `.txt` | Uploader-only modelling. Other speakers are local context, then discarded. |
| Messenger / Facebook JSON | Same consent rule. |
| ChatGPT `conversations.json` | High weight for values and decisions, low weight for interpersonal tone. |
| Claude export | Same as ChatGPT. |

Encrypted WhatsApp Google Drive backups (`crypt14` and friends) are not supported. Export the chat as `.txt`.

---

## Privacy and consent

- Model **only the uploader**. Everyone else is context, then gone.
- PII and pasted secrets are scrubbed before indexing (emails, phones, IBANs, keys, addresses).
- One-click delete removes the companion, messages, and memories.
- Every chat is labelled an **AI simulation — not the real person**.
- You are compiling yourself, or a public figure from public traces. That is the consent gate.

---

## Quickstart

```bash
npm ci
npm --prefix web ci
npm --prefix web run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Local preview uses a simulated viewer, not a live Grok Bot sign-in.

No model key? Use **Try the Ada Vale demo**. Live extraction and richer chat need optional `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`. Bind those in Apps → App Secrets — never commit them. X timeline ingest is planned; `X_BEARER_TOKEN` is not used yet.

```bash
npm test
npm --prefix web test
```

Product copy lives in `web/lib/brand.ts`. The extraction contract lives in `SKILL.md`.

### Skill install (builders)

```bash
mkdir -p ~/.claude/skills/reverse-mind
curl -o ~/.claude/skills/reverse-mind/SKILL.md https://raw.githubusercontent.com/andylamgot/reverse-mind/main/skills/reverse-mind/SKILL.md
```

```text
/reverse-mind INGEST_DENOISE
/reverse-mind EXTRACT_PHASE_1
/reverse-mind EXTRACT_PHASE_2
```

---

## Live demo

**[https://reversemind.apps.grok.bot](https://reversemind.apps.grok.bot)**

Sign in to Grok Bot. Until API keys are bound, the Ada Vale demo still compiles and chats on heuristics.

---

## Roadmap

Honest work still open — not a launch checklist:

- X timeline ingest (planned; GitHub and public URLs only today)
- More export formats without relaxing the uploader-only rule
- Sharing a companion without sharing the raw export
- Tighter promotion gates as real compiles accumulate

---

## Contributing

PRs welcome. Keep the orthogonality lock: every fact maps to one module. Always-on files stay under 400 words. Embed the precedence string. Tag evidence. Do not invent.

```text
08_GUARDRAILS.md (P0) > 02_SOUL.md (P1) > 04_CONTEXT.md (P2) > 07_SKILL.md (P3) > 03_PERSONA.md (P4)
```

See `AGENTS.md` and `fixtures/` for the test contract.

---

If ReverseMind is useful, **star the repo**. That is how other people find it.

MIT — build, ship, train. Built by [@andylamgot](https://github.com/andylamgot) · [X @andylamgot](https://x.com/andylamgot)
