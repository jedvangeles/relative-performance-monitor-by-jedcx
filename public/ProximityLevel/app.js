/* Coinbase Spot inputs only. No account credentials or trading endpoints. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), E = window.ProximityEngine;
  const HOUR = 3600000, REFRESH = 300000;
  const money = n => Number(n).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const stamp = t => new Date(t).toLocaleString();
  let snapshot = null, result = null, selected = null, controller = null, busy = false, lastLoad = 0, plot = null;
  const visible = new Set(['scalp', 'major']);
  function status(message, error = false) { $('status').textContent = message; $('status').classList.toggle('error', error); }
  function cacheKey(asset, step) { return 'proximity-v1:' + asset + ':' + step; }
  function readCache(asset, step) {
    try { return E.candles(JSON.parse(localStorage.getItem(cacheKey(asset, step))) || [], step); } catch { return []; }
  }
  function saveCache(asset, step, rows) {
    try { localStorage.setItem(cacheKey(asset, step), JSON.stringify(rows.slice(-2300))); } catch { /* Storage is optional. */ }
  }
  async function json(path, signal) {
    for (let attempt = 0; attempt < 2; attempt++) {
      signal.throwIfAborted();
      const timeout = new AbortController(), timer = setTimeout(() => timeout.abort(), 15000);
      const abort = () => timeout.abort(); signal.addEventListener('abort', abort, {once: true});
      try {
        const response = await fetch('/api/cb' + path, {signal: timeout.signal, credentials: 'omit', cache: 'no-store'});
        if (response.status === 429 && attempt === 0) { await new Promise(resolve => setTimeout(resolve, 1200)); continue; }
        if (!response.ok) throw new Error('Coinbase HTTP ' + response.status);
        return await response.json();
      } finally { clearTimeout(timer); signal.removeEventListener('abort', abort); }
    }
    throw new Error('Coinbase request limit reached. Retry later.');
  }
  async function history(asset, step, days, signal) {
    const end = Math.floor(Date.now() / step) * step, start = end - days * 24 * HOUR;
    let cached = readCache(asset, step).filter(c => c.time >= start);
    // Fill missing ranges, including gaps in old cached history, without reloading complete candles.
    const present = new Set(cached.map(c => c.time)), ranges = [];
    let rangeStart = null;
    for (let t = start; t <= end; t += step) {
      const missing = t < end && !present.has(t);
      if (missing && rangeStart === null) rangeStart = t;
      if (rangeStart !== null && (!missing || t - rangeStart >= 298 * step)) {
        const stop = missing ? t + step : t;
        ranges.push([rangeStart, stop]); rangeStart = null;
      }
    }
    for (let i = 0; i < ranges.length; i++) {
      status('Loading ' + asset + ' / ' + (step === HOUR ? 'hourly structure' : '15-minute candles') + ' / ' + (i + 1) + ' of ' + ranges.length + ' requests');
      const [from, to] = ranges[i];
      const params = new URLSearchParams({granularity: String(step / 1000), start: new Date(from).toISOString(), end: new Date(to).toISOString()});
      const rows = await json('/products/' + asset + '/candles?' + params, signal);
      if (!Array.isArray(rows)) throw new Error('Unexpected Coinbase candle response.');
      cached = E.candles(cached.concat(E.candles(rows, step)), step).filter(c => c.time >= start && c.time < end);
      saveCache(asset, step, cached);
      await new Promise(resolve => setTimeout(resolve, 150));
    }
    return cached;
  }
  function activeSources() { return [...document.querySelectorAll('[data-source][aria-pressed="true"]')].map(b => b.dataset.source); }
  function zones() { return result ? result.zones.filter(z => visible.has(z.major ? 'major' : 'scalp')) : []; }
  function calculate() {
    if (!snapshot) return;
    if (!$('controls').reportValidity()) return;
    result = E.analyze({...snapshot, days: Number($('history').value), horizon: Number($('horizon').value), scalpTarget: Number($('scalp').value), majorTarget: Number($('major').value), sources: activeSources()});
    $('spot').textContent = '$' + money(result.price); $('atr').textContent = '$' + money(result.atr);
    $('trend').textContent = result.trend === null ? 'Unavailable' : (result.trend >= 0 ? '+' : '') + result.trend.toFixed(2) + '%';
    $('updated').textContent = window.marketLocalTime(lastLoad);
    $('quality').textContent = snapshot.asset + ': ' + result.hourlyCount + ' completed hourly candles (' + result.expected + ' expected in structural window). Latest hourly close: ' + stamp(result.asOf) + '. Latest 15m close: ' + stamp(snapshot.fast.at(-1).time + 900000) + '. Quote: ' + stamp(snapshot.quoteTime) + '. Order book: ' + (snapshot.book ? 'snapshot received ' + stamp(snapshot.book.receivedAt) : 'unavailable; excluded from analysis') + '. Update and candle times use your browser time zone; day/week boundaries are UTC.';
    render();
  }
  async function load() {
    if (busy) return;
    if (!$('controls').reportValidity()) return;
    busy = true; $('load').disabled = true; status('Loading ' + $('asset').value + ' levels…');
    const own = new AbortController(); controller = own;
    const asset = $('asset').value, days = Math.max(Number($('history').value), Math.ceil(Number($('chartWindow').value) / 24));
    try {
      const hourly = await history(asset, HOUR, days, own.signal);
      const fast = await history(asset, 900000, 7, own.signal);
      const ticker = await json('/products/' + asset + '/ticker', own.signal);
      const price = Number(ticker.price), quoteTime = Date.parse(ticker.time);
      if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(quoteTime) || Date.now() - quoteTime > REFRESH || quoteTime > Date.now() + 60000) throw new Error('Coinbase quote is missing or stale.');
      if (!hourly.length || Date.now() - hourly.at(-1).time > 2 * HOUR || !fast.length || Date.now() - fast.at(-1).time > 1800000) throw new Error('Recent closed candles are unavailable.');
      let book = null;
      try {
        const value = await json('/products/' + asset + '/book?level=2', own.signal);
        if (Array.isArray(value.bids) && Array.isArray(value.asks)) book = {bids: value.bids.slice(0, 50), asks: value.asks.slice(0, 50), receivedAt: Date.now()};
      } catch { own.signal.throwIfAborted(); }
      own.signal.throwIfAborted();
      snapshot = {hourly, fast, price, quoteTime, now: Date.now(), book, asset}; lastLoad = Date.now();
      calculate();
      const gaps = Math.max(0, result.expected - result.hourlyCount);
      status('Updated ' + window.marketLocalTime(lastLoad) + (gaps ? ' / ' + gaps + ' missing hourly candles; partial coverage.' : ' / Completed-candle structure loaded.') + (book ? '' : ' Order book unavailable; other sources remain active.') + ($('auto').checked ? ' Auto refresh enabled / 5 minutes.' : ' Auto refresh off.'), gaps > 0 || !book);
    } catch (error) {
      if (!own.signal.aborted) status('Load failed: ' + (error.name === 'AbortError' ? 'request timed out.' : error.message) + (snapshot ? ' Previous snapshot retained; it is NOT live.' : ' No current analysis available.'), true);
    } finally { if (controller === own) { busy = false; $('load').disabled = false; controller = null; } }
  }
  function cell(tr, text, className) { const td = document.createElement('td'); td.textContent = text; if (className) td.className = className; tr.append(td); return td; }
  function render() {
    const list = zones(); if (!list.some(z => z.id === selected)) selected = list[0]?.id || null;
    $('zones').replaceChildren();
    for (const z of list) {
      const row = document.createElement('tr'); row.classList.toggle('selected-row', z.id === selected);
      const td = cell(row, ''), button = document.createElement('button'); button.type = 'button'; button.className = 'zone-select'; button.textContent = money(z.low) + ' - ' + money(z.high); button.setAttribute('aria-pressed', String(z.id === selected));
      button.addEventListener('click', () => { selected = z.id; render(); }); td.append(button);
      cell(row, z.side === 'support' ? 'Support / bounce up' : 'Resistance / react down', z.side);
      cell(row, z.major ? 'Major' : 'Scalp'); cell(row, (Math.abs(z.price - result.price) / result.price * 100).toFixed(2) + '% / ' + z.distance.toFixed(1) + ' ATR');
      cell(row, String(z.score)); cell(row, '$' + money(z.target)); cell(row, z.state); $('zones').append(row);
    }
    if (!list.length) { const row = document.createElement('tr'); cell(row, result ? 'No zones match the active filters.' : 'No levels loaded.').colSpan = 7; $('zones').append(row); }
    detail(list.find(z => z.id === selected)); draw();
  }
  function detail(z) {
    $('detail').replaceChildren(); $('detailType').textContent = z ? z.kind : '';
    if (!z) { $('detail').textContent = 'No visible zone selected.'; return; }
    const grid = document.createElement('div'); grid.className = 'detail-grid';
    const plan = document.createElement('div'), evidence = document.createElement('div'), history = document.createElement('div');
    const heading = (parent, text) => { const h = document.createElement('h3'); h.textContent = text; parent.append(h); };
    const p = (parent, text) => { const el = document.createElement('p'); el.textContent = text; parent.append(el); };
    heading(plan, '$' + money(z.low) + ' - $' + money(z.high));
    p(plan, 'Reaction reference: $' + money(z.price + (z.side === 'support' ? 1 : -1) * z.target) + ' (' + (z.side === 'support' ? '+' : '-') + money(z.target) + ' from zone center).');
    p(plan, 'Invalidation reference: $' + money(z.invalidation) + '. Watch two completed 15m closes beyond it. A reaction is not confirmation of a full trend reversal.');
    heading(evidence, 'Confluence / ' + z.score + ' of 100'); const ul = document.createElement('ul');
    for (const text of [...new Set(z.evidence.map(e => e.label))]) { const li = document.createElement('li'); li.textContent = text; ul.append(li); } evidence.append(ul);
    heading(history, 'Anchor touch history / 24h');
    if (!z.history) p(history, 'No confirmed structural anchor in this zone. No historical reaction statistic assigned.');
    else {
      const h = z.history;
      p(history, 'Anchor $' + money(z.anchor) + ': ' + h.wins + ' reactions out of ' + h.n + ' resolved touches. ' + h.excluded + ' ambiguous, incomplete or gapped observations excluded.');
      p(history, h.n < 20 ? 'Small sample. No reliable bounce probability inferred.' : 'Descriptive sample only; not a future bounce probability.');
      p(history, 'Uses current zone width and target retrospectively, not historical full-zone confluence.');
    }
    grid.append(plan, evidence, history); $('detail').append(grid);
  }
  function draw() {
    const canvas = $('chart'), ctx = canvas.getContext('2d'), w = canvas.clientWidth, h = canvas.clientHeight, dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.scale(dpr, dpr); ctx.fillStyle = '#0c1413'; ctx.fillRect(0, 0, w, h); plot = null;
    $('chartEmpty').hidden = !!snapshot;
    if (!snapshot || !result) return;
    const hours = Number($('chartWindow').value), step = hours <= 48 ? 900000 : HOUR;
    const rows = (hours <= 48 ? snapshot.fast : snapshot.hourly).filter(c => c.time >= snapshot.now - hours * HOUR);
    if (!rows.length) { $('chartEmpty').hidden = false; $('chartEmpty').textContent = 'No candles in this window.'; return; }
    const list = zones(), chosen = list.find(z => z.id === selected), left = 8, right = w < 500 ? 67 : 90, top = 20, bottom = 30, pw = w - left - right, ph = h - top - bottom;
    let min = Math.min(...rows.map(c => c.low), result.price, ...list.map(z => z.low)), max = Math.max(...rows.map(c => c.high), result.price, ...list.map(z => z.high));
    const margin = Math.max((max - min) * .08, result.price * .0005); min -= margin; max += margin;
    const y = price => top + (max - price) / (max - min) * ph, x = i => left + (i + .5) / rows.length * pw;
    ctx.font = '11px system-ui'; ctx.textAlign = 'left';
    for (let i = 0; i <= 5; i++) { const price = min + (max - min) * i / 5, yy = y(price); ctx.strokeStyle = '#23312d'; ctx.beginPath(); ctx.moveTo(left, yy); ctx.lineTo(left + pw, yy); ctx.stroke(); ctx.fillStyle = '#a1b6ae'; ctx.fillText(money(price), left + pw + 6, yy + 4); }
    for (const z of list) { ctx.fillStyle = z.major ? 'rgba(235,186,101,.10)' : 'rgba(97,185,240,.09)'; ctx.fillRect(left, y(z.high), pw, Math.max(2, y(z.low) - y(z.high))); ctx.strokeStyle = z.major ? '#c5a15d' : '#528fba'; ctx.globalAlpha = z.id === selected ? 1 : .45; ctx.setLineDash(z.major ? [] : [4, 4]); ctx.beginPath(); ctx.moveTo(left, y(z.price)); ctx.lineTo(left + pw, y(z.price)); ctx.stroke(); } ctx.globalAlpha = 1; ctx.setLineDash([]);
    // Downsample drawing only. Analysis always uses the full completed-candle set.
    const stride = Math.max(1, Math.ceil(rows.length / (pw / 3)));
    for (let i = 0; i < rows.length; i += stride) { const group = rows.slice(i, i + stride), c = {open: group[0].open, close: group.at(-1).close, high: Math.max(...group.map(r => r.high)), low: Math.min(...group.map(r => r.low))}, xx = x(i + (group.length - 1) / 2), bw = Math.max(1, pw / rows.length * group.length * .65); ctx.strokeStyle = ctx.fillStyle = c.close >= c.open ? '#5fc8a6' : '#db7b8c'; ctx.beginPath(); ctx.moveTo(xx, y(c.high)); ctx.lineTo(xx, y(c.low)); ctx.stroke(); ctx.fillRect(xx - bw / 2, Math.min(y(c.open), y(c.close)), bw, Math.max(1, Math.abs(y(c.close) - y(c.open)))); }
    ctx.strokeStyle = '#dce9e2'; ctx.setLineDash([2, 4]); ctx.beginPath(); ctx.moveTo(left, y(result.price)); ctx.lineTo(left + pw, y(result.price)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#a1b6ae'; ctx.fillText(new Date(rows[0].time).toLocaleDateString(), left, h - 8); ctx.textAlign = 'right'; ctx.fillText(new Date(rows.at(-1).time + step).toLocaleString(), left + pw, h - 8);
    $('chartCaption').textContent = snapshot.asset + ' / ' + (step === HOUR ? '1h' : '15m') + ' candles / ' + list.length + ' visible zones' + (chosen ? ' / Selected $' + money(chosen.price) : '') + (stride > 1 ? ' / Aggregated for display' : '');
    plot = {rows, left, pw};
  }
  $('chart').addEventListener('pointermove', event => { if (!plot) return; const rect = $('chart').getBoundingClientRect(), i = Math.max(0, Math.min(plot.rows.length - 1, Math.floor((event.clientX - rect.left - plot.left) / plot.pw * plot.rows.length))), c = plot.rows[i]; $('chartTip').hidden = false; $('chartTip').textContent = stamp(c.time) + ' / O ' + money(c.open) + ' H ' + money(c.high) + ' L ' + money(c.low) + ' C ' + money(c.close); });
  $('chart').addEventListener('pointerleave', () => { $('chartTip').hidden = true; });
  $('controls').addEventListener('submit', event => { event.preventDefault(); load(); });
  $('asset').addEventListener('change', () => { controller?.abort(); controller = null; busy = false; $('load').disabled = false; snapshot = result = null; lastLoad = 0; selected = null; for (const id of ['spot', 'atr', 'trend', 'updated']) $(id).textContent = '--'; $('scalp').value = $('asset').value === 'BTC-USD' ? 200 : 10; $('major').value = $('asset').value === 'BTC-USD' ? 500 : 25; $('quality').textContent = 'No source snapshot.'; render(); load(); });
  for (const id of ['history', 'horizon', 'scalp', 'major']) $(id).addEventListener('change', () => { if (snapshot && id === 'history' && Number($('history').value) > (snapshot.now - snapshot.hourly[0].time) / (24 * HOUR)) { status('History expanded. Refresh levels to fetch the additional candles.'); return; } calculate(); });
  $('chartWindow').addEventListener('change', () => { draw(); if (snapshot && Number($('chartWindow').value) > (snapshot.now - snapshot.hourly[0].time) / HOUR) status('Chart Window exceeds loaded history. Refresh levels to fetch the additional candles.'); });
  for (const button of document.querySelectorAll('[data-source], [data-type]')) button.addEventListener('click', () => { const on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', String(on)); if (button.dataset.type) { if (on) visible.add(button.dataset.type); else visible.delete(button.dataset.type); render(); } else calculate(); });
  $('auto').addEventListener('change', () => status($('auto').checked ? 'Auto refresh enabled / every 5 minutes while this tab is visible.' : 'Auto refresh off.'));
  function autoRefresh() { if ($('auto').checked && !document.hidden && Date.now() - lastLoad >= REFRESH) load(); }
  setInterval(autoRefresh, REFRESH); document.addEventListener('visibilitychange', () => { if (!document.hidden) autoRefresh(); });
  new ResizeObserver(draw).observe($('chart')); draw();
  document.addEventListener("DOMContentLoaded", load, { once: true });
})();
