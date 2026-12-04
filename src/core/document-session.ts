import type { DocumentRepository, Result, TenoteDocument } from "../contracts/document.ts";
import type { EditorState } from "../contracts/editor.ts";
import { cloneDocument } from "./clone-document.ts";

/** 単一文書の編集中状態と保存結果を管理する。画面に依存しない。 */
export class DocumentSession {
  private state: EditorState = { document: null, isDirty: false, saveStatus: "idle" };
  private revision = 0;
  private sessionId = 0;
  private saving = false;
  private readonly repository: DocumentRepository;

  constructor(repository: DocumentRepository) {
    this.repository = repository;
  }

  snapshot(): EditorState {
    return { ...this.state, document: this.state.document ? cloneDocument(this.state.document) : null };
  }

  /** 未保存の変更を破棄するかどうかは呼び出し側が確認する。 */
  setDocument(document: TenoteDocument, isNew = false): void {
    this.sessionId++;
    this.revision = 0;
    this.state = { document: cloneDocument(document), isDirty: isNew, saveStatus: "idle" };
  }

  clear(): void {
    this.sessionId++;
    this.revision = 0;
    this.state = { document: null, isDirty: false, saveStatus: "idle" };
  }

  update(document: TenoteDocument): void {
    if (!this.state.document || document.id !== this.state.document.id) {
      throw new Error("現在開いている文書を更新してください");
    }
    this.revision++;
    this.state.document = cloneDocument(document);
    this.state.isDirty = true;
    if (!this.saving) this.state.saveStatus = "idle";
  }

  async save(): Promise<Result<TenoteDocument>> {
    if (!this.state.document || this.saving) return { ok: false, error: "unavailable" };
    const document = cloneDocument(this.state.document);
    const sessionId = this.sessionId;
    const revision = this.revision;
    this.saving = true;
    this.state.saveStatus = "saving";
    let result: Result<TenoteDocument>;
    try {
      result = await this.repository.save(document);
    } catch {
      result = { ok: false, error: "unavailable" };
    } finally {
      this.saving = false;
    }
    if (this.sessionId === sessionId) {
      this.state.saveStatus = result.ok ? (this.revision === revision ? "saved" : "idle") : "error";
      if (result.ok && this.revision === revision) this.state.isDirty = false;
      else this.state.isDirty = true;
    }
    return result;
  }
}
