import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { placeNames } from '../../../llm-address-parser/check-address.js';
import { countGrades, gradeOf, type LabelledMessage } from '../../../llm-address-parser/eval/measure.js';
import { readWithRules } from '../../../llm-address-parser/eval/rules-reader.js';
import type { ParseResult } from '../../../llm-address-parser/to-order.js';
import type { Address, Order } from '../../../src/types.js';
import { exampleData } from '../../support/data.js';
import { neu, old } from '../../support/orders.js';

const data = exampleData();
const BEN_THANH = old('Hồ Chí Minh', 'Quận 1', 'Bến Thành');
const HANG_BAC = old('Hà Nội', 'Hoàn Kiếm', 'Hàng Bạc');
const HANG_DAO = old('Hà Nội', 'Hoàn Kiếm', 'Hàng Đào');

const order = (from: Address, to: Address, weight_g = 1000, size = {}): Order => ({
  order_id: 'x',
  created_at: '2025-07-07',
  weight_g,
  from,
  to,
  ...size,
});
const message = (expected: LabelledMessage['expect']): LabelledMessage => ({
  id: 'x',
  set: 'first',
  kinds: [],
  date: '2025-07-07',
  text: 'x',
  expect: expected,
});
const WANT = message({
  from: 'Bến Thành, Quận 1, Hồ Chí Minh',
  to: 'Hàng Bạc, Hoàn Kiếm, Hà Nội',
  weight_g: 1000,
});
const grade = (wanted: LabelledMessage, result: ParseResult) => gradeOf(wanted, result, data);

describe('gradeOf: the message holds a complete order', () => {
  it('tells a sure answer from one the shop had to agree with', () => {
    expect(grade(WANT, { order: order(BEN_THANH, HANG_BAC) })).toBe('right');
    expect(grade(WANT, { questions: ['?'], guess: order(BEN_THANH, HANG_BAC) })).toBe('suggested');
    expect(grade(WANT, { questions: ['?'] })).toBe('asked');
  });

  it.each([
    ['another ward', order(BEN_THANH, HANG_DAO)], // In the same new ward as Hàng Bạc, and still wrong.
    ['another weight', order(BEN_THANH, HANG_BAC, 1200)],
    ['the addresses swapped', order(HANG_BAC, BEN_THANH)],
    ['a size nobody wrote', order(BEN_THANH, HANG_BAC, 1000, { length_cm: 1, width_cm: 1, height_cm: 1 })],
  ])('is wrong with %s', (_name, wrong) => {
    expect(grade(WANT, { order: wrong })).toBe('wrong');
    expect(grade(WANT, { questions: ['?'], guess: wrong })).toBe('wrong suggestion');
  });

  it('takes the old and the new address of a ward that kept its name as the same', () => {
    const result = { order: order(neu('Hồ Chí Minh', 'Bến Thành'), HANG_BAC) };
    expect(grade(WANT, result)).toBe('right');
  });
});

describe('gradeOf: something must be asked', () => {
  const ASK_WEIGHT = message({ ask: ['weight'] });
  const weight = 'Kiện hàng nặng bao nhiêu ạ?';
  const from = 'Địa chỉ lấy hàng ở Quận 1 thuộc phường/xã nào ạ?';

  it('is right only when exactly that is asked', () => {
    expect(grade(ASK_WEIGHT, { questions: [weight] })).toBe('right');
    expect(grade(ASK_WEIGHT, { questions: [from, weight] })).toBe('asked');
    expect(grade(message({ ask: ['from', 'weight'] }), { questions: [from, weight] })).toBe('right');
  });

  it('is wrong to give an order', () => {
    const made = order(BEN_THANH, HANG_BAC);
    expect(grade(ASK_WEIGHT, { order: made })).toBe('wrong');
    expect(grade(ASK_WEIGHT, { questions: ['?'], guess: made })).toBe('wrong suggestion');
  });
});

it('countGrades counts every grade', () => {
  expect(countGrades(['right', 'asked', 'right'])).toMatchObject({ right: 2, asked: 1, wrong: 0 });
});

describe('messages.json', () => {
  const messages = JSON.parse(
    readFileSync('llm-address-parser/eval/messages.json', 'utf8'),
  ) as LabelledMessage[];

  it('has 50 messages with their own ids', () => {
    expect(messages).toHaveLength(50);
    expect(new Set(messages.map((m) => m.id)).size).toBe(50);
  });

  it('labels every order with places that exist on its date', () => {
    for (const { id, date, expect: label } of messages) {
      if ('ask' in label) continue;
      expect(placeNames(date, data), id).toEqual(expect.arrayContaining([label.from, label.to]));
    }
  });
});

describe('readWithRules', () => {
  it('finds names, weight and size without accents', () => {
    expect(
      readWithRules('thung 30x20x10 1.5kg tu phu cuong tdm binh duong toi ben nghe q1 hcm', data),
    ).toMatchObject({
      from: { ward: 'Phú Cường', province: 'Bình Dương' },
      to: { ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' },
      weight_g: 1500,
      length_cm: 30,
      width_cm: 20,
      height_cm: 10,
    });
  });

  it('finds a name with a letter missing, and keeps what was written', () => {
    expect(readWithRules('1kg tu hag bac ha noi toi ben nghe q1 hcm', data).from).toMatchObject({
      ward: 'Hàng Bạc',
      written: 'hag bac',
    });
  });

  it('leaves out what it can not find', () => {
    expect(readWithRules('phi ship bao nhieu vay shop?', data)).toMatchObject({
      from: { ward: null, district: null, province: null },
      weight_g: null,
    });
  });
});
