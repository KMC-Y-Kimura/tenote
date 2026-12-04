import "fake-indexeddb/auto";
import { test } from "node:test";
import { deepStrictEqual, strictEqual } from "node:assert";
import { IndexedDbDocumentRepository } from "../src/infrastructure/indexeddb-document-repository.ts";

test("複数の文書と属性を保存し、新しいインスタンスから復元・個別削除できる", async () => {
  const repo = new IndexedDbDocumentRepository("test-documents");
  const doc = { id: "1", title: "題", text: "文😀", spans: [{ start: 0, end: 1, kind: "typed" as const, speed: "fast" as const }, { start: 1, end: 3, kind: "pasted" as const, speed: "unknown" as const }], updatedAt: "2026-01-01T00:00:00.000Z" };
  const second = { ...doc, id: "2", title: "二" };
  const pending = repo.save(doc);
  doc.title = "保存後の変更";
  strictEqual((await pending).ok, true);
  strictEqual((await repo.save(second)).ok, true);
  const reopened = new IndexedDbDocumentRepository("test-documents");
  const loaded = await reopened.get("1");
  strictEqual(loaded.ok && loaded.value.title, "題");
  strictEqual(loaded.ok && loaded.value.spans[1].end, 3);
  const list = await reopened.list();
  strictEqual(list.ok && list.value.length, 2);
  deepStrictEqual(await reopened.delete("1"), { ok: true, value: undefined });
  deepStrictEqual(await reopened.get("1"), { ok: false, error: "not_found" });
  deepStrictEqual(await reopened.delete("1"), { ok: false, error: "not_found" });
  strictEqual((await reopened.get("2")).ok, true);
});

test("不正な範囲を拒否し、契約外の履歴を保存しない", async () => {
  const repo = new IndexedDbDocumentRepository("test-validation");
  const doc = { id: "1", title: "", text: "abc", spans: [{ start: 0, end: 2, kind: "typed" as const, speed: "fast" as const, history: "秘密" }], updatedAt: "2026-01-01T00:00:00.000Z", history: "秘密" };
  strictEqual((await repo.save(doc)).ok, true);
  const result = await repo.get("1");
  strictEqual(result.ok && "history" in result.value, false);
  strictEqual(result.ok && "history" in result.value.spans[0], false);
  deepStrictEqual(await repo.save({ ...doc, spans: [{ ...doc.spans[0], end: 4 }] }), { ok: false, error: "invalid_data" });
  deepStrictEqual(await repo.save({ ...doc, spans: [{ ...doc.spans[0], kind: "pasted", speed: "fast" }] }), { ok: false, error: "invalid_data" });
});

test("保存領域にアクセスできない場合は失敗を返す", async () => {
  const original = globalThis.indexedDB;
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: undefined });
  try {
    deepStrictEqual(await new IndexedDbDocumentRepository().list(), { ok: false, error: "unavailable" });
  } finally {
    Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: original });
  }
});

test("更新日時は実在する UTC の ISO 8601 として保存する", async () => {
  const repo = new IndexedDbDocumentRepository("test-dates");
  const doc = { id: "1", title: "", text: "文", spans: [], updatedAt: "2026-01-01T00:00:00Z" };
  for (const value of ["2026-01-01T00:00:00Z", "2026-01-01T00:00:00.123Z", "2026-01-01T00:00:00+00:00"]) {
    strictEqual((await repo.save({ ...doc, updatedAt: value })).ok, true, value);
  }
  for (const value of ["1", "2026-01-01", "2026-01-01T00:00:00", "2026-01-01T00:00:00+09:00", "2026-02-29T00:00:00Z", "2026-01-01T24:00:00Z"]) {
    deepStrictEqual(await repo.save({ ...doc, updatedAt: value }), { ok: false, error: "invalid_data" }, value);
  }
});

test("書き込み要求が成功しても取引が中断されたら成功扱いにせず以前の内容を残す", async () => {
  const repo = new IndexedDbDocumentRepository("test-aborted-write");
  const doc = { id: "1", title: "", text: "保存済み", spans: [], updatedAt: "2026-01-01T00:00:00Z" };
  strictEqual((await repo.save(doc)).ok, true);
  const originalPut = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (value, key) {
    const request = originalPut.call(this, value, key);
    request.addEventListener("success", () => this.transaction.abort(), { once: true });
    return request;
  };
  try {
    deepStrictEqual(await repo.save({ ...doc, text: "保存されない変更" }), { ok: false, error: "unavailable" });
  } finally {
    IDBObjectStore.prototype.put = originalPut;
  }
  const result = await repo.get("1");
  strictEqual(result.ok && result.value.text, "保存済み");
});
