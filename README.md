# CognitiveOS

**The 12-module extraction engine that turns any conversation into a production-grade AI agent cognition stack — plus a companion studio that compiles those modules into MindOS layers you can chat with.**

Stop shipping generic agents. Distill a real human mind into orthogonal, budgeted, self-healing modules that agents can actually load and maintain.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Stars](https://img.shields.io/github/stars/andylamgot/cognitive-os)](https://github.com/andylamgot/cognitive-os)

> Principles first. Method always. Hype last.

The product name is centralised in `web/lib/brand.ts`. Rename there (and this heading) when the studio ships as **MindOS**.

---

## Why CognitiveOS?

Most “persona skills” dump everything into one `SKILL.md`. It works for demos. It breaks in production.

CognitiveOS forces separation:

| Problem with single-file skills | CognitiveOS fix |
| --- | --- |
| Token bloat on every turn | Load tiers: always-on (<400 words) vs on-demand |
| Conflicting rules | Strict precedence: Guardrails > Soul > Context > Skill > Persona |
| No self-repair | `SELF_HEAL_DIFF` emits git diffs |
| Hallucinated traits | Evidence tags: `[INFERRED - VERIFY]` / `[MISSING: question]` |
| Duplication | Orthogonality lock — every fact maps to exactly one module |

Inspired by real extraction needs (including tools like distill-skill) but engineered for durable agents.

## 12 Modules

```text
01_USER.md          always-on     Domain, preferences, pet peeves
02_SOUL.md          always-on     First principles, risk, values
03_PERSONA.md       on-demand     Tone, anti-patterns, layout
04_CONTEXT.md       workspace     Projects, stack, constraints
05_MEMORY.md        workspace     Decisions, failures, parameters
06_KNOWLEDGE.md     workspace     Lexicon, codenames, sources
07_SKILL.md         on-demand     Recurring workflows
08_GUARDRAILS.md    always-on     Redlines, compliance, bans
09_TOOLS.md         on-demand     Routing rules for tools/APIs
10_WORKFLOW.md      on-demand     State machines + HITL gates
11_HANDOFF.md       on-demand     Cross-agent protocols
12_EVALS.md         on-demand     Pre-delivery QA checklist
```

## 4 Modes

1. **INGEST_DENOISE** — PII scrub + signal filter + cluster
2. **EXTRACT_PHASE_1** — Modules 01–06
3. **EXTRACT_PHASE_2** — Modules 07–12
4. **SELF_HEAL_DIFF** — Diagnose failure → one module → git diff patch

The companion studio then **compiles** those 12 modules into MindOS layers. That compile step is runtime, not a fifth extraction mode. See `SKILL.md`.

## MindOS layers (companion app)

| Layer | Role | Files |
| --- | --- | --- |
| Mind | Live runtime loop | Orchestration in `web/` |
| Cognition | Reasoning, tools, knowledge | `SKILL.md`, `TOOLS.md`, `WORKFLOW.md`, `KNOWLEDGE.md` |
| Consciousness | Workspace, critic, confidence | `CONTEXT.md`, `EVALS.md`, `HANDOFF.md` |
| Soul | Identity and voice | `SOUL.md`, `PERSONA.md`, `MEMORY.md`, `GUARDRAILS.md` |
| Conscience | Me / you / promises / lessons | `CONSCIENCE.md`, `COMMITMENTS.md`, `LESSONS.md`, runtime `USER.md` |

Mapping rules that matter:

- `01_USER.md` from extraction is the **subject** (the person being modelled). Runtime `USER.md` is Theory of Mind of the **visitor chatting with the companion**.
- `GUARDRAILS.md` is the system safety floor. It is never weighed against a simulated person's views.
- AI-chat exports weight **high** for values and decisions, **low** for interpersonal tone.
- Public URL / `@username` traces are performative: good for `PERSONA.md`, low-confidence for ranked values.
- Private messaging: model **only the uploader**. Other speakers are local context, then discarded.
- WhatsApp Google Drive backups are encrypted and not supported. Export chat as `.txt`.

Memory follows Park et al. (2023): a timestamped Memory Stream retrieved by recency + importance + relevance. Reflection is a cross-layer background step (executed by cognition, gated by consciousness, writing into soul/conscience). Promotion gates: CONTEXT ≥ 0.55; MEMORY ≥ 0.80 and ≥ 2 sessions; USER.md ≥ 0.85 and ≥ 3 sessions.

## Companion studio (`web/`)

A Next.js app: paste a URL or `@username`, upload a WhatsApp / Messenger / ChatGPT / Claude export, or load the built-in **Ada Vale** demo. You get a profile card (traits with confidence and evidence), auditable Markdown layers, and streaming chat. The companion is labelled an AI simulation.

### Stack (why)

- **Next.js App Router + TypeScript** — server routes for ingest, SSE streaming, and identity-aware CRUD. Detectable by Grok Build publish.
- **Postgres via `pg`, PGlite locally** — companions, memory, and chat must survive restarts when published (`cursor-app.json` declares Postgres). Locally the same module uses PGlite.
- **Deterministic engine in `web/lib/engine`** — implements `SKILL.md` without an LLM so tests and the demo work when keys are missing.
- Optional **OpenAI / Anthropic** and **X_BEARER_TOKEN** via the Secrets card, never hardcoded.

### Run

```bash
npm ci
npm --prefix web ci
npm --prefix web run dev
```

Open `http://127.0.0.1:3000`. The local viewer is simulated (`cursor/identity.dev.ts`), not a real sign-in.

```bash
npm test
npm --prefix web test
```

Demo path: **Try the Ada Vale demo** — no API keys required. Live extraction from public pages or richer chat needs `OPENAI_API_KEY` (optional) and `X_BEARER_TOKEN` (optional, for X).

## Skill install (builders)

### Claude Code

```bash
mkdir -p ~/.claude/skills/cognitive-os
curl -o ~/.claude/skills/cognitive-os/SKILL.md https://raw.githubusercontent.com/andylamgot/cognitive-os/main/SKILL.md
```

### Cursor / Windsurf / Codex

Paste the contents of `SKILL.md` into your rules file or skills directory.

### Run an extraction in an agent

```text
/cognitive-os INGEST_DENOISE
/cognitive-os EXTRACT_PHASE_1
/cognitive-os EXTRACT_PHASE_2
```

## Output contract

Every mode returns strict JSON. See `SKILL.md` for exact schemas.

Always-on modules stay under 400 words. Everything is imperative. No filler.

## Comparison

| Feature | distill-skill | CognitiveOS |
| --- | --- | --- |
| Input | Public X only | Any cleaned signals + exports + URLs |
| Output | 1 × SKILL.md | 12 orthogonal modules + MindOS layers |
| Load control | None | Explicit tiers + budgets |
| Self-heal | Manual re-run | Git-diff patches |
| Conflict resolution | None | Precedence chain |
| Evidence tagging | None | Built-in + per-trait confidence |

## Examples

See `examples/` for sample module and conscience-layer outputs.

## Checks and fixtures

GitHub Actions runs these checks on every pull request and every push to `main`.

```bash
npm ci
npm test
npm --prefix web ci
npm --prefix web test
```

`npm test` runs Markdown lint, then `python3 scripts/check_repo.py`, then the proof self-test. The Python checker uses only the standard library. It enforces:

- Word budgets declared in `SKILL.md` for `01_USER.md`, `02_SOUL.md`, and `08_GUARDRAILS.md` (`examples/sample-*.md` included)
- Evidence-tag and structure rules `SKILL.md` states: precedence string in every module file, precedence header on guardrails modules, exactly one memory tag per `05_MEMORY.md` entry when that file exists, at most one `[VERIFIED]` tag among listed conflicting memory claims, the contradiction rule text in `SKILL.md`, and the required `12_EVALS.md` memory checklist item when that file exists
- Valid JSON in every `.json` file and every `json` fenced block
- Ingest JSON examples whose `status` is `READY` or `INSUFFICIENT_DATA`
- Well-formed fixture `expected.json` files and the required fixture cases

Fixtures live under `fixtures/<mode>/<case>/`. Each case has input files plus `expected.json`. See `fixtures/README.md`.

The TypeScript engine in `web/lib/engine` is scored against those same fixtures.

The `proof` workflow can run fixtures against `SKILL.md` with an LLM. It needs the `PROOF_LLM_API_KEY` secret. Without that secret it skips. Local mock: `python3 scripts/proof_run.py --mock`.

## License

MIT — build, ship, train.

---

Built by [@andylamgot](https://github.com/andylamgot) — green Web3 + AI agents for SMEs.
