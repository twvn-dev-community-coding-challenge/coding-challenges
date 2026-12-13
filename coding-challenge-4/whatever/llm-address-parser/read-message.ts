// Step 2: Haiku reads one shop message and says which known place each address means.
// Nothing is trusted here: to-order.ts checks every place, and the shop confirms it.
import Anthropic from '@anthropic-ai/sdk';
import type { ReadMessage } from './to-order.js';

const TASK = `You read delivery requests that Vietnamese shops send by chat.
Copy out the pickup address (from), the delivery address (to), the weight in grams
and the parcel size in centimetres (length, width, height, in the order written).
Use null for anything the shop did not write. Never fill it in yourself.
The text may be a chat about one order. Copy only what the Shop wrote; the Assistant's lines show what an answer is about.
A later line from the Shop completes or corrects the earlier ones.
When the Shop agrees with a place the Assistant suggests, use that place, and its ward name as "written".
`;

/** How shops really write. Step 6 measures whether this part helps. */
const TIPS = `
The messages are informal, and one message often has several of these problems at once:
- No accents, wrong accents, or Telex keys left in the text: "ddoongf" is "đồng", "quaanj" is "quận".
- Missing, extra, repeated or swapped letters, and words run together or split apart.
- Words spelled as they sound in a local accent: l/n, s/x, tr/ch, d/gi/r/v, final n/ng or c/t, hỏi/ngã.
- Teencode and short forms: "ko, k, hok" không, "dc, đc" được, "j" gì, "z, v" vậy, "wa" qua, "zô, dô" vô, "ik" đi, "nt" nhắn tin, "f, p" phường, "q" quận, "sg, hcm" Hồ Chí Minh, "hn" Hà Nội. These are only examples.
- A short form with two meanings, such as "đn" (Đà Nẵng or Đồng Nai) or "bd" (Bình Dương or Bình Định): decide from the ward and district around it. If they do not settle it, use null for that part.
- Extra talk, emoji, names, phone numbers, prices, money to collect and delivery times. Ignore them: "thu hộ 250k" and "0901..." are never a weight.

Which address is which: "lấy, từ, ở, bên em" mark the pickup; "giao, gửi qua, tới, vô, ra, về, cho khách" mark the delivery. The delivery may come first. If the shop changes its mind inside one message, the last version counts.

Weight: "1kg2" and "1 ký 2" are 1200, "ký rưỡi" 1500, "nửa ký" 500, "2 cân" 2000, "3 lạng" 300, "1,5kg" 1500. A number of parcels is not a weight. If the shop gives only a vague weight ("nhẹ hều", "vài ký"), use null.
Size: convert to centimetres: "0,3m" is 30 and "3 tấc" is 30.
`;

const ADDRESSES = `
For each address:
- "written" is the shop's exact words for the ward, with their typing mistakes and without the district or province. If the shop gave a landmark, street or market instead of a ward, it is those words. It is null when the shop gave only a district or a province.
- "ward", "district" and "province" are the names in full, with correct accents: "q1 sài gòn" is district "Quận 1", province "Hồ Chí Minh". Keep old addresses as they are. Do not convert them to the new provinces or wards.
- "places" are the known places below that the shop most likely means, copied exactly. Think about how people mistype, misspell and shorten names, and what you know about landmarks. The district and the province must fit too.
  Give one place when it is clearly the one meant, and several when more than one is likely.
  Give none when "written" is null, or when the shop means a real place that is not in the list, even if a listed name looks similar.

Known places:
`;

const text = { type: ['string', 'null'] };
const address = {
  type: 'object',
  properties: {
    written: text,
    ward: text,
    district: text,
    province: text,
    places: { type: 'array', items: { type: 'string' } },
  },
  required: ['written', 'ward', 'district', 'province', 'places'],
  additionalProperties: false,
};
const number = { type: ['number', 'null'] };
/** The shape Haiku's answer must have: ReadMessage in to-order.ts. */
const ANSWER = {
  type: 'object',
  properties: {
    from: address,
    to: address,
    weight_g: number,
    length_cm: number,
    width_cm: number,
    height_cm: number,
  },
  required: ['from', 'to', 'weight_g', 'length_cm', 'width_cm', 'height_cm'],
  additionalProperties: false,
};

export async function readMessage(
  message: string,
  places: string[],
  client: Anthropic = new Anthropic(),
  tips = true,
): Promise<ReadMessage> {
  const reply = await client.messages.create({
    model: 'claude-haiku-5-5',
    max_tokens: 16000,
    system: TASK + (tips ? TIPS : '') + ADDRESSES + places.join('\n'),
    messages: [{ role: 'user', content: message }],
    output_config: { effort: 'low', format: { type: 'json_schema', schema: ANSWER } },
  });
  if (reply.stop_reason !== 'end_turn') throw new Error(`Haiku stopped early: ${reply.stop_reason}`);
  const json = reply.content.map((block) => (block.type === 'text' ? block.text : '')).join('');
  return JSON.parse(json) as ReadMessage;
}
