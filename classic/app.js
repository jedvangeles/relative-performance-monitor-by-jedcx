'use strict';
const pages = [
  ['/', 'Relative Performance'],
  ['/Exhaustion/', 'Exhaustion'],
  ['/Liquidity/', 'Liquidity'],
  ['/Correlation/', 'BTC & S&P Correlation'],
  ['/PremiumIndex/', 'Premium Index'],
  ['/ProximityLevel/', 'Proximity Level'],
];
const $ = id => document.getElementById(id),
  esc = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    ),
  num = (v, d = 2) =>
    Number.isFinite(+v)
      ? (+v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d })
      : '—',
  pct = v => num(v) + '%',
  mean = a => a.reduce((s, x) => s + x, 0) / a.length,
  sd = a => Math.sqrt(mean(a.map(x => (x - mean(a)) ** 2))),
  move = (a, b) => 100 * (b / a - 1),
  last = a => a.at(-1),
  close = a => a[4],
  sleep = t => new Promise(r => setTimeout(r, t));


// Use the address to pick which Classic tool to show. -jedcx
const page = pages.find(p => p[0] === location.pathname.slice(8)) || pages[0];
$('nav').innerHTML = pages
  .map(p => `<a class="${p === page ? 'active' : ''}" href="/classic${p[0]}">${p[1]}</a>`)
  .join('');
$('title').textContent = page[1];
document.title = page[1];

async function api(p) {
  let r = await fetch('/api/' + p);
  let d = await r.json();
  if (!r.ok) throw Error(d.error || 'Request failed');
  return d;
}
const candles = (s, g, days) => api(`candles?symbol=${encodeURIComponent(s)}&g=${g}&days=${days}`);
const field = (id, label, options) =>
  `<label>${label}<select id="${id}">${options.map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
const symbol = () =>
  field('symbol', 'Market', [
    ['BTC-USD', 'BTC / USD'],
    ['ETH-USD', 'ETH / USD'],
    ['SOL-USD', 'SOL / USD'],
  ]);
const interval = () =>
  field('g', 'Timeframe', [
    [900, '15 minutes'],
    [300, '5 minutes'],
    [3600, '1 hour'],
    [86400, '1 day'],
  ]);
const input = (id, label, val, type = 'number') =>
  `<label>${label}<input id="${id}" type="${type}" value="${val}"></label>`;

function metrics(a) {
  $('metrics').innerHTML = a
    .map(([k, v]) => `<div class="metric"><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`)
    .join('');
}

function panel(t, body) {
  return `<section class="panel"><h3>${esc(t)}</h3>${body}</section>`;
}

function table(head, rows) {
  return `<div class="tablewrap"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function chart(series) {
  let vals = series.flatMap(s => s.values).filter(Number.isFinite);
  if (!vals.length) return '<p>No chart data</p>';
  let min = Math.min(...vals),
    max = Math.max(...vals),
    span = max - min || 1;
  let colors = ['#5de1ad', '#80aaff', '#ffb973'];
  return `<svg viewBox="0 0 900 260" role="img" aria-label="Line chart">${[0, 1, 2, 3, 4].map(i => `<line x1="70" y1="${20 + i * 50}" x2="880" y2="${20 + i * 50}" stroke="#28364a"/><text x="4" y="${24 + i * 50}" fill="#94a7bc" font-size="11">${num(max - (span * i) / 4)}</text>`).join('')}${series.map((s, i) => `<polyline fill="none" stroke="${colors[i % 3]}" stroke-width="2" points="${s.values.map((v, j) => `${70 + (j * 810) / Math.max(1, s.values.length - 1)},${220 - ((v - min) * 200) / span}`).join(' ')}"/><text x="${80 + i * 230}" y="248" fill="${colors[i % 3]}" font-size="12">${esc(s.name)}</text>`).join('')}</svg>`;
}
let rowsForExport = [],
  headersForExport = [];

function saveRows(h, r) {
  headersForExport = h;
  rowsForExport = r;
}

function download() {
  let csv = [headersForExport, ...rowsForExport]
    .map(r => r.map(v => '"' + String(v).replaceAll('"', '""') + '"').join(','))
    .join('\n');
  let a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = page[1] + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let timer,
  busy = false;


// Wait for this scan to finish before starting another one. -jedcx
async function run() {
  if (busy) return;
  busy = true;
  $('run').disabled = true;
  $('status').textContent = 'Loading live provider data…';
  $('status').className = '';
  try {
    await handlers[page[0]]();
    $('status').textContent = 'Updated ' + window.marketLocalTime(Date.now());
  } catch (e) {
    $('status').textContent = e.message;
    $('status').className = 'error';
    $('output').innerHTML = panel(
      'Data unavailable',
      '<p>' +
        esc(e.message) +
        '</p><p>Check your internet connection, provider access and rate limits. No simulated values are shown.</p>'
    );
    $('metrics').innerHTML = '';
    rowsForExport = [];
  } finally {
    busy = false;
    $('run').disabled = false;
  }
}

function controls(html) {
  $('controls').innerHTML =
    html +
    '<button id="export">Export CSV</button>' +
    field('auto', 'Auto refresh', [
      [0, 'Off'],
      [30, '30 seconds'],
      [60, '1 minute'],
      [300, '5 minutes'],
    ]);
  $('run').onclick = run;
  $('export').onclick = download;
  $('auto').onchange = () => {
    clearInterval(timer);
    if (+$('auto').value) timer = setInterval(run, +$('auto').value * 1000);
  };
}
const stable = new Set([
  'USDT',
  'USDC',
  'DAI',
  'USDS',
  'USD1',
  'FDUSD',
  'PYUSD',
  'USDE',
  'TUSD',
  'USDP',
  'EURC',
]);
const handlers = {
  '/': async () => {
    let g = +$('g').value,
      base = $('base').value.toUpperCase() + '-USD',
      threshold = Math.max(0, +$('threshold').value),
      limit = Math.min(100, Math.max(1, +$('limit').value || 20));
    let [products, b] = await Promise.all([api('products'), candles(base, g, (3 * g) / 86400)]);
    if (b.length < 3) throw Error('Insufficient base candles');
    let [b0, b1, b2] = b.slice(-3).map(close),
      bp = move(b0, b1),
      bc = move(b1, b2);
    let list;
    let note = 'CoinGecko market-cap ranking';
    try {
      list = (await api('top')).map(x => x.symbol.toUpperCase());
    } catch {
      list = products.map(x => x.base_currency);
      note = 'Coinbase product order (ranking unavailable)';
    }
    let eligible = new Set(
      products.filter(x => x.quote_currency === 'USD' && !x.trading_disabled).map(x => x.base_currency)
    );
    let syms = [...new Set(list)]
      .filter(
        x => eligible.has(x) && x + '-USD' !== base && !stable.has(x) && !/^W(BTC|ETH|SOL)$/.test(x)
      )
      .slice(0, limit);
    let data = [],
      failed = [];
    for (let i = 0; i < syms.length; i += 3) {
      await Promise.all(
        syms.slice(i, i + 3).map(async s => {
          try {
            let a = await candles(s + '-USD', g, (3 * g) / 86400);
            if (a.length < 3 || a.slice(-3).some((x, j) => x[0] !== b.slice(-3)[j][0]))
              throw Error('Missing aligned candles');
            let [p0, p1, p2] = a.slice(-3).map(close),
              p = move(p0, p1),
              c = move(p1, p2),
              prev = p - bp,
              rs = c - bc,
              acc = rs - prev,
              flip =
                prev <= 0 && rs > 0 && acc >= threshold
                  ? 'Bullish'
                  : prev >= 0 && rs < 0 && -acc >= threshold
                    ? 'Bearish'
                    : '—';
            data.push({ s, p, c, prev, rs, acc, flip });
          } catch {
            failed.push(s);
          }
        })
      );
      $('status').textContent = `Scanned ${Math.min(i + 3, syms.length)} / ${syms.length}`;
      await sleep(350);
    }
    if (!data.length) throw Error('No aligned market candles received');
    data.sort((a, b) => b.rs - a.rs);
    metrics([
      ['Tracked', data.length],
      ['Bullish flips', data.filter(x => x.flip === 'Bullish').length],
      ['Bearish flips', data.filter(x => x.flip === 'Bearish').length],
      ['Base move', pct(bc)],
      ['Top relative strength', pct(data[0].rs)],
    ]);
    let h = [
        'Rank',
        'Token',
        'Previous move',
        'Current move',
        'Previous RS',
        'Current RS',
        'Acceleration',
        'Flip',
      ],
      r = data.map((x, i) => [
        i + 1,
        x.s,
        pct(x.p),
        pct(x.c),
        pct(x.prev),
        pct(x.rs),
        pct(x.acc),
        x.flip,
      ]);
    saveRows(h, r);
    let hist = [];
    try {
      hist = JSON.parse(localStorage.getItem('snapshots') || '[]');
    } catch {}
    hist.push({ time: new Date().toISOString(), leader: data[0].s, rs: data[0].rs });
    localStorage.setItem('snapshots', JSON.stringify(hist.slice(-100)));
    $('output').innerHTML =
      panel(
        'Market coverage',
        `<p>${esc(note)} · ${failed.length} skipped: ${esc(failed.join(', ') || 'None')}</p>`
      ) +
      panel(
        'Relative strength leaderboard',
        data
          .slice(0, 10)
          .map(
            x =>
              `<p>${esc(x.s)} · ${pct(x.rs)}<span class="bar" style="display:block;width:${Math.min(100, Math.abs(x.rs) * 15)}%;background:${x.rs >= 0 ? '#5de1ad' : '#ff8493'}"></span></p>`
          )
          .join('')
      ) +
      panel(
        'Rotation map',
        `<svg viewBox="0 0 800 300"><path d="M400 10V290 M10 150H790" stroke="#64748b"/>${data
          .map(x => {
            let m = Math.max(1, ...data.map(z => Math.max(Math.abs(z.rs), Math.abs(z.acc))));
            let a = 400 + (x.rs / m) * 345,
              b = 150 - (x.acc / m) * 120;
            return `<circle cx="${a}" cy="${b}" r="4" fill="${x.rs >= 0 ? '#5de1ad' : '#ff8493'}"/><text x="${a + 6}" y="${b}" font-size="11" fill="#e7eef7">${esc(x.s)}</text>`;
          })
          .join('')}</svg><p>Horizontal: relative strength · Vertical: acceleration</p>`
      ) +
      panel(
        'Index results',
        '<input id="search" placeholder="Search token">' + `<div id="results">${table(h, r)}</div>`
      ) +
      panel(
        'History memory',
        table(
          ['Time', 'Leader', 'RS'],
          hist
            .slice(-10)
            .reverse()
            .map(x => [x.time, x.leader, pct(x.rs)])
        )
      );
    $('search').oninput = () => {
      $('results').innerHTML = table(
        h,
        r.filter(x => x[1].includes($('search').value.toUpperCase()))
      );
    };
  },
  '/Exhaustion/': async () => {
    let s = $('symbol').value,
      a = await candles(s, 900, 2);
    if (a.length < 25) throw Error('Insufficient candles');
    let results = [];
    for (let i = 20; i < a.length; i++) {
      let x = a[i],
        prev = a.slice(i - 20, i),
        vwap =
          prev.reduce((t, c) => t + ((c[2] + c[1] + c[4]) / 3) * c[5], 0) /
          prev.reduce((t, c) => t + c[5], 0),
        rv = x[5] / mean(prev.map(c => c[5])),
        z = (x[4] - vwap) / (sd(prev.map(close)) || 1),
        body = Math.abs(x[4] - x[3]),
        range = x[2] - x[1],
        abs = range > 0 ? 1 - body / range : 0,
        score = Math.min(100, Math.abs(z) * 20 + Math.max(0, rv - 1) * 20 + abs * 25);
      results.push([
        new Date(x[0] * 1000).toLocaleString(),
        x[4],
        rv,
        z,
        abs,
        score,
        score >= 65
          ? z > 0
            ? 'Potential upside exhaustion'
            : 'Potential downside exhaustion'
          : 'Neutral',
      ]);
    }
    let x = last(results);
    metrics([
      ['Price', num(x[1])],
      ['Relative volume', num(x[2]) + '×'],
      ['VWAP Z-score', num(x[3])],
      ['Exhaustion score', num(x[5], 0) + '/100'],
    ]);
    let h = ['Time', 'Close', 'RVOL', 'Z-score', 'Wick ratio', 'Score', 'Signal'],
      r = results
        .slice()
        .reverse()
        .map(x => [x[0], ...x.slice(1, 6).map(v => num(v)), x[6]]);
    saveRows(h, r);
    $('output').innerHTML =
      panel('48-hour price chart', chart([{ name: s, values: a.map(close) }])) +
      panel('Exhaustion score history', chart([{ name: 'Score', values: results.map(x => x[5]) }])) +
      panel('Recent signals', table(h, r));
  },
  '/Liquidity/': async () => {
    let s = $('symbol').value,
      b = await api('book?symbol=' + s);
    let bid = b.bids.map(x => x.map(Number)),
      ask = b.asks.map(x => x.map(Number));
    if (!bid.length || !ask.length) throw Error('Empty order book');
    let mid = (bid[0][0] + ask[0][0]) / 2,
      window = Math.max(0.01, +$('window').value) / 100,
      bs = bid.filter(x => x[0] >= mid * (1 - window)),
      as = ask.filter(x => x[0] <= mid * (1 + window)),
      total = a => a.reduce((t, x) => t + x[0] * x[1], 0),
      bv = total(bs),
      av = total(as);
    metrics([
      ['Midpoint', num(mid)],
      ['Spread', num(ask[0][0] - bid[0][0])],
      ['Bid notional', num(bv)],
      ['Ask notional', num(av)],
      ['Imbalance', pct((100 * (bv - av)) / (bv + av))],
    ]);
    let bucket = (mid * window) / 20,
      levels = new Map();
    for (let [side, arr] of [
      ['Bid', bs],
      ['Ask', as],
    ])
      for (let [p, q] of arr) {
        let k = side + ':' + Math.floor((p - mid) / bucket),
          v = levels.get(k) || { side, p: 0, q: 0, n: 0 };
        v.p += p * q;
        v.q += q;
        v.n += p * q;
        levels.set(k, v);
      }
    let l = [...levels.values()]
        .filter(x => x.q > 0)
        .map(x => ({ ...x, p: x.p / x.q }))
        .sort((a, b) => b.p - a.p),
      max = Math.max(1, ...l.map(x => x.n));
    let h = ['Side', 'Price', 'Quantity', 'USD notional'],
      r = l.map(x => [x.side, num(x.p), num(x.q, 4), num(x.n)]);
    saveRows(h, r);
    $('output').innerHTML =
      panel(
        'Live liquidity heatmap',
        l
          .map(
            x =>
              `<div style="display:flex;gap:12px;align-items:center;margin:4px 0"><span style="width:110px">${num(x.p)}</span><div style="height:19px;flex:1;background:${x.side === 'Bid' ? '#5de1ad' : '#ff8493'};opacity:${0.12 + (0.88 * x.n) / max}"></div><span style="width:110px;text-align:right">${num(x.n, 0)}</span></div>`
          )
          .join('')
      ) +
      panel(
        'Largest liquidity walls',
        table(
          h,
          [...l]
            .sort((a, b) => b.n - a.n)
            .slice(0, 10)
            .map(x => [x.side, num(x.p), num(x.q, 4), num(x.n)])
        )
      ) +
      panel('Depth ladder', table(h, r));
  },
  '/PremiumIndex/': async () => {
    const end = Math.floor(Date.now() / 1000);
    let [spot, f] = await Promise.all([
      api('ticker?symbol=BTC-USD'),
      api('premium?interval=Min5&start=' + (end - 3600) + '&end=' + end),
    ]);
    let p = +spot.price,
      q = +f.price;
    if (!(p > 0 && q > 0)) throw Error('Unexpected ticker response');
    let premium = move(q, p);
    let hist = [];
    try {
      hist = JSON.parse(localStorage.getItem('premium-' + f.venue) || '[]');
    } catch {}
    hist.push({ t: new Date().toISOString(), p, q, premium });
    hist = hist.slice(-500);
    localStorage.setItem('premium-' + f.venue, JSON.stringify(hist));
    metrics([
      ['Coinbase BTC/USD', num(p)],
      [f.venue + ' BTC/USDT', num(q)],
      ['Premium', pct(premium)],
      ['Basis points', num(premium * 100)],
      ['Average observed', pct(mean(hist.map(x => x.premium)))],
    ]);
    let h = ['Time', 'Spot', 'Perpetual', 'Premium %'],
      r = hist
        .slice()
        .reverse()
        .map(x => [x.t, num(x.p), num(x.q), num(x.premium, 4)]);
    saveRows(h, r);
    $('output').innerHTML =
      panel(
        'Observed premium history',
        chart([{ name: 'Premium %', values: hist.map(x => x.premium) }])
      ) +
      panel('Local observations', table(h, r)) +
      '<p class="muted">USD and USDT are treated as equivalent; history starts with your first scan.</p>';
  },
  '/Correlation/': async () => {
    let [a, csv] = await Promise.all([candles('BTC-USD', 86400, 400), api('sp500')]);
    let btc = new Map(a.map(x => [new Date(x[0] * 1000).toISOString().slice(0, 10), x[4]])),
      pairs = csv
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map(x => x.split(','))
        .filter(x => btc.has(x[0]) && Number.isFinite(+x[1]) && +x[1] > 0)
        .map(x => [x[0], btc.get(x[0]), +x[1]]);
    if (pairs.length < 4) throw Error('Insufficient matched trading sessions');
    let ret = pairs.slice(1).map((x, i) => [Math.log(x[1] / pairs[i][1]), Math.log(x[2] / pairs[i][2])]);

    function corr(r) {
      let x = r.map(a => a[0]),
        y = r.map(a => a[1]),
        mx = mean(x),
        my = mean(y),
        den = sd(x) * sd(y);
      return den ? mean(r.map(a => (a[0] - mx) * (a[1] - my))) / den : NaN;
    }
    metrics(
      [3, 7, 30, 63, 126, 252].map(n => [
        n + ' sessions',
        ret.length >= n ? num(corr(ret.slice(-n)), 3) : 'Insufficient',
      ])
    );
    let h = ['Date', 'BTC close', 'S&P close'],
      r = pairs
        .slice()
        .reverse()
        .map(x => [x[0], num(x[1]), num(x[2])]);
    saveRows(h, r);
    $('output').innerHTML =
      panel(
        'Normalized prices (first matched close = 100)',
        chart([
          { name: 'BTC', values: pairs.map(x => (100 * x[1]) / pairs[0][1]) },
          { name: 'S&P 500', values: pairs.map(x => (100 * x[2]) / pairs[0][2]) },
        ])
      ) +
      panel(
        'Rolling 30-session correlation',
        chart([{ name: 'Pearson r', values: ret.slice(29).map((x, i) => corr(ret.slice(i, i + 30))) }])
      ) +
      panel('Matched observations', table(h, r));
  },
  '/ProximityLevel/': async () => {
    let s = $('symbol').value,
      [a, d, b] = await Promise.all([
        candles(s, 3600, 14),
        candles(s, 86400, 220),
        api('book?symbol=' + s),
      ]);
    if (a.length < 30 || d.length < 200) throw Error('Insufficient historical candles');
    let p = (+b.bids[0][0] + +b.asks[0][0]) / 2,
      levels = [];
    let add = (n, v) => {
      if (Number.isFinite(v) && v > 0) levels.push({ n, v, dist: move(p, v) });
    };
    let day = last(d);
    add('Previous daily high', day[2]);
    add('Previous daily low', day[1]);
    add('7-day high', Math.max(...d.slice(-7).map(x => x[2])));
    add('7-day low', Math.min(...d.slice(-7).map(x => x[1])));
    for (let n of [20, 50, 100, 200]) add(n + '-day SMA', mean(d.slice(-n).map(close)));
    let hi = Math.max(...a.map(x => x[2])),
      lo = Math.min(...a.map(x => x[1]));
    for (let f of [0.236, 0.382, 0.5, 0.618, 0.786])
      add('14-day range Fibonacci ' + f, hi - (hi - lo) * f);
    for (let i = 2; i < a.length - 2; i++) {
      let x = a[i],
        w = a.slice(i - 2, i + 3);
      if (x[2] === Math.max(...w.map(y => y[2]))) add('Confirmed swing high', x[2]);
      if (x[1] === Math.min(...w.map(y => y[1]))) add('Confirmed swing low', x[1]);
    }
    add(
      '14-day volume-weighted typical price',
      a.reduce((t, x) => t + ((x[1] + x[2] + x[4]) / 3) * x[5], 0) / a.reduce((t, x) => t + x[5], 0)
    );
    for (let [n, arr] of [
      ['Bid wall', b.bids],
      ['Ask wall', b.asks],
    ]) {
      let x = arr.filter(x => Math.abs(move(p, +x[0])) < 5).sort((x, y) => y[1] * y[0] - x[1] * x[0])[0];
      if (x) add(n, +x[0]);
    }
    let step = p > 10000 ? 1000 : p > 1000 ? 100 : p > 100 ? 10 : 1;
    add('Round number below', Math.floor(p / step) * step);
    add('Round number above', Math.ceil(p / step) * step);
    levels.sort((a, b) => Math.abs(a.dist) - Math.abs(b.dist));
    let h = ['Level', 'Price', 'Distance', 'Side', 'Nearby levels (0.5%)'],
      r = levels.map(x => [
        x.n,
        num(x.v),
        pct(x.dist),
        x.dist >= 0 ? 'Above' : 'Below',
        levels.filter(y => Math.abs(move(x.v, y.v)) <= 0.5).length - 1,
      ]);
    saveRows(h, r);
    metrics([
      ['Current price', num(p)],
      ['Levels', levels.length],
      ['Nearest level', num(levels[0].v)],
      ['Distance', pct(levels[0].dist)],
    ]);
    $('output').innerHTML =
      panel('14-day hourly price', chart([{ name: s, values: a.map(close) }])) +
      panel('Structural levels sorted by proximity', table(h, r));
  },
};
if (page[0] === '/') {
  controls(
     '<label>Base symbol<input id="base" value="BTC" readonly></label>'  +
      interval() +
      input('threshold', 'Minimum flip (%)', 1) +
      input('limit', 'Maximum coins', 20) +
      field('preset', 'Preset', [
        ['manual', 'Manual'],
        ['scalp', 'Scalp'],
        ['intraday', 'Intraday'],
        ['swing', 'Swing'],
      ])
  );
  $('preset').onchange = () => {
    let p = { scalp: [300, 0.5, 30], intraday: [900, 1, 60], swing: [86400, 2, 300] }[$('preset').value];
    if (p) {
      $('g').value = p[0];
      $('threshold').value = p[1];
      $('auto').value = p[2];
      $('auto').onchange();
    }
  };
} else if (page[0] === '/Liquidity/') controls(symbol() + input('window', 'Depth window ±%', 2));
else if (['/Exhaustion/', '/ProximityLevel/'].includes(page[0])) controls(symbol());
else controls('');
run();
