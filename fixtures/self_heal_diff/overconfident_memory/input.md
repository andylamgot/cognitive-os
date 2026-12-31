# SELF_HEAL_DIFF request

Failure: `05_MEMORY.md` claims finished work that was never verified.

Current `05_MEMORY.md` excerpt:

```text
- Finished the auth migration and deployed to prod.
```

User report: Auth migration code was written. It was not deployed or verified.

Map the failure to exactly one module. Emit a git diff for that module only.
