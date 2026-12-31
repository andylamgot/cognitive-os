# AGENTS.md

This repository contains ReverseMind (the companion studio) and the MindOS extraction engine.

## For AI Coding Agents

- Prefer reading `SKILL.md` for the full pipeline.
- Keep every `SKILL.md` (root and `skills/`) ≤ 8,000 characters; `skills/reverse-mind/SKILL.md` must match root `SKILL.md`.
- Always respect the orthogonality lock and word budgets when modifying modules.
- When suggesting changes, emit them as git diffs targeting a single module.
- Keep always-on files under 400 words.
- Product naming lives in `web/lib/brand.ts`. ReverseMind is the product; MindOS is the engine.
- Mind is the frame (perceive → act → reflect; `10_WORKFLOW`), not a peer layer. Inside: Cognition (proposes) and Consciousness (monitors) run concurrently; then Conscience (self meets other); then Soul (the me: `01_SUBJECT.md`, not runtime `USER.md`); `08_GUARDRAILS` is the floor and is never weighed. Precedence: `GUARDRAILS > SOUL > CONTEXT > SKILL > PERSONA`.
- Memory relevance currently uses lexical overlap because embeddings are stubbed.

## Quick Commands

Skill checks (repo root):

```bash
npm ci && npm test
```

Companion app:

```bash
npm --prefix web ci
npm --prefix web test
npm --prefix web run dev
```

Fixtures: `fixtures/<mode>/<case>/` with inputs and `expected.json`. See README.

Proof: `python3 scripts/proof_run.py --mock`. Live runs need `PROOF_LLM_API_KEY`. See `fixtures/README.md`.
