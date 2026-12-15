(function (global) {
  'use strict';
  var DAY = 86400000, MINUTE = 60000;
  var ASSETS = {
    BTC: { label: 'BTC-USD · Coinbase', short: 'BTC', source: 'Coinbase Exchange BTC-USD spot candles' },
    XAUUSD: { label: 'Gold · XAUUSD · Dukascopy', short: 'Gold', source: 'Dukascopy XAU-USD BID candles' },
    SPX500: { label: 'S&P 500 · US500 CFD · Dukascopy', short: 'S&P 500 CFD', source: 'Dukascopy USA500.IDX-USD BID CFD candles' },
    NASDAQ: { label: 'Nasdaq 100 · US100 CFD · Dukascopy', short: 'Nasdaq 100 CFD', source: 'Dukascopy USATECH.IDX-USD BID CFD candles' },
    WTI: { label: 'Oil · WTI CFD (not CL futures) · Dukascopy', short: 'WTI CFD', source: 'Dukascopy LIGHT.CMD-USD BID CFD candles' }
  };
  function dateKey(time) { return new Date(time).toISOString().slice(0, 10); }
  function nyMidnight(date) {
    var target = Date.parse(date + 'T00:00:00Z'), guess = target;
    var format = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    for (var i = 0; i < 3; i++) {
      var p = {};
      format.formatToParts(new Date(guess)).forEach(function (v) { p[v.type] = v.value; });
      guess += target - Date.parse(p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second + 'Z');
    }
    return guess;
  }
  function pct(a, b) { return a > 0 && Number.isFinite(b) ? (b / a - 1) * 100 : null; }
  function direction(value) { return !Number.isFinite(value) || Math.abs(value) < 0.05 ? 'flat' : value > 0 ? 'up' : 'down'; }
  function aggregate(rows, from, to, strict) {
    var chosen = rows.filter(function (r) { return r.time >= from && r.time + r.duration <= to; });
    if (!chosen.length) return null;
    if (strict && (chosen[0].time !== from || chosen[chosen.length - 1].time + chosen[chosen.length - 1].duration !== to || chosen.some(function (r, i) { return i && r.time !== chosen[i - 1].time + chosen[i - 1].duration; }))) return null;
    var open = chosen[0].open, close = chosen[chosen.length - 1].close;
    return { open: open, high: Math.max.apply(null, chosen.map(function (r) { return r.high; })), low: Math.min.apply(null, chosen.map(function (r) { return r.low; })), close: close, returnPct: pct(open, close), candles: chosen.length };
  }
  function sessionAggregate(rows, from, to, asset) {
    if (asset === 'BTC') return aggregate(rows, from, to, true);
    var chosen = rows.filter(function (r) { return r.time >= from && r.time + r.duration <= to; });
    if (!chosen.length) return null;
    var observed = new Set(chosen.map(function (r) { return r.time; })), closed = 0;
    var format = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    // Dukascopy's published daily breaks are 17:00-18:00 NY for metals/oil,
    // and 16:15-18:00 NY for these two index CFDs. Never fill their candles.
    for (var time = from; time < to; time += MINUTE) {
      if (observed.has(time)) continue;
      var p = {}; format.formatToParts(new Date(time)).forEach(function (v) { p[v.type] = v.value; });
      var clock = Number(p.hour) * 60 + Number(p.minute), close = ['SPX500', 'NASDAQ'].includes(asset) ? 975 : 1020;
      var shut = p.weekday === 'Sat' || (p.weekday === 'Sun' && clock < 1080) || (p.weekday === 'Fri' && clock >= close) || (clock >= close && clock < 1080);
      if (!shut) return null;
      closed++;
    }
    var result = aggregate(chosen, from, to, false);
    result.sessionClosedMinutes = closed;
    result.actualCloseUtc = new Date(chosen[chosen.length - 1].time + MINUTE).toISOString();
    return result;
  }
  function normalizeDukascopy(data, start, now) {
    if (!data || !Array.isArray(data.times) || data.times.length > 1440) throw new Error('Invalid provider candle response');
    if (!data.times.length) return [];
    var names = ['opens', 'highs', 'lows', 'closes', 'volumes'];
    if (names.some(function (key) { return !Array.isArray(data[key]) || data[key].length !== data.times.length || data[key].some(function (v) { return !Number.isFinite(v); }); }) || data.shift !== MINUTE || !(data.multiplier > 0) || !Number.isFinite(data.timestamp)) throw new Error('Invalid provider columns');
    var open = data.open, high = data.high, low = data.low, close = data.close, time = data.timestamp;
    if (![open, high, low, close].every(Number.isFinite)) throw new Error('Missing base candle');
    var result = [];
    data.times.forEach(function (delta, i) {
      if (!Number.isInteger(delta) || delta < 0 || (i && !delta)) throw new Error('Invalid provider timestamps');
      time += delta * data.shift;
      open += data.opens[i] * data.multiplier; high += data.highs[i] * data.multiplier;
      low += data.lows[i] * data.multiplier; close += data.closes[i] * data.multiplier;
      var r = { time: time, open: +open.toFixed(8), high: +high.toFixed(8), low: +low.toFixed(8), close: +close.toFixed(8), volume: data.volumes[i], duration: MINUTE };
      if (!(r.low > 0 && r.high >= Math.max(r.open, r.close) && r.low <= Math.min(r.open, r.close))) throw new Error('Invalid provider OHLC');
      // Do not forward-fill session closures or manufacture flat candles.
      if (time >= start && time < start + DAY && time + MINUTE <= now) result.push(r);
    });
    return result;
  }
  function makeEvent(source, rows, asset, now) {
    var release = Date.parse(source.releaseUtc), midnight = nyMidnight(source.date);
    var nextMidnight = nyMidnight(dateKey(Date.parse(source.date + 'T00:00:00Z') + DAY));
    var first5 = aggregate(rows, release, release + 5 * MINUTE, true);
    var first4 = sessionAggregate(rows, release, release + 240 * MINUTE, asset);
    var pre5 = aggregate(rows, release - 5 * MINUTE, release, true);
    if (!first5 || !first4 || !pre5) throw new Error('Release windows contain missing candles; result remains pending');
    var previous = null, previousDate = null;
    for (var d = 1; d <= 4 && !previous; d++) {
      previousDate = dateKey(Date.parse(source.date + 'T00:00:00Z') - d * DAY);
      previous = aggregate(rows, nyMidnight(previousDate), nyMidnight(dateKey(Date.parse(previousDate + 'T00:00:00Z') + DAY)), asset === 'BTC');
    }
    var context = aggregate(rows, release - 72 * 60 * MINUTE, release - 12 * 60 * MINUTE, false);
    var recent = aggregate(rows, release - 12 * 60 * MINUTE, release, false);
    var eventDay = aggregate(rows, midnight, Math.min(nextMidnight, Math.floor(now / MINUTE) * MINUTE), false);
    if (!previous || !context || !recent || !eventDay) throw new Error('Pre-event or event-day prices are unavailable');
    eventDay.complete = now >= nextMidnight + 20 * MINUTE && (asset !== 'BTC' || !!aggregate(rows, midnight, nextMidnight, true));
    eventDay.asOf = new Date(Math.min(now, nextMidnight)).toISOString();
    var event = { id: source.id, type: source.type, date: source.date, dateLabel: source.dateLabel || source.date, releaseUtc: source.releaseUtc, releaseTime: source.releaseTime || source.time, referenceMonth: source.referenceMonth || 'See official release', modelFamily: source.modelFamily || source.type, overlaps: source.overlaps || [], indicators: source.indicators || [], cpi: source.cpi || {}, projections: source.projections, previousNote: source.previousNote || 'Release actuals and pre-release consensus have not been archived for this event.', surpriseKey: source.surpriseKey || 'incomplete', surpriseLabel: source.surpriseLabel || 'Macro readings unavailable' };
    event.price = { release: first5.open, previousDay: previous, pre5m: pre5, first5m: first5, first4h: first4, eventDay: eventDay };
    event.phaseReturns = {};
    [['firstMinute', 1], ['firstFiveMinutes', 5], ['firstHour', 60], ['firstFourHours', 240], ['firstEightHours', 480]].forEach(function (entry) {
      var window = sessionAggregate(rows, release, release + entry[1] * MINUTE, asset);
      event.phaseReturns[entry[0]] = window ? pct(first5.open, window.close) : null;
    });
    event.marketContext = { context60hReturnPct: context.returnPct, preRelease12hReturnPct: recent.returnPct };
    event.checkpoints = { t24: { contextReturnPct: context.returnPct }, t1: {}, release: recent };
    var after = rows.filter(function (r) { return r.time >= release && r.time < release + 240 * MINUTE; });
    event.path = { mfe4hPct: pct(first5.open, first4.high), mae4hPct: pct(first5.open, first4.low), timeToHighMinutes: (after.find(function (r) { return r.high === first4.high; }).time - release) / MINUTE, timeToLowMinutes: (after.find(function (r) { return r.low === first4.low; }).time - release) / MINUTE, firstMinuteBodyPct: event.phaseReturns.firstMinute, firstImpulseReversedBy4h: direction(first5.returnPct) !== 'flat' && direction(first4.returnPct) !== 'flat' && direction(first5.returnPct) !== direction(first4.returnPct), priorHighRetested: first4.high >= previous.high && first4.low <= previous.high, priorLowRetested: first4.high >= previous.low && first4.low <= previous.low };
    var c = direction(context.returnPct), r = direction(recent.returnPct), post = direction(first4.returnPct);
    var qualifying = c !== 'flat' && r !== 'flat' && c !== r;
    var verdict = qualifying ? (post === c ? 'Continuation' : post === r ? 'Contradiction' : 'Near flat') : 'No countertrend setup';
    event.structure = { contextDirection: c + ' ' + context.returnPct.toFixed(2) + '%', preReleaseDirection: r + ' ' + recent.returnPct.toFixed(2) + '%', postReleaseDirection: post + ' ' + first4.returnPct.toFixed(2) + '%', fourHourVerdict: verdict, dayVerdict: 'Observed price range', targetResult: 'Prior-day high/low retests only; volume-profile references unavailable', qualifying: qualifying, continuation: qualifying && post === c, contradiction: qualifying && post === r, classification: 'Observed outcome' };
    event.conclusion = ASSETS[asset].short + ' returned ' + first4.returnPct.toFixed(3) + '% over the first four hours. Previous trading day: ' + previousDate + '. This is a downloaded outcome, not a forecast captured before release.';
    if (first4.sessionClosedMinutes) event.conclusion += ' The 4h window includes ' + first4.sessionClosedMinutes + ' scheduled closed minutes; its last traded price is as of ' + first4.actualCloseUtc + '.';
    event.predictionHistory = [{ stage: 't5', direction: null, label: 'NOT RECORDED', quality: 'RESEARCH ONLY', probability: null, sampleSize: 0, agreement: 0, trainedOn: 0 }, { stage: 't4', direction: post, label: 'OBSERVED', probability: null, sampleSize: 0, trainedOn: 0 }];
    event.eventQuality = 'RESEARCH ONLY'; event.modelVersion = 'observed-1';
    event.dataQuality = { score: 75, status: 'OBSERVED PRICES / MACRO COVERAGE VARIES', criticalWindowsComplete: true, diagnosticsComplete: false, sameClockBaselineDays: 0, expectedValues: event.indicators.filter(function (v) { return Number.isFinite(v.expected); }).length, actualValues: event.indicators.filter(function (v) { return Number.isFinite(v.actual); }).length, indicatorCount: event.indicators.length, eventDayComplete: eventDay.complete, intervalContinuity: 'First 5m requires contiguous completed candles. The 4h window allows only published daily/weekend session breaks; its return uses the last traded price. No candles are filled. Holiday closures remain unavailable' };
    event.provenance = { priceSource: ASSETS[asset].source, eventActualSource: source.provenance && source.provenance.eventActualSource || 'Official release; newly elapsed actuals not archived', consensusSource: source.provenance && source.provenance.consensusSource || 'Unavailable', consensusCapture: 'No new retrospective forecasts generated', modelVersion: 'observed-1' };
    event.asset = asset; event.refreshedAt = new Date(now).toISOString();
    return event;
  }
  function makeCache() {
    var memory = new Map(), dbPromise;
    function database() {
      if (!global.indexedDB) return Promise.resolve(null);
      if (!dbPromise) dbPromise = new Promise(function (resolve) {
        var req = global.indexedDB.open('historical-event-prices-v1', 1);
        req.onupgradeneeded = function () { req.result.createObjectStore('records'); };
        req.onsuccess = function () { resolve(req.result); }; req.onerror = function () { resolve(null); };
      });
      return dbPromise;
    }
    return {
      get: async function (key) {
        if (memory.has(key)) return memory.get(key);
        var db = await database(); if (!db) return null;
        return new Promise(function (resolve) { var req = db.transaction('records').objectStore('records').get(key); req.onsuccess = function () { resolve(req.result); }; req.onerror = function () { resolve(null); }; });
      },
      put: async function (key, value) {
        memory.set(key, value); while (memory.size > 40) memory.delete(memory.keys().next().value);
        var db = await database(); if (!db) return;
        return new Promise(function (resolve) { var tx = db.transaction('records', 'readwrite'); tx.objectStore('records').put(value, key); tx.oncomplete = tx.onerror = tx.onabort = function () { resolve(); }; });
      }
    };
  }
  function Service(base, options) {
    this.base = base; this.options = options || {}; this.cache = this.options.cache || makeCache(); this.pending = new Map(); this.dayPending = new Map();
    this.seedLoaded = new Set();
    this.datasets = { BTC: base };
  }
  Service.prototype.dataset = function (asset) {
    if (!ASSETS[asset]) throw new Error('Unknown study asset');
    if (!this.datasets[asset]) {
      var copy = JSON.parse(JSON.stringify(this.base)); copy.asset = asset; copy.venue = ASSETS[asset].source; copy.prospectiveLedger = [];
      Object.keys(copy.studies).forEach(function (key) { var s = copy.studies[key]; s.events = []; s.validation = null; s.expectancy = null; s.priceOnly = true; s.researchConclusion = 'Observed asset-specific price reactions; no calibrated forecast model for this asset.'; });
      copy.events = []; this.datasets[asset] = copy;
    }
    return this.datasets[asset];
  };
  Service.prototype.request = async function (url) {
    for (var attempt = 0; attempt < 3; attempt++) {
      var response = await (this.options.fetch || global.fetch)(url, { signal: AbortSignal.timeout(22000), cache: 'no-store' });
      if (String(url).indexOf('/api/historical-events/prices?') === 0 && (response.status === 404 || (response.ok && /text\/html/i.test(response.headers.get('Content-Type') || '')))) {
        throw new Error('Open start.bat in the extracted folder. The historical price API did not respond.');
      }
      if (response.ok) return response.json();
      if (response.status === 429) throw new Error('Provider rate limit; history will retry automatically later');
      if (![429, 502, 503, 504].includes(response.status) || attempt === 2) throw new Error('Price download failed (' + response.status + ')');
      await new Promise(function (resolve) { setTimeout(resolve, 1000 * (attempt + 1)); });
    }
  };
  Service.prototype.loadSeed = async function (asset) {
    if (this.options.seed === false || this.seedLoaded.has(asset)) return;
    this.seedLoaded.add(asset);
    try {
      var seed = await this.request('history-seed-' + asset + '.json');
      if (seed.asset !== asset || !seed.studies) throw new Error('Wrong seed asset');
      var dataset = this.dataset(asset);
      Object.keys(seed.studies).forEach(function (key) {
        if (!dataset.studies[key] || !Array.isArray(seed.studies[key])) return;
        var s = dataset.studies[key], rows = new Map(s.events.map(function (e) { return [e.id, e]; }));
        seed.studies[key].forEach(function (e) {
          if (e.asset !== asset || !e.price || !e.price.first4h || !Number.isFinite(e.price.first4h.returnPct)) return;
          var old = rows.get(e.id);
          if (!old || !old.price.eventDay.complete) rows.set(e.id, e);
        });
        s.events = Array.from(rows.values()).sort(function (a,b) { return a.releaseUtc.localeCompare(b.releaseUtc); });
        if (s.events.length) { s.sampleStart=s.events[0].date; s.sampleEnd=s.events[s.events.length-1].date; }
      });
    } catch (_) { /* A missing seed is recoverable through the price providers. */ }
  };
  Service.prototype.day = async function (asset, day, granularity, now) {
    if (asset !== 'BTC') granularity = 60;
    if (asset !== 'BTC' && new Date(day + 'T00:00:00Z').getUTCDay() === 6) return [];
    var key = 'day:' + asset + ':' + day + ':' + granularity, self = this;
    if (this.dayPending.has(key)) return this.dayPending.get(key);
    var work = (async function () {
      var saved = await self.cache.get(key), start = Date.parse(day + 'T00:00:00Z');
      if (!saved && asset !== 'BTC') saved = await self.cache.get('day:' + asset + ':' + day + ':300');
      if (saved && saved.until > now) return saved.rows;
      var rows = [];
      if (asset === 'BTC') {
        for (var from = start; from < Math.min(start + DAY, now); from += granularity * 300000) {
          var end = Math.min(from + granularity * 300000, start + DAY, Math.floor(now / (granularity * 1000)) * granularity * 1000);
          if (end <= from) break;
          var data = await self.request('/api/cb/products/BTC-USD/candles?granularity=' + granularity + '&start=' + new Date(from).toISOString() + '&end=' + new Date(end).toISOString());
          if (!Array.isArray(data)) throw new Error('Invalid Coinbase response');
          data.forEach(function (v) {
            if (!Array.isArray(v) || v.length < 6 || !v.every(Number.isFinite) || v[1] <= 0 || v[2] < Math.max(v[3], v[4]) || v[1] > Math.min(v[3], v[4])) throw new Error('Invalid Coinbase OHLC');
            var time = v[0] * 1000;
            if (time >= from && time < end && time + granularity * 1000 <= now) rows.push({ time: time, low: v[1], high: v[2], open: v[3], close: v[4], volume: v[5], duration: granularity * 1000 });
          });
        }
      } else {
        var payload = await self.request('/api/historical-events/prices?asset=' + encodeURIComponent(asset) + '&day=' + day);
        if (payload.asset !== asset || payload.day !== day) throw new Error('Mismatched asset response');
        rows = normalizeDukascopy(payload.candles, start, now);
      }
      rows = Array.from(new Map(rows.map(function (r) { return [r.time, r]; })).values()).sort(function (a, b) { return a.time - b.time; });
      await self.cache.put(key, { rows: rows, until: now + (rows.length && start + 2 * DAY < now ? 30 * DAY : 5 * MINUTE) });
      return rows;
    })();
    this.dayPending.set(key, work);
    try { return await work; } finally { this.dayPending.delete(key); }
  };
  Service.prototype.update = async function (asset, studyKey, onProgress) {
    var key = asset + ':' + studyKey, self = this;
    if (this.pending.has(key)) return this.pending.get(key);
    var work = (async function () {
      await self.loadSeed(asset);
      if (self.options.shared !== false && typeof window !== 'undefined') {
        try {
          var shared = await self.request('/api/historical-events/archive?asset=' + asset);
          self.archiveStatus = shared.status;
          self.health = shared.health;
          Object.keys(shared.calendar || {}).forEach(function (k) {
            if (!self.base.studies[k]) return;
            var observed = new Set(self.base.studies[k].events.map(function(e) {return e.id;}));
            self.base.studies[k].upcomingEvents = shared.calendar[k].filter(function(e) {return !observed.has(e.id);});
            Object.keys(self.datasets).forEach(function(a) {
              if(self.datasets[a].studies[k]) self.datasets[a].studies[k].upcomingEvents = self.base.studies[k].upcomingEvents;
            });
          });
          var current = self.dataset(asset);
          Object.keys(shared.studies || {}).forEach(function (k) {
            if (!current.studies[k]) return;
            var merged = new Map(current.studies[k].events.map(function (e) { return [e.id, e]; }));
            shared.studies[k].forEach(function (e) {
              var prior = merged.get(e.id);
              if (e.asset === asset && e.price && e.price.first4h && Number.isFinite(e.price.first4h.returnPct) && (!prior || !prior.price.eventDay.complete)) merged.set(e.id, e);
            });
            current.studies[k].events = Array.from(merged.values()).sort(function (a,b) { return a.releaseUtc.localeCompare(b.releaseUtc); });
          });
        } catch (_) { self.archiveStatus = 'Shared archive unavailable; using saved browser history'; }
      }
      if (self.options.onUpdate) self.options.onUpdate(asset, studyKey);
      var now = self.options.now ? self.options.now() : Date.now();
      var study = self.dataset(asset).studies[studyKey], original = self.base.studies[studyKey];
      var scheduled = Array.from(new Map(original.events.concat(original.upcomingEvents || []).map(function (e) { return [e.id, e]; })).values()).filter(function (e) { return Date.parse(e.releaseUtc) + 8 * 60 * MINUTE + 5 * MINUTE <= now; }).sort(function (a, b) { return b.releaseUtc.localeCompare(a.releaseUtc); });
      if (typeof shared !== 'undefined' && shared.managed) return {asset:asset, study:studyKey, changed:0, failures:[], pending:scheduled.filter(function (s) {return !study.events.some(function (e) {return e.id===s.id && e.price.eventDay.complete;});}).length};
      var failures = [], changed = 0, attempts = 0;
      for (var i = 0; i < scheduled.length; i++) {
        if (self.options.isActive && !self.options.isActive(asset)) break;
        var source = scheduled[i], existing = study.events.find(function (e) { return e.id === source.id; });
        if (existing && existing.price.eventDay.complete) continue;
        if (onProgress) onProgress({ asset: asset, study: studyKey, date: source.date, index: i + 1, total: scheduled.length });
        try {
          var recordKey = 'event-v2:' + asset + ':' + source.id, record = await self.cache.get(recordKey);
          if (!record) record = await self.cache.get('event-v1:' + asset + ':' + source.id);
          if (!existing && record && record.asset === asset && record.price && Number.isFinite(record.price.first4h.returnPct)) {
            study.events.push(record);
            study.events.sort(function (a,b) { return a.releaseUtc.localeCompare(b.releaseUtc); });
            study.sampleStart = study.events[0].date; study.sampleEnd = study.events[study.events.length-1].date;
            if (self.options.onUpdate) self.options.onUpdate(asset, studyKey);
          }
          if (!record || !record.price.eventDay.complete) {
            var retryKey = 'retry-v1:' + asset + ':' + source.id;
            var retry = await self.cache.get(retryKey);
            if (retry && retry.until > now && !self.options.skipUnavailable) continue;
            if (attempts >= (self.options.maxEvents || 2) && !self.options.skipUnavailable) continue;
            attempts++;
            var release = Date.parse(source.releaseUtc), rows = [];
            var startDay = Date.parse(source.date + 'T00:00:00Z');
            var lastDay = Math.floor(Math.min(nyMidnight(dateKey(startDay + DAY)), now) / DAY) * DAY;
            for (var day = startDay - 4 * DAY; day <= lastDay; day += DAY) {
              if (self.options.isActive && !self.options.isActive(asset)) throw new Error('Asset selection changed');
              var granularity = day >= Math.floor((release - 5 * MINUTE) / DAY) * DAY ? 60 : 300;
              rows = rows.concat(await self.day(asset, dateKey(day), granularity, now));
            }
            record = makeEvent(source, rows, asset, now);
            // Existing forecasts are immutable; only complete the missing day range.
            if (existing && asset === 'BTC') record = Object.assign({}, existing, { asset: asset, price: Object.assign({}, existing.price, { eventDay: record.price.eventDay }), dataQuality: Object.assign({}, existing.dataQuality, { eventDayComplete: record.price.eventDay.complete }), refreshedAt: record.refreshedAt });
            await self.cache.put(recordKey, record);
          }
          study.events = study.events.filter(function (e) { return e.id !== source.id; }).concat(record).sort(function (a, b) { return a.releaseUtc.localeCompare(b.releaseUtc); });
          study.sampleStart = study.events[0].date; study.sampleEnd = study.events[study.events.length - 1].date;
          study.updatedAt = new Date(now).toISOString(); changed++;
          if (self.options.onUpdate) self.options.onUpdate(asset, studyKey);
        } catch (error) {
          if (error.message === 'Asset selection changed') break;
          failures.push({ date: source.date, message: error.message });
          await self.cache.put('retry-v1:' + asset + ':' + source.id, { until: now + (/missing candles|prices are unavailable/.test(error.message) ? DAY : 5 * MINUTE), message: error.message });
          if (/rate limit/.test(error.message) && !self.options.skipUnavailable) break;
          if (failures.length >= 3 && !self.options.skipUnavailable && !/missing candles|prices are unavailable/.test(error.message)) break;
        }
      }
      return { asset: asset, study: studyKey, changed: changed, failures: failures, pending: scheduled.filter(function (s) { return !study.events.some(function (e) { return e.id === s.id && e.price.eventDay.complete; }); }).length };
    })();
    this.pending.set(key, work);
    try { return await work; } finally { this.pending.delete(key); }
  };
  global.HistoricalRefresh = { ASSETS: ASSETS, Service: Service, normalizeDukascopy: normalizeDukascopy, makeEvent: makeEvent, aggregate: aggregate, sessionAggregate: sessionAggregate, nyMidnight: nyMidnight };
  if (typeof module !== 'undefined') module.exports = global.HistoricalRefresh;
})(typeof window !== 'undefined' ? window : globalThis);
