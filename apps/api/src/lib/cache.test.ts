import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { cached, resetMemoryCache } from "./cache";

describe("cached L1 memory", () => {
  it("returns the first load on a second call without reloading", async () => {
    resetMemoryCache();
    let loads = 0;
    const key = `test:l1:${Date.now()}`;
    const first = await cached(key, 60, async () => {
      loads += 1;
      return { n: 1 };
    });
    const second = await cached(key, 60, async () => {
      loads += 1;
      return { n: 2 };
    });
    assert.deepEqual(first, { n: 1 });
    assert.deepEqual(second, { n: 1 });
    assert.equal(loads, 1);
  });
});
