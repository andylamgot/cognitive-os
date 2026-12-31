# Fixtures

Each fixture is a folder with one or more input files and an `expected.json` contract.

```text
fixtures/
  ingest_denoise/<case>/input.* + expected.json
  extract_phase_1/<case>/input.* + expected.json
  extract_phase_2/<case>/input.* + expected.json
  self_heal_diff/<case>/input.* + expected.json
```

`expected.json` does not store a full golden transcript. It lists what a correct run of the named mode must contain or must not contain, using only rules stated in `SKILL.md`.

Required fields:

- `fixture_id` — `<mode_dir>/<case>`
- `mode` — one of `INGEST_DENOISE`, `EXTRACT_PHASE_1`, `EXTRACT_PHASE_2`, `SELF_HEAL_DIFF`
- `input_files` — files in the same folder
- `output_contract` — JSON shape promised by `SKILL.md`
- `must_contain` / `must_not_contain` — strings a correct run must or must not emit
- `expected_status` — ingest fixtures only: `READY` or `INSUFFICIENT_DATA`

PII in these fixtures is synthetic. `SKILL.md` currently requires redacting API keys, passwords, tokens, government IDs, and exact street addresses to `[REDACTED_<TYPE>]`. Names, emails, and phone numbers are present so a future eval can observe them; they are not listed in the current redact step.

CI checks that these files are well-formed. It does not invoke an LLM.
