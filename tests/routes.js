'use strict';

const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { readFileSync, readdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { Script } = require('node:vm');
const { version } = require('../package.json');

const root = resolve(__dirname, '..');
const routes = [
  '/', '/Exhaustion/', '/Liquidity/', '/LiquidationExposure/', '/Correlation/',
  '/PremiumIndex/', '/Bot1/', '/MasterizingBot/', '/HistoricalEvents/', '/ProximityLevel/',
  '/classic/', '/classic/Exhaustion/', '/classic/Liquidity/', '/classic/Correlation/',
  '/classic/PremiumIndex/', '/classic/ProximityLevel/'
];


// Check that each file can run without actually starting any market requests. -jedcx
function checkScripts() {
  let total = 0;
  for (const dir of ['.', 'lib', 'tests', 'public', 'classic']) {
    for (const file of readdirSync(join(root, dir), { recursive: dir === 'public' })) {
      if (!file.endsWith('.js')) continue;
      const filename = join(root, dir, file);
      new Script(readFileSync(filename, 'utf8'), { filename });
      total++;
    }
  }
  console.log(total, 'JavaScript files passed syntax checks');
}


// Start a separate copy so the checks can run while the dashboard is open. -jedcx
async function checkRoutes() {
  const port = 3398;
  const server = spawn(process.execPath, ['server.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const exit = once(server, 'exit');
  try {
    const signal = AbortSignal.timeout(15000);
    const ready = once(server.stdout, 'data', { signal });
    await Promise.race([ready, exit.then(() => { throw Error('Server stopped during startup'); })]);
    const base = 'http://127.0.0.1:' + port;
    const health = await fetch(base + '/api/health', { signal });
    assert.equal((await health.json()).version, version);

    for (const route of routes) {
      const res = await fetch(base + route, { signal });
      assert.equal(res.status, 200, route);
      const body = await res.text();
      assert.match(body, /<h1[ >]/, route);
      assert.match(body, /href="https:\/\/kasbu\.bio\/jedcx"/, route);
      assert.match(body, /<\/nav>\s*<button [^>]*class="jx-refresh"/, route);
    }
    const css = await (await fetch(base + '/assets/jedcx.css', { signal })).text();
    assert.match(css, /\.jx-refresh::before/);
    assert.doesNotMatch(css, /\.jx-refresh[^{}]*::after/);
    console.log('Checked all', routes.length, 'pages and their shared header');
  } finally {
    server.kill();
    await exit;
  }
}

checkScripts();
checkRoutes().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
