import type { BadgeKind } from "../shared/types";

/** A word the player has found in the current game. */
export interface FoundWord {
  word: string;
  points: number;
  /** Badge marks earned by this specific word. */
  marks: BadgeKind[];
}
