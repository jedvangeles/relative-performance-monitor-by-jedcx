'use strict';
const { setTimeout: wait } = require('node:timers/promises');
const fs = require('node:fs'),
  path = require('node:path');
const cache = new Map(),
  inflight = new Map(),
  next = new Map();
const cb = 'https://api.exchange.coinbase.com',
  blo = 'https://openapi.blofin.com/api/v1/market/';
const valid = s => /^[A-Z0-9]{1,18}-[A-Z0-9]{2,8}$/.test(s);
const root = path.join(__dirname, '../public');
const csvUrl = 'https://fred.stlouisfed.org/graph/fredgraph.csv?id=SP500';
const mex = 'https://contract.mexc.com/api/v1/contract/';
const top =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1';
const rate = {
  'api.exchange.coinbase.com': 155,
  'openapi.blofin.com': 180,
  'api.coingecko.com': 1500,
  'datafeed.dukascopy.com': 250,
};


// If two tabs ask for the same prices, let them share one request. -jedcx
async function memo(key, ttl, fn) {
  const c = cache.get(key);
  if (c && c.until > Date.now()) return c.v;
  if (inflight.has(key)) return inflight.get(key);
  const pending = Promise.resolve()
    .then(fn)
    .then(v => {
      cache.set(key, { v, until: Date.now() + ttl });
      if (cache.size > 480) cache.delete(cache.keys().next().value);
      return v;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, pending);
  return pending;
}

function fetchData(url, type = 'json', ttl = 15000, timeout = 20000) {
  return memo(url, ttl, async () => {
    const host = new URL(url).hostname;
    for (let i = 0; i < 3; i++) {
      let t = Math.max(Date.now(), next.get(host) || 0);
      next.set(host, t + (rate[host] || 0));
      if (t > Date.now()) await wait(t - Date.now());
      try {
        const r = await fetch(url, {
          signal: AbortSignal.timeout(timeout),
          redirect: 'error',
          headers: { Accept: '*/*' },
        });
        if (!r.ok) {
          await r.body?.cancel();
          throw Object.assign(Error(host + ' HTTP ' + r.status), { status: r.status });
        }
        return await r[type]();
      } catch (e) {
        if (
          i === 2 ||
          (e.status && e.status < 500 && e.status !== 429) ||
          host === 'contract.mexc.com' ||
          e.name === 'TimeoutError'
        )
          throw Error(host + ' ' + (e.cause?.code || e.message).replace(host + ' ', ''));
        await wait((i + 1) * 900);
      }
    }
  });
}
const intervals = [60, 300, 900, 3600, 21600, 86400];

async function coinbase(route, q) {
  if (route === '/products') return fetchData(cb + route, 'json', 300000);
  const m = route.match(/^\/products\/([^/]+)\/(book|ticker|candles)$/);
  if (!m || !valid(m[1])) throw Error('Unknown market route');
  if (m[2] === 'book') return fetchData(cb + route + '?level=2', 'json', 4500);
  if (m[2] === 'ticker') return fetchData(cb + route, 'json', 4000);
  const g = Number(q.get('granularity'));
  if (!intervals.includes(g)) throw Error('Invalid interval');
  let url = cb + route + '?granularity=' + g;
  const seconds = v => (/^\d+$/.test(v) ? Number(v) : Date.parse(v) / 1000);
  let ttl = 6000;
  if (q.has('start') && q.has('end')) {
    const a = Math.floor(seconds(q.get('start'))),
      b = Math.floor(seconds(q.get('end')));
    if (!(a > 0 && b > a && b - a <= 301 * g)) throw Error('Invalid date range');
    url += '&start=' + a + '&end=' + b;
    if (b < Date.now() / 1000 - g) ttl = 3600000;
  }
  const data = await fetchData(url, 'json', ttl);
  if (!Array.isArray(data)) throw Error('Missing Coinbase candles');
  return data.filter(
    x => Array.isArray(x) && x.length >= 6 && x.every(Number.isFinite) && x[1] > 0 && x[2] >= x[1]
  );
}

async function candles(s, g = 900, days = 1) {
  if (!valid(s) || !intervals.includes(g) || !(days > 0)) throw Error('Invalid symbol or interval');
  const count = Math.min(1500, Math.max(3, Math.ceil((days * 86400) / g))),
    end = Math.floor(Date.now() / 1000 / g) * g;
  const rows = new Map();
  for (let i = 0; i < count; i += 300) {
    let b = end - i * g,
      a = b - Math.min(300, count - i) * g;
    const data = await coinbase(
      '/products/' + s + '/candles',
      new URLSearchParams({ granularity: g, start: a, end: b })
    );
    for (const r of data) if (r[0] >= a && r[0] < b) rows.set(r[0], r);
  }
  return [...rows.values()].sort((a, b) => a[0] - b[0]);
}


// Skip dates when only one of the two markets has a closing price. -jedcx
async function paired() {
  return memo('paired', 900000, async () => {
    const old = require('../public/Correlation/correlation-data.json');
    const [a, csv] = await Promise.all([
      candles('BTC-USD', 86400, 295),
      fetchData(csvUrl, 'text', 900000),
    ]);
    const btc = new Map(a.map(x => [new Date(x[0] * 1000).toISOString().slice(0, 10), x[4]]));
    const list = new Map(old.pairs.map(x => [x.date, x]));
    let n = 0;
    for (const line of csv.trim().split(/\r?\n/)) {
      let [date, sp] = line.split(',');
      if (btc.has(date) && Number(sp) > 0) {
        list.set(date, { date, btc: btc.get(date), sp: +sp });
        n++;
      }
    }
    if (!n) throw Error('No fresh matched dates');
    const pairs = [...list.values()].sort((a, b) => a.date.localeCompare(b.date));
    return {
      ...old,
      pairs,
      observationCount: pairs.length,
      latestDate: pairs.at(-1).date,
      updatedAt: new Date().toISOString(),
      stale: Date.now() - Date.parse(pairs.at(-1).date) > 6 * 86400000,
    };
  });
}


// Keep the live quote and its price history on the same exchange. -jedcx
async function premium(q) {
  const interval = q.get('interval'),
    cfg = new Map([
      ['Min5', ['5m', 300]],
      ['Min60', ['1H', 3600]],
      ['Day1', ['1D', 86400]],
    ]).get(interval);
  const start = +q.get('start'),
    end = +q.get('end');
  if (!cfg || !(start > 0 && end > start && end - start <= cfg[1] * 750))
    throw Error('Invalid futures window');
  const venue = q.get('venue') || 'auto';
  const output = (name, price, rows) => {
    const data = [
      ...new Map(rows.filter(([t, p]) => t >= start - cfg[1] && t <= end && p > 0)).entries(),
    ].sort((a, b) => a[0] - b[0]);
    if (!(price > 0) || !data.length || end - data.at(-1)[0] > cfg[1] * 2)
      throw Error(name + ' returned incomplete or stale data');
    return { venue: name, price: +price, rows: data };
  };
  if (venue !== 'BloFin') {
    try {
      const [t, k] = await Promise.all([
        fetchData(mex + 'ticker?symbol=BTC_USDT', 'json', 5000, 8000),
        fetchData(
          mex + 'kline/BTC_USDT?interval=' + interval + '&start=' + start + '&end=' + end,
          'json',
          15000,
          8000
        ),
      ]);
      return output(
        'MEXC',
        t.data.lastPrice,
        k.data.time.map((v, i) => [+v, +k.data.close[i]])
      );
    } catch (e) {
      if (venue === 'MEXC') throw e;
    }
  }
  let before = '',
    rows = [];
  for (let i = 0; i < 4; i++) {
    const r = await fetchData(blo + 'candles?instId=BTC-USDT&bar=' + cfg[0] + '&limit=300' + before);
    if (!Array.isArray(r.data) || !r.data.length) break;
    rows.push(...r.data.map(x => [+x[0] / 1000, +x[4]]));
    const oldest = Math.min(...r.data.map(x => +x[0]));
    if (oldest <= start * 1000 || before === '&after=' + oldest) break;
    before = '&after=' + oldest;
  }
  const t = await fetchData(blo + 'tickers?instId=BTC-USDT', 'json', 4000);
  return output('BloFin', t.data[0].last, rows);
}
const instruments = new Map([
  ['XAUUSD', 'XAUUSD'],
  ['SPX500', 'USA500IDXUSD'],
  ['NASDAQ', 'USATECHIDXUSD'],
  ['WTI', 'LIGHTCMDUSD'],
]);

async function dukascopy(asset, day) {
  const symbol = instruments.get(asset),
    date = new Date(day + 'T00:00:00Z');
  if (
    !symbol ||
    !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
    !(date <= new Date()) ||
    date.getUTCFullYear() < 2020
  )
    throw Error('Invalid history date or asset');
  const url =
    'https://datafeed.dukascopy.com/datafeed/' +
    symbol +
    '/' +
    day.slice(0, 4) +
    '/' +
    String(date.getUTCMonth()).padStart(2, '0') +
    '/' +
    day.slice(8) +
    '/BID_candles_min_1.bi5';
  const raw = await fetchData(url, 'arrayBuffer', 1800000);
  if (!raw.byteLength) throw Error('No Dukascopy bars available');
  const buffer = Buffer.from(require('./lzma-d').LZMA.decompress(Buffer.from(raw)));
  if (!buffer.length || buffer.length % 24 || buffer.length > 34560) throw Error('Bad Dukascopy data');
  const c = {
    open: 0,
    close: 0,
    low: 0,
    high: 0,
    times: [],
    opens: [],
    closes: [],
    lows: [],
    highs: [],
    volumes: [],
    shift: 60000,
    timestamp: +date,
    multiplier: 0.001,
  };
  let prev = [0, 0, 0, 0, 0];
  for (let i = 0; i < buffer.length; i += 24) {
    const v = prev.map((_, j) => buffer.readUInt32BE(i + j * 4));
    v[0] /= 60;
    const volume = buffer.readFloatBE(i + 20);
    if (v[0] >= 1440 || v[3] <= 0 || volume <= 0) continue;
    ['times', 'opens', 'closes', 'lows', 'highs'].forEach((k, j) => c[k].push(v[j] - prev[j]));
    c.volumes.push(volume);
    prev = v;
  }
  return { asset, day, candles: c };
}


// Only pass along the market requests listed here. -jedcx
async function api(u) {
  const q = u.searchParams,
    s = (q.get('symbol') || 'BTC-USD').toUpperCase(),
    p = u.pathname;
  if (p.startsWith('/api/cb/')) return coinbase(p.slice(7), q);
  if (/^\/api\/blo\/(tickers|funding-rate|books|mark-price|instruments|open-interest)$/.test(p))
    return fetchData(
      blo + p.split('/').pop() + '?instId=BTC-USDT' + (p.endsWith('books') ? '&size=20' : '')
    );
  if (
    /^\/api\/deribit\/(get_instruments|get_book_summary_by_currency|get_volatility_index_data)$/.test(p)
  )
    return fetchData(
      'https://www.deribit.com/api/v2/public/' + p.split('/').pop() + u.search,
      'json',
      60000
    );
  switch (p) {
    case '/api/candles':
      return candles(s, +q.get('g') || 900, +q.get('days') || 1);
    case '/api/products':
      return coinbase('/products', q);
    case '/api/book':
    case '/api/ticker':
      return coinbase('/products/' + s + p.slice(4), q);
    case '/api/mexc':
      return fetchData(mex + 'ticker?symbol=BTC_USDT');
    case '/api/premium':
      return premium(q);
    case '/api/sp500':
      return fetchData(csvUrl, 'text', 900000);
    case '/api/top':
      return fetchData(top, 'json', 120000);
    case '/api/gecko/coins/markets':
      return fetchData('https://api.coingecko.com/api/v3/coins/markets' + u.search, 'json', 60000);
    case '/api/correlation/btc-sp':
      return paired();
    case '/api/liquidation-exposure':
      return memo('liquidations', q.has('force') ? 0 : 10000, () =>
        require('../public/LiquidationExposure/direct-service').buildDataset()
      );
    case '/api/historical-events/prices':
      return dukascopy(q.get('asset'), q.get('day'));
    case '/api/health':
      return { ok: true, version: require('../package.json').version, node: process.version };
    default:
      throw Object.assign(Error('Unknown local route'), { status: 404 });
  }
}
module.exports = { api, root, paired, candles, coinbase };
