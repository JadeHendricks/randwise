// Real adapters for server.mjs. Loaded with import() after register-ts.mjs.
import { join } from 'node:path';
import { createFetchText, createNodeFs } from '../../tax-season/lib/io.mjs';
import { PATHS, ROOT } from '../../tax-season/lib/paths.mjs';
import { createHttpServer } from './http.mjs';
import { createLiveData } from './live-data.mjs';

/** proxy.conf.json sends /api here. */
export const PORT = 4300;

const USER_AGENT = 'Randwise live data (local; reads public pages)';
const log = { warn: (line) => console.warn(`[live-data] ${line}`) };

export async function main() {
  const fs = createNodeFs();
  const sourcesText = await fs.readText(PATHS.sources);
  if (sourcesText === null) throw new Error(`${PATHS.sources} is missing.`);
  const sources = JSON.parse(sourcesText);
  const sarbFetch = createFetchText({ timeoutMs: 8000, userAgent: USER_AGENT });
  const pageFetch = createFetchText({ timeoutMs: 10000, userAgent: USER_AGENT });
  const live = createLiveData({
    fs,
    fetchText: (url) => (url === sources.sarb.url ? sarbFetch(url) : pageFetch(url)),
    sources,
    paths: PATHS,
    cacheFile: join(ROOT, 'scripts', 'live-data', '.cache', 'live-data.json'),
    log,
  });
  const server = createHttpServer(() => live.get(), log);
  server.on('error', (error) => {
    log.warn(`not started (${error.message}); the app uses its bundled data`);
    process.exitCode = 1;
  });
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`[live-data] http://127.0.0.1:${PORT}/api/live-data`);
  });
}
