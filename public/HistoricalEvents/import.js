/* Keep the CSV here in this tab so it cannot change the saved prices. -jedcx */
(() => {
  const $ = id => document.getElementById(id),
    minute = 60000;
  const box = document.createElement('details');
  box.className = 'research-disclosure';
  box.id = 'priceImport';
  box.innerHTML = `<summary>Study an exported price file</summary>
 <p>Compare your own one-minute prices with release times. Results stay in this tab and never enter the provider history or live models.</p>
 <p>CSV columns in order · <code>asset,timestamp,open,high,low,close,volume</code>. Use the selected asset code and UTC minute starts with Z, or Unix seconds or milliseconds.</p>
 <input type="file" id="priceFile" accept=".csv,text/csv" aria-label="Import minute prices">
 <button type="button" id="dropPriceFile">Clear file</button>
 <p role="status" id="importNote"></p>
 <div class="table-wrap"><table hidden id="importTable"><thead><tr><th>Imported</th><th>Study</th><th>Release UTC</th><th>Open</th><th>1m</th><th>5m</th><th>1h</th><th>4h</th><th>8h</th></tr></thead><tbody></tbody></table></div>`;
  $('dataStatus').before(box);
  let prices = [],
    asset = '',
    version = 0;
  function clear() {
    version++;
    prices = [];
    asset = '';
    $('priceFile').value = '';
    render();
  }
  function render() {
    const current = $('historicalAsset').value,
      study = $('historicalEventType').value,
      table = $('importTable');
    table.hidden = true;
    table.tBodies[0].replaceChildren();
    if (!prices.length) {
      $('importNote').textContent = 'Selected asset · ' + current;
      return;
    }
    if (asset !== current) {
      $('importNote').textContent = 'File loaded for ' + asset + '. Switch back to view it.';
      return;
    }
    const group = window.HISTORICAL_EVENT_RESEARCH.studies[study];
    const releases = [
      ...new Map(group.events.concat(group.upcomingEvents || []).map(r => [r.id, r])).values(),
    ].sort((a, b) => b.releaseUtc.localeCompare(a.releaseUtc));
    let n = 0;
    for (const event of releases) {
      const t = Date.parse(event.releaseUtc);
      if (t < prices[0].time || t > prices.at(-1).time) continue;
      const rows = prices.filter(r => r.time >= t && r.time < t + 480 * minute);
      if (rows[0]?.time !== t) continue;
      const changes = [1, 5, 60, 240, 480].map(m => {
        if (t + m * minute > prices.at(-1).time + minute) return '—';
        const v = window.HistoricalRefresh.sessionAggregate(rows, t, t + m * minute, asset);
        return v ? (100 * (v.close / rows[0].open - 1)).toFixed(3) + '%' : '—';
      });
      const tr = table.tBodies[0].insertRow();
      for (const text of [asset, study.toUpperCase(), event.releaseUtc, rows[0].open, ...changes])
        tr.insertCell().textContent = text;
      n++;
    }
    table.hidden = !n;
    $('importNote').textContent =
      'Imported · ' +
      prices.length.toLocaleString() +
      ' minutes · ' +
      n +
      ' matched releases · gaps shown as —. All years and subtypes for this study.';
  }
  $('priceFile').onchange = async () => {
    const f = $('priceFile').files[0];
    if (!f) return;
    const generation = ++version;
    prices = [];
    render();
    try {
      if (f.size > 25000000) throw Error('Choose a file up to 25 MB.');
      const lines = (await f.text()).trim().split(/\r?\n/);
      if (generation !== version) return;
      const cells = s => s.split(',').map(x => x.trim().replace(/^"|"$/g, ''));
      if (cells(lines.shift()).join(',').toLowerCase() !== 'asset,timestamp,open,high,low,close,volume')
        throw Error('Check the header and column order.');
      const map = new Map(),
        symbol = $('historicalAsset').value;
      lines.forEach((line, i) => {
        if (!line.trim()) return;
        const fields = cells(line),
          [code, stamp] = fields;
        const time = /^\d{10}$/.test(stamp)
          ? +stamp * 1000
          : /^\d{13}$/.test(stamp)
            ? +stamp
            : /Z$/.test(stamp)
              ? Date.parse(stamp)
              : NaN;
        const [open, high, low, close, volume] = fields.slice(2).map(Number);
        if (
          code !== symbol ||
          fields.length !== 7 ||
          fields.includes('') ||
          ![time, open, high, low, close, volume].every(Number.isFinite) ||
          time % minute !== 0 ||
          time + minute > Date.now() ||
          map.has(time) ||
          low <= 0 ||
          volume < 0 ||
          low > Math.min(open, close) ||
          high < Math.max(open, close)
        )
          throw Error(
            'Check asset, values or duplicate minute at row ' + (i + 2) + '. Expected ' + symbol + '.'
          );
        map.set(time, { open, high, low, close, volume, time, duration: minute });
      });
      if (!map.size) throw Error('Empty file.');
      asset = symbol;
      prices = [...map.values()].sort((a, b) => a.time - b.time);
      render();
    } catch (e) {
      clear();
      $('importNote').textContent = e.message;
    }
  };
  $('dropPriceFile').onclick = clear;
  for (const id of ['historicalEventType', 'historicalAsset']) $(id).addEventListener('change', render);
  render();
})();
