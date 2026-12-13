// The one function every name goes through (brief 2.2 step 1).

/** Prefixes from the brief. Longest first so "Thành phố" wins over a shorter match. */
const PREFIXES = [
  'Tỉnh',
  'Thành phố',
  'TP',
  'Quận',
  'Q',
  'Huyện',
  'H',
  'Thị xã',
  'TX',
  'Phường',
  'P',
  'Xã',
  'X',
  'Thị trấn',
  'TT',
]
  .map((prefix) => prefix.normalize('NFC').toLowerCase())
  .sort((left, right) => right.length - left.length);

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A prefix counts only when a dot, a space, or both follow it. */
const PREFIX_PATTERN = new RegExp(`^(?:${PREFIXES.map(escapeRegExp).join('|')})(?:\\. ?| )`, 'u');

/**
 * Comparison key for a province, district or ward name:
 * NFC, trim, collapse spaces, ignore case, drop one leading prefix.
 * "Quận 1", "Q.1", "Q. 1" and "q 1" all give "1".
 */
export function normalise(name: string): string {
  const comparisonKey = name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
  const withoutPrefix = comparisonKey.replace(PREFIX_PATTERN, '');
  // Keep the name when the prefix is all there is (e.g. "Q."): never turn a name into "".
  return withoutPrefix.length > 0 ? withoutPrefix : comparisonKey;
}
