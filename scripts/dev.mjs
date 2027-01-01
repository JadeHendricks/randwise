// `npm start`: the live data helper and the Angular dev server together. Extra arguments go to
// `ng serve`, for example `npm start -- --port 4300`.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(import.meta.url);
const ng = require.resolve('@angular/cli/bin/ng.js');
const run = (args) => spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });

const helper = run(['scripts/live-data/server.mjs']);
const app = run([ng, 'serve', '--proxy-config', 'proxy.conf.json', ...process.argv.slice(2)]);

// The app works without the helper (bundled data), so only the dev server ends the session.
app.on('exit', (code) => {
  helper.kill();
  process.exitCode = code ?? 1;
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    helper.kill();
    app.kill();
  });
}
