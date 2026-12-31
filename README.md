# CognitiveOS

**The 12-module extraction engine that turns any conversation into a production-grade AI agent cognition stack.**

Stop shipping generic agents. Distill a real human mind into orthogonal, budgeted, self-healing modules that agents can actually load and maintain.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Stars](https://img.shields.io/github/stars/andylamgot/cognitive-os)](https://github.com/andylamgot/cognitive-os)

> Principles first. Method always. Hype last.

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

## Quick Start (Builders)

### Install as Agent Skill

### Claude Code

```bash
mkdir -p ~/.claude/skills/cognitive-os
curl -o ~/.claude/skills/cognitive-os/SKILL.md https://raw.githubusercontent.com/andylamgot/cognitive-os/main/SKILL.md
```

### Cursor / Windsurf / Codex

Paste the contents of `SKILL.md` into your rules file or skills directory.

### Any agent that can read files

Point it at this repo or drop `SKILL.md` into the system prompt context.

### Run an Extraction

```text
/cognitive-os INGEST_DENOISE
# then
/cognitive-os EXTRACT_PHASE_1
# then
/cognitive-os EXTRACT_PHASE_2
```

Or feed it raw chat JSON / transcripts and let it route the mode.

## Output Contract

Every mode returns strict JSON. See `SKILL.md` for exact schemas.

Always-on modules stay under 400 words. Everything is imperative. No filler.

## Comparison

| Feature | distill-skill | CognitiveOS |
| --- | --- | --- |
| Input | Public X only | Any cleaned signals |
| Output | 1 × SKILL.md | 12 orthogonal modules |
| Load control | None | Explicit tiers + budgets |
| Self-heal | Manual re-run | Git-diff patches |
| Conflict resolution | None | Precedence chain |
| Evidence tagging | None | Built-in |

Use distill-skill for fast X personas. Use CognitiveOS when you need a maintainable agent operating system.

## Examples

See `examples/` for sample module outputs.

## Checks and fixtures

GitHub Actions runs these checks on every pull request and every push to `main`.

```bash
npm ci
npm test
```

`npm test` runs Markdown lint, then `python3 scripts/check_repo.py`. The Python checker uses only the standard library. It enforces:

- Word budgets declared in `SKILL.md` for `01_USER.md`, `02_SOUL.md`, and `08_GUARDRAILS.md` (`examples/sample-*.md` included)
- Evidence-tag and structure rules `SKILL.md` states: precedence string in every module file, precedence header on guardrails modules, exactly one memory tag per `05_MEMORY.md` entry when that file exists, at most one `[VERIFIED]` tag among listed conflicting memory claims, the contradiction rule text in `SKILL.md`, and the required `12_EVALS.md` memory checklist item when that file exists
- Valid JSON in every `.json` file and every `json` fenced block
- Ingest JSON examples whose `status` is `READY` or `INSUFFICIENT_DATA`
- Well-formed fixture `expected.json` files and the required fixture cases

Fixtures live under `fixtures/<mode>/<case>/`. Each case has input files plus `expected.json`, which lists strings a correct run must contain or must not contain. See `fixtures/README.md`.

The `proof` workflow can run those fixtures against `SKILL.md` with an LLM and post a before/after report. It needs the `PROOF_LLM_API_KEY` secret. Without that secret it skips. Local mock: `python3 scripts/proof_run.py --mock`.

## License

MIT — build, ship, train.

---

Built by [@andylamgot](https://github.com/andylamgot) — green Web3 + AI agents for SMEs.
