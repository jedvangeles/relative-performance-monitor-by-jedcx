(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.BetaBotScalping = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STRATEGY = {
    provider: "coinbase",
    symbol: "BTC-USD",
    intervalSec: 60,
    historyDays: 30,
    maxPoints: 4000,
    chartPoints: 2880,
    emaFast: 55,
    emaSlow: 200,
    rsiPeriod: 14,
    rsiOversold: 30,
    rsiLongRecover: 35,
    rsiOverbought: 70,
    rsiShortRecover: 65,
    atrPeriod: 14,
    useAtrFilter: false,
    minAtrPct: 0.004,
    useAdxFilter: true,
    adxPeriod: 14,
    minAdx: 26,
    useAdxRisingFilter: true,
    adxRisingLookback: 1,
    initialEquity: 1000,
    positionNotional: 10000,
    useCompound: true,
    compoundLeverage: 10,
    compoundMaxNotional: 100000,
    feeMarket: 0.0001,
    feeLimit: 0,
    tpPct: 0.012,
    slPct: 0.025,
    beTriggerPct: 0.009,
    beLockPct: 0.0017,
    cooldownBars: 20,
    useAtrStop: true,
    atrSlMult: 16,
    maxSlPct: 0.03
  };

  function toNumber(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function formatMoney(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return "$" + value.toLocaleString("en-US", {
      minimumFractionDigits: digits == null ? 2 : digits,
      maximumFractionDigits: digits == null ? 2 : digits
    });
  }

  function formatPercent(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return (value > 0 ? "+" : "") + value.toFixed(digits == null ? 2 : digits) + "%";
  }

  function normalizeProductId(value) {
    var product = String(value || STRATEGY.symbol).trim().toUpperCase();

    if (product === "BTCUSD" || product === "BTCUSDT") {
      return "BTC-USD";
    }

    return product === "BTC-USD" ? "BTC-USD" : "BTC-USD";
  }

  function parseCoinbaseCandles(rows) {
    if (!Array.isArray(rows)) {
      return [];
    }

    return rows
      .map(function (row) {
        if (!Array.isArray(row) || row.length < 6) {
          return null;
        }

        var time = toNumber(row[0]);
        var low = toNumber(row[1]);
        var high = toNumber(row[2]);
        var open = toNumber(row[3]);
        var close = toNumber(row[4]);
        var volume = toNumber(row[5]);

        if (
          !Number.isFinite(time) ||
          !Number.isFinite(open) ||
          !Number.isFinite(high) ||
          !Number.isFinite(low) ||
          !Number.isFinite(close) ||
          !Number.isFinite(volume)
        ) {
          return null;
        }

        return {
          openTime: time * 1000,
          closeTime: time * 1000 + STRATEGY.intervalSec * 1000 - 1000,
          open: open,
          high: high,
          low: low,
          close: close,
          volume: volume
        };
      })
      .filter(Boolean)
      .sort(function (left, right) {
        return left.openTime - right.openTime;
      });
  }

  function dedupeCandles(candles) {
    if(candles.every((v,i)=>v&&Number.isFinite(v.openTime)&&(!i||candles[i-1].openTime<v.openTime)))return candles.slice();
    const map=new Map();
    for(const candle of candles)if(candle&&Number.isFinite(candle.openTime))map.set(candle.openTime,candle);
    return Array.from(map.values()).sort((a,b)=>a.openTime-b.openTime);
  }

  function completeCandles(candles, intervalSec, nowMs) {
    var intervalMs = intervalSec * 1000;
    var cutoff = Number.isFinite(nowMs) ? nowMs : Date.now();

    return candles.filter(function (candle) {
      return candle.openTime + intervalMs <= cutoff;
    });
  }

  function candleLists(candles) {
    return {
      times: candles.map(function (candle) { return candle.openTime; }),
      opens: candles.map(function (candle) { return candle.open; }),
      highs: candles.map(function (candle) { return candle.high; }),
      lows: candles.map(function (candle) { return candle.low; }),
      closes: candles.map(function (candle) { return candle.close; }),
      volumes: candles.map(function (candle) { return candle.volume; })
    };
  }

  function ema(values, period) {
    if (period <= 0) {
      throw new Error("period must be > 0");
    }

    if (!values.length) {
      return [];
    }

    var alpha = 2 / (period + 1);
    var output = new Array(values.length);
    var previous = Number(values[0]);
    output[0] = previous;

    for (var index = 1; index < values.length; index += 1) {
      var value = Number(values[index]);
      previous = (value - previous) * alpha + previous;
      output[index] = previous;
    }

    return output;
  }

  function rsi(closes, period) {
    if (period <= 0) {
      throw new Error("period must be > 0");
    }

    var output = new Array(closes.length).fill(null);
    var gains = 0;
    var losses = 0;
    var index;

    if (closes.length < period + 1) {
      return output;
    }

    for (index = 1; index <= period; index += 1) {
      var delta = Number(closes[index]) - Number(closes[index - 1]);
      if (delta >= 0) {
        gains += delta;
      } else {
        losses -= delta;
      }
    }

    var avgGain = gains / period;
    var avgLoss = losses / period;
    output[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    for (index = period + 1; index < closes.length; index += 1) {
      var change = Number(closes[index]) - Number(closes[index - 1]);
      var gain = change > 0 ? change : 0;
      var loss = change < 0 ? -change : 0;

      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
      output[index] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }

    return output;
  }

  function atr(highs, lows, closes, period) {
    var length = closes.length;
    var trueRange = new Array(length).fill(null);
    var output = new Array(length).fill(null);
    var index;

    if (!length) {
      return [];
    }

    for (index = 0; index < length; index += 1) {
      if (index === 0) {
        trueRange[index] = highs[index] - lows[index];
      } else {
        trueRange[index] = Math.max(
          highs[index] - lows[index],
          Math.abs(highs[index] - closes[index - 1]),
          Math.abs(lows[index] - closes[index - 1])
        );
      }
    }

    if (length < period) {
      return output;
    }

    var first = trueRange.slice(0, period).reduce(function (sum, value) {
      return sum + value;
    }, 0) / period;
    output[period - 1] = first;

    for (index = period; index < length; index += 1) {
      output[index] = (output[index - 1] * (period - 1) + trueRange[index]) / period;
    }

    return output;
  }

  function adx(highs, lows, closes, period) {
    var length = closes.length;
    var trueRange = new Array(length).fill(null);
    var plusDm = new Array(length).fill(0);
    var minusDm = new Array(length).fill(0);
    var index;

    if (!length) {
      return [];
    }

    for (index = 1; index < length; index += 1) {
      var upMove = highs[index] - highs[index - 1];
      var downMove = lows[index - 1] - lows[index];

      plusDm[index] = upMove > downMove && upMove > 0 ? upMove : 0;
      minusDm[index] = downMove > upMove && downMove > 0 ? downMove : 0;
      trueRange[index] = Math.max(
        highs[index] - lows[index],
        Math.abs(highs[index] - closes[index - 1]),
        Math.abs(lows[index] - closes[index - 1])
      );
    }

    if (length <= period) {
      return new Array(length).fill(null);
    }

    var trSmooth = new Array(length).fill(null);
    var plusSmooth = new Array(length).fill(null);
    var minusSmooth = new Array(length).fill(null);
    trSmooth[period] = trueRange.slice(1, period + 1).reduce(function (sum, value) {
      return sum + (value || 0);
    }, 0);
    plusSmooth[period] = plusDm.slice(1, period + 1).reduce(function (sum, value) {
      return sum + value;
    }, 0);
    minusSmooth[period] = minusDm.slice(1, period + 1).reduce(function (sum, value) {
      return sum + value;
    }, 0);

    for (index = period + 1; index < length; index += 1) {
      trSmooth[index] = trSmooth[index - 1] - trSmooth[index - 1] / period + trueRange[index];
      plusSmooth[index] = plusSmooth[index - 1] - plusSmooth[index - 1] / period + plusDm[index];
      minusSmooth[index] = minusSmooth[index - 1] - minusSmooth[index - 1] / period + minusDm[index];
    }

    var plusDi = new Array(length).fill(null);
    var minusDi = new Array(length).fill(null);
    var dx = new Array(length).fill(null);

    for (index = period; index < length; index += 1) {
      if (!trSmooth[index]) {
        continue;
      }

      plusDi[index] = 100 * (plusSmooth[index] / trSmooth[index]);
      minusDi[index] = 100 * (minusSmooth[index] / trSmooth[index]);
      var denominator = plusDi[index] + minusDi[index];
      dx[index] = denominator === 0 ? 0 : 100 * Math.abs(plusDi[index] - minusDi[index]) / denominator;
    }

    var output = new Array(length).fill(null);
    var firstAdxIndex = period * 2;

    if (length <= firstAdxIndex) {
      return output;
    }

    var firstDx = dx.slice(period, firstAdxIndex).filter(Number.isFinite);
    if (firstDx.length < period) {
      return output;
    }

    output[firstAdxIndex - 1] = firstDx.slice(0, period).reduce(function (sum, value) {
      return sum + value;
    }, 0) / period;

    for (index = firstAdxIndex; index < length; index += 1) {
      if (!Number.isFinite(dx[index]) || !Number.isFinite(output[index - 1])) {
        continue;
      }
      output[index] = (output[index - 1] * (period - 1) + dx[index]) / period;
    }

    return output;
  }

  function generateSignals(times, highs, lows, closes, volumes, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var minBars = Math.max(cfg.emaSlow, cfg.rsiPeriod, cfg.atrPeriod, cfg.adxPeriod) + 5;
    var output = [];

    if (closes.length < minBars) {
      return output;
    }

    var eFast = ema(closes, cfg.emaFast);
    var eSlow = ema(closes, cfg.emaSlow);
    var r = rsi(closes, cfg.rsiPeriod);
    var atrValues = atr(highs, lows, closes, cfg.atrPeriod);
    var adxValues = adx(highs, lows, closes, cfg.adxPeriod);

    for (var index = 1; index < closes.length; index += 1) {
      if (!Number.isFinite(eFast[index]) || !Number.isFinite(eSlow[index])) {
        continue;
      }
      if (!Number.isFinite(r[index]) || !Number.isFinite(r[index - 1])) {
        continue;
      }

      var atrValue = atrValues[index];
      var atrPct = Number.isFinite(atrValue) && closes[index] !== 0 ? atrValue / closes[index] : null;
      var adxValue = adxValues[index];
      var bullish = eFast[index] > eSlow[index];
      var bearish = eFast[index] < eSlow[index];
      var prevAdxIndex;

      if (bullish && r[index - 1] < cfg.rsiOversold && r[index] >= cfg.rsiLongRecover) {
        if (cfg.useAtrFilter && (!Number.isFinite(atrPct) || atrPct < cfg.minAtrPct)) {
          continue;
        }
        if (cfg.useAdxFilter && (!Number.isFinite(adxValue) || adxValue < cfg.minAdx)) {
          continue;
        }
        if (cfg.useAdxRisingFilter) {
          prevAdxIndex = index - cfg.adxRisingLookback;
          if (prevAdxIndex < 0 || !Number.isFinite(adxValues[prevAdxIndex])) {
            continue;
          }
          if (adxValue <= adxValues[prevAdxIndex]) {
            continue;
          }
        }
        output.push({
          tsMs: times[index],
          index: index,
          side: "long",
          price: closes[index],
          reason: "trend_bull_rsi_recover",
          atr: atrValue,
          atrPct: atrPct,
          adx: adxValue
        });
        continue;
      }

      if (bearish && r[index - 1] > cfg.rsiOverbought && r[index] <= cfg.rsiShortRecover) {
        if (cfg.useAtrFilter && (!Number.isFinite(atrPct) || atrPct < cfg.minAtrPct)) {
          continue;
        }
        if (cfg.useAdxFilter && (!Number.isFinite(adxValue) || adxValue < cfg.minAdx)) {
          continue;
        }
        if (cfg.useAdxRisingFilter) {
          prevAdxIndex = index - cfg.adxRisingLookback;
          if (prevAdxIndex < 0 || !Number.isFinite(adxValues[prevAdxIndex])) {
            continue;
          }
          if (adxValue <= adxValues[prevAdxIndex]) {
            continue;
          }
        }
        output.push({
          tsMs: times[index],
          index: index,
          side: "short",
          price: closes[index],
          reason: "trend_bear_rsi_recover",
          atr: atrValue,
          atrPct: atrPct,
          adx: adxValue
        });
      }
    }

    return output;
  }

  function computeTpSl(signal, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var entry = signal.price;
    var side = signal.side;
    var signalAtr = signal.atr;
    var tp;
    var sl;

    if (side === "long") {
      tp = entry * (1 + cfg.tpPct);
      if (cfg.useAtrStop && Number.isFinite(signalAtr)) {
        sl = Math.max(entry - signalAtr * cfg.atrSlMult, entry * (1 - cfg.maxSlPct));
      } else {
        sl = entry * (1 - cfg.slPct);
      }
    } else {
      tp = entry * (1 - cfg.tpPct);
      if (cfg.useAtrStop && Number.isFinite(signalAtr)) {
        sl = Math.min(entry + signalAtr * cfg.atrSlMult, entry * (1 + cfg.maxSlPct));
      } else {
        sl = entry * (1 + cfg.slPct);
      }
    }

    return { tp: tp, sl: sl };
  }

  function runBacktest(highs, lows, closes, signals, config, timesMs) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var sortedSignals = signals.slice().sort(function (left, right) {
      return left.index - right.index;
    });
    var trades = [];
    var equity = cfg.initialEquity;
    var peak = equity;
    var maxDrawdown = 0;
    var equityCurve = [equity];
    var inTrade = false;
    var cooldownUntil = -1000000000;
    var signalPointer = 0;
    var side = "";
    var entryIndex = -1;
    var entry = 0;
    var tp = 0;
    var sl = 0;
    var beArmed = false;
    var signalAtr = null;
    var signalTsMs = 0;

    if (!highs.length || !lows.length || !closes.length) {
      return { summary: {}, trades: [], equityCurve: [] };
    }

    if (cfg.beLockPct >= cfg.beTriggerPct) {
      throw new Error("beLockPct must be less than beTriggerPct");
    }

    function classifySlExit() {
      if (!beArmed) {
        return "sl";
      }
      if (side === "long" && sl > entry) {
        return "be";
      }
      if (side === "short" && sl < entry) {
        return "be";
      }
      return "sl";
    }

    function closeTrade(exitIndex, exitPrice, result, exitFeeRate) {
      var notional = cfg.useCompound === false
        ? cfg.positionNotional || 10000
        : equity * cfg.compoundLeverage;
      if (cfg.useCompound !== false && cfg.compoundMaxNotional > 0) {
        notional = Math.min(notional, cfg.compoundMaxNotional);
      }

      var gross = side === "long"
        ? notional * ((exitPrice - entry) / entry)
        : notional * ((entry - exitPrice) / entry);
      var entryFee = notional * cfg.feeMarket;
      var exitFee = notional * exitFeeRate;
      var net = gross - entryFee - exitFee;
      var rawReturnPct = side === "long"
        ? ((exitPrice - entry) / entry) * 100
        : ((entry - exitPrice) / entry) * 100;

      equity += net;
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, peak - equity);
      equityCurve.push(equity);
      trades.push({
        side: side,
        entryIndex: entryIndex,
        exitIndex: exitIndex,
        entry: entry,
        exit: exitPrice,
        result: result,
        notional: notional,
        grossPnl: gross,
        netPnl: net,
        returnPct: rawReturnPct,
        barsHeld: exitIndex - entryIndex,
        equity: equity,
        tp: tp,
        sl: sl,
        signalAtr: signalAtr,
        signalTsMs: signalTsMs,
        entryTsMs: signalTsMs,
        exitTsMs: Array.isArray(timesMs) ? timesMs[exitIndex] : null
      });

      inTrade = false;
      cooldownUntil = exitIndex + cfg.cooldownBars;
    }

    for (var index = 0; index < closes.length; index += 1) {
      if (!inTrade) {
        if (index < cooldownUntil) {
          continue;
        }

        while (signalPointer < sortedSignals.length && sortedSignals[signalPointer].index < index) {
          signalPointer += 1;
        }

        if (signalPointer < sortedSignals.length && sortedSignals[signalPointer].index === index) {
          var signal = sortedSignals[signalPointer];
          side = signal.side;
          entryIndex = index;
          entry = closes[index];
          signalAtr = signal.atr;
          signalTsMs = signal.tsMs;
          var levels = computeTpSl(signal, cfg);
          tp = levels.tp;
          sl = levels.sl;
          beArmed = false;
          inTrade = true;
          signalPointer += 1;
        }
        continue;
      }

      var high = highs[index];
      var low = lows[index];

      if (side === "long") {
        if (low <= sl) {
          closeTrade(index, sl, classifySlExit(), cfg.feeMarket);
          continue;
        }
        if (high >= tp) {
          closeTrade(index, tp, "tp", cfg.feeLimit);
          continue;
        }
        if (!beArmed && high >= entry * (1 + cfg.beTriggerPct)) {
          beArmed = true;
          sl = Math.max(sl, entry * (1 + cfg.beLockPct));
        }
      } else {
        if (high >= sl) {
          closeTrade(index, sl, classifySlExit(), cfg.feeMarket);
          continue;
        }
        if (low <= tp) {
          closeTrade(index, tp, "tp", cfg.feeLimit);
          continue;
        }
        if (!beArmed && low <= entry * (1 - cfg.beTriggerPct)) {
          beArmed = true;
          sl = Math.min(sl, entry * (1 - cfg.beLockPct));
        }
      }
    }

    if (inTrade) {
      closeTrade(closes.length - 1, closes[closes.length - 1], "eod", cfg.feeMarket);
    }

    var tpCount = trades.filter(function (trade) { return trade.result === "tp"; }).length;
    var slCount = trades.filter(function (trade) { return trade.result === "sl"; }).length;
    var beCount = trades.filter(function (trade) { return trade.result === "be"; }).length;
    var eodCount = trades.filter(function (trade) { return trade.result === "eod"; }).length;
    var eodWins = trades.filter(function (trade) { return trade.result === "eod" && trade.netPnl > 0; }).length;
    var eodLosses = trades.filter(function (trade) { return trade.result === "eod" && trade.netPnl < 0; }).length;
    var eodFlats = trades.filter(function (trade) { return trade.result === "eod" && trade.netPnl === 0; }).length;
    // Closed Win Rate uses only profitable net exits and stop losses.
    // Breakeven exits and end-of-data closures are excluded from this rate.
    var netWins = trades.filter(function (trade) { return trade.result !== "eod" && trade.netPnl > 0; }).length;
    var wins = netWins;
    var losses = slCount;
    var winRateSample = netWins + slCount;
    var totalNetPnl = trades.reduce(function (sum, trade) { return sum + trade.netPnl; }, 0);
    var avgReturnPct = trades.length
      ? trades.reduce(function (sum, trade) { return sum + trade.returnPct; }, 0) / trades.length
      : 0;
    var avgBarsHeld = trades.length
      ? trades.reduce(function (sum, trade) { return sum + trade.barsHeld; }, 0) / trades.length
      : 0;

    return {
      summary: {
        count: trades.length,
        wins: wins,
        losses: losses,
        winratePct: winRateSample ? wins / winRateSample * 100 : 0,
        totalNetPnl: totalNetPnl,
        finalEquity: equity,
        maxDrawdown: maxDrawdown,
        avgReturnPct: avgReturnPct,
        avgBarsHeld: avgBarsHeld,
        tp: tpCount,
        sl: slCount,
        be: beCount,
        eod: eodCount,
        eodWins: eodWins,
        eodLosses: eodLosses,
        eodFlats: eodFlats,
        useCompound: cfg.useCompound !== false,
        compoundLeverage: cfg.useCompound === false ? null : cfg.compoundLeverage,
        compoundMaxNotional: cfg.useCompound === false ? null : cfg.compoundMaxNotional,
        positionNotionalFixed: cfg.useCompound === false ? cfg.positionNotional : null
      },
      trades: trades,
      equityCurve: equityCurve
    };
  }

  function detectActiveTrade(backtest) {
    var trades = backtest.trades || [];
    var lastTrade = trades[trades.length - 1];

    return lastTrade && lastTrade.result === "eod" ? lastTrade : null;
  }

  function normalizeActiveSignal(activeTrade, config) {
    if (!activeTrade) {
      return null;
    }

    var cfg = Object.assign({}, STRATEGY, config || {});
    var side = activeTrade.side;
    var entry = activeTrade.entry;
    var tp = activeTrade.tp;
    var sl = activeTrade.sl;

    if (side !== "long" && side !== "short") {
      return null;
    }

    if (!Number.isFinite(tp) || !Number.isFinite(sl)) {
      var levels = computeTpSl({
        side: side,
        price: entry,
        atr: activeTrade.signalAtr
      }, cfg);
      tp = levels.tp;
      sl = levels.sl;
    }

    return {
      side: side,
      entry: entry,
      tp: tp,
      sl: sl,
      beTriggerPct: cfg.beTriggerPct,
      beLockPct: cfg.beLockPct,
      beMoved: false,
      tsMs: activeTrade.entryTsMs || activeTrade.signalTsMs || 0
    };
  }

  function findLastCrossTs(times, fast, slow) {
    var previous = null;
    var lastCross = null;

    for (var index = 0; index < times.length; index += 1) {
      var diff = fast[index] - slow[index];
      var current = diff > 0 ? 1 : diff < 0 ? -1 : 0;

      if (previous === null) {
        previous = current;
        continue;
      }

      if (current !== 0 && previous !== 0 && current !== previous) {
        lastCross = times[index];
      } else if (previous === 0 && current !== 0) {
        lastCross = times[index];
      }

      if (current !== 0) {
        previous = current;
      }
    }

    return lastCross;
  }

  function analyze(candles, options) {
    var cfg = Object.assign({}, STRATEGY, options || {});
    var normalized = dedupeCandles(candles);
    var completed = completeCandles(normalized, cfg.intervalSec);
    var lists = candleLists(completed);
    var signals = generateSignals(lists.times, lists.highs, lists.lows, lists.closes, lists.volumes, cfg);
    var backtest = runBacktest(lists.highs, lists.lows, lists.closes, signals, cfg, lists.times);
    var activeTrade = detectActiveTrade(backtest);
    var activeSignal = normalizeActiveSignal(activeTrade, cfg);
    var chartCandles = completed.slice(-cfg.chartPoints);
    var chartLists = candleLists(chartCandles);
    var emaFastValues = ema(chartLists.closes, cfg.emaFast);
    var emaSlowValues = ema(chartLists.closes, cfg.emaSlow);
    var rsiValues = rsi(chartLists.closes, cfg.rsiPeriod);
    var latestClose = chartLists.closes[chartLists.closes.length - 1];
    var latestRsi = rsiValues[rsiValues.length - 1];
    var lastFast = emaFastValues[emaFastValues.length - 1];
    var lastSlow = emaSlowValues[emaSlowValues.length - 1];
    var trend = "Neutral";
    if (Number.isFinite(lastFast) && Number.isFinite(lastSlow)) {
      trend = lastFast > lastSlow ? "Bullish momentum" : "Bearish momentum";
    }
    var highClose = chartLists.closes.reduce(function (max, value) {
      return Math.max(max, value);
    }, -Infinity);
    var lowClose = chartLists.closes.reduce(function (min, value) {
      return Math.min(min, value);
    }, Infinity);
    var lastClosedTrade = backtest.trades
      .slice()
      .reverse()
      .find(function (trade) {
        return trade.result !== "eod";
      }) || null;

    return {
      config: cfg,
      candles: completed,
      chartCandles: chartCandles,
      chart: {
        emaFast: emaFastValues,
        emaSlow: emaSlowValues,
        rsi: rsiValues,
        lastCrossTs: findLastCrossTs(chartLists.times, emaFastValues, emaSlowValues)
      },
      signals: signals,
      backtest: backtest,
      activeSignal: activeSignal,
      lastClosedTrade: lastClosedTrade,
      summary: {
        lastPrice: latestClose,
        latestRsi: latestRsi,
        trend: trend,
        highClose: highClose,
        lowClose: lowClose,
        rawSignalCount: signals.length,
        tradeCount: backtest.summary.count || 0
      }
    };
  }

  return {
    STRATEGY: STRATEGY,
    adx: adx,
    analyze: analyze,
    atr: atr,
    candleLists: candleLists,
    completeCandles: completeCandles,
    computeTpSl: computeTpSl,
    dedupeCandles: dedupeCandles,
    ema: ema,
    findLastCrossTs: findLastCrossTs,
    formatMoney: formatMoney,
    formatPercent: formatPercent,
    generateSignals: generateSignals,
    normalizeProductId: normalizeProductId,
    parseCoinbaseCandles: parseCoinbaseCandles,
    rsi: rsi,
    runBacktest: runBacktest
  };
});
