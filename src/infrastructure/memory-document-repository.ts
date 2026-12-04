import type { DocumentRepository, Result, TenoteDocument } from "../contracts/document.ts";

/** 動作確認用。ページ再読み込みで内容は消える。 */
export class MemoryDocumentRepository implements DocumentRepository {
  private readonly documents = new Map<string, TenoteDocument>();

  async list(): Promise<Result<TenoteDocument[]>> {
    return { ok: true, value: structuredClone([...this.documents.values()]) };
  }

  async get(id: string): Promise<Result<TenoteDocument>> {
    const document = this.documents.get(id);
    return document
      ? { ok: true, value: structuredClone(document) }
      : { ok: false, error: "not_found" };
  }

  async save(document: TenoteDocument): Promise<Result<TenoteDocument>> {
    this.documents.set(document.id, structuredClone(document));
    return { ok: true, value: structuredClone(document) };
  }

  async delete(id: string): Promise<Result<void>> {
    return this.documents.delete(id)
      ? { ok: true, value: undefined }
      : { ok: false, error: "not_found" };
  }
}
