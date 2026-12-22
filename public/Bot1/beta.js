'use strict';
(() => {
  const $ = s => document.getElementById(s),
    engine = window.BetaBotScalping;
  const fmt = x =>
    Number.isFinite(x)
      ? x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : '—';
  const date = t => new Date(t).toLocaleString();
  const put = (id, s) => ($(id).textContent = s);
  let analysis,
    timer,
    busy = false,
    recent = [];

  async function get(url) {
    const r = await fetch(url);
    const data = await r.json();
    if (!r.ok) throw Error(data.error || 'Candle request failed');
    return data;
  }


  // Start with the saved minutes and fetch the ones we still need. -jedcx
  async function history() {
    const end = Math.floor(Date.now() / 60000) * 60000,
      start = end - 86400000 * Number($('days').value);
    const dir = '/data/masterizing/BTC-USD/1m/';


    // Use the opening time as the key so we count each minute once. -jedcx
    const rows = new Map();

    function add(c) {
      if (c.openTime >= start && c.openTime < end) rows.set(c.openTime, c);
    }
    for (const c of recent) add(c);
    // Always merge saved monthly archives. The in-memory cache may contain only
    // a partial window and must never prevent older saved candles from loading.
    const manifest = await get(dir + 'manifest.json');
    const months = Array.isArray(manifest.months) ? manifest.months : [];
    for (const m of months.filter(x => Number(x.lastOpenTime) >= start && Number(x.firstOpenTime) < end)) {
      const archive = await get(dir + 'months/' + m.month + '.json');
      if (!Array.isArray(archive)) throw Error('Invalid monthly candle archive: ' + m.month);
      for (const [openTime, open, high, low, close, volume] of archive)
        add({ openTime: Number(openTime), open, high, low, close, volume, closeTime: Number(openTime) + 59000 });
    }
    const chunks = [];
    for (let t = start; t < end; ) {
      if (rows.has(t)) {
        t += 60000;
        continue;
      }
      let a = t;
      while (t < end && !rows.has(t) && t - a < 300 * 60000) t += 60000;
      chunks.push([a, t]);
    }
    let done = 0,
      idx = 0;

    async function work() {
      while (idx < chunks.length) {
        let [a, b] = chunks[idx++];
        const data = await get(
          '/api/cb/products/BTC-USD/candles?granularity=60&start=' + a / 1000 + '&end=' + b / 1000
        );
        for (const c of engine.parseCoinbaseCandles(data)) add(c);
        put('statusPill', 'Coinbase · ' + ++done + ' / ' + chunks.length);
      }
    }
    await Promise.all([work(), work(), work()]);
    recent = [...rows.values()].sort((a, b) => a.openTime - b.openTime);
    // Coinbase emits candles only for minutes with trades. Sparse minutes are
    // normal, so requiring one candle for every minute incorrectly blanks the
    // chart. Accept a recent last trade candle and let the engine use real bars.
    if (!recent.length || end - recent.at(-1).openTime > 15 * 60000)
      throw Error('No recent closed Coinbase candle available. Retry shortly.');
    if (recent.length < 100)
      throw Error('Not enough BTC-USD candle history was returned. Try a shorter period.');
    return recent;
  }

  function updatePerformanceTitle() {
    const selected = $('days').selectedOptions[0];
    $('performanceSummaryTitle').textContent = 'Performance Summary (' + selected.textContent.trim() + ')';
  }

  async function load() {
    updatePerformanceTitle();
    if (busy) return;
    busy = true;
    $('fetchLiveButton').disabled = $('days').disabled = true;
    put('statusPill', 'Loading BTC-USD…');
    try {
      const bars = await history();
      analysis = engine.analyze(bars, { chartPoints: 2880 });
      const s = analysis.summary,
        t = analysis.backtest.trades.filter(t => t.result !== 'eod'),
        wins = t.filter(x => x.netPnl > 0).length,
        stops = t.filter(x => x.result === 'sl').length,
        winRateSample = wins + stops;
      put('last', '$' + fmt(s.lastPrice));
      put('trend', s.trend);
      put('rsi', fmt(s.latestRsi));
      put('count', s.rawSignalCount);
      put('win', winRateSample ? fmt((wins / winRateSample) * 100) + '%' : '—');
      const pos = analysis.activeSignal;
      put('position', pos ? pos.side.toUpperCase() : 'No active signal');
      put(
        'levels',
        pos
          ? 'Entry $' + fmt(pos.entry) + ' · TP $' + fmt(pos.tp) + ' · SL $' + fmt(pos.sl)
          : 'Waiting for a qualifying RSI recovery.'
      );
      $('stats').innerHTML = [
        ['Closed Trades', t.length],
        ['Net Wins', wins],
        ['Take-Profit (TP)', t.filter(x => x.result === 'tp').length],
        ['Stop-Loss / Exit (SL)', t.filter(x => x.result === 'sl').length],
        ['Break-Even (BE)', t.filter(x => x.result === 'be').length],
      ]
        .map(([k, v]) => '<p>' + k + '<b>' + v + '</b></p>')
        .join('');
      draw();
      table();
      put('statusPill', bars.length.toLocaleString() + ' closed candles');
      put('lastUpdatedValue', 'Last close ' + window.marketLocalTime(bars.at(-1).openTime + 60000));
    } catch (e) {
      put('statusPill', (analysis ? 'Previous scan retained · ' : '') + e.message);
      if (!analysis) put('betaChart', 'No candles available. Use Refresh live data to retry.');
    } finally {
      busy = false;
      $('fetchLiveButton').disabled = $('days').disabled = false;
    }
  }

  function table() {
    if (!analysis) return;
    const list = [...analysis.backtest.trades]
      .reverse()
      .filter(t => !$('side').value || t.side === $('side').value);
    $('trades').innerHTML =
      list
        .map(
          t =>
            '<tr>' +
            [
              date(t.entryTsMs),
              t.side.toUpperCase(),
              fmt(t.entry),
              fmt(t.tp),
              fmt(t.sl),
              t.result === 'eod' ? '—' : fmt(t.exit),
              t.result === 'eod' ? 'Open' : t.result.toUpperCase(),
              (t.returnPct > 0 ? '+' : '') + fmt(t.returnPct) + '%',
              t.barsHeld,
            ]
              .map(
                (v, i) =>
                  '<td class="' +
                  (i === 7 ? (t.returnPct > 0 ? 'gain' : 'loss') : '') +
                  '">' +
                  v +
                  '</td>'
              )
              .join('') +
            '</tr>'
        )
        .join('') || '<tr><td colspan="9">No matching trades for this window.</td></tr>';
  }

  function draw() {
    if (!analysis) return;
    const data = analysis.chartCandles.slice(-Number($('window').value)),
      n = data.length;
    const part = a => a.slice(-n),
      fast = part(analysis.chart.emaFast),
      slow = part(analysis.chart.emaSlow),
      rsi = part(analysis.chart.rsi);
    const vals = data
      .flatMap(c => [c.low, c.high])
      .concat($('ema').checked ? [...fast, ...slow].filter(Number.isFinite) : []);
    const lo = Math.min(...vals),
      hi = Math.max(...vals),
      vmax = Math.max(...data.map(c => c.volume)) || 1;
    const x = i => 22 + (866 * i) / (n - 1),
      y = v => 307 - (274 * (v - lo)) / (hi - lo || 1),
      ry = v => 535 - v * 1.17;
    const line = (arr, fn, cls) =>
      '<polyline class="' +
      cls +
      '" points="' +
      arr.map((v, i) => (Number.isFinite(v) ? x(i).toFixed(2) + ',' + fn(v).toFixed(2) : '')).join(' ') +
      '"/>';
    let s =
      '<svg viewBox="0 0 990 568" aria-label="BTC price, volume and RSI" role="img"><rect width="990" height="568" rx="8" class="bot-chart-bg"/>';
    for (let i = 0; i <= 4; i++) {
      const val = lo + ((hi - lo) * i) / 4,
        yy = y(val);
      s +=
        '<path d="M22 ' +
        yy +
        'H888" class="bot-grid"/><text x="898" y="' +
        (yy + 4) +
        '">' +
        fmt(val) +
        '</text>';
      const j = Math.round((i * (n - 1)) / 4);
      s +=
        '<text x="' +
        (x(j) - 12) +
        '" y="555">' +
        new Date(data[j].openTime).toTimeString().slice(0, 5) +
        '</text>';
    }
    s +=
      '<text x="22" y="20">BTC-USD · 1m</text><text x="22" y="336">Volume</text><text x="22" y="413">RSI 14</text>';
    s += line(
      data.map(c => c.close),
      y,
      'bot-price-path'
    );
    if ($('ema').checked) s += line(fast, y, 'bot-ema fast') + line(slow, y, 'bot-ema slow');
    if ($('marks').checked)
      for (const t of analysis.signals) {
        const j = Math.round((t.tsMs - data[0].openTime) / 60000);
        if (j >= 0 && j < n)
          s +=
            '<circle cx="' +
            x(j) +
            '" cy="' +
            y(t.price) +
            '" r="5" fill="' +
            (t.side === 'long' ? '#40d38a' : '#ff6f7d') +
            '"><title>' +
            t.side +
            ' · ' +
            fmt(t.price) +
            '</title></circle><text x="' +
            (x(j) + 9) +
            '" y="' +
            (y(t.price) + 5) +
            '" fill="' +
            (t.side === 'long' ? '#40d38a' : '#ff6f7d') +
            '" font-size="15" font-weight="700" dominant-baseline="middle" paint-order="stroke" stroke="#07111a" stroke-width="2" stroke-linejoin="round" class="' +
            (t.side === 'long' ? 'bot-order-label-long' : 'bot-order-label-short') +
            '">' +
            (t.side === 'long' ? 'LONG' : 'SHORT') +
            '</text>';
      }
    s += data
      .map(
        (c, i) =>
          '<path d="M' +
          x(i) +
          ' 391v-' +
          (c.volume / vmax) * 52 +
          '" stroke="' +
          (c.close >= c.open ? '#40d38a' : '#ff6f7d') +
          '" stroke-width="' +
          Math.max(0.65, 775 / n) +
          '"/>'
      )
      .join('');
    for (const v of [30, 70])
      s +=
        '<path class="bot-rsi-line-threshold" d="M22 ' +
        ry(v) +
        'H888"/><text x="898" y="' +
        (ry(v) + 4) +
        '">' +
        v +
        '</text>';
    $('betaChart').innerHTML =
      s +
      line(rsi, ry, 'bot-rsi-path') +
      '<path id="hair" stroke="#edf5f1" stroke-dasharray="4 4"/></svg>';
    const svg = $('betaChart').firstChild;
    svg.onpointermove = e => {
      let r = svg.getBoundingClientRect(),
        j = Math.min(
          n - 1,
          Math.max(0, Math.round(((((e.clientX - r.left) * 990) / r.width - 22) * (n - 1)) / 866))
        );
      const c = data[j];
      $('hair').setAttribute('d', 'M' + x(j) + ' 24V535');
      put(
        'readout',
        date(c.openTime) +
          ' · O ' +
          fmt(c.open) +
          ' · H ' +
          fmt(c.high) +
          ' · L ' +
          fmt(c.low) +
          ' · C ' +
          fmt(c.close) +
          ' · RSI ' +
          fmt(rsi[j])
      );
    };
  }


  // Clear the old timer before changing the refresh speed. -jedcx
  function refresh() {
    clearInterval(timer);
    if ($('autoRefresh').checked) timer = setInterval(load, 1000 * Number($('refreshSeconds').value));
  }
  $('fetchLiveButton').onclick = load;
  $('days').onchange = load;
  $('side').onchange = table;
  updatePerformanceTitle();
  for (const id of ['window', 'ema', 'marks']) $(id).onchange = draw;
  $('autoRefresh').onchange = $('refreshSeconds').onchange = refresh;
  document.addEventListener('DOMContentLoaded', load, { once: true });
})();
