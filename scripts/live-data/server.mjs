// The local helper behind GET /api/live-data. `npm start` runs it next to the dev server.
// The TypeScript hook must be registered before anything that imports the app's data modules.
import '../tax-season/lib/register-ts.mjs';

const { main } = await import('./lib/main.mjs');
await main();
