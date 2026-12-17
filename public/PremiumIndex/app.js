(function () {
  "use strict";

  var storageKey = "coinbase-premium-index-settings";
  var coinbaseProduct = "BTC-USD";
  var mexcSymbol = "BTC_USDT";
  var windowProfiles = {
    "6": { label: "6h", hours: 6, coinbaseGranularity: 300, mexcInterval: "Min5", candleLabel: "5m candles" },
    "12": { label: "12h", hours: 12, coinbaseGranularity: 300, mexcInterval: "Min5", candleLabel: "5m candles" },
    "24": { label: "24h", hours: 24, coinbaseGranularity: 300, mexcInterval: "Min5", candleLabel: "5m candles" },
    "48": { label: "48h", hours: 48, coinbaseGranularity: 300, mexcInterval: "Min5", candleLabel: "5m candles" },
    "168": { label: "1w", hours: 168, coinbaseGranularity: 3600, mexcInterval: "Min60", candleLabel: "1h candles" },
    "336": { label: "2w", hours: 336, coinbaseGranularity: 3600, mexcInterval: "Min60", candleLabel: "1h candles" },
    "720": { label: "1m", hours: 720, coinbaseGranularity: 3600, mexcInterval: "Min60", candleLabel: "1h candles" },
    "2160": { label: "3m", hours: 2160, coinbaseGranularity: 86400, mexcInterval: "Day1", candleLabel: "1d candles" },
    "4320": { label: "6m", hours: 4320, coinbaseGranularity: 86400, mexcInterval: "Day1", candleLabel: "1d candles" },
    "8760": { label: "1y", hours: 8760, coinbaseGranularity: 86400, mexcInterval: "Day1", candleLabel: "1d candles" }
  };
  var refreshTimer = null;
  var isLoading = false;
  var lastAnalysis = null;

  var elements = {
    autoRefresh: document.getElementById("autoRefresh"),
    averagePremium: document.getElementById("averagePremium"),
    chart: document.getElementById("premiumChart"),
    chartBadge: document.getElementById("chartBadge"),
    chartWindow: document.getElementById("chartWindow"),
    coinbasePrice: document.getElementById("coinbasePrice"),
    discountShare: document.getElementById("discountShare"),
    fetchButton: document.getElementById("fetchButton"),
    mexcPrice: document.getElementById("mexcPrice"),
    premiumBps: document.getElementById("premiumBps"),
    premiumCard: document.querySelector(".premium-card"),
    premiumRead: document.getElementById("premiumRead"),
    premiumRows: document.getElementById("premiumRows"),
    premiumState: document.getElementById("premiumState"),
    premiumValue: document.getElementById("premiumValue"),
    recordCount: document.getElementById("recordCount"),
    refreshSeconds: document.getElementById("refreshSeconds"),
    statusPill: document.getElementById("statusPill")
  };

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function number(value, fallback) {
    var parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : fallback;
  }

  function setStatus(text) {
    elements.statusPill.textContent = text;
  }

  function formatMoney(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    }).format(value);
  }

  function formatSignedMoney(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return (value >= 0 ? "+" : "-") + formatMoney(Math.abs(value), 2);
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return value.toFixed(1) + "%";
  }

  function formatBps(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return (value >= 0 ? "+" : "") + value.toFixed(2) + " bps";
  }

  function formatTime(ms) {
    if (!Number.isFinite(ms)) {
      return "--";
    }

    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(new Date(ms));
  }

  function normalizeRefreshSeconds(value) {
    var allowed = ["60", "120", "300"];
    var text = String(value || "60");

    return allowed.indexOf(text) === -1 ? "60" : text;
  }

  function saveSettings() {
    localStorage.setItem(storageKey, JSON.stringify({
      chartWindow: elements.chartWindow.value,
      refreshSeconds: elements.refreshSeconds.value,
      autoRefresh: elements.autoRefresh.checked
    }));
  }

  function loadSettings() {
    try {
      var payload = JSON.parse(localStorage.getItem(storageKey) || "null");

      if (!payload) {
        return;
      }

      if (windowProfiles[String(payload.chartWindow)]) {
        elements.chartWindow.value = String(payload.chartWindow);
      }
      elements.refreshSeconds.value = normalizeRefreshSeconds(payload.refreshSeconds);
      elements.autoRefresh.checked = Boolean(payload.autoRefresh);
    } catch (_error) {
      localStorage.removeItem(storageKey);
    }
  }

  function mexcBase() {
    if (window.location.protocol === "file:") {
      return "http://127.0.0.1:8787/api/mexc";
    }

    return "/api/mexc";
  }

  function isFileOpen() {
    return window.location.protocol === "file:";
  }

  function localProxyMessage() {
    return "Open start.bat in the extracted folder and use the address shown in the console.";
  }

  async function fetchJson(url, label) {
    var response = await fetch(url, {
      headers: {
        accept: "application/json"
      }
    });
    var text = await response.text();
    var payload;

    try {
      payload = JSON.parse(text);
    } catch (_error) {
      throw new Error(label + " returned invalid JSON");
    }

    if (!response.ok) {
      throw new Error(payload.error || label + " returned " + response.status);
    }

    return payload;
  }

  function coinbaseTickerUrl() {
    return "/api/cb/products/" + coinbaseProduct + "/ticker";
  }

  function getWindowProfile() {
    return windowProfiles[elements.chartWindow.value] || windowProfiles["24"];
  }

  function updateChartBadge(profile) {
    var activeProfile = profile || getWindowProfile();

    elements.chartBadge.textContent = activeProfile.label + " | " + activeProfile.candleLabel;
  }

  function coinbaseCandlesUrl(startMs, endMs, granularity) {
    var url = new URL(location.origin + "/api/cb/products/" + coinbaseProduct + "/candles");

    url.searchParams.set("granularity", String(granularity));
    url.searchParams.set("start", new Date(startMs).toISOString());
    url.searchParams.set("end", new Date(endMs).toISOString());

    return url.toString();
  }

  function mexcTickerUrl() {
    var url = new URL(mexcBase() + "/ticker", window.location.href);

    url.searchParams.set("symbol", mexcSymbol);
    return url.toString();
  }

  function mexcKlineUrl(startMs, endMs, interval) {
    var url = new URL(mexcBase() + "/kline", window.location.href);

    url.searchParams.set("symbol", mexcSymbol);
    url.searchParams.set("interval", interval);
    url.searchParams.set("start", String(Math.floor(startMs / 1000)));
    url.searchParams.set("end", String(Math.floor(endMs / 1000)));
    return url.toString();
  }

  function normalizeCoinbaseCandles(candles) {
    return (Array.isArray(candles) ? candles : [])
      .map(function (candle) {
        return {
          time: Number(candle[0]) * 1000,
          low: Number(candle[1]),
          high: Number(candle[2]),
          open: Number(candle[3]),
          close: Number(candle[4]),
          volume: Number(candle[5])
        };
      })
      .filter(function (candle) {
        return Number.isFinite(candle.time) && Number.isFinite(candle.close);
      })
      .sort(function (left, right) {
        return left.time - right.time;
      });
  }

  function normalizeMexcKlines(payload) {
    var data = payload && payload.data ? payload.data : {};
    var times = data.time || [];
    var closes = data.close || [];

    return times
      .map(function (time, index) {
        return {
          time: Number(time) * 1000,
          close: Number(closes[index])
        };
      })
      .filter(function (candle) {
        return Number.isFinite(candle.time) && Number.isFinite(candle.close);
      })
      .sort(function (left, right) {
        return left.time - right.time;
      });
  }

  async function fetchCoinbaseHistory(startMs, endMs, granularity) {
    var maxChunkMs = granularity * 300 * 1000;
    var chunks = [];
    var cursor = startMs;
    var seen = {};

    while (cursor < endMs) {
      var next = Math.min(cursor + maxChunkMs, endMs);
      chunks.push([cursor, next]);
      cursor = next;
    }

    var responses = await Promise.all(chunks.map(function (chunk) {
      return fetchJson(coinbaseCandlesUrl(chunk[0], chunk[1], granularity), "Coinbase candles");
    }));

    return normalizeCoinbaseCandles([].concat.apply([], responses)).filter(function (candle) {
      if (seen[candle.time]) {
        return false;
      }
      seen[candle.time] = true;
      return true;
    });
  }

  async function fetchMexcHistory(startMs, endMs, interval) {
    var payload = await fetchJson(mexcKlineUrl(startMs, endMs, interval), "MEXC Futures candles");

    if (!payload || payload.success === false) {
      throw new Error("MEXC Futures candles returned an error");
    }

    return normalizeMexcKlines(payload);
  }

  async function fetchLiveData(profile) {
    var endMs = Date.now();
    var startMs = endMs - profile.hours * 60 * 60 * 1000;
    const url = new URL(mexcKlineUrl(startMs, endMs, profile.mexcInterval));
    url.pathname = '/api/premium';
    url.searchParams.set('venue', document.getElementById('venue').value);
    const [market, spot] = await Promise.all([fetchJson(url, 'Futures'), fetchCoinbaseHistory(startMs, endMs, profile.coinbaseGranularity)]);
    const ticker=await fetchJson(coinbaseTickerUrl(),'Coinbase ticker');
    if (!(Number(ticker.price)>0) || Math.abs(Date.now()-Date.parse(ticker.time))>300000) throw Error('Coinbase price is unavailable or stale.');
    const aligned = new Set(spot.map(x=>x.time));
    const futures=market.rows.map(([time,close])=>({time:time*1000,close})).filter(r=>aligned.has(r.time));
    if (!futures.length) throw Error('No matching timestamps. Select another chart window.');
    return {profile,coinbaseTicker:ticker,mexcTicker:{data:{lastPrice:market.price}},coinbaseCandles:spot,mexcCandles:futures,venue:market.venue};
  }
  var currentVenue='Futures';
  function classifyPremium(premium) {
    if (premium >= 80) {
      return { label: "Strong Coinbase premium", tone: "positive" };
    }
    if (premium >= 20) {
      return { label: "Coinbase premium", tone: "positive" };
    }
    if (premium <= -80) {
      return { label: "Strong Coinbase discount", tone: "negative" };
    }
    if (premium <= -20) {
      return { label: "Coinbase discount", tone: "negative" };
    }

    return { label: "Neutral spread", tone: "neutral" };
  }

  function analyzePremium(data) {
    var futuresByTime = data.mexcCandles.reduce(function (memo, candle) {
      memo[candle.time] = candle;
      return memo;
    }, {});
    var records = data.coinbaseCandles
      .map(function (spot) {
        var futures = futuresByTime[spot.time];
        var premium = futures ? spot.close - futures.close : NaN;
        var bps = futures && futures.close ? (premium / futures.close) * 10000 : NaN;
        var state = classifyPremium(premium);

        return futures && Number.isFinite(premium)
          ? {
              time: spot.time,
              coinbase: spot.close,
              mexc: futures.close,
              premium: premium,
              bps: bps,
              state: state
            }
          : null;
      })
      .filter(Boolean);
    var liveCoinbase = Number(data.coinbaseTicker.price);
    var mexcTickerData = data.mexcTicker && data.mexcTicker.data ? data.mexcTicker.data : {};
    var liveMexc = Number(mexcTickerData.lastPrice);
    var livePremium = liveCoinbase - liveMexc;
    var liveBps = liveMexc ? (livePremium / liveMexc) * 10000 : NaN;
    var liveState = classifyPremium(livePremium);
    var premiums = records.map(function (record) {
      return record.premium;
    });
    var avgPremium = premiums.length
      ? premiums.reduce(function (sum, value) { return sum + value; }, 0) / premiums.length
      : NaN;
    var minPremium = premiums.length ? Math.min.apply(null, premiums) : NaN;
    var maxPremium = premiums.length ? Math.max.apply(null, premiums) : NaN;
    var discountShare = records.length
      ? (records.filter(function (record) { return record.premium < 0; }).length / records.length) * 100
      : NaN;
    var flipCount = 0;
    var lastFlip = null;
    var lastSign = 0;
    var discountStreak = 0;

    records.forEach(function (record) {
      var sign = record.premium > 0 ? 1 : record.premium < 0 ? -1 : 0;

      if (sign && lastSign && sign !== lastSign) {
        flipCount += 1;
        lastFlip = record;
      }
      if (sign) {
        lastSign = sign;
      }
    });

    for (var index = records.length - 1; index >= 0; index -= 1) {
      if (records[index].premium >= 0) {
        break;
      }
      discountStreak += 1;
    }

    return {
      liveCoinbase: liveCoinbase,
      liveMexc: liveMexc,
      livePremium: livePremium,
      liveBps: liveBps,
      liveState: liveState,
      records: records,
      avgPremium: avgPremium,
      minPremium: minPremium,
      maxPremium: maxPremium,
      discountShare: discountShare,
      flipCount: flipCount,
      lastFlip: lastFlip,
      discountStreakMinutes: discountStreak * (data.profile.coinbaseGranularity / 60)
    };
  }

  function pathFrom(points, x, y) {
    return points
      .map(function (point, index) {
        return (index === 0 ? "M" : "L") + x(point) + " " + y(point);
      })
      .join(" ");
  }

  function renderChart(analysis) {
    var records = analysis.records;
    var width = 1120;
    var height = 520;
    var margin = { top: 30, right: 86, bottom: 44, left: 70 };
    var premiumTop = 358;
    var priceBottom = 315;
    var chartWidth = width - margin.left - margin.right;
    var priceValues;
    var premiumAbs;
    var minPrice;
    var maxPrice;
    var maxPremium;
    var x;
    var yPrice;
    var yPremium;
    var coinbasePath;
    var mexcPath;
    var premiumPath;
    var bars;
    var timeLabels;

    if (records.length < 2) {
      elements.chart.innerHTML = '<div class="empty-state">Not enough aligned spot/perpetual candles to chart.</div>';
      return;
    }

    priceValues = records.reduce(function (memo, record) {
      memo.push(record.coinbase, record.mexc);
      return memo;
    }, []);
    premiumAbs = records.map(function (record) {
      return Math.abs(record.premium);
    });
    minPrice = Math.min.apply(null, priceValues);
    maxPrice = Math.max.apply(null, priceValues);
    maxPremium = Math.max(20, Math.max.apply(null, premiumAbs));

    if (minPrice === maxPrice) {
      minPrice -= 1;
      maxPrice += 1;
    }

    x = function (record) {
      var first = records[0].time;
      var last = records[records.length - 1].time;
      var ratio = last === first ? 0 : (record.time - first) / (last - first);

      return (margin.left + ratio * chartWidth).toFixed(2);
    };
    yPrice = function (value) {
      var ratio = (value - minPrice) / (maxPrice - minPrice);

      return (priceBottom - ratio * (priceBottom - margin.top)).toFixed(2);
    };
    yPremium = function (value) {
      var zero = premiumTop + 78;
      var span = 70;

      return (zero - (value / maxPremium) * span).toFixed(2);
    };

    coinbasePath = pathFrom(records, x, function (record) {
      return yPrice(record.coinbase);
    });
    mexcPath = pathFrom(records, x, function (record) {
      return yPrice(record.mexc);
    });
    premiumPath = pathFrom(records, x, function (record) {
      return yPremium(record.premium);
    });
    bars = records
      .filter(function (_record, index) {
        return index % Math.max(1, Math.floor(records.length / 180)) === 0;
      })
      .map(function (record) {
        var zero = Number(yPremium(0));
        var py = Number(yPremium(record.premium));
        var barHeight = Math.max(1, Math.abs(zero - py));
        var y = record.premium >= 0 ? py : zero;
        var tone = record.premium >= 0 ? "positive" : "negative";

        return '<rect class="premium-bar ' + tone + '" x="' + x(record) + '" y="' + y.toFixed(2) + '" width="3" height="' + barHeight.toFixed(2) + '" rx="1"></rect>';
      })
      .join("");
    timeLabels = records
      .filter(function (_record, index) {
        return index === 0 || index === records.length - 1 || index % Math.max(1, Math.round(records.length / 4)) === 0;
      })
      .map(function (record) {
        return '<text class="premium-axis" x="' + x(record) + '" y="' + (height - 12) + '" text-anchor="middle">' + formatTime(record.time) + "</text>";
      })
      .join("");

    elements.chart.innerHTML = [
      '<svg viewBox="0 0 ' + width + " " + height + '" aria-label="Coinbase premium index chart">',
      '<line class="premium-grid" x1="' + margin.left + '" x2="' + (width - margin.right) + '" y1="' + margin.top + '" y2="' + margin.top + '"></line>',
      '<line class="premium-grid" x1="' + margin.left + '" x2="' + (width - margin.right) + '" y1="' + priceBottom + '" y2="' + priceBottom + '"></line>',
      '<line class="premium-grid" x1="' + margin.left + '" x2="' + (width - margin.right) + '" y1="' + premiumTop + '" y2="' + premiumTop + '"></line>',
      '<line class="premium-zero" x1="' + margin.left + '" x2="' + (width - margin.right) + '" y1="' + yPremium(0) + '" y2="' + yPremium(0) + '"></line>',
      '<text class="premium-axis" x="' + margin.left + '" y="22">BTC price</text>',
      '<text class="premium-axis" x="' + margin.left + '" y="' + (premiumTop - 10) + '">Premium index</text>',
      '<text class="premium-axis" x="' + (width - margin.right + 8) + '" y="' + yPrice(maxPrice) + '">' + formatMoney(maxPrice, 0) + "</text>",
      '<text class="premium-axis" x="' + (width - margin.right + 8) + '" y="' + yPrice(minPrice) + '">' + formatMoney(minPrice, 0) + "</text>",
      '<text class="premium-axis" x="' + (width - margin.right + 8) + '" y="' + yPremium(maxPremium) + '">+' + formatMoney(maxPremium, 0) + "</text>",
      '<text class="premium-axis" x="' + (width - margin.right + 8) + '" y="' + yPremium(-maxPremium) + '">-' + formatMoney(maxPremium, 0) + "</text>",
      '<path class="coinbase-line" d="' + coinbasePath + '"></path>',
      '<path class="mexc-line" d="' + mexcPath + '"></path>',
      bars,
      '<path class="premium-line ' + analysis.liveState.tone + '" d="' + premiumPath + '"></path>',
      timeLabels,
      "</svg>",
      '<div class="legend-row">',
      '<span><i class="legend-dot legend-coinbase"></i>Coinbase BTC-USD</span>',
      '<span><i class="legend-dot legend-mexc"></i>' + currentVenue + ' BTC-USDT perpetual</span>',
      '<span><i class="legend-dot legend-premium"></i>Premium index</span>',
      "</div>"
    ].join("");
  }

  function readItem(label, value, tone) {
    var item = document.createElement("div");
    var labelNode = document.createElement("span");
    var valueNode = document.createElement("strong");

    item.className = "read-item " + (tone || "neutral");
    labelNode.textContent = label;
    valueNode.textContent = value;
    item.appendChild(labelNode);
    item.appendChild(valueNode);
    return item;
  }

  function renderRead(analysis) {
    elements.premiumRead.textContent = "";
    elements.premiumRead.appendChild(readItem("Current read", analysis.liveState.label, analysis.liveState.tone));
    elements.premiumRead.appendChild(readItem("Session range", formatSignedMoney(analysis.minPremium) + " to " + formatSignedMoney(analysis.maxPremium), "neutral"));
    elements.premiumRead.appendChild(readItem("Premium flips", String(analysis.flipCount), analysis.flipCount >= 3 ? "neutral" : analysis.liveState.tone));
    elements.premiumRead.appendChild(readItem("Last flip", analysis.lastFlip ? formatTime(analysis.lastFlip.time) + " | " + formatSignedMoney(analysis.lastFlip.premium) : "None in window", "neutral"));
    elements.premiumRead.appendChild(readItem("Coinbase discount streak", analysis.discountStreakMinutes ? analysis.discountStreakMinutes + " min" : "None", analysis.discountStreakMinutes ? "negative" : "neutral"));
  }

  function renderTable(analysis) {
    var latest = analysis.records.slice(-24).reverse();

    elements.recordCount.textContent = latest.length + " rows";
    elements.premiumRows.textContent = "";

    latest.forEach(function (record) {
      var row = document.createElement("tr");
      var cells = [
        formatTime(record.time),
        formatMoney(record.coinbase, 2),
        formatMoney(record.mexc, 2),
        formatSignedMoney(record.premium),
        formatBps(record.bps),
        record.state.label
      ];

      cells.forEach(function (cell, index) {
        var td = document.createElement("td");

        if (index === 3 || index === 4) {
          td.className = record.premium >= 0 ? "positive" : "negative";
        }
        if (index === 5) {
          var pill = document.createElement("span");
          pill.className = "state-pill " + record.state.tone;
          pill.textContent = cell;
          td.appendChild(pill);
        } else {
          td.textContent = cell;
        }

        row.appendChild(td);
      });

      elements.premiumRows.appendChild(row);
    });
  }

  function renderMetrics(analysis) {
    elements.coinbasePrice.textContent = formatMoney(analysis.liveCoinbase, 2);
    elements.mexcPrice.textContent = formatMoney(analysis.liveMexc, 2);
    elements.premiumValue.textContent = formatSignedMoney(analysis.livePremium);
    elements.premiumBps.textContent = formatBps(analysis.liveBps);
    elements.premiumState.textContent = analysis.liveState.label;
    elements.averagePremium.textContent = formatSignedMoney(analysis.avgPremium);
    elements.discountShare.textContent = formatPercent(analysis.discountShare);
    elements.premiumCard.classList.remove("positive", "negative", "neutral");
    elements.premiumCard.classList.add(analysis.liveState.tone);
  }

  function render(analysis) {
    renderMetrics(analysis);
    renderChart(analysis);
    renderRead(analysis);
    renderTable(analysis);
    updateChartBadge(analysis.profile);
  }

  async function loadPremiumIndex() {
    if (isLoading) {
      return;
    }

    var venue = document.getElementById('venue');
    var chosenVenue = venue.value;
    var profile = getWindowProfile();
    function selectionChanged() { return chosenVenue !== venue.value || profile !== getWindowProfile(); }
    isLoading = true;
    elements.fetchButton.disabled = true;
    setStatus("Fetching premium data...");

    try {
      var data = await fetchLiveData(profile);
      if (selectionChanged()) return;
      currentVenue=data.venue;
      document.getElementById('venueName').textContent='Coinbase + '+currentVenue;
      document.getElementById('futName').textContent=currentVenue+' futures';
      document.getElementById('futClose').textContent=currentVenue+' close';
      lastAnalysis = analyzePremium(data);
      render(lastAnalysis);
      setStatus("Live premium · "+currentVenue+(currentVenue==='BloFin'&&document.getElementById('venue').value==='auto'?' (MEXC unavailable)':''));
    } catch (error) {
      if (selectionChanged()) return;
      var message = error && error.message ? error.message : "Could not load premium data";

      if (isFileOpen() && /failed to fetch/i.test(message)) {
        message = localProxyMessage();
      }

      setStatus((lastAnalysis?"Previous scan retained · ":"")+message);
      if (!lastAnalysis) {
        elements.chart.replaceChildren();
        var notice=document.createElement('div');notice.className='empty-state';notice.textContent=message;elements.chart.appendChild(notice);
      } else {
        setStatus('Refresh failed; showing previous snapshot. '+message);
      }
    } finally {
      isLoading = false;
      elements.fetchButton.disabled = false;
      if (selectionChanged()) loadPremiumIndex();
    }
  }

  function scheduleAutoRefresh() {
    if (refreshTimer) {
      window.clearInterval(refreshTimer);
      refreshTimer = null;
    }

    updateChartBadge();
    saveSettings();

    if (!elements.autoRefresh.checked) {
      return;
    }

    refreshTimer = window.setInterval(loadPremiumIndex, number(elements.refreshSeconds.value, 60) * 1000);
  }

  elements.fetchButton.addEventListener("click", loadPremiumIndex);
  [elements.chartWindow, elements.refreshSeconds, elements.autoRefresh].forEach(function (element) {
    element.addEventListener("change", scheduleAutoRefresh);
  });

  document.getElementById("venue").addEventListener("change", loadPremiumIndex);
  elements.chartWindow.addEventListener("change", loadPremiumIndex);
  loadSettings();
  updateChartBadge();
  scheduleAutoRefresh();
  document.addEventListener("DOMContentLoaded", loadPremiumIndex, { once: true });
})();
