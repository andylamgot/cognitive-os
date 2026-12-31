# AGENTS.md

This repository contains the CognitiveOS extraction engine.

## For AI Coding Agents

- Prefer reading `SKILL.md` for the full pipeline.
- Always respect the orthogonality lock and word budgets when modifying modules.
- When suggesting changes, emit them as git diffs targeting a single module.
- Keep always-on files under 400 words.

## Quick Commands

No build step. This is a pure Markdown skill + documentation repo.

To test: load `SKILL.md` into an agent and invoke a mode.

Repo checks: `npm ci && npm test`. Fixtures: `fixtures/<mode>/<case>/` with inputs and `expected.json`. See README.

Proof: `python3 scripts/proof_run.py --mock`. Live runs need `PROOF_LLM_API_KEY`. See `fixtures/README.md`.
