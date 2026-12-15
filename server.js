'use strict';
const http = require('node:http'),
  fs = require('node:fs'),
  path = require('node:path');
const { api, root } = require('./lib/market');
const { version } = require('./package.json');
const port = Number(process.env.PORT || 3000);
const env = process.env;
const hosted = Boolean(env.RAILWAY_ENVIRONMENT_ID || env.RAILWAY_SERVICE_ID || env.RAILWAY_PUBLIC_DOMAIN);
const domains = [env.RAILWAY_PUBLIC_DOMAIN, env.APP_DOMAIN].filter(Boolean).map(x => x.trim().toLowerCase());
const hosts = hosted ? domains : ['127.0.0.1:' + port, 'localhost:' + port];

// Limit repeated data requests without slowing down a normal dashboard load. -jedcx
const requests = new Map();
function withinBudget(req) {
  const ip = req.headers['x-real-ip'] || req.socket.remoteAddress;
  const now = Date.now();
  const entry = requests.get(ip) || { tokens: 300, time: now };
  entry.tokens = Math.min(300, entry.tokens + (now - entry.time) / 100);
  entry.time = now;
  if (requests.size >= 10000 && !requests.has(ip)) requests.delete(requests.keys().next().value);
  requests.set(ip, entry);
  if (entry.tokens < 1) return false;
  entry.tokens--;
  return true;
}

const mime = {
  '.woff2': 'font/woff2',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json',
};


// Keep saved events outside the folder the browser can open. -jedcx
const localDir = path.join(__dirname, 'local-data');
const ledgerFile = path.join(localDir, 'event-checkpoints.json');

async function ledger(req, u) {
  const records = fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, 'utf8')) : [];
  if (req.method === 'GET')
    return { records: records.filter(x => x.type === u.searchParams.get('type')) };
  if (!req.headers['content-type']?.startsWith('application/json')) throw Error('JSON required');
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) throw Error('Record too large');
  }
  const r = JSON.parse(body);
  if (
    !/^[a-z0-9_-]{1,60}$/i.test(r.eventId) ||
    !['t1', 't24', 't5', 't4', 'release'].includes(r.checkpoint) ||
    !Number.isFinite(Date.parse(r.releaseUtc))
  )
    throw Error('Invalid checkpoint');


  // Read it again in case another tab saved a release while we waited. -jedcx
  const all = fs.existsSync(ledgerFile) ? JSON.parse(fs.readFileSync(ledgerFile, 'utf8')) : [];
  if (
    !all.some(
      x => x.eventId === r.eventId && x.checkpoint === r.checkpoint && x.modelVersion === r.modelVersion
    )
  ) {
    fs.mkdirSync(localDir, { recursive: true });
    fs.writeFileSync(ledgerFile + '.tmp', JSON.stringify([...all, r]));
    fs.renameSync(ledgerFile + '.tmp', ledgerFile);
  }
  return { ok: true };
}


// The dashboard and the data requests use the same address. -jedcx
const server = http.createServer(async (req, res) => {
  const send = (status, data) => {
    res.writeHead(status, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify(data));
  };
  try {
    const host = (req.headers.host || '').toLowerCase();
    const scheme = hosted ? 'https://' : 'http://';
    // Railway checks this route before a public domain is available. -jedcx
    const health = hosted && req.url === '/api/health' &&
      ['GET', 'HEAD'].includes(req.method) && host === 'healthcheck.railway.app';
    if ((!health && !hosts.includes(host)) ||
        (req.headers.origin && req.headers.origin !== scheme + host))
      return send(403, { error: 'Host or origin not allowed' });
    if (!req.url.startsWith('/') || /^[/]{2}/.test(req.url)) return send(400, { error: 'Bad route' });
    const u = new URL(req.url, scheme + host);
    const name = decodeURIComponent(u.pathname);
    if (name.startsWith('//') || u.host !== host) return send(400, { error: 'Bad route' });
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    );
    const record = name === '/api/historical-events/ledger';
    if (hosted && record) return send(403, { error: 'Checkpoints are stored in this browser' });
    if (hosted && name.startsWith('/api/') && name !== '/api/health') {
      if (!withinBudget(req)) {
        res.setHeader('Retry-After', '1');
        return send(429, { error: 'Please wait a moment and retry' });
      }
      if (name === '/api/liquidation-exposure') u.searchParams.delete('force');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD' && !(record && req.method === 'POST'))
      return send(405, { error: 'Method not allowed' });
    if (name.startsWith('/api/')) return send(200, await (record ? ledger(req, u) : api(u)));


    // All six Classic pages share one HTML file. -jedcx
    const classic = name.startsWith('/classic/');
    const folder = classic ? path.join(__dirname, 'classic') : root;
    const route = classic ? name.slice(8) : name;
    if (!/^\/[\w./-]*$/.test(route) || route.includes('..')) return send(400, { error: 'Bad route' });
    if (!route.endsWith('/') && !path.extname(route)) {
      res.writeHead(302, { Location: name + '/' });
      return res.end();
    }
    const file = path.join(
      folder,
      classic && route.endsWith('/') ? 'index.html' : route + (route.endsWith('/') ? 'index.html' : '')
    );
    const mt = mime[path.extname(file)];
    if (!mt || !fs.existsSync(file) || !fs.statSync(file).isFile())
      return send(404, { error: 'File not found' });
    res.writeHead(200, {
      'Content-Type': mt,
      'Cache-Control': 'no-cache',
      'Content-Length': fs.statSync(file).size,
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  } catch (e) {
    const msg = e.message || 'Data unavailable';
    console.warn(req.url.split('?')[0], msg);
    send(e.status || 502, { ok: false, error: msg, message: msg });
  }
});
server.on('error', e => {
  console.error(
    e.code === 'EADDRINUSE'
      ? 'Port ' + port + ' is busy. Close the other server or set PORT=3001.'
      : e.message
  );
  process.exitCode = 1;
});
server.listen(port, hosted ? '0.0.0.0' : '127.0.0.1', () => {
  const url = hosted ? (domains.length ? 'https://' + domains[0] : 'Waiting for a public domain') :
    'http://127.0.0.1:' + port + '/';
  console.log('Relative Performance Tool ' + version + '  |  ' + url + '  |  Ctrl+C to stop');
  if (!hosted && process.platform === 'win32' && process.argv.includes('--open'))
    require('node:child_process')
      .spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' })
      .unref();
});
