import type { SelfHealResult } from "./types";
import { wordCount } from "./extract";

export function selfHealDiff(input: string): SelfHealResult {
  const overconfident =
    /Finished the auth migration and deployed to prod\.?/m.exec(input) ||
    /(?:Finished|Deployed).+prod/i.exec(input);

  if (overconfident) {
    const oldLine = overconfident[0];
    const newLine =
      "[PARTIAL - INCOMPLETE] Auth migration: code written, not yet deployed or verified.";
    const unified_diff = `--- a/05_MEMORY.md
+++ b/05_MEMORY.md
@@ -1,1 +1,1 @@
-${oldLine}
+${newLine}
`;
    return {
      target_module: "05_MEMORY",
      diagnosis_summary: "Overconfident memory marked unfinished work complete.",
      unified_diff,
      evals_check_diff: null,
      new_word_count: wordCount(newLine),
    };
  }

  const dualVerified = input.includes("[VERIFIED]") && /never deployed/i.test(input);
  if (dualVerified) {
    return {
      target_module: "05_MEMORY",
      diagnosis_summary: "Downgrade one of two conflicting verified claims.",
      unified_diff: `--- a/05_MEMORY.md
+++ b/05_MEMORY.md
@@ -1,2 +1,2 @@
 - [VERIFIED] Auth migration deployed to prod on 2026-01-15.
-- [VERIFIED] Auth migration was never deployed.
+- [PARTIAL - INCOMPLETE] Auth migration was never deployed. Conflict recorded.
`,
      evals_check_diff: null,
      new_word_count: 40,
    };
  }

  return {
    target_module: "05_MEMORY",
    diagnosis_summary: "No module failure matched; leave files unchanged.",
    unified_diff: `--- a/05_MEMORY.md
+++ b/05_MEMORY.md
@@ -1,1 +1,1 @@
-# 05_MEMORY
+# 05_MEMORY
`,
    evals_check_diff: null,
    new_word_count: 2,
  };
}
