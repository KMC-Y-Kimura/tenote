import { test } from "node:test";
import { strictEqual } from "node:assert";
import { classifyInputInterval, InputSpeedTracker } from "../src/core/input-speed.ts";

test("入力間隔の境界と測定不能値を区分する", () => {
  for (const [input, expected] of [[null, "unknown"], [-1, "unknown"], [NaN, "unknown"], [Infinity, "unknown"], [0, "fast"], [249, "fast"], [250, "medium"], [999, "medium"], [1000, "slow"], [4999, "slow"], [5000, "unknown"]] as const) {
    strictEqual(classifyInputInterval(input), expected);
  }
});

test("初回、中断、貼り付けなどによるリセットと不正な時刻を扱う", () => {
  const tracker = new InputSpeedTracker();
  strictEqual(tracker.recordTyped(100), "unknown");
  strictEqual(tracker.recordTyped(349), "fast");
  strictEqual(tracker.recordTyped(5349), "unknown");
  strictEqual(tracker.recordTyped(5599), "medium");
  tracker.reset();
  strictEqual(tracker.recordTyped(5600), "unknown");
  strictEqual(tracker.recordTyped(1), "unknown");
  strictEqual(tracker.recordTyped(2), "unknown");
  strictEqual(tracker.recordTyped(NaN), "unknown");
  strictEqual(tracker.recordTyped(5), "unknown");
});
