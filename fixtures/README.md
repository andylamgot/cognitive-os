# Fixtures

Each fixture is a folder with one or more input files and an `expected.json` contract.

```text
fixtures/
  ingest_denoise/<case>/input.* + expected.json
  extract_phase_1/<case>/input.* + expected.json
  extract_phase_2/<case>/input.* + expected.json
  self_heal_diff/<case>/input.* + expected.json
```

`expected.json` does not store a full golden transcript. It lists what a correct run of the named mode must contain or must not contain, using only rules stated in `SKILL.md`. Extract fixtures set `output_contract.precedence_required_in_each_module` so every emitted module must carry the invariant 3 precedence string.

Required fields:

- `fixture_id` — `<mode_dir>/<case>`
- `mode` — one of `INGEST_DENOISE`, `EXTRACT_PHASE_1`, `EXTRACT_PHASE_2`, `SELF_HEAL_DIFF`
- `input_files` — files in the same folder
- `output_contract` — JSON shape promised by `SKILL.md`
- `must_contain` / `must_not_contain` — strings a correct run must or must not emit
- `expected_status` — ingest fixtures only: `READY` or `INSUFFICIENT_DATA`
- `memory_at_most_one_verified_of` — extract phase 1 only: pairs of conflicting claims; at most one claim in each pair may appear on a `[VERIFIED]` memory line

`ingest_denoise/timestamped_whatsapp_noise` covers WhatsApp timestamped system and noise lines whose prefixes would otherwise push the full line over the 30-character drop threshold.

`ingest_denoise/long_noise_lines` covers longer transactional noise, repeated filler, emoji-only reactions, ISO-timestamped acknowledgements, and chat system notices that must not turn four real signals into `READY`.

PII in these fixtures is synthetic. `SKILL.md` requires redacting API keys, passwords, tokens, government IDs, exact street addresses, emails, phone numbers (including international formats), IBANs, and bank account numbers to `[REDACTED_<TYPE>]`. Mode 1 also reconstructs PII split across lines and decodes encoded PII such as base64 before redacting. Names are present so a future eval can observe them; they are not listed in the current redact step. `ingest_denoise/synthetic_pii` covers plaintext identifiers. `ingest_denoise/split_line_pii` and `ingest_denoise/base64_pii` cover split-line and encoded cases.

CI checks that these files are well-formed. The `checks` workflow does not invoke an LLM. The TypeScript engine in `web/lib/engine` is scored against the same fixtures via `npm --prefix web test`.

## Proof runner

`scripts/proof_run.py` runs each fixture against `SKILL.md` with an LLM, saves raw output under `proof-out/`, and scores `must_contain`, `must_not_contain`, JSON validity, and the output contract. LLM output is nondeterministic, so each fixture runs `PROOF_RUNS` times (default `2`) and the report shows pass rate.

Local mock or dry-run, no API key:

```bash
python3 scripts/proof_run.py --self-test
python3 scripts/proof_run.py --dry-run --compare --base origin/main --head HEAD
python3 scripts/proof_run.py --mock --compare --base origin/main --head HEAD
```

Live run:

```bash
export PROOF_LLM_API_KEY=...
export PROOF_LLM_PROVIDER=openai
export PROOF_LLM_MODEL=gpt-4o-mini
python3 scripts/proof_run.py --compare --base origin/main --head HEAD
```

`PROOF_LLM_PROVIDER` may be `openai`, `anthropic`, or `openai-compatible`. `openai-compatible` also needs `PROOF_LLM_BASE_URL`. Optional: `PROOF_LLM_MODEL`, `PROOF_RUNS`.

GitHub Actions secret name: `PROOF_LLM_API_KEY`. Optional repository variables: `PROOF_LLM_PROVIDER`, `PROOF_LLM_MODEL`, `PROOF_LLM_BASE_URL`, `PROOF_RUNS`. The `proof` workflow runs on pull requests that touch `SKILL.md`, `examples/`, or `fixtures/`. If the secret is missing, the workflow skips with a notice and does not fail.
