import { test } from "node:test";
import { deepStrictEqual, strictEqual, throws } from "node:assert";
import { replaceText } from "../src/core/document-edit.ts";
import { DocumentHistory } from "../src/core/document-history.ts";
import type { TenoteDocument } from "../src/contracts/document.ts";

const typed = { kind: "typed" as const, speed: "fast" as const };
const pasted = { kind: "pasted" as const, speed: "unknown" as const };
function original(): TenoteDocument {
  return { id: "1", title: "題", text: "ab😀cd", updatedAt: "2026-01-01T00:00:00.000Z", spans: [
    { start: 0, end: 2, ...typed }, { start: 2, end: 4, ...pasted }, { start: 4, end: 6, kind: "typed", speed: "slow" },
  ] };
}

test("途中の置換で前後の属性を保ち、置換部分に新しい属性を付ける", () => {
  const doc = original();
  const edited = replaceText(doc, 1, 5, "\nXYZ", pasted);
  strictEqual(edited.text, "a\nXYZd");
  deepStrictEqual(edited.spans, [
    { start: 0, end: 1, ...typed }, { start: 1, end: 5, ...pasted }, { start: 5, end: 6, kind: "typed", speed: "slow" },
  ]);
  deepStrictEqual(doc, original());
});

test("挿入、削除、属性のない範囲、UTF-16 の位置を扱う", () => {
  const initial = { ...original(), text: "A😀B", spans: [{ start: 1, end: 3, ...pasted }] };
  const inserted = replaceText(initial, 3, 3, "!", typed);
  strictEqual(inserted.text, "A😀!B");
  deepStrictEqual(inserted.spans, [{ start: 1, end: 3, ...pasted }, { start: 3, end: 4, ...typed }]);
  const removed = replaceText(inserted, 1, 4, "", typed);
  strictEqual(removed.text, "AB");
  deepStrictEqual(removed.spans, []);
  throws(() => replaceText(initial, -1, 0, "x", typed), RangeError);
  throws(() => replaceText(initial, 0, 9, "x", typed), RangeError);
  throws(() => replaceText(initial, 0, 0, "x", { kind: "pasted", speed: "fast" }), RangeError);
});

test("入力・貼り付け・削除を本文と属性ごと戻し、やり直せる", () => {
  const history = new DocumentHistory(original());
  const typedDoc = replaceText(history.snapshot(), 0, 0, "X", typed);
  history.apply(typedDoc);
  const pastedDoc = replaceText(history.snapshot(), 1, 1, "改\n行", pasted);
  history.apply(pastedDoc);
  const deletedDoc = replaceText(history.snapshot(), 0, 2, "", typed);
  history.apply(deletedDoc);
  deepStrictEqual(history.undo(), pastedDoc);
  deepStrictEqual(history.undo(), typedDoc);
  deepStrictEqual(history.undo(), original());
  strictEqual(history.undo(), null);
  deepStrictEqual(history.redo(), typedDoc);
  deepStrictEqual(history.redo(), pastedDoc);
  deepStrictEqual(history.redo(), deletedDoc);
  strictEqual(history.redo(), null);
  history.undo();
  history.apply(replaceText(history.snapshot(), 0, 0, "別", typed));
  strictEqual(history.redo(), null);
  const snapshot = history.snapshot();
  snapshot.spans.length = 0;
  strictEqual(history.snapshot().spans.length > 0, true);
});

test("同じ属性が隣接する連続入力では範囲をまとめる", () => {
  let doc: TenoteDocument = { ...original(), text: "", spans: [] };
  for (let index = 0; index < 1000; index++) doc = replaceText(doc, index, index, "a", typed);
  strictEqual(doc.text.length, 1000);
  deepStrictEqual(doc.spans, [{ start: 0, end: 1000, ...typed }]);
  const inserted = replaceText(doc, 500, 500, "b", pasted);
  deepStrictEqual(inserted.spans, [
    { start: 0, end: 500, ...typed }, { start: 500, end: 501, ...pasted }, { start: 501, end: 1001, ...typed },
  ]);
  const removed = replaceText(inserted, 500, 501, "", typed);
  deepStrictEqual(removed.spans, [{ start: 0, end: 1000, ...typed }]);
});
