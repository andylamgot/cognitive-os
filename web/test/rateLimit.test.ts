import assert from "node:assert/strict";
import test from "node:test";
import { enforceRateLimit } from "../lib/rateLimit";

test("enforceRateLimit returns 429 after the window fills", async () => {
  const owner = `test-rate-${Date.now()}`;
  for (let i = 0; i < 8; i += 1) {
    const res = await enforceRateLimit(owner, "build");
    assert.equal(res, null, `build ${i} should pass`);
  }
  const blocked = await enforceRateLimit(owner, "build");
  assert.ok(blocked);
  assert.equal(blocked?.status, 429);
});
