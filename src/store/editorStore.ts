/** Editor-only state (?edit=1, dev only). */
import { create } from "zustand";

export type EditorTool = "select" | "place-sticker";

interface EditorState {
  enabled: boolean;
  tool: EditorTool;
  selectedId: string | null;
  draggingId: string | null;
  /** Asset used by the place-sticker tool. */
  stickerAsset: string;
  setEnabled: (v: boolean) => void;
  setTool: (t: EditorTool) => void;
  select: (id: string | null) => void;
  startDrag: (id: string) => void;
  endDrag: () => void;
  setStickerAsset: (a: string) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  enabled: false,
  tool: "select",
  selectedId: null,
  draggingId: null,
  stickerAsset: "/stickers/nuitdinfo.svg",
  setEnabled: (enabled) => set({ enabled }),
  setTool: (tool) => set({ tool }),
  select: (selectedId) => set({ selectedId }),
  startDrag: (id) => set({ draggingId: id, selectedId: id }),
  endDrag: () => set({ draggingId: null }),
  setStickerAsset: (stickerAsset) => set({ stickerAsset }),
}));
