import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChatServer, type PageState } from '../../llm-address-parser/server.js';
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
const NO_WEIGHT: ReadMessage = { ...COMPLETE, weight_g: null };
const JSON_TYPE = { 'content-type': 'application/json' };

let server: Server | undefined;
afterEach(() => void server?.close());

/** Starts the page's server on a free port, with a stand-in for Haiku. */
async function start(...answers: ReadMessage[]) {
  const read = vi.fn();
  for (const answer of answers) read.mockResolvedValueOnce(answer);
  server = createChatServer(exampleData(), '2025-07-07', read, '<h1>page</h1>');
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as AddressInfo).port;
  const url = `http://127.0.0.1:${port}`;
  const post = async (path: string, body: object) => {
    const reply = await fetch(url + path, { method: 'POST', headers: JSON_TYPE, body: JSON.stringify(body) });
    return (await reply.json()) as PageState;
  };
  return { read, url, port, post };
}

describe('chat server', () => {
  it('serves the page', async () => {
    const { url } = await start();
    const reply = await fetch(url);
    expect(reply.headers.get('content-type')).toContain('text/html');
    expect(await reply.text()).toBe('<h1>page</h1>');
  });

  it('shows what was read while asking, waits for a yes, then records the quote', async () => {
    const { post, url } = await start(NO_WEIGHT, COMPLETE);
    const asked = await post('/api/say', { text: 'từ bến thành' });
    expect(asked).toMatchObject({ date: '2025-07-07', current: NO_WEIGHT, records: [] });
    expect(asked.messages).toEqual([
      { who: 'shop', text: 'từ bến thành' },
      { who: 'assistant', text: 'Kiện hàng nặng bao nhiêu ạ?' },
    ]);

    const waiting = await post('/api/say', { text: '1.5kg' });
    expect(waiting).toMatchObject({
      pending: { order: { order_id: 'chat-1', weight_g: 1500 } },
      records: [],
    });

    const done = await post('/api/say', { text: 'ok' });
    expect(done).toMatchObject({ current: null, pending: null });
    expect(done.records).toMatchObject([{ order: { order_id: 'chat-1' }, quote: { total: 44000 } }]);
    // A reload of the page shows the same.
    expect(await (await fetch(`${url}/api/state`)).json()).toEqual(done);
  });

  it('shows the new names of old addresses and keeps the order as the shop wrote it', async () => {
    const { post } = await start(COMPLETE);
    const now = {
      from: { ward: 'Bến Thành', province: 'Hồ Chí Minh' },
      to: { ward: 'Hoàn Kiếm', province: 'Hà Nội' },
    };
    const order = { from: COMPLETE.from, to: COMPLETE.to };
    expect((await post('/api/say', { text: 'x' })).pending).toMatchObject({ order, now });
    expect((await post('/api/say', { text: 'ok' })).records).toMatchObject([{ order, now }]);
  });

  it('drops the unfinished order on reset and keeps the records', async () => {
    const { post } = await start(COMPLETE, NO_WEIGHT);
    await post('/api/say', { text: 'first' });
    await post('/api/say', { text: 'ok' });
    await post('/api/say', { text: 'second' });
    const state = await post('/api/reset', {});
    expect(state).toMatchObject({ messages: [], current: null, pending: null });
    expect(state.records).toHaveLength(1);
  });

  it('drops an order that waits for a yes on reset', async () => {
    const { post } = await start(COMPLETE);
    expect((await post('/api/say', { text: 'first' })).pending).not.toBeNull();
    expect((await post('/api/reset', {})).pending).toBeNull();
  });

  it('refuses an empty message without asking Haiku', async () => {
    const { url, read } = await start();
    for (const body of ['{"text":" "}', '{}', 'not json']) {
      const reply = await fetch(`${url}/api/say`, { method: 'POST', headers: JSON_TYPE, body });
      expect(reply.status).toBe(400);
    }
    expect(read).not.toHaveBeenCalled();
  });

  // Haiku calls cost money, so another website open in the browser must not be able to make them.
  it('refuses requests that another website could send', async () => {
    const { url, port, read } = await start(COMPLETE);
    const simple = await fetch(`${url}/api/say`, { method: 'POST', body: '{"text":"x"}' });
    expect(simple.status).toBe(415);
    const status = await new Promise((resolve, reject) => {
      request({ port, host: '127.0.0.1', path: '/api/state', headers: { host: 'evil.example' } }, (reply) => {
        reply.resume();
        resolve(reply.statusCode);
      })
        .on('error', reject)
        .end();
    });
    expect(status).toBe(403);
    expect(read).not.toHaveBeenCalled();
  });

  it('answers 404 for anything else', async () => {
    const { url } = await start();
    expect((await fetch(`${url}/nope`)).status).toBe(404);
  });
});
