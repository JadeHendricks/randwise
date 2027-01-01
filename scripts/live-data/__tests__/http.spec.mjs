import { afterEach, describe, expect, it } from 'vitest';
import { createHttpServer } from '../lib/http.mjs';

describe('live data server', () => {
  let server;
  afterEach(() => server.close());

  async function start(get) {
    server = createHttpServer(get);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${server.address().port}`;
  }

  it('answers GET /api/live-data with JSON that is not cached by the browser', async () => {
    const base = await start(async () => ({ source: 'live' }));
    const response = await fetch(`${base}/api/live-data`);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({ source: 'live' });
  });

  it('refuses other paths and methods', async () => {
    const base = await start(async () => ({}));
    expect((await fetch(`${base}/other`)).status).toBe(404);
    expect((await fetch(`${base}/api/live-data`, { method: 'POST' })).status).toBe(404);
  });

  it('answers 502 without details when the data cannot be built', async () => {
    const base = await start(async () => {
      throw new Error('C:/secret/path');
    });
    const response = await fetch(`${base}/api/live-data`);
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain('secret');
  });
});
