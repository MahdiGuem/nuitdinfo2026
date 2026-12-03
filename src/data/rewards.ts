/** Stickers earned by winning mini-games (not placed in the museum). Shown at the end of the sticker book. */
export interface RewardSticker {
  id: string;
  asset: string;
  /** Caption under the slot in the book. */
  where: string;
}

export const REWARD_STICKERS: RewardSticker[] = [{ id: "reward-pengu", asset: "/stickers/logo_pengu.svg", where: "Penguin chase" }];
