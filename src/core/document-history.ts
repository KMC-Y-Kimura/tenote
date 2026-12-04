import type { TenoteDocument } from "../contracts/document.ts";

/** 編集中だけの履歴。本文と属性をまとめて保持し、永続化しない。 */
export class DocumentHistory {
  private static readonly limit = 100;
  private current: TenoteDocument;
  private past: TenoteDocument[] = [];
  private future: TenoteDocument[] = [];

  constructor(initial: TenoteDocument) {
    this.current = structuredClone(initial);
  }

  snapshot(): TenoteDocument {
    return structuredClone(this.current);
  }

  apply(next: TenoteDocument): void {
    if (next.id !== this.current.id) throw new Error("別の文書を同じ編集履歴に追加できません");
    this.past.push(this.current);
    if (this.past.length > DocumentHistory.limit) this.past.shift();
    this.current = structuredClone(next);
    this.future = [];
  }

  undo(): TenoteDocument | null {
    const previous = this.past.pop();
    if (!previous) return null;
    this.future.push(this.current);
    this.current = previous;
    return this.snapshot();
  }

  redo(): TenoteDocument | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push(this.current);
    this.current = next;
    return this.snapshot();
  }
}
