import { describe, expect, it, vi } from 'vitest';
import { readMessage } from '../../llm-address-parser/read-message.js';

const ANSWER = {
  from: { ward: 'Phú Cường', district: 'Thủ Dầu Một', province: 'Bình Dương' },
  to: { ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' },
  weight_g: 1500,
  length_cm: null,
  width_cm: null,
  height_cm: null,
};

/** A stand-in for the SDK client: no test calls Haiku. */
const fake = (stop_reason: string, text: string) => {
  const create = vi.fn().mockResolvedValue({ stop_reason, content: [{ type: 'text', text }] });
  return { create, client: { messages: { create } } as never };
};

describe('readMessage', () => {
  it('sends the message to Haiku 5.5 and returns its answer', async () => {
    const { create, client } = fake('end_turn', JSON.stringify(ANSWER));
    await expect(readMessage('1.5kg từ Phú Cường', [], client)).resolves.toEqual(ANSWER);
    expect(create.mock.calls[0]![0]).toMatchObject({
      model: 'claude-haiku-5-5',
      messages: [{ role: 'user', content: '1.5kg từ Phú Cường' }],
    });
  });

  it('shows Haiku the places it may choose from', async () => {
    const { create, client } = fake('end_turn', JSON.stringify(ANSWER));
    await readMessage('x', ['Hàng Bạc, Hoàn Kiếm, Hà Nội', 'Sài Gòn, Hồ Chí Minh'], client);
    const { system } = create.mock.calls[0]![0];
    expect(system).toContain('Hàng Bạc, Hoàn Kiếm, Hà Nội\nSài Gòn, Hồ Chí Minh');
  });

  it('can leave out the tips on messy writing, to measure what they add', async () => {
    const { create, client } = fake('end_turn', JSON.stringify(ANSWER));
    await readMessage('x', ['Sài Gòn, Hồ Chí Minh'], client);
    await readMessage('x', ['Sài Gòn, Hồ Chí Minh'], client, false);
    const [withTips, without] = create.mock.calls.map((call) => call[0].system as string);
    expect(withTips).toContain('Teencode');
    expect(without).not.toContain('Teencode');
    expect(without).toContain('"written" is');
    expect(without).toContain('Sài Gòn, Hồ Chí Minh');
  });

  it.each(['max_tokens', 'refusal'])('fails clearly when Haiku stops with %s', async (reason) => {
    const { client } = fake(reason, '{"from":');
    await expect(readMessage('x', [], client)).rejects.toThrow(reason);
  });
});
