// Run this by hand to add BTC prices. Leave gaps when Coinbase has no trades. -jedcx
const { coinbase } = require('./lib/market');
const fs = require('node:fs'),
  path = require('node:path');
const folder = path.join(__dirname, 'public/data/masterizing/BTC-USD/1m');
const manifest = JSON.parse(fs.readFileSync(path.join(folder, 'manifest.json')));
const minute = 60000,
  end = Math.floor(Date.now() / minute) * minute;
const iso = t => new Date(t).toISOString();


// Finish writing the new month before replacing the old file. -jedcx
function replace(name, data) {
  const file = path.join(folder, name);
  fs.writeFileSync(file + '.new', JSON.stringify(data));
  fs.renameSync(file + '.new', file);
}

async function update() {
  const repair = process.argv.includes('--check-gaps');
  let t = repair ? manifest.months[0].firstOpenTime : manifest.months.at(-1).lastOpenTime + minute;
  let received = 0,
    missing = 0;
  while (t < end) {
    const month = iso(t).slice(0, 7),
      d = new Date(t),
      stop = Math.min(end, Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
    const name = 'months/' + month + '.json',
      entry = manifest.months.find(m => m.month === month);
    const data = entry ? JSON.parse(fs.readFileSync(path.join(folder, name))) : [];
    const map = new Map(data.map(r => [r[0], r]));
    let added = 0;
    while (t < stop) {
      if (map.has(t)) {
        t += minute;
        continue;
      }
      const from = t;
      while (t < stop && !map.has(t) && t - from < 300 * minute) t += minute;
      const rows = await coinbase(
        '/products/BTC-USD/candles',
        new URLSearchParams({ granularity: 60, start: from / 1000, end: t / 1000 })
      );
      for (const [sec, low, high, open, close, volume] of rows) {
        const time = sec * 1000;
        if (
          time < from ||
          time >= t ||
          time % minute ||
          map.has(time) ||
          low > Math.min(open, close) ||
          high < Math.max(open, close) ||
          volume <= 0
        )
          continue;
        map.set(time, [time, open, high, low, close, volume]);
        added++;
      }
      for (let i = from; i < t; i += minute) if (!map.has(i)) missing++;
      console.log(iso(from), iso(t), added, 'added this month,', missing, 'still missing overall');
    }
    if (!added) continue;
    const all = [...map.values()].sort((a, b) => a[0] - b[0]);
    replace(name, all);
    const result = { month, candles: all.length, firstOpenTime: all[0][0], lastOpenTime: all.at(-1)[0] };
    if (entry) Object.assign(entry, result);
    else manifest.months.push(result);
    manifest.lastDay = iso(manifest.months.at(-1).lastOpenTime).slice(0, 10);
    manifest.generatedAt = new Date().toISOString();
    replace('manifest.json', manifest);
    received += added;
  }
  console.log('New Coinbase bars', received, 'unavailable minutes in checked ranges', missing);
}
update().catch(e => {
  console.error('Stopped. Completed months were saved. Retry later.', e.message);
  process.exitCode = 1;
});
