import type { Layout } from "@/museum/types";

/** Stickers earned by winning mini-games (not placed in the museum). Shown at the end of the sticker book. */
export interface RewardSticker {
  id: string;
  asset: string;
  /** Caption once collected. */
  name: string;
  /** Caption under the slot in the book until collected. */
  where: string;
}

export const REWARD_STICKERS: RewardSticker[] = [{ id: "reward-pengu", asset: "/stickers/pengu.svg", name: "Pengu", where: "Penguin chase" }];

/** Every sticker id in the book: the ones placed in the museum plus the mini-game rewards. */
export const allStickerIds = (layout: Layout): string[] => [
  ...[layout.hallway, ...layout.rooms].flatMap((space) => space.stickers.map((s) => s.id)),
  ...REWARD_STICKERS.map((r) => r.id),
];
