# インターフェース仕様（初期契約）

## 位置付け

二人が並行して作業するための暫定契約。型の正本は `src/contracts/`。要件定義の未決定事項を確定するものではない。契約を変更するときは双方で Issue 上で相談し、呼び出し側と実装側を同じ変更で更新する。

## 文書と文字属性

`TenoteDocument` は `id`、`title`、`text`、`spans`、`updatedAt` を持つ。`updatedAt` は UTC の ISO 8601 文字列。`TextSpan` は `{ start, end, kind, speed }`。範囲は JavaScript の文字列と同じ UTF-16 コード単位で開始を含み終了を含まない。絵文字等は複数単位になり得る。範囲は `0 <= start < end <= text.length` を満たし、重ならないものとする。属性のない範囲は不明として扱う。`kind` は `typed | pasted | unknown`、`speed` は `slow | medium | fast | unknown`。貼り付けや測定不能の場合の速度は `unknown` とし、境界値・色・日本語入力の判定は未決定。各操作時の範囲更新も今後実装する。

## 関数と結果

`DocumentRepository` は以下の非同期操作を提供する。`Result<T>` は成功時 `{ ok: true, value: T }`、失敗時 `{ ok: false, error: 'not_found' | 'unavailable' | 'invalid_data' }`。`unavailable` は保存先にアクセスできない場合、`invalid_data` は保存内容が契約に違反する場合を想定する。操作が失敗した場合、画面は成功と表示しない。

| 操作 | 引数 | 成功時の `value` | 想定する失敗 |
| --- | --- | --- | --- |
| `list()` | なし | `TenoteDocument[]` | `unavailable` |
| `get(id)` | 文字列ID | `TenoteDocument` | `not_found`, `unavailable` |
| `save(document)` | `TenoteDocument` 全体 | 保存後の `TenoteDocument` | `invalid_data`, `unavailable` |
| `delete(id)` | 文字列ID | `undefined` | `not_found`, `unavailable` |

`save` は同じIDがあれば置換、なければ新規作成する。IDと更新日時の生成元、競合・重複保存の方針は未決定。仮実装 `MemoryDocumentRepository` は成功・未存在のみ返し、入力検証や永続化を実装していない。データはインスタンス間で共有されず、再読み込みで消える。アプリ画面からの接続も未実装。

### 呼び出し例（HTTPではない）

```ts
const result = await repository.get('doc-1');
if (result.ok) console.log(result.value.text);
else console.log(result.error);
```

## API・DB

現時点で HTTP API、サーバー、DB は存在しない。HTTP の URL、認証、要求・応答形式や実際の DB スキーマは未決定であり、上記の `DocumentRepository` をアプリ内部の呼び出し契約として使う。保存先が決まったら、上記の文書・範囲を保存し復元できる物理スキーマ、保存時の検証、方式固有のエラー変換、移行方法を別途定義する。外部送信やユーザー識別は現状行わない。

## 画面と状態

初期版の想定遷移は「文書一覧 → 文書編集 → 一覧」。実装済みの画面は起動確認画面のみで、遷移は未実装。`EditorState` は `document`（未選択は `null`）、`isDirty`、`saveStatus` を持つ。編集は `isDirty=true`、保存開始は `saving`、成功は `saved` と `isDirty=false`、失敗は `error` とし未保存状態を維持する。保存中の編集・競合時の扱いは未決定。`EditorViewProps` は状態、`onTextChange(text): void`、`onSave(): void` を受け取る予定であり、現在の起動確認画面はこの部品ではない。

## 境界の確認

`npm test` は仮保存先の保存・取得・一覧・削除とデータの分離を確認する。日本語入力、入力属性、永続化、通信、実画面との接続は未検証・未実装。
