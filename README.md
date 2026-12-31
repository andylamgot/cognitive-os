# ReverseMind

**Drop an @. Meet their mind.**

ReverseMind compiles a public URL, an @username, or a chat export into an auditable AI companion you can actually inspect. ReverseMind, powered by MindOS.

[Live demo](https://mindos-companion.apps.grok.bot) · [X @reverseMind](https://x.com/reverseMind)

[![CI](https://github.com/andylamgot/cognitive-os/actions/workflows/checks.yml/badge.svg)](https://github.com/andylamgot/cognitive-os/actions/workflows/checks.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Stars](https://img.shields.io/github/stars/andylamgot/cognitive-os)](https://github.com/andylamgot/cognitive-os)

Most “talk to this person” demos are a prompt and a vibe. ReverseMind is a compile: PII scrub, 12 orthogonal modules, MindOS layers, evidence tags, and a simulation label that never comes off.

## Use it in 30 seconds

1. Open [`skills/reverse-mind/SKILL.md`](skills/reverse-mind/SKILL.md) — the whole skill is ≤ 8,000 characters, identical to root `SKILL.md`.
2. Copy the file.
3. Paste it into ChatGPT Custom GPT instructions, Grok, Muse, Claude, or Gemini.
4. Drop a URL, an `@handle`, or a chat export. If the host has no file tools, ReverseMind prints the modules as fenced blocks in the chat.

Or skip paste and open the studio: **[live demo](https://mindos-companion.apps.grok.bot)**.

---

## How it works

1. **Drop a source.** A URL, an `@handle`, or a WhatsApp / Messenger / ChatGPT / Claude export.
2. **Meet the compile.** ReverseMind runs the MindOS engine: denoise, extract, then assemble Cognition, Consciousness, Soul, and Conscience.
3. **Chat the simulation.** Stream a reply, read the trait card, open the Markdown. Delete everything in one click.

![Input](docs/screenshots/01-input.png)
![Profile](docs/screenshots/02-profile.png)
![Chat](docs/screenshots/03-chat.png)

---

## MindOS layers, in plain words

ReverseMind is the product. MindOS is the cognitive engine underneath.

```text
                    Mind
              the live runtime loop
                       |
          -------------------------
          |                       |
      Cognition              Consciousness
   reason, tools, knowledge   workspace, critic, confidence
          |                       |
          -----------+-------------
                     |
                   Soul
            identity, voice, memory, redlines
                     |
                Conscience
         me / you / promises / lessons / limits
```

| Layer | What it actually does |
| --- | --- |
| **Mind** | The app loop: ingest, compile, retrieve, reply. |
| **Cognition** | How the companion reasons and which tools it may call. |
| **Consciousness** | Workspace, evals, and the critic that says “I’m guessing.” |
| **Soul** | Who they are: values, voice, memory, and the safety floor. |
| **Conscience** | Who *you* are to them, what they promised, and grey-area judgement. |

Guardrails sit on the floor. They are never weighed against a simulated opinion.

---

## What you can drop in

| Source | What ReverseMind uses it for |
| --- | --- |
| Public URL | Voice and stated principles. Performative; low confidence for ranked values. |
| `@username` | Public traces (GitHub today; X when a bearer token is bound). |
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

No model key? Use **Try the Ada Vale demo**. Live extraction and richer chat need optional `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`. X traces need `X_BEARER_TOKEN`. Bind those in Apps → App Secrets — never commit them.

```bash
npm test
npm --prefix web test
```

Product copy lives in `web/lib/brand.ts`. The extraction contract lives in `SKILL.md`.

### Skill install (builders)

```bash
mkdir -p ~/.claude/skills/reverse-mind
curl -o ~/.claude/skills/reverse-mind/SKILL.md https://raw.githubusercontent.com/andylamgot/cognitive-os/main/skills/reverse-mind/SKILL.md
```

```text
/reverse-mind INGEST_DENOISE
/reverse-mind EXTRACT_PHASE_1
/reverse-mind EXTRACT_PHASE_2
```

---

## Live demo

**[https://mindos-companion.apps.grok.bot](https://mindos-companion.apps.grok.bot)**

Sign in to Grok Bot. Until API keys are bound, the Ada Vale demo still compiles and chats on heuristics.

---

## Roadmap

Honest work still open — not a launch checklist:

- Richer public traces (X timelines when a token is bound)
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

MIT — build, ship, train. Built by [@andylamgot](https://github.com/andylamgot) · [X @reverseMind](https://x.com/reverseMind)
