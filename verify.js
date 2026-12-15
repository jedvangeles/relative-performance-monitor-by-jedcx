/* Read-only feed checks. No account, orders, secrets or notifications. */
'use strict';
const { api } = require('./lib/market');
const now = Date.now(),
  end = Math.floor(now / 1000),
  day = new Date(now - 7 * 86400000);
while (day.getUTCDay() === 6 || day.getUTCDay() === 0) day.setUTCDate(day.getUTCDate() - 1);
const dayText = day.toISOString().slice(0, 10);
const tally = { passed: 0, failed: 0 };
const tests = [
  ['Coinbase markets', 'products', r => r.length],
  [
    'BTC closed hours',
    'candles?symbol=BTC-USD&g=3600&days=1',
    r => r.length && r.at(-1)[0] === Math.floor(Date.now() / 3600000) * 3600 - 3600 && r.length,
  ],
  ['Coinbase order book', 'book?symbol=BTC-USD', r => Math.min(r.bids.length, r.asks.length)],
  [
    'Coinbase ticker',
    'ticker?symbol=BTC-USD',
    r => Math.abs(Date.now() - Date.parse(r.time)) < 300000 && Number(r.price),
  ],
  ['CoinGecko rankings', 'top', r => r.length],
  ['FRED paired closes', 'correlation/btc-sp', r => !r.stale && r.latestDate],
  [
    'Futures auto',
    'premium?interval=Min5&start=' + (end - 21600) + '&end=' + end,
    r => r.rows.length && r.venue + ' / ' + r.rows.length + ' bars',
  ],
  ['MEXC direct (optional)', 'mexc', r => Number(r.data.lastPrice)],
  ...['tickers', 'open-interest', 'mark-price', 'funding-rate', 'books', 'instruments'].map(k => [
    'BloFin ' + k,
    'blo/' + k,
    r => r.code === '0' && r.data.length,
  ]),
  [
    'Deribit contracts',
    'deribit/get_instruments?currency=BTC&kind=option&expired=false',
    r => r.result.length,
  ],
  [
    'Deribit options',
    'deribit/get_book_summary_by_currency?currency=BTC&kind=option',
    r => r.result.length,
  ],
  [
    'Deribit DVOL',
    'deribit/get_volatility_index_data?currency=BTC&start_timestamp=' +
      (now - 21600000) +
      '&end_timestamp=' +
      now +
      '&resolution=60',
    r => r.result.data.length,
  ],
  ...['XAUUSD', 'SPX500', 'WTI', 'NASDAQ'].map(k => [
    'Dukascopy ' + k + ' ' + dayText,
    'historical-events/prices?asset=' + k + '&day=' + dayText,
    r => r.candles.times.length,
  ]),
  [
    'Hyperliquid exposure',
    'liquidation-exposure',
    r => Array.isArray(r.positions) && r.positions.length + ' verified positions',
  ],
];
async function worker() {
  while (tests.length) {
    const [name, url, test] = tests.shift();
    try {
      const result = test(await api(new URL('http://localhost/api/' + url)));
      if (!result) throw Error('Missing, stale or invalid response');
      tally.passed++;
      console.log(' OK   ' + name + '   ' + result);
    } catch (e) {
      tally.failed++;
      console.log(' --   ' + name + '   ' + e.message);
    }
  }
}
console.log('Checking real public feeds. Optional providers may be unavailable. Please wait.');
Promise.all([worker(), worker(), worker()]).then(() =>
  console.log(
    tally.passed + ' passed, ' + tally.failed + ' unavailable. See README.md for alternatives.'
  )
);
