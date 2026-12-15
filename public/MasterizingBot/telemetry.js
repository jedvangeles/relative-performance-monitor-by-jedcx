(function () {
  "use strict";

  var engine = window.MasterizingBot;
  var sessionStartedAt = Date.now();
  var latestAnalysis = null;
  var marketState = null;
  var marketStateAt = 0;
  var marketRequest = null;
  var marketCacheMs = 45000;
  var bloFinBase = "/api/blo";

  var ids = [
    "bitmartPriceValue", "bitmartChangeValue", "bitmartFundingValue", "bitmartFundingNote",
    "bitmartOpenInterestValue", "bitmartOpenInterestNote", "venueTelemetryStatus", "venueFeedValue",
    "venuePremiumValue", "venueFundingValue", "venueSyncValue", "marketRegimeTone", "marketRegimeValue",
    "trendStrengthBar", "trendStrengthValue", "volatilityBar", "volatilityValue", "momentumBar",
    "momentumValue", "exhaustionBar", "exhaustionScoreValue", "marketPremiumValue", "marketSpreadValue",
    "marketImbalanceValue", "marketTurnoverValue", "marketRegimeSummary", "rollingCompoundValue",
    "rollingCompoundNote", "rollingReturn24hValue", "rollingTrades24hValue", "rollingWinrate7dValue",
    "rollingRecord7dValue", "rollingDrawdown7dValue", "rollingAverage7dValue",
    "rollingProfitFactor7dValue", "rollingGuardedValue", "dashboardUptimeValue", "dashboardUptimeNote",
    "diagnosticBotStatus", "diagnosticGuardedValue", "diagnosticDryRunValue",
    "diagnosticLastSignalValue", "diagnosticRefreshValue"
  ];
  var elements = {};

  ids.forEach(function (id) {
    elements[id] = document.getElementById(id);
  });

  function finite(value) {
    if (value === null || value === undefined || value === "") {
      return NaN;
    }
    var number = Number(value);
    return Number.isFinite(number) ? number : NaN;
  }

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function setText(element, text) {
    if (element) {
      element.textContent = text;
    }
  }

  function setTone(element, value) {
    if (!element) {
      return;
    }
    element.classList.remove("value-positive", "value-negative");
    if (Number.isFinite(value) && value > 0) {
      element.classList.add("value-positive");
    } else if (Number.isFinite(value) && value < 0) {
      element.classList.add("value-negative");
    }
  }

  function money(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }
    return engine && typeof engine.formatMoney === "function"
      ? engine.formatMoney(value, digits === undefined ? 2 : digits)
      : "$" + value.toFixed(digits === undefined ? 2 : digits);
  }

  function percent(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }
    return (value >= 0 ? "+" : "") + value.toFixed(digits === undefined ? 3 : digits) + "%";
  }

  function compactNumber(value, prefix) {
    var absolute;
    var divisor;
    var suffix;

    if (!Number.isFinite(value)) {
      return "--";
    }
    absolute = Math.abs(value);
    divisor = 1;
    suffix = "";
    if (absolute >= 1e12) {
      divisor = 1e12;
      suffix = "T";
    } else if (absolute >= 1e9) {
      divisor = 1e9;
      suffix = "B";
    } else if (absolute >= 1e6) {
      divisor = 1e6;
      suffix = "M";
    } else if (absolute >= 1e3) {
      divisor = 1e3;
      suffix = "K";
    }
    return (prefix || "") + (value / divisor).toFixed(divisor === 1 ? 0 : 2) + suffix;
  }

  function formatClock(timestamp) {
    if (!Number.isFinite(timestamp) || timestamp <= 0) {
      return "--";
    }
    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
  }

  function ema(values, period) {
    var multiplier = 2 / (period + 1);
    var result = NaN;
    values.forEach(function (value) {
      if (!Number.isFinite(value)) {
        return;
      }
      result = Number.isFinite(result) ? value * multiplier + result * (1 - multiplier) : value;
    });
    return result;
  }

  function scoreBar(bar, value, tone) {
    var bounded = clamp(Number(value) || 0, 0, 100);
    if (bar) {
      bar.style.width = bounded.toFixed(1) + "%";
      bar.style.background = tone === "negative" ? "#ff6574" : tone === "watch" ? "#e0b241" : "#43d7a6";
    }
  }

  function completedCandles(analysis) {
    return analysis && Array.isArray(analysis.candles)
      ? analysis.candles.filter(function (candle) {
          return Number.isFinite(finite(candle && candle.close));
        })
      : [];
  }

  function deriveRegime(analysis) {
    var candles = completedCandles(analysis);
    var sample = candles.slice(-240);
    var closes = sample.map(function (candle) { return finite(candle.close); });
    var latest = closes[closes.length - 1];
    var fast = ema(closes, 21);
    var slow = ema(closes, 55);
    var spreadPct = Number.isFinite(latest) && latest > 0 ? Math.abs(fast - slow) / latest * 100 : 0;
    var trendScore = clamp(spreadPct / 0.35 * 100, 0, 100);
    var ranges = sample.slice(-60).map(function (candle, index, rows) {
      var high = finite(candle.high);
      var low = finite(candle.low);
      var priorClose = index > 0 ? finite(rows[index - 1].close) : finite(candle.open);
      var trueRange = Math.max(high - low, Math.abs(high - priorClose), Math.abs(low - priorClose));
      return Number.isFinite(priorClose) && priorClose > 0 ? trueRange / priorClose * 100 : 0;
    });
    var atrPct = ranges.length
      ? ranges.reduce(function (total, value) { return total + value; }, 0) / ranges.length
      : 0;
    var volatilityScore = clamp((atrPct - 0.025) / 0.18 * 100, 0, 100);
    var prior60 = closes[Math.max(0, closes.length - 61)];
    var momentumPct = Number.isFinite(latest) && Number.isFinite(prior60) && prior60 > 0
      ? (latest / prior60 - 1) * 100
      : 0;
    var momentumScore = clamp(Math.abs(momentumPct) / 1.0 * 100, 0, 100);
    var exhaustionSignal = analysis && analysis.summary && analysis.summary.exhaustionSignal;
    var exhaustionScore = exhaustionSignal ? clamp(Number(exhaustionSignal.score) || 0, 0, 100) : 0;
    var direction = fast > slow ? "bullish" : fast < slow ? "bearish" : "neutral";
    var label;
    var tone;
    var summary;

    if (trendScore >= 65 && momentumScore >= 40) {
      label = direction === "bullish" ? "Bullish trend" : direction === "bearish" ? "Bearish trend" : "Directional trend";
      tone = "positive";
      summary = "EMA separation and one-hour momentum agree. The market is moving directionally rather than rotating around a flat mean.";
    } else if (volatilityScore >= 75 && trendScore < 55) {
      label = "High-volatility rotation";
      tone = "negative";
      summary = "One-minute ranges are elevated without firm EMA separation. This is a higher-risk whipsaw environment for trend entries.";
    } else if (trendScore <= 35 && momentumScore <= 35) {
      label = "Compressed / choppy";
      tone = "watch";
      summary = "EMA separation and one-hour momentum are muted. Price is behaving more like a rotation than an established trend.";
    } else {
      label = "Transitional";
      tone = "watch";
      summary = "Direction, momentum, and volatility are mixed. The market may be transitioning between compression and trend.";
    }

    return {
      trendScore: trendScore,
      volatilityScore: volatilityScore,
      momentumScore: momentumScore,
      exhaustionScore: exhaustionScore,
      direction: direction,
      label: label,
      tone: tone,
      summary: summary
    };
  }

  function renderRegime(analysis) {
    var regime = deriveRegime(analysis);
    var trendTone = regime.trendScore >= 65 ? "positive" : regime.trendScore < 35 ? "watch" : "neutral";
    var volatilityTone = regime.volatilityScore >= 75 ? "negative" : regime.volatilityScore >= 50 ? "watch" : "positive";

    setText(elements.marketRegimeValue, regime.label);
    setText(elements.marketRegimeSummary, regime.summary);
    if (elements.marketRegimeTone) {
      elements.marketRegimeTone.className = "floor-regime-dot " + regime.tone;
    }
    scoreBar(elements.trendStrengthBar, regime.trendScore, trendTone);
    scoreBar(elements.volatilityBar, regime.volatilityScore, volatilityTone);
    scoreBar(elements.momentumBar, regime.momentumScore, regime.momentumScore >= 70 ? "watch" : "positive");
    scoreBar(elements.exhaustionBar, regime.exhaustionScore, regime.exhaustionScore >= 75 ? "negative" : "positive");
    setText(elements.trendStrengthValue, Math.round(regime.trendScore) + " / 100");
    setText(elements.volatilityValue, Math.round(regime.volatilityScore) + " / 100");
    setText(elements.momentumValue, Math.round(regime.momentumScore) + " / 100");
    setText(elements.exhaustionScoreValue, Math.round(regime.exhaustionScore) + " / 100");
  }

  function tradeReturn(trade) {
    return finite(trade && trade.returnPct);
  }

  function closedTrades(analysis) {
    var trades = analysis && analysis.backtest && Array.isArray(analysis.backtest.trades)
      ? analysis.backtest.trades
      : [];
    return trades.filter(function (trade) {
      return trade && trade.result !== "eod" && Number.isFinite(finite(trade.exitTsMs)) && Number.isFinite(tradeReturn(trade));
    });
  }

  function windowStats(trades) {
    var wins = 0;
    var losses = 0;
    var grossWin = 0;
    var grossLoss = 0;
    var total = 0;
    var equity = 1;
    var peak = 1;
    var maxDrawdownPct = 0;

    trades.forEach(function (trade) {
      var value = tradeReturn(trade);
      total += value;
      if (value > 0) {
        wins += 1;
        grossWin += value;
      } else if (value < 0) {
        losses += 1;
        grossLoss += Math.abs(value);
      }
      equity *= Math.max(0, 1 + value * 10 / 100);
      peak = Math.max(peak, equity);
      maxDrawdownPct = Math.max(maxDrawdownPct, peak > 0 ? (peak - equity) / peak * 100 : 0);
    });

    return {
      count: trades.length,
      wins: wins,
      losses: losses,
      totalReturnPct: total,
      winratePct: trades.length ? wins / trades.length * 100 : NaN,
      averagePct: trades.length ? total / trades.length : NaN,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : NaN,
      maxDrawdownPct: maxDrawdownPct
    };
  }

  function renderRollingPerformance(analysis) {
    var candles = completedCandles(analysis);
    var anchor = candles.length ? finite(candles[candles.length - 1].openTime) : Date.now();
    var closed = closedTrades(analysis);
    var last24h = closed.filter(function (trade) { return finite(trade.exitTsMs) >= anchor - 24 * 60 * 60 * 1000; });
    var last7d = closed.filter(function (trade) { return finite(trade.exitTsMs) >= anchor - 7 * 24 * 60 * 60 * 1000; });
    var dayStats = windowStats(last24h);
    var weekStats = windowStats(last7d);
    var summary = analysis && analysis.backtest && analysis.backtest.summary || {};
    var compoundRows = Array.isArray(summary.compoundedLeverageStudy) ? summary.compoundedLeverageStudy : [];
    var compounded = compoundRows.find(function (row) { return Number(row.leverage) === 10; }) || compoundRows[0];
    var profitFactorText = weekStats.profitFactor === Infinity ? "No losses" : Number.isFinite(weekStats.profitFactor) ? weekStats.profitFactor.toFixed(2) : "--";

    setText(elements.rollingCompoundValue, compounded ? money(finite(compounded.finalEquity), 2) : "--");
    setText(elements.rollingCompoundNote, compounded ? String(compounded.trades || 0) + " closed trades" : "Selected history");
    setText(elements.rollingReturn24hValue, percent(dayStats.totalReturnPct, 3));
    setTone(elements.rollingReturn24hValue, dayStats.totalReturnPct);
    setText(elements.rollingTrades24hValue, dayStats.count + " closed trades");
    setText(elements.rollingWinrate7dValue, Number.isFinite(weekStats.winratePct) ? weekStats.winratePct.toFixed(1) + "%" : "--");
    setTone(elements.rollingWinrate7dValue, Number.isFinite(weekStats.winratePct) ? weekStats.winratePct - 50 : NaN);
    setText(elements.rollingRecord7dValue, weekStats.wins + " wins / " + weekStats.losses + " losses");
    setText(elements.rollingDrawdown7dValue, weekStats.count ? "-" + weekStats.maxDrawdownPct.toFixed(2) + "%" : "--");
    setTone(elements.rollingDrawdown7dValue, weekStats.count ? -weekStats.maxDrawdownPct : NaN);
    setText(elements.rollingAverage7dValue, percent(weekStats.averagePct, 3));
    setTone(elements.rollingAverage7dValue, weekStats.averagePct);
    setText(elements.rollingProfitFactor7dValue, profitFactorText);
    setTone(elements.rollingProfitFactor7dValue, Number.isFinite(weekStats.profitFactor) ? weekStats.profitFactor - 1 : NaN);
    setText(elements.rollingGuardedValue, String(analysis && analysis.summary && analysis.summary.filteredSignalCount || 0));
  }

  function objectRows(payload) {
    var data = payload && payload.data !== undefined ? payload.data : payload;
    if (Array.isArray(data)) {
      return data;
    }
    return data && typeof data === "object" ? [data] : [];
  }

  function firstFinite(rows, keys) {
    var answer = NaN;
    rows.some(function (row) {
      return keys.some(function (key) {
        var value = finite(row && row[key]);
        if (Number.isFinite(value)) {
          answer = value;
          return true;
        }
        return false;
      });
    });
    return answer;
  }

  function depthLevels(payload, key) {
    var row = objectRows(payload)[0] || {};
    var levels = Array.isArray(row[key]) ? row[key] : [];
    return levels.slice(0, 20).map(function (level) {
      if (Array.isArray(level)) {
        return { price: finite(level[0]), size: finite(level[1]) };
      }
      return { price: finite(level && (level.price || level[0])), size: finite(level && (level.size || level.vol || level.quantity || level[1])) };
    }).filter(function (level) {
      return Number.isFinite(level.price) && Number.isFinite(level.size);
    });
  }

  function normalizeMarketPayload(payload) {
    if (payload && payload.ok && payload.data && payload.data.lastPrice !== undefined) {
      return payload.data;
    }
    var tickerPayload = payload && payload.ticker;
    var fundingPayload = payload && payload.funding;
    var depthPayload = payload && payload.depth;
    var markPayload = payload && payload.mark;
    var instrumentsPayload = payload && payload.instruments;
    var openInterestPayload = payload && payload.openInterest;
    var tickers = objectRows(tickerPayload);
    var ticker = tickers.find(function (row) {
      return row && row.instId === "BTC-USDT";
    }) || tickers[0] || {};
    var funding = objectRows(fundingPayload);
    var fundingRow = funding.find(function (row) {
      return row && row.instId === "BTC-USDT";
    }) || {};
    var markRow = objectRows(markPayload)[0] || {};
    var instrumentRow = objectRows(instrumentsPayload)[0] || {};
    var openInterestRow = objectRows(openInterestPayload)[0] || {};
    var contractValue = finite(instrumentRow.contractValue);
    var bids = depthLevels(depthPayload, "bids");
    var asks = depthLevels(depthPayload, "asks");
    var bidDepth;
    var askDepth;
    var bestBid = bids.length ? bids[0].price : NaN;
    var bestAsk = asks.length ? asks[0].price : NaN;
    var midpoint = Number.isFinite(bestBid) && Number.isFinite(bestAsk) ? (bestBid + bestAsk) / 2 : NaN;
    var lastPrice = finite(ticker.last);
    var open24h = finite(ticker.open24h);
    var volume24h = finite(ticker.volCurrency24h);
    var markPrice = finite(markRow.markPrice);
    var openInterest = finite(openInterestRow.openInterestCurrency);
    var fundingInterval = finite(fundingRow.fundingInterval);
    var fundingIntervalHours;
    var timestamps;

    contractValue = Number.isFinite(contractValue) && contractValue > 0 ? contractValue : 0.001;
    bidDepth = bids.reduce(function (sum, level) { return sum + level.size * contractValue; }, 0);
    askDepth = asks.reduce(function (sum, level) { return sum + level.size * contractValue; }, 0);
    if (!Number.isFinite(lastPrice)) {
      lastPrice = midpoint;
    }
    if (!Number.isFinite(lastPrice)) {
      lastPrice = markPrice;
    }
    fundingIntervalHours = String(fundingRow.fundingIntervalUnit || "hour").toLowerCase() === "minute"
      ? fundingInterval / 60
      : fundingInterval;
    timestamps = [ticker.ts, markRow.ts, openInterestRow.ts]
      .map(finite)
      .filter(Number.isFinite);

    return {
      exchange: "blofin",
      label: "BloFin",
      symbol: "BTC-USDT",
      lastPrice: lastPrice,
      markPrice: markPrice,
      indexPrice: finite(markRow.indexPrice),
      change24h: Number.isFinite(lastPrice) && Number.isFinite(open24h) && open24h > 0 ? (lastPrice - open24h) / open24h : NaN,
      volume24h: volume24h,
      turnover24h: Number.isFinite(volume24h) && Number.isFinite(lastPrice) ? volume24h * lastPrice : NaN,
      fundingRate: finite(fundingRow.fundingRate),
      fundingIntervalHours: fundingIntervalHours,
      openInterest: openInterest,
      openInterestValue: Number.isFinite(openInterest) && Number.isFinite(markPrice) ? openInterest * markPrice : NaN,
      contractValue: contractValue,
      bestBid: bestBid,
      bestAsk: bestAsk,
      spreadBps: Number.isFinite(midpoint) && midpoint > 0 ? (bestAsk - bestBid) / midpoint * 10000 : NaN,
      bidDepth: bidDepth,
      askDepth: askDepth,
      orderBookImbalance: bidDepth + askDepth > 0 ? (bidDepth - askDepth) / (bidDepth + askDepth) : NaN,
      ts: timestamps.length ? Math.max.apply(Math, timestamps) : Date.now()
    };
  }

  function fetchJson(url) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timer = window.setTimeout(function () {
      if (controller) {
        controller.abort();
      }
    }, 22000);
    return fetch(url, {
      method: "GET",
      credentials: "omit",
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      if (!response.ok) {
        throw new Error("HTTP " + response.status);
      }
      return response.json();
    }).finally(function () {
      window.clearTimeout(timer);
    });
  }

  function fetchDirectMarketTelemetry() {
    var endpoints = {
      ticker: bloFinBase + "/tickers?instId=BTC-USDT",
      funding: bloFinBase + "/funding-rate?instId=BTC-USDT",
      depth: bloFinBase + "/books?instId=BTC-USDT&size=20",
      mark: bloFinBase + "/mark-price?instId=BTC-USDT",
      instruments: bloFinBase + "/instruments?instId=BTC-USDT"
    };
    return Promise.all([
      fetchJson(endpoints.ticker),
      fetchJson(endpoints.funding).catch(function () { return null; }),
      fetchJson(endpoints.depth).catch(function () { return null; }),
      fetchJson(endpoints.mark).catch(function () { return null; }),
      fetchJson(endpoints.instruments).catch(function () { return null; }),
      fetchJson(bloFinBase+"/open-interest?instId=BTC-USDT").catch(function () { return null; })
    ]).then(function (rows) {
      return normalizeMarketPayload({
        ticker: rows[0],
        funding: rows[1],
        depth: rows[2],
        mark: rows[3],
        instruments: rows[4],
        openInterest: rows[5]
      });
    });
  }

  function isLocalDashboard() {
    return /^(127\.0\.0\.1|localhost)$/i.test(window.location.hostname);
  }

  function requestMarketTelemetry(force) {
    var now = Date.now();
    if (!force && marketState && now - marketStateAt < marketCacheMs) {
      return Promise.resolve(marketState);
    }
    if (marketRequest) {
      return marketRequest;
    }
    marketRequest = fetchDirectMarketTelemetry()
      .then(function (state) {
        if (!Number.isFinite(finite(state && state.lastPrice))) {
          throw new Error("BloFin public feed returned no valid price");
        }
        marketState = state;
        marketStateAt = Date.now();
        return state;
      })
      .finally(function () {
        marketRequest = null;
      });
    return marketRequest;
  }

  function renderMarketUnavailable() {
    setText(elements.venueTelemetryStatus, marketState ? "Stale" : "Unavailable");
    setText(elements.venueFeedValue, marketState ? "Last good reading" : "Unavailable");
    if (!marketState) {
      setText(elements.bitmartChangeValue, "Public feed unavailable");
    }
  }

  function renderMarket(state, coinbasePrice) {
    var futures = finite(state.lastPrice);
    var change = finite(state.change24h);
    var funding = finite(state.fundingRate);
    var openInterestValue = finite(state.openInterestValue);
    var openInterest = finite(state.openInterest);
    var premiumUsd = Number.isFinite(futures) && Number.isFinite(coinbasePrice) ? futures - coinbasePrice : NaN;
    var premiumPct = Number.isFinite(premiumUsd) && coinbasePrice > 0 ? premiumUsd / coinbasePrice * 100 : NaN;
    var imbalance = finite(state.orderBookImbalance);

    if (Number.isFinite(change) && Math.abs(change) < 1) {
      change *= 100;
    }
    setText(elements.bitmartPriceValue, money(futures, 2));
    setText(elements.bitmartChangeValue, Number.isFinite(change) ? percent(change, 2) + " over 24h" : "BTC-USDT perpetual");
    setTone(elements.bitmartChangeValue, change);
    setText(elements.bitmartFundingValue, Number.isFinite(funding) ? percent(funding * 100, 4) : "--");
    setTone(elements.bitmartFundingValue, funding);
    setText(elements.bitmartFundingNote, Number.isFinite(state.fundingIntervalHours) ? state.fundingIntervalHours + "h interval" : "BloFin BTC-USDT");
    setText(elements.bitmartOpenInterestValue, Number.isFinite(openInterest) ? compactNumber(openInterest, "") + " BTC" : Number.isFinite(openInterestValue) ? compactNumber(openInterestValue, "$") : "--");
    setText(elements.bitmartOpenInterestNote, Number.isFinite(openInterestValue) ? compactNumber(openInterestValue, "$") + " BloFin notional" : Number.isFinite(openInterest) ? "BloFin BTC open interest" : "BloFin OI unavailable");
    setText(elements.venueTelemetryStatus, "Live");
    setText(elements.venueFeedValue, "Connected");
    setText(elements.venuePremiumValue, Number.isFinite(premiumUsd) ? money(premiumUsd, 2) + " (" + percent(premiumPct, 3) + ")" : "--");
    setText(elements.venueFundingValue, Number.isFinite(funding) ? percent(funding * 100, 4) : "--");
    setText(elements.venueSyncValue, formatClock(finite(state.ts) || Date.now()));
    setText(elements.marketPremiumValue, Number.isFinite(premiumUsd) ? money(premiumUsd, 2) + " / " + percent(premiumPct, 3) : "--");
    setTone(elements.marketPremiumValue, premiumUsd);
    setText(elements.marketSpreadValue, Number.isFinite(state.spreadBps) ? state.spreadBps.toFixed(2) + " bps" : "--");
    setText(elements.marketImbalanceValue, Number.isFinite(imbalance) ? percent(imbalance * 100, 1) : "--");
    setTone(elements.marketImbalanceValue, imbalance);
    setText(elements.marketTurnoverValue, Number.isFinite(state.turnover24h) ? compactNumber(finite(state.turnover24h), "$") : "--");
  }

  function updateUptime() {
    var elapsedSeconds = Math.max(0, Math.floor((Date.now() - sessionStartedAt) / 1000));
    var hours = Math.floor(elapsedSeconds / 3600);
    var minutes = Math.floor((elapsedSeconds % 3600) / 60);
    var seconds = elapsedSeconds % 60;
    setText(elements.dashboardUptimeValue, hours ? hours + "h " + minutes + "m" : minutes ? minutes + "m " + seconds + "s" : seconds + "s");
    setText(elements.dashboardUptimeNote, latestAnalysis ? "Live dashboard session" : "Waiting for analysis");
  }

  function latestSignalLabel() {
    var current = document.getElementById("currentSignal");
    var last = document.getElementById("lastTrade");
    var currentTitle = current && current.querySelector("strong");
    var lastTitle = last && last.querySelector("strong");

    if (current && (current.classList.contains("bullish") || current.classList.contains("bearish")) && currentTitle) {
      return "Open " + currentTitle.textContent.trim();
    }
    return lastTitle && lastTitle.textContent.trim() ? lastTitle.textContent.trim() : "None yet";
  }

  function updateOperationalDiagnostics() {
    var autoRefresh = document.getElementById("autoRefresh");
    var refreshSeconds = document.getElementById("refreshSeconds");
    var dryRun = document.getElementById("exchangeDryRun");
    var guarded = latestAnalysis && latestAnalysis.summary
      ? latestAnalysis.summary.filteredSignalCount || 0
      : null;

    setText(elements.diagnosticBotStatus, latestAnalysis ? "Live" : "Waiting");
    if (elements.diagnosticBotStatus) {
      elements.diagnosticBotStatus.classList.toggle("positive", Boolean(latestAnalysis));
    }
    setText(elements.diagnosticGuardedValue, guarded === null ? "--" : String(guarded));
    setText(elements.diagnosticDryRunValue, "Local only");
    setText(elements.diagnosticLastSignalValue, latestAnalysis ? latestSignalLabel() : "--");
    setText(
      elements.diagnosticRefreshValue,
      autoRefresh && autoRefresh.checked && refreshSeconds ? refreshSeconds.value + "s" : "Manual"
    );
  }

  function handleAnalysis(analysis) {
    var coinbasePrice;
    latestAnalysis = analysis;
    renderRegime(analysis);
    renderRollingPerformance(analysis);
    updateUptime();
    updateOperationalDiagnostics();
    coinbasePrice = finite(analysis && analysis.summary && analysis.summary.lastPrice);
    if (marketState) {
      renderMarket(marketState, coinbasePrice);
    }
    requestMarketTelemetry(false).then(function (state) {
      renderMarket(state, coinbasePrice);
    }).catch(renderMarketUnavailable);
  }

  window.addEventListener("masterizing:analysis", function (event) {
    if (event && event.detail) {
      handleAnalysis(event.detail);
    }
  });

  ["autoRefresh", "refreshSeconds", "exchangeDryRun"].forEach(function (id) {
    var control = document.getElementById(id);
    if (control) {
      control.addEventListener("change", updateOperationalDiagnostics);
    }
  });

  window.setInterval(function () {
    updateUptime();
    updateOperationalDiagnostics();
  }, 1000);
  updateUptime();
  updateOperationalDiagnostics();
  requestMarketTelemetry(false).then(function (state) {
    var coinbasePrice = finite(latestAnalysis && latestAnalysis.summary && latestAnalysis.summary.lastPrice);
    renderMarket(state, coinbasePrice);
  }).catch(renderMarketUnavailable);
})();
