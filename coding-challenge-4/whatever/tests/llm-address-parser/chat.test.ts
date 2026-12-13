import { describe, expect, it, vi } from 'vitest';
import { createChat } from '../../llm-address-parser/chat.js';
import { placeNames } from '../../llm-address-parser/check-address.js';
import type { ReadMessage } from '../../llm-address-parser/to-order.js';
import { exampleData } from '../support/data.js';

const COMPLETE: ReadMessage = {
  from: { ward: 'Bến Thành', district: 'Quận 1', province: 'Hồ Chí Minh' },
  to: { ward: 'Hàng Bạc', district: 'Hoàn Kiếm', province: 'Hà Nội' },
  weight_g: 1500,
  length_cm: null,
  width_cm: null,
  height_cm: null,
};
const NO_WARD: ReadMessage = { ...COMPLETE, from: { ...COMPLETE.from, ward: null } };
const ASK_WARD = 'Địa chỉ lấy hàng ở Quận 1, Hồ Chí Minh thuộc phường/xã nào ạ?';

/** A chat with a stand-in for Haiku that gives these answers in order. */
const chatWith = (...answers: (ReadMessage | Error)[]) => {
  const read = vi.fn();
  for (const answer of answers) {
    if (answer instanceof Error) read.mockRejectedValueOnce(answer);
    else read.mockResolvedValueOnce(answer);
  }
  const chat = createChat(exampleData(), '2025-07-07', read);
  const reply = async (text: string) => (await chat.say(text)).reply;
  return { read, chat, reply };
};

const PLACES = placeNames('2025-07-07', exampleData());
const CONFIRM = 'Thông tin này đúng chưa ạ?';

describe('chat', () => {
  it('asks for what is missing, then for a yes, then quotes', async () => {
    const { reply } = chatWith(NO_WARD, COMPLETE);
    expect(await reply('1.5kg từ quận 1 ra Hàng Bạc')).toBe(ASK_WARD);

    const check = await reply('ben thanh');
    expect(check).toContain(CONFIRM);
    expect(check).not.toContain('đ.'); // No price before the yes.

    const quote = await reply('ok');
    expect(quote).toContain('44.000đ');
    expect(quote).toContain('07/07/2025');
    expect(quote).toContain('10/07/2025');
  });

  it('repeats everything it understood before asking for the yes', async () => {
    const { reply } = chatWith({ ...COMPLETE, length_cm: 30, width_cm: 20, height_cm: 10 });
    const text = await reply('x');
    expect(text).toContain('Bến Thành, Quận 1, Hồ Chí Minh');
    expect(text).toContain('Hàng Bạc, Hoàn Kiếm, Hà Nội');
    expect(text).toContain('1.500 g');
    expect(text).toContain('30x20x10 cm');
  });

  it('takes a change instead of a yes, and asks again with the new address', async () => {
    const hangDao = { ...COMPLETE, to: { ...COMPLETE.to, ward: 'Hàng Đào' } };
    const { chat, reply, read } = chatWith(COMPLETE, hangDao);
    const first = await reply('first');
    const second = await reply('à đổi giao tới hàng đào nha');
    expect(read).toHaveBeenLastCalledWith(
      `Shop: first\nAssistant: ${first}\nShop: à đổi giao tới hàng đào nha`,
      PLACES,
    );
    expect(second).toContain('Hàng Đào, Hoàn Kiếm, Hà Nội');
    expect(second).toContain(CONFIRM);
    expect(await chat.say('ok')).toMatchObject({
      order: { to: { ward: 'Hàng Đào' } },
      quote: { total: 44000 },
    });
  });

  it.each([
    'ok',
    'OK ạ',
    'Oke shop!',
    'đúng rồi',
    'Đúng',
    'dung roi nha',
    'dạ đúng ạ',
    'Xác nhận',
    'chốt đơn nhé',
  ])('takes "%s" as a yes without asking Haiku', async (yes) => {
    const { chat, read } = chatWith(COMPLETE);
    await chat.say('x');
    expect((await chat.say(yes)).quote).toMatchObject({ status: 'quoted' });
    expect(read).toHaveBeenCalledTimes(1);
  });

  // "dung" without accents can be "đúng" (right) or "đừng" (don't), so it is not a yes.
  it.each(['đừng', 'dung', 'không đúng', 'ok nhưng 2kg', 'chưa', 'khoan đã'])(
    'never takes "%s" as a yes',
    async (text) => {
      const { chat } = chatWith(COMPLETE, COMPLETE);
      await chat.say('x');
      expect(await chat.say(text)).toMatchObject({ quote: null });
    },
  );

  it('does not let a later yes confirm the old order when a change could not be read', async () => {
    const { chat, reply } = chatWith(COMPLETE, new Error('no network'), COMPLETE);
    await chat.say('x');
    expect(await reply('đổi sang 2kg')).toContain('no network');
    expect(await chat.say('ok')).toMatchObject({ quote: null });
  });

  it('suggests the right names for a misspelled message and quotes after one yes', async () => {
    const { chat, reply } = chatWith({
      ...COMPLETE,
      from: { ward: 'Hàn Bạc', district: 'Hoàng Kim', province: 'Hà Nội' },
      to: { ward: 'Thạch Than', district: 'Hải Châu', province: 'Đà Nẵng' },
    });
    const text = await reply('2 ký từ hàn bạc hoàng kím hà lội giao thạch than hải châo đà nẳng');
    expect(text).toContain('Có phải ý anh/chị là Hàng Bạc, Hoàn Kiếm, Hà Nội không ạ?');
    expect(text).toContain('Có phải ý anh/chị là Thạch Thang, Hải Châu, Đà Nẵng không ạ?');
    expect(text).toContain(CONFIRM);
    expect(await chat.say('ok')).toMatchObject({
      order: { from: { ward: 'Hàng Bạc' }, to: { ward: 'Thạch Thang' } },
      quote: { status: 'quoted' },
    });
  });

  it('starts a new order after a quote', async () => {
    const { chat, reply, read } = chatWith(COMPLETE, { ...COMPLETE, weight_g: 2500 });
    await chat.say('first');
    await chat.say('ok');
    expect(await reply('second')).toContain('2.500 g');
    expect(read).toHaveBeenLastCalledWith('Shop: second', PLACES);
    // A reused order_id would repeat the first quote (AC-08).
    expect((await chat.say('ok')).quote).toMatchObject({ order_id: 'chat-2', duplicate: false });
  });

  it('explains an order the engine rejects, then starts a new one', async () => {
    const { chat, reply, read } = chatWith({ ...COMPLETE, weight_g: 999_000_000 }, COMPLETE);
    await chat.say('first');
    expect(await reply('ok')).toContain('quá nặng');
    await chat.say('second');
    expect(read).toHaveBeenLastCalledWith('Shop: second', PLACES);
  });

  it('survives an error from Haiku and lets the shop send the message again', async () => {
    const { reply, read } = chatWith(NO_WARD, new Error('no network'), COMPLETE);
    await reply('first');
    expect(await reply('ben thanh')).toContain('no network');
    expect(await reply('ben thanh')).toContain(CONFIRM);
    expect(read).toHaveBeenLastCalledWith(`Shop: first\nAssistant: ${ASK_WARD}\nShop: ben thanh`, PLACES);
  });

  it('returns what Haiku has read while the order is not complete', async () => {
    const { chat } = chatWith(NO_WARD);
    expect(await chat.say('x')).toEqual({ reply: ASK_WARD, read: NO_WARD, order: null, quote: null });
  });

  it('returns the order when it waits for the yes, and the quote after it', async () => {
    const { chat } = chatWith(COMPLETE);
    const order = { order_id: 'chat-1', created_at: '2025-07-07', weight_g: 1500, from: COMPLETE.from };
    expect(await chat.say('x')).toMatchObject({ read: COMPLETE, order, quote: null });
    expect(await chat.say('ok')).toMatchObject({
      order,
      quote: { order_id: 'chat-1', status: 'quoted', lane: 'CROSS_REGION', total: 44000 },
    });
  });

  it('forgets the unfinished order on reset', async () => {
    const { chat, read } = chatWith(COMPLETE, NO_WARD);
    await chat.say('first');
    chat.reset();
    expect(await chat.say('ok')).toMatchObject({ quote: null });
    expect(read).toHaveBeenLastCalledWith('Shop: ok', PLACES);
  });
});
