import { createServer } from 'node:http';

export const LIVE_DATA_PATH = '/api/live-data';

/** One read-only route. The caller chooses the interface to listen on (loopback only). */
export function createHttpServer(get, log = { warn() {} }) {
  return createServer(async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      });
      response.end(JSON.stringify(body));
    };
    if (request.method !== 'GET' || request.url?.split('?')[0] !== LIVE_DATA_PATH) {
      send(404, { error: 'not found' });
      return;
    }
    try {
      send(200, await get());
    } catch (error) {
      log.warn(`live data: ${error instanceof Error ? error.message : error}`);
      send(502, { error: 'live data is unavailable' });
    }
  });
}
