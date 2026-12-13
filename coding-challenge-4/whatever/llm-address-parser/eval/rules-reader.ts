// The baseline for step 6: the same job without an LLM, to see what Haiku adds. It looks for the
// names of the data in the message, allowing a letter or two of difference, and for a few fixed words.
import type { DataSet } from '../../src/types.js';
import type { HeardAddress } from '../check-address.js';
import { fold, isClose } from '../close-name.js';
import type { ReadMessage } from '../to-order.js';

const SHORT: Record<string, string> = {
  hcm: 'Hồ Chí Minh',
  tphcm: 'Hồ Chí Minh',
  sg: 'Hồ Chí Minh',
  'sai gon': 'Hồ Chí Minh',
  hn: 'Hà Nội',
  bd: 'Bình Dương',
  tdm: 'Thủ Dầu Một',
};
const WEIGHT = /(\d+(?:[.,]\d+)?) ?(kg|ky|can|lang|gram|gr|g)\b/;
const GRAMS: Record<string, number> = { kg: 1000, ky: 1000, can: 1000, lang: 100, gram: 1, gr: 1, g: 1 };
const SIZE = /(\d+) ?x ?(\d+)(?: ?x ?(\d+))?/;
const TO_WORD = / (?:den|toi|qua|sang|ra|ve|vao|vo|giao) /g;

export function readWithRules(message: string, data: DataSet): ReadMessage {
  let rest = fold(message.replace(/\n/g, ' '));
  const take = (pattern: RegExp): RegExpExecArray | null => {
    const found = pattern.exec(rest);
    rest = rest.replace(pattern, ' ');
    return found;
  };
  const size = take(SIZE);
  const weight = take(WEIGHT);
  const side = (i: number) => (size?.[i] === undefined ? null : Number(size[i]));

  const text = ` ${rest.replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
  const splits = [...text.matchAll(TO_WORD)].map((word) => ({
    from: readAddress(text.slice(0, word.index), data),
    to: readAddress(text.slice(word.index + word[0].length), data),
  }));
  // "giao giúp em từ A qua B" has two such words: the right one has a ward on both sides.
  const addresses = splits.find(({ from, to }) => from.ward && to.ward) ??
    splits[0] ?? { from: readAddress(text, data), to: readAddress('', data) };
  return {
    ...addresses,
    weight_g: weight ? Math.round(Number(weight[1]!.replace(',', '.')) * GRAMS[weight[2]!]!) : null,
    length_cm: side(1),
    width_cm: side(2),
    height_cm: side(3),
  };
}

function readAddress(part: string, data: DataSet): HeardAddress {
  let words = part
    .replace(/\b(?:quan|q) ?(\d+)\b/g, 'q$1')
    .split(' ')
    .filter((word) => word !== '');

  /** Takes the first name found in the words: spelled right if possible, else a close one. */
  const take = (names: string[]): { name: string; written: string } | null => {
    for (const same of [(a: string, b: string) => a === fold(b), isClose]) {
      for (const name of new Set(names)) {
        const length = name.split(' ').length;
        for (let i = 0; i + length <= words.length; i++) {
          const written = words.slice(i, i + length).join(' ');
          if (!same(written, name)) continue;
          words = [...words.slice(0, i), '|', ...words.slice(i + length)];
          return { name, written };
        }
      }
    }
    return null;
  };
  const takeShort = (names: string[]): string | null => {
    const short = take(Object.keys(SHORT).filter((key) => names.includes(SHORT[key]!)));
    return short && SHORT[short.name]!;
  };
  /** "Quận 1" is written "q1" here, so that it does not match any other number. */
  const takeNumbered = (names: string[]): string | null => {
    const name = names.find((n) => /\d/.test(n) && words.includes(`q${fold(n)}`));
    if (name) words = words.map((word) => (word === `q${fold(name)}` ? '|' : word));
    return name ?? null;
  };

  const rows = data.mapping;
  const districts = rows.map((row) => row.old_district);
  const oldWard = take(rows.map((row) => row.old_ward));
  const province = take(data.provinces)?.name ?? takeShort(data.provinces);
  const numbered = takeNumbered(districts);
  // "quận 1 sài gòn" is a district and a city, not the new ward Sài Gòn.
  const ward = oldWard ?? (numbered ? null : take(rows.map((row) => row.new_ward)));
  const district =
    numbered ?? take(districts.filter((name) => !/\d/.test(name)))?.name ?? takeShort(districts);
  return { ward: ward?.name ?? null, district, province, written: ward?.written ?? null };
}
