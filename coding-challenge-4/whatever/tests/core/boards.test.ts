import { describe, expect, it } from 'vitest';
import { boardOn, sortBoards } from '../../src/core/boards.js';

const boards = sortBoards([
  { effective_from: '2025-08-28', n: 3 },
  { effective_from: '2025-06-26', n: 1 },
  { effective_from: '2025-07-03', n: 2 },
]);

describe('boardOn', () => {
  it('is undefined before the first board', () => {
    expect(boardOn(boards, '2025-06-25')).toBeUndefined();
  });

  it('applies a board from its own date', () => {
    expect(boardOn(boards, '2025-06-26')?.n).toBe(1);
    expect(boardOn(boards, '2025-07-03')?.n).toBe(2);
  });

  it('keeps a board until the next one', () => {
    expect(boardOn(boards, '2025-07-02')?.n).toBe(1);
    expect(boardOn(boards, '2025-08-27')?.n).toBe(2);
  });

  it('keeps the last board forever', () => {
    expect(boardOn(boards, '2030-01-01')?.n).toBe(3);
  });

  it('handles an empty list', () => {
    expect(boardOn([], '2025-07-01')).toBeUndefined();
  });
});
