import type { InputKind, SpeedBand, TenoteDocument } from "../contracts/document.ts";
import { cloneDocument } from "./clone-document.ts";

const kinds: InputKind[] = ["typed", "pasted", "unknown"];
const speeds: SpeedBand[] = ["slow", "medium", "fast", "unknown"];

interface HistorySnapshot {
  id: string;
  title: string;
  text: string;
  updatedAt: string;
  starts: Uint32Array;
  ends: Uint32Array;
  attributes: Uint8Array;
}

/** 範囲を数値の配列で保持し、多数の履歴によるオブジェクトの増加を抑える。 */
function pack(document: TenoteDocument): HistorySnapshot {
  const starts = new Uint32Array(document.spans.length);
  const ends = new Uint32Array(document.spans.length);
  const attributes = new Uint8Array(document.spans.length);
  document.spans.forEach((span, index) => {
    const kind = kinds.indexOf(span.kind);
    const speed = speeds.indexOf(span.speed);
    if (kind < 0 || speed < 0 || !Number.isInteger(span.start) || !Number.isInteger(span.end) ||
        span.start < 0 || span.start >= span.end || span.end > document.text.length) {
      throw new Error("履歴に保存する入力属性が不正です");
    }
    starts[index] = span.start;
    ends[index] = span.end;
    attributes[index] = kind * speeds.length + speed;
  });
  return { id: document.id, title: document.title, text: document.text, updatedAt: document.updatedAt, starts, ends, attributes };
}

function unpack(snapshot: HistorySnapshot): TenoteDocument {
  const spans: TenoteDocument["spans"] = Array.from(snapshot.starts, (start, index) => ({
    start,
    end: snapshot.ends[index],
    kind: kinds[Math.floor(snapshot.attributes[index] / speeds.length)],
    speed: speeds[snapshot.attributes[index] % speeds.length],
  }));
  return { id: snapshot.id, title: snapshot.title, text: snapshot.text, updatedAt: snapshot.updatedAt, spans };
}

/** 編集中だけの履歴。本文と属性をまとめて保持し、永続化しない。 */
export class DocumentHistory {
  private static readonly limit = 100;
  private current: TenoteDocument;
  private past: HistorySnapshot[] = [];
  private future: HistorySnapshot[] = [];

  constructor(initial: TenoteDocument) {
    this.current = cloneDocument(initial);
  }

  snapshot(): TenoteDocument {
    return cloneDocument(this.current);
  }

  apply(next: TenoteDocument): void {
    if (next.id !== this.current.id) throw new Error("別の文書を同じ編集履歴に追加できません");
    const previous = pack(this.current);
    const current = cloneDocument(next);
    this.past.push(previous);
    if (this.past.length > DocumentHistory.limit) this.past.shift();
    this.current = current;
    this.future = [];
  }

  undo(): TenoteDocument | null {
    if (this.past.length === 0) return null;
    const current = pack(this.current);
    const previous = this.past.pop()!;
    this.future.push(current);
    this.current = unpack(previous);
    return this.snapshot();
  }

  redo(): TenoteDocument | null {
    if (this.future.length === 0) return null;
    const current = pack(this.current);
    const next = this.future.pop()!;
    this.past.push(current);
    this.current = unpack(next);
    return this.snapshot();
  }
}
