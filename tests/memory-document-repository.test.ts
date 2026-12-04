import { test } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { MemoryDocumentRepository } from "../src/infrastructure/memory-document-repository.ts";

test("メモリ上の文書を保存・取得・一覧・削除でき、外部の変更が混入しない", async () => {
  const repo = new MemoryDocumentRepository();
  const doc = { id: "1", title: "題", text: "文", spans: [], updatedAt: "2026-01-01T00:00:00.000Z" };
  deepStrictEqual(await repo.save(doc), { ok: true, value: doc });
  doc.text = "変更";
  const result = await repo.get("1");
  strictEqual(result.ok && result.value.text, "文");
  const list = await repo.list();
  strictEqual(list.ok && list.value.length, 1);
  deepStrictEqual(await repo.delete("1"), { ok: true, value: undefined });
  deepStrictEqual(await repo.get("1"), { ok: false, error: "not_found" });
  deepStrictEqual(await repo.delete("1"), { ok: false, error: "not_found" });
  deepStrictEqual(await new MemoryDocumentRepository().list(), { ok: true, value: [] });
});
