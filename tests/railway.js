'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { version } = require('../package.json');
const { healthcheckPath } = require('../railway.json').deploy;
const domain = 'monitor.up.railway.app';
const port = 3399;

// The proxy passes the original site name to Node. -jedcx
function request(path, host = domain, origin, method = 'GET') {
  return new Promise((resolve, reject) => {
    const headers = { host };
    if (origin) headers.origin = origin;
    const req = http.request({ hostname: '127.0.0.1', path, port, method, headers,
      signal: AbortSignal.timeout(5000) }, res => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', chunk => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function check(publicDomain) {
  const server = spawn(process.execPath, ['server.js'], {
    env: { ...process.env, RAILWAY_ENVIRONMENT_ID: 'test', PORT: String(port),
      RAILWAY_PUBLIC_DOMAIN: publicDomain, APP_DOMAIN: '' },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  const exit = once(server, 'exit');
  try {
    await once(server.stdout, 'data', { signal: AbortSignal.timeout(10000) });
    const health = await request(healthcheckPath, 'healthcheck.railway.app');
    assert.equal(health.status, 200);
    assert.equal(JSON.parse(health.body).version, version);
    assert.equal((await request('/', 'healthcheck.railway.app')).status, 403);
    assert.equal((await request('/', 'unknown.test')).status, 403);
    if (!publicDomain) return;
    assert.equal((await request('/', domain, 'https://' + domain)).status, 200);
    assert.equal((await request('/classic/')).status, 200);
    assert.equal((await request('/', domain, 'https://other.test')).status, 403);
    for (const method of ['GET', 'POST']) {
      assert.equal((await request('/api/historical-events/ledger', domain, null, method)).status, 403);
    }
  } finally {
    server.kill();
    await exit;
  }
}
check('').then(() => check(domain)).then(() => console.log('Railway startup, domain and checkpoint checks passed'))
  .catch(error => { console.error(error); process.exitCode = 1; });
