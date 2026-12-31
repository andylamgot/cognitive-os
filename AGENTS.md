# AGENTS.md

This repository contains ReverseMind (the companion studio) and the MindOS extraction engine.

## For AI Coding Agents

- Prefer reading `SKILL.md` for the full pipeline.
- Keep every `SKILL.md` (root and `skills/`) ≤ 8,000 characters; `skills/reverse-mind/SKILL.md` must match root `SKILL.md`.
- Always respect the orthogonality lock and word budgets when modifying modules.
- When suggesting changes, emit them as git diffs targeting a single module.
- Keep always-on files under 400 words.
- Product naming lives in `web/lib/brand.ts`. ReverseMind is the product; MindOS is the engine.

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
