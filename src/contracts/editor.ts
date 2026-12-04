import type { TenoteDocument } from "./document.ts";

export type SaveStatus = "idle" | "saving" | "saved" | "error";
export interface EditorState {
  document: TenoteDocument | null;
  saveStatus: SaveStatus;
  isDirty: boolean;
}

/** 画面は状態を受け取り操作を通知し、保存先を直接参照しない。 */
export interface EditorViewProps {
  state: EditorState;
  onTextChange(text: string): void;
  onSave(): void;
}
