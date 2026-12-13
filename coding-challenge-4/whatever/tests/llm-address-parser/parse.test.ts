import { describe, expect, it, vi } from 'vitest';
import { placeNames } from '../../llm-address-parser/check-address.js';
import { parse } from '../../llm-address-parser/parse.js';
import type { ReadMessage } from '../../llm-address-parser/to-order.js';
import { EXAMPLE_DATA_DIR, exampleData } from '../support/data.js';

const READ: ReadMessage = {
  from: { ward: 'Phú Cường', district: 'Thủ Dầu Một', province: 'Bình Dương' },
  to: { ward: 'Bến Nghé', district: 'Quận 1', province: 'Hồ Chí Minh' },
  weight_g: 1500,
  length_cm: null,
  width_cm: null,
  height_cm: null,
};
const ARGS = ['--data', EXAMPLE_DATA_DIR, '--date', '2025-07-07'];
const haiku = (answer: Partial<ReadMessage> = {}) => vi.fn().mockResolvedValue({ ...READ, ...answer });

describe('parse command', () => {
  it('prints one order line for run.sh', async () => {
    const read = haiku();
    const result = await parse([...ARGS, '1.5kg từ Phú Cường'], read);
    expect(read).toHaveBeenCalledWith('1.5kg từ Phú Cường', placeNames('2025-07-07', exampleData()));
    expect(result).toMatchObject({ code: 0, stderr: '' });
    expect(result.stdout).not.toContain('\n');
    expect(JSON.parse(result.stdout)).toEqual({
      order_id: 'chat-1',
      created_at: '2025-07-07',
      weight_g: 1500,
      from: READ.from,
      to: READ.to,
    });
  });

  it('uses the order id it is given', async () => {
    const result = await parse([...ARGS, '--id', 'shop-9', 'x'], haiku());
    expect(JSON.parse(result.stdout)).toMatchObject({ order_id: 'shop-9' });
  });

  it('prints every question apart from the order line, so run.sh never reads one', async () => {
    const result = await parse([...ARGS, 'x'], haiku({ weight_g: null, length_cm: 30 }));
    expect(result).toMatchObject({ code: 2, stdout: '' });
    expect(result.stderr.split('\n')).toHaveLength(2);
  });

  it.each([
    ['no message', ARGS],
    ['an empty message', [...ARGS, ' ']],
    ['no date', ['--data', EXAMPLE_DATA_DIR, 'x']],
    ['a date that does not exist', ['--data', EXAMPLE_DATA_DIR, '--date', '2025-02-30', 'x']],
    ['an unknown option', [...ARGS, '--nope', 'x']],
  ])('shows how to use it and does not call Haiku with %s', async (_name, args) => {
    const read = haiku();
    const result = await parse(args, read);
    expect(result).toMatchObject({ code: 1, stdout: '' });
    expect(result.stderr).toContain('Usage');
    expect(read).not.toHaveBeenCalled();
  });

  it('reports an error from Haiku without printing an order', async () => {
    const result = await parse([...ARGS, 'x'], vi.fn().mockRejectedValue(new Error('no network')));
    expect(result).toEqual({ code: 1, stdout: '', stderr: 'no network' });
  });
});
