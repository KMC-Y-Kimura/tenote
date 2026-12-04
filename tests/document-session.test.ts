import { test } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { DocumentSession } from "../src/core/document-session.ts";
import { MemoryDocumentRepository } from "../src/infrastructure/memory-document-repository.ts";
import type { Result, TenoteDocument } from "../src/contracts/document.ts";

const document: TenoteDocument = { id: "1", title: "題", text: "文", spans: [], updatedAt: "2026-01-01T00:00:00.000Z" };

test("保存失敗は未保存のまま通知し、再試行できる", async () => {
  class FailOnce extends MemoryDocumentRepository {
    failed = false;
    override async save(doc: TenoteDocument): Promise<Result<TenoteDocument>> {
      if (!this.failed) { this.failed = true; return { ok: false, error: "unavailable" }; }
      return super.save(doc);
    }
  }
  const session = new DocumentSession(new FailOnce());
  session.setDocument(document, true);
  deepStrictEqual(await session.save(), { ok: false, error: "unavailable" });
  strictEqual(session.snapshot().isDirty, true);
  strictEqual(session.snapshot().saveStatus, "error");
  strictEqual((await session.save()).ok, true);
  strictEqual(session.snapshot().saveStatus, "saved");
  strictEqual(session.snapshot().isDirty, false);
});

test("保存中の追加編集は保存済みとせず、別文書の状態に古い結果を反映しない", async () => {
  let finish: ((result: Result<TenoteDocument>) => void) | undefined;
  class Deferred extends MemoryDocumentRepository {
    override async save(): Promise<Result<TenoteDocument>> {
      return new Promise((resolve) => { finish = resolve; });
    }
  }
  const session = new DocumentSession(new Deferred());
  session.setDocument(document, true);
  const pending = session.save();
  strictEqual(session.snapshot().saveStatus, "saving");
  session.update({ ...document, text: "新しい文" });
  finish!({ ok: true, value: document });
  await pending;
  strictEqual(session.snapshot().isDirty, true);
  strictEqual(session.snapshot().saveStatus, "idle");
  strictEqual(session.snapshot().document?.text, "新しい文");
  const another = session.save();
  session.setDocument({ ...document, id: "2" });
  finish!({ ok: true, value: document });
  await another;
  strictEqual(session.snapshot().document?.id, "2");
  strictEqual(session.snapshot().saveStatus, "idle");
});

test("編集状態は呼び出し側や取得した状態の変更から独立する", async () => {
  const repo = new MemoryDocumentRepository();
  const session = new DocumentSession(repo);
  const input: TenoteDocument = { ...document, text: "ab", spans: [{ start: 0, end: 1, kind: "typed", speed: "fast" }] };
  session.setDocument(input, true);
  input.spans[0].speed = "slow";
  strictEqual(session.snapshot().document?.spans[0].speed, "fast");
  const output = session.snapshot();
  output.document!.spans[0].end = 2;
  strictEqual(session.snapshot().document?.spans[0].end, 1);
  const next = session.snapshot().document!;
  session.update(next);
  next.spans[0].speed = "slow";
  strictEqual(session.snapshot().document?.spans[0].speed, "fast");
  await session.save();
  const stored = await repo.get("1");
  strictEqual(stored.ok && stored.value.spans[0].speed, "fast");
});
