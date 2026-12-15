'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'public/data/masterizing/BTC-USD/1m');
const manifest = require(path.join(dir, 'manifest.json'));
let count = 0,
  previous = 0,
  holes = 0;
for (const m of manifest.months) {
  const rows = require(path.join(dir, 'months', m.month + '.json'));
  assert.equal(rows.length, m.candles);
  assert.equal(rows[0][0], m.firstOpenTime);
  assert.equal(rows.at(-1)[0], m.lastOpenTime);
  for (const [time, open, high, low, close, volume] of rows) {
    assert([time, open, high, low, close, volume].every(Number.isFinite));
    assert(time > previous && time % 60000 === 0 && volume >= 0);
    assert(low > 0 && high >= Math.max(open, close) && low <= Math.min(open, close));
    if (previous) holes += (time - previous) / 60000 - 1;
    previous = time;
    count++;
  }
}
console.log(
  count,
  'ordered, distinct BTC minutes through',
  new Date(previous).toISOString(),
  holes,
  'absent minutes'
);
const pairs = require('../public/Correlation/correlation-data.json').pairs;
assert(pairs.every(({ date, btc, sp }, i) => btc > 0 && sp > 0 && (!i || date > pairs[i - 1].date)));
console.log(pairs.length, 'ordered and distinct paired daily closes');
for (const asset of ['XAUUSD', 'SPX500', 'NASDAQ', 'WTI', 'BTC']) {
  const seed = require('../public/HistoricalEvents/history-seed-' + asset + '.json');
  const rows = Object.values(seed.studies).flat();
  assert.equal(seed.asset, asset);
  assert(rows.every(e => e.asset === asset && Number.isFinite(e.price.first4h.returnPct)));
  console.log(asset, rows.length, 'seed rows');
}


// Check the local links while we can still fix the folder layout. -jedcx
function walk(folder) {
  for (const e of fs.readdirSync(folder, { withFileTypes: true })) {
    const f = path.join(folder, e.name);
    if (e.isDirectory()) walk(f);
    if (!e.name.endsWith('.html')) continue;
    const html = fs.readFileSync(f, 'utf8');
    assert.match(
      html,
      /<div class="creator-signature">\s*<span>\s*by\s+<strong>jedcx<\/strong>\s*<\/span>\s*<img [^>]*jedcx-logo\.png/
    );
    assert.match(
      html,
      /jedcx-logo\.png" alt=""\s*\/?>\s*<a class="jx-profile" href="https:\/\/kasbu\.bio\/jedcx"/
    );
    assert.equal(html.match(/class="jx-refresh"/g)?.length, 1);
    assert.match(html, /<\/nav>\s*<button [^>]*class="jx-refresh"/);
    for (const match of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const href = match[1].split(/[?#]/)[0];
      if (!href || href.includes('://') || href.startsWith('data:')) continue;
      const route = href.startsWith('/classic/')
        ? path.join(root, href)
        : href.startsWith('/')
          ? path.join(root, 'public', href)
          : path.join(folder, href);
      assert(fs.existsSync(route), 'Missing ' + route);
    }
  }
}
walk(path.join(root, 'public'));
walk(path.join(root, 'classic'));
console.log('HTML asset and navigation paths present');
