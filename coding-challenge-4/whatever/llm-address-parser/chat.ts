// A chat session: ask until the order is complete, repeat it, and quote it after a yes.
import { createEngine } from '../src/engine.js';
import type { DataSet, IsoDate, Order, QuoteLine, Reason } from '../src/types.js';
import { placeNames, write } from './check-address.js';
import { toOrder, type ReadMessage } from './to-order.js';

export interface Chat {
  /** Takes what the shop typed and returns the reply with the structured values behind it. */
  say(text: string): Promise<Turn>;
  /** Drops the unfinished order, so the next message starts a new one. */
  reset(): void;
}

export interface Turn {
  reply: string;
  /** What Haiku has read of the current order so far, or null when it could not be asked. */
  read: ReadMessage | null;
  /** There once the order is complete. Without a quote, it waits for a yes from the shop. */
  order: Order | null;
  /** There once the shop has said yes. It may still be a rejection. */
  quote: QuoteLine | null;
}

export function createChat(
  data: DataSet,
  created_at: IsoDate,
  read: (conversation: string, places: string[]) => Promise<ReadMessage>,
): Chat {
  const engine = createEngine(data); // One engine per session, so hubs fill up across its orders.
  const places = placeNames(created_at, data);
  let orderNumber = 1;
  let lines: string[] = []; // The conversation about the current order.
  let pending: { order: Order; read: ReadMessage } | null = null; // Complete, waiting for a yes.

  function quote({ order, read }: { order: Order; read: ReadMessage }): Turn {
    const line = engine.quote(order);
    // The next message is a new order, with its own id.
    orderNumber++;
    lines = [];
    return { reply: answer(line), read, order, quote: line };
  }

  return {
    async say(text) {
      const waiting = pending;
      // Anything but a yes may change the order, so the old one can't be confirmed any more.
      pending = null;
      // Only after a yes: a quote takes room in the hub, and a wrong order must not.
      if (waiting && isYes(text)) return quote(waiting);

      const conversation = [...lines, `Shop: ${text}`];
      let found: ReadMessage;
      try {
        found = await read(conversation.join('\n'), places);
      } catch (error) {
        // The line is not kept, so the shop can simply send it again.
        const reply = `Em chưa đọc được tin nhắn, anh/chị gửi lại giúp em ạ. (${(error as Error).message})`;
        return { reply, read: null, order: null, quote: null };
      }

      const result = toOrder(found, `chat-${orderNumber}`, created_at, data);
      // A suggested place counts only after the same yes as the rest of the order.
      const order = ('order' in result ? result.order : result.guess) ?? null;
      const questions = 'order' in result ? [] : result.questions;
      const reply = [...questions, ...(order ? [askYes(order)] : [])].join('\n');
      if (order) pending = { order, read: found };
      lines = [...conversation, `Assistant: ${reply}`];
      return { reply, read: found, order, quote: null };
    },
    reset() {
      lines = [];
      pending = null;
    },
  };
}

/**
 * A plain yes and nothing else: "ok nhưng 2kg" is a change. Without accents, "dung" may mean
 * "đúng" (right) or "đừng" (don't), so only "dung roi" counts.
 */
const YES =
  /^(?:(?:dạ|da) )?(?:ok|oke|okay|okie|yes|đúng|đúng rồi|dung roi|xác nhận|xac nhan|đồng ý|dong y|(?:chốt|chot)(?: đơn| don)?)(?: (?:ạ|a|nha|nhé|nhe|em|shop|bạn|ban))*$/;

function isYes(text: string): boolean {
  const words = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ');
  return YES.test(words.trim());
}

const askYes = (order: Order): string =>
  `${summary(order)}\nThông tin này đúng chưa ạ? Nhắn "ok" để em báo giá, hoặc nhắn phần cần sửa.`;

const vnd = (n: unknown): string => Number(n).toLocaleString('vi-VN');
const day = (date: IsoDate): string => date.split('-').reverse().join('/');

function summary(order: Order): string {
  const size = order.length_cm ? `, ${order.length_cm}x${order.width_cm}x${order.height_cm} cm` : '';
  return `Đơn hàng: ${vnd(order.weight_g)} g${size}, từ ${place(order.from)} đến ${place(order.to)}.`;
}

const place = (a: Order['from']): string =>
  write({ ward: a.ward ?? null, district: a.district ?? null, province: a.province });

const REJECTED: Partial<Record<Reason, string>> = {
  TOO_HEAVY: 'kiện hàng quá nặng so với sức chứa một ngày của kho',
  NO_ROUTE: 'chưa có tuyến đường giữa hai nơi này',
  NO_PRICE_BOARD: 'chưa có bảng giá cho ngày này',
};

function answer(quote: QuoteLine): string {
  if (quote.reason) return `Rất tiếc, em không nhận được đơn này: ${REJECTED[quote.reason] ?? quote.reason}.`;
  return `Phí giao hàng: ${vnd(quote.total)}đ. Lấy hàng ngày ${day(quote.pickup_date!)}, dự kiến giao ngày ${day(quote.promised_date!)}.`;
}
