import { normalise } from '../src/core/normalise.js';

/** normalise() without accents, so "Hang Bac" and "Hàng Bạc" are the same. */
export const fold = (name: string): string =>
  normalise(name).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

/** Whether the shop wrote this name, with or without its accents. A wrong accent is another name. */
export function isSameName(written: string, name: string): boolean {
  const words = normalise(written).split(' ');
  const wanted = normalise(name).split(' ');
  return (
    words.length === wanted.length &&
    words.every((word, i) => word === wanted[i] || word === fold(wanted[i]!))
  );
}

/** Whether one name is probably a misspelling of the other. Good for a suggestion, not for a match. */
export function isClose(a: string, b: string): boolean {
  const [x, y] = [fold(a), fold(b)];
  if (x === y) return true;
  // "Quận 1" and "Quận 4" are one letter apart and not the same place. Neither are very short names.
  if (/\d/.test(x + y) || Math.min(x.length, y.length) < 4) return false;
  return distance(x, y) <= (Math.max(x.length, y.length) < 9 ? 1 : 2);
}

/** Letters to add, drop or change to turn one word into the other (Levenshtein). */
function distance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const change = previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1);
      row.push(Math.min(change, previous[j]! + 1, row[j - 1]! + 1));
    }
    previous = row;
  }
  return previous[b.length]!;
}
