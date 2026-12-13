// The one "latest board on or before the date" lookup, shared by fuel and capacity (brief 2.1).
import type { Board, IsoDate } from '../types.js';
import { compare } from './dates.js';

/**
 * The board in force on `date`: the last one whose effective_from is on or before it.
 * `boards` must be sorted oldest first (the loader does this). Undefined when the date
 * is before the first board, e.g. NO_PRICE_BOARD for fuel.
 */
export function boardOn<T extends Board>(boards: readonly T[], date: IsoDate): T | undefined {
  let low = 0;
  let high = boards.length - 1;
  let boardInForce: T | undefined;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const board = boards[middle]!;
    if (compare(board.effective_from, date) <= 0) {
      boardInForce = board;
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return boardInForce;
}

/** Copy sorted by effective_from, oldest first. */
export function sortBoards<T extends Board>(boards: readonly T[]): T[] {
  return [...boards].sort((left, right) => compare(left.effective_from, right.effective_from));
}
