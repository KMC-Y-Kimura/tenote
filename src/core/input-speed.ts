import type { SpeedBand } from "../contracts/document.ts";

/** 入力間隔から暫定区分を求める。測定できない値は推測しない。 */
export function classifyInputInterval(intervalMs: number | null): SpeedBand {
  if (intervalMs === null || !Number.isFinite(intervalMs) || intervalMs < 0 || intervalMs >= 5000) return "unknown";
  if (intervalMs < 250) return "fast";
  if (intervalMs < 1000) return "medium";
  return "slow";
}

/** 直接入力の確定操作間だけを測り、貼り付けや入力元不明の操作でリセットする。 */
export class InputSpeedTracker {
  private previousTime: number | null = null;

  recordTyped(timestampMs: number): SpeedBand {
    if (!Number.isFinite(timestampMs) || timestampMs < 0) {
      this.reset();
      return "unknown";
    }
    const interval = this.previousTime === null ? null : timestampMs - this.previousTime;
    if (interval !== null && interval < 0) {
      this.reset();
      return "unknown";
    }
    this.previousTime = timestampMs;
    return classifyInputInterval(interval);
  }

  reset(): void {
    this.previousTime = null;
  }
}
