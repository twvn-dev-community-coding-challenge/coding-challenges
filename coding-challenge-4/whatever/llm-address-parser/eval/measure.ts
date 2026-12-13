// Step 6: grades what the parser made of a labelled message.
import type { Address, DataSet, IsoDate, Order } from '../../src/types.js';
import { chosenPlaces, withoutRepeats } from '../check-address.js';
import type { ParseResult } from '../to-order.js';

export type Field = 'from' | 'to' | 'weight' | 'size';

/** One line of messages.json: a made-up message and what a careful person would make of it. */
export interface LabelledMessage {
  id: string;
  /** `first`: written before the instructions on messy writing. `messy`: several errors in one message. */
  set: 'first' | 'messy';
  kinds: string[];
  date: IsoDate;
  text: string;
  /** The right order, with places written as in placeNames(), or what must be asked. */
  expect: { from: string; to: string; weight_g: number; size?: number[] } | { ask: Field[] };
}

/**
 * right: the correct order, or the correct questions.
 * suggested: the correct order, after "did you mean this place?".
 * asked: a question that was not needed. It costs the shop a reply.
 * wrong suggestion: "did you mean" the wrong place. The shop is warned.
 * wrong: a wrong order with no warning. Only the last "is this right?" can catch it.
 * failed: no answer from Haiku.
 */
export const GRADES = ['right', 'suggested', 'asked', 'wrong suggestion', 'wrong', 'failed'] as const;
export type Grade = (typeof GRADES)[number];

export function gradeOf(message: LabelledMessage, result: ParseResult, data: DataSet): Grade {
  const { expect, date } = message;
  const order = 'order' in result ? result.order : result.guess;
  if (order) {
    const correct = !('ask' in expect) && isRightOrder(order, expect, date, data);
    if ('order' in result) return correct ? 'right' : 'wrong';
    return correct ? 'suggested' : 'wrong suggestion';
  }
  if (!('questions' in result) || !('ask' in expect)) return 'asked';
  return askedFields(result.questions).join() === expect.ask.join() ? 'right' : 'asked';
}

function isRightOrder(
  order: Order,
  want: Extract<LabelledMessage['expect'], { from: string }>,
  date: IsoDate,
  data: DataSet,
): boolean {
  const size = [order.length_cm, order.width_cm, order.height_cm];
  return (
    isPlace(order.from, want.from, date, data) &&
    isPlace(order.to, want.to, date, data) &&
    order.weight_g === want.weight_g &&
    size.join() === (want.size ?? [undefined, undefined, undefined]).join()
  );
}

/** The old and the new address of a ward that kept its name are the same place, with the same quote. */
const isPlace = (place: Address, name: string, date: IsoDate, data: DataSet): boolean =>
  withoutRepeats([place, ...chosenPlaces([name], date, data)], date, data).length === 1;

const QUESTION_WORDS: [Field, string][] = [
  ['from', 'lấy hàng'],
  ['to', 'giao hàng'],
  ['weight', 'nặng bao nhiêu'],
  ['size', 'dài, rộng, cao'],
];
const askedFields = (questions: string[]): Field[] =>
  QUESTION_WORDS.filter(([, words]) => questions.some((question) => question.includes(words))).map(
    ([field]) => field,
  );

/** How many messages got each grade. */
export function countGrades(grades: Grade[]): Record<Grade, number> {
  const count = (grade: Grade) => grades.filter((g) => g === grade).length;
  return Object.fromEntries(GRADES.map((grade) => [grade, count(grade)])) as Record<Grade, number>;
}
