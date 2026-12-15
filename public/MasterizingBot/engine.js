(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("../assets/bot1-engine.js"), require("../Exhaustion/engine.js"));
  } else {
    root.MasterizingBot = factory(root.BetaBotScalping, root.BtcExhaustion);
  }
})(typeof self !== "undefined" ? self : this, function (bot, exhaustion) {
  "use strict";

  if (!bot || !exhaustion) {
    throw new Error("Masterizing Bot requires BetaBotScalping and BtcExhaustion engines.");
  }

  var STRATEGY = Object.assign({}, bot.STRATEGY, {
    name: "Masterizing Bot",
    strategyProfileId: "masterizing-exit-1325-be003-sl4-pause2160-rsihealth10-risk25-20260903",
    fullHistoryNoRepaint: true,
    tpPct: 0.01325,
    beTriggerPct: 0.010,
    beLockPct: 0.0003,
    exhaustionIntervalMs: 15 * 60 * 1000,
    exhaustionTakeProfitPct: 0.011,
    exhaustionProfitProtectPct: 0.0017,
    useExhaustionDynamicTp: false,
    useExhaustionProfitProtection: false,
    exhaustionExitLookback: 8,
    exhaustionExitMinCount: 2,
    exhaustionExitMinScore: 70,
    exhaustionExitStrongScore: 80,
    exhaustionExtremeScore: 90,
    useExhaustionVolumeClusterExit: false,
    exhaustionExitVolumeClusterMinRvol: 6,
    exhaustionExitVolumeClusterMinHighRvolCount: 1,
    exhaustionExitVolumeClusterRequireLatestHighVolume: true,
    exhaustionExitVolumeClusterImpulseLookback: 16,
    exhaustionExitVolumeClusterImpulseMultiplier: 1.5,
    exhaustionExtremeEntryLookback: 8,
    exhaustionExtremeEntryMinCount: 2,
    useExhaustionEntries: false,
    exhaustionEntryMinScore: 68,
    useTrendVwapExhaustionEntries: false,
    useExtremeClusterExhaustionEntries: false,
    useVolumeClusterExhaustionEntries: false,
    exhaustionClusterVolumeMinRvol: 1.8,
    exhaustionClusterVolumeMinHighRvolCount: 1,
    exhaustionClusterVolumeRequireLatestHighVolume: true,
    exhaustionClusterVolumeImpulseLookback: 16,
    exhaustionClusterVolumeImpulseMultiplier: 1.35,
    exhaustionEntryRequireEmaConfirmation: true,
    exhaustionEntryAllowedScoreRanges: [
      { min: 68, max: 74 }
    ],
    useExhaustionEntryConfirmation: true,
    useExhaustionConflictFilter: true,
    exhaustionConflictLookback: 4,
    exhaustionConflictMinCount: 2,
    exhaustionConflictMinScore: 66,
    exhaustionConflictStrongScore: 70,
    useAtrStop: true,
    atrSlMult: 18,
    maxSlPct: 0.03,
    slCooldownBars: 60,
    useCompletedSlPause: true,
    completedSlPauseThreshold: 4,
    completedSlPauseBars: 2160,
    usePlainRsiHealthRisk: true,
    plainRsiHealthWindow: 10,
    plainRsiHealthMinWinratePct: 50,
    plainRsiHealthRiskMultiplier: 0.25,
    plainRsiHealthRecovery: "tp",
    useStaleHoldCleanup: true,
    staleHoldBars: 1920,
    staleHoldMaxMfePct: 0.25,
    useFibZoneWaitEntries: true,
    fibWaitBars: 720,
    fibLookbackBars: 1440,
    fibMaxRetraceBars: 540,
    fibMinImpulsePct: 1.05,
    fibZones: [
      [0.58, 0.66],
      [0.75, 0.786]
    ],
    fibKeepUnmappedSignals: true,
    fibKeepMissedSignals: false,
    // Compatibility field for the local ledger and older study code. Zero means
    // the causal no-repaint policy applies from the first available candle.
    fibNoRepaintStartMs: 0,
    fibRequireTrend: true,
    usePlainRsiContextRecovery: true,
    plainRsiRecoveryMaxWaitBars: 240,
    plainRsiRecoveryDirectionalBodyRatio: 0.35,
    plainRsiRecoveryMinAdx: 22,
    plainRsiRecoveryMaxEmaDistanceAtr: 1.0,
    plainRsiRecoveryRsiTurn: 3,
    plainRsiRecoveryRsiLookbackBars: 10,
    plainRsiRecoveryAdxRiseLookbackBars: 3,
    plainRsiRecovery15mFast: 13,
    plainRsiRecovery15mSlow: 34,
    plainRsiRecovery4hFast: 8,
    plainRsiRecovery4hSlow: 21,
    useSplitTakeProfit: false,
    splitTp1Pct: 0.012,
    splitTp2Pct: 0.015,
    splitTp1SizePct: 0.5,
    blockedEntrySessions: [],
    blockedEntryHoursEt: [12, 23],
    blockedEntrySessionEdges: [
      { session: "new_york", edge: "last", minutes: 90 }
    ],
    useRegimeBreakEvenBehavior: true,
    useLongBreakEvenOverride: true,
    longBeTriggerPct: 0.010,
    longBeLockPct: 0.0003,
    useShortBreakEvenOverride: true,
    shortBeTriggerPct: 0.010,
    shortBeLockPct: 0.0003,
    regimeExpansionRangeRatio: 1.15,
    regimePostMove720Pct: 2.0,
    compoundMaxNotional: 1000000,
    compoundMaxBtc: 10,
    chartPoints: 2880
  });

  function aggregateToExhaustionCandles(candles, intervalMs) {
    var buckets = {};

    candles.forEach(function (candle) {
      var time = Math.floor(candle.openTime / intervalMs) * intervalMs;

      if (!buckets[time]) {
        buckets[time] = {
          time: time,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: candle.volume
        };
        return;
      }

      buckets[time].high = Math.max(buckets[time].high, candle.high);
      buckets[time].low = Math.min(buckets[time].low, candle.low);
      buckets[time].close = candle.close;
      buckets[time].volume += candle.volume;
    });

    return Object.keys(buckets)
      .map(Number)
      .sort(function (left, right) {
        return left - right;
      })
      .map(function (time) {
        return buckets[time];
      });
  }

  function buildConfirmedStructureSeries(candles, span, maxAge) {
    var pivotSpan = Math.max(1, Math.round(Number(span) || 1));
    var pivotMaxAge = Math.max(1, Math.round(Number(maxAge) || 1));
    var output = new Array(candles.length).fill("neutral");
    var pivotHighs = [];
    var pivotLows = [];

    function isPivot(candidateIndex, mode) {
      var value = Number(candles[candidateIndex] && candles[candidateIndex][mode]);

      if (!Number.isFinite(value)) {
        return false;
      }
      for (var cursor = candidateIndex - pivotSpan; cursor <= candidateIndex + pivotSpan; cursor += 1) {
        if (cursor === candidateIndex) {
          continue;
        }
        var other = Number(candles[cursor] && candles[cursor][mode]);
        if (!Number.isFinite(other)) {
          return false;
        }
        if (mode === "high" ? value <= other : value >= other) {
          return false;
        }
      }
      return true;
    }

    for (var index = 0; index < candles.length; index += 1) {
      var candidateIndex = index - pivotSpan;
      var latestHigh;
      var previousHigh;
      var latestLow;
      var previousLow;

      if (candidateIndex >= pivotSpan && candidateIndex + pivotSpan <= index) {
        if (isPivot(candidateIndex, "high")) {
          pivotHighs.push({ index: candidateIndex, value: Number(candles[candidateIndex].high) });
          if (pivotHighs.length > 4) {
            pivotHighs.shift();
          }
        }
        if (isPivot(candidateIndex, "low")) {
          pivotLows.push({ index: candidateIndex, value: Number(candles[candidateIndex].low) });
          if (pivotLows.length > 4) {
            pivotLows.shift();
          }
        }
      }

      if (pivotHighs.length < 2 || pivotLows.length < 2) {
        continue;
      }
      latestHigh = pivotHighs[pivotHighs.length - 1];
      previousHigh = pivotHighs[pivotHighs.length - 2];
      latestLow = pivotLows[pivotLows.length - 1];
      previousLow = pivotLows[pivotLows.length - 2];
      if (index - latestHigh.index > pivotMaxAge || index - latestLow.index > pivotMaxAge) {
        continue;
      }
      if (latestHigh.value > previousHigh.value && latestLow.value > previousLow.value) {
        output[index] = "bull";
      } else if (latestHigh.value < previousHigh.value && latestLow.value < previousLow.value) {
        output[index] = "bear";
      }
    }

    return output;
  }

  function buildTopDownTrendFrame(candles, options) {
    var opts = options || {};
    var minutes = Math.max(1, Math.round(Number(opts.minutes) || 15));
    var intervalMs = minutes * 60 * 1000;
    var fastPeriod = Math.max(2, Math.round(Number(opts.fastPeriod) || 21));
    var slowPeriod = Math.max(fastPeriod + 1, Math.round(Number(opts.slowPeriod) || 55));
    var adxPeriod = Math.max(2, Math.round(Number(opts.adxPeriod) || 14));
    var aggregated = aggregateToExhaustionCandles(candles || [], intervalMs);
    var closes = aggregated.map(function (candle) { return Number(candle.close); });
    var highs = aggregated.map(function (candle) { return Number(candle.high); });
    var lows = aggregated.map(function (candle) { return Number(candle.low); });

    return {
      minutes: minutes,
      intervalMs: intervalMs,
      candles: aggregated,
      times: aggregated.map(function (candle) { return Number(candle.time); }),
      fast: bot.ema(closes, fastPeriod),
      slow: bot.ema(closes, slowPeriod),
      adx: bot.adx(highs, lows, closes, adxPeriod),
      structure: buildConfirmedStructureSeries(
        aggregated,
        Math.max(1, Math.round(Number(opts.pivotSpan) || 3)),
        Math.max(1, Math.round(Number(opts.maxStructureAge) || 24))
      ),
      fastPeriod: fastPeriod,
      slowPeriod: slowPeriod,
      adxPeriod: adxPeriod
    };
  }

  function completedTopDownIndex(signal, timeframe) {
    var tsMs = Number(signal && signal.tsMs);
    var completedBucket;
    var low = 0;
    var high;
    var result = -1;

    if (!Number.isFinite(tsMs) || !timeframe || !Array.isArray(timeframe.times)) {
      return -1;
    }
    completedBucket = Math.floor(tsMs / timeframe.intervalMs) * timeframe.intervalMs - timeframe.intervalMs;
    high = timeframe.times.length - 1;
    while (low <= high) {
      var middle = Math.floor((low + high) / 2);
      if (timeframe.times[middle] <= completedBucket) {
        result = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    return result;
  }

  function topDownTrendState(signal, timeframe) {
    var index = completedTopDownIndex(signal, timeframe);
    var fast = index >= 0 ? Number(timeframe.fast[index]) : NaN;
    var slow = index >= 0 ? Number(timeframe.slow[index]) : NaN;
    var close = index >= 0 && timeframe.candles[index] ? Number(timeframe.candles[index].close) : NaN;
    var adx = index >= 0 && Array.isArray(timeframe.adx) ? Number(timeframe.adx[index]) : NaN;
    var emaDirection = Number.isFinite(fast) && Number.isFinite(slow)
      ? fast > slow ? "bull" : fast < slow ? "bear" : "neutral"
      : "neutral";

    return {
      index: index,
      time: index >= 0 ? timeframe.times[index] : null,
      emaDirection: emaDirection,
      structureDirection: index >= 0 ? timeframe.structure[index] || "neutral" : "neutral",
      fast: fast,
      slow: slow,
      adx: adx,
      spreadPct: Number.isFinite(close) && close !== 0 && Number.isFinite(fast) && Number.isFinite(slow)
        ? Math.abs(fast - slow) / close * 100
        : null
    };
  }

  function passesTopDownTrendPolicy(signal, fifteenMinute, fourHour, policy) {
    var expected = signal && signal.side === "long" ? "bull" : signal && signal.side === "short" ? "bear" : "neutral";
    var opposed = expected === "bull" ? "bear" : expected === "bear" ? "bull" : "neutral";
    var fifteenState = topDownTrendState(signal, fifteenMinute);
    var fourHourState = topDownTrendState(signal, fourHour);
    var mode = policy || "strict_consensus";

    if (expected === "neutral" || fifteenState.index < 0 || fourHourState.index < 0) {
      return false;
    }
    if (fifteenState.emaDirection !== expected || fifteenState.structureDirection === opposed) {
      return false;
    }

    if (mode === "transition_aware") {
      if (fourHourState.emaDirection === expected) {
        return fourHourState.structureDirection !== opposed;
      }
      return fifteenState.structureDirection === expected && fourHourState.structureDirection === "neutral";
    }

    return fourHourState.emaDirection === expected &&
      fourHourState.structureDirection !== opposed &&
      (fifteenState.structureDirection === expected || fourHourState.structureDirection === expected);
  }

  function signalIsFibAdjusted(signal) {
    return Number.isFinite(Number(signal && signal.fibOriginalIndex)) ||
      /\bFib\b/i.test(String(signal && (signal.entryReason || signal.label) || ""));
  }

  function expectedSignalDirection(signal) {
    return signal && signal.side === "long"
      ? "bull"
      : signal && signal.side === "short"
        ? "bear"
        : "neutral";
  }

  function oppositeSignalDirection(direction) {
    return direction === "bull" ? "bear" : direction === "bear" ? "bull" : "neutral";
  }

  function completedTrendContext(signal, fifteenMinute, fourHour) {
    var expected = expectedSignalDirection(signal);

    return {
      expected: expected,
      opposed: oppositeSignalDirection(expected),
      fifteen: topDownTrendState(signal, fifteenMinute),
      fourHour: topDownTrendState(signal, fourHour)
    };
  }

  function trendStateConfirmedOpposed(state, context) {
    return !!state && state.emaDirection === context.opposed && state.structureDirection === context.opposed;
  }

  function trendStateAvailable(state) {
    return !!state && state.index >= 0 && Number.isFinite(state.spreadPct);
  }

  function plainRsiHasDualEmaOpposition(signal, fifteenMinute, fourHour) {
    var context;

    if (!signal || signalIsFibAdjusted(signal)) {
      return false;
    }

    context = completedTrendContext(signal, fifteenMinute, fourHour);
    if (context.expected === "neutral" || !trendStateAvailable(context.fifteen) || !trendStateAvailable(context.fourHour)) {
      return false;
    }

    return context.fifteen.emaDirection === context.opposed &&
      context.fourHour.emaDirection === context.opposed;
  }

  function recoveryContextReady(signal, fifteenMinute, fourHour) {
    var context = completedTrendContext(signal, fifteenMinute, fourHour);

    if (trendStateConfirmedOpposed(context.fifteen, context) && trendStateConfirmedOpposed(context.fourHour, context)) {
      return false;
    }
    return !trendStateConfirmedOpposed(context.fifteen, context);
  }

  function directionalBodyConfirms(side, threshold, candle, previous) {
    var open = Number(candle && candle.open);
    var high = Number(candle && candle.high);
    var low = Number(candle && candle.low);
    var close = Number(candle && candle.close);
    var previousOpen = Number(previous && previous.open);
    var previousHigh = Number(previous && previous.high);
    var previousLow = Number(previous && previous.low);
    var previousClose = Number(previous && previous.close);
    var range = high - low;
    var body = Math.abs(close - open);
    var bodyRatio = range > 0 ? body / range : 0;
    var directional = side === "long" ? close > open : close < open;

    if (![open, high, low, close, previousOpen, previousHigh, previousLow, previousClose].every(Number.isFinite)) {
      return false;
    }
    return directional && bodyRatio >= threshold;
  }

  function recoveryRsiTurned(side, index, rsiValues, threshold, lookbackBars) {
    var current = Number(rsiValues[index]);
    var start = Math.max(0, index - lookbackBars);
    var reference = side === "long" ? Infinity : -Infinity;
    var cursor;
    var value;

    if (!Number.isFinite(current) || threshold <= 0) {
      return threshold <= 0;
    }
    for (cursor = start; cursor < index; cursor += 1) {
      value = Number(rsiValues[cursor]);
      if (Number.isFinite(value)) {
        reference = side === "long" ? Math.min(reference, value) : Math.max(reference, value);
      }
    }
    return Number.isFinite(reference) && (side === "long"
      ? current - reference >= threshold
      : reference - current >= threshold);
  }

  function plainRsiRecoveryOneMinuteReady(side, index, indicators, config) {
    var close = Number(indicators.lists.closes[index]);
    var atrValue = Number(indicators.atr[index]);
    var fast = Number(indicators.emaFast[index]);
    var slow = Number(indicators.emaSlow[index]);
    var adxValue = Number(indicators.adx[index]);
    var adxLookback = Math.max(1, Math.round(config.plainRsiRecoveryAdxRiseLookbackBars || 3));
    var priorAdx = Number(indicators.adx[Math.max(0, index - adxLookback)]);
    var trendAligned = side === "long" ? fast > slow : fast < slow;
    var distanceAtr = Number.isFinite(close) && Number.isFinite(fast) && Number.isFinite(atrValue) && atrValue > 0
      ? Math.abs(close - fast) / atrValue
      : null;
    var minimumAdx = Number.isFinite(config.plainRsiRecoveryMinAdx) ? config.plainRsiRecoveryMinAdx : 22;
    var maximumDistance = Number.isFinite(config.plainRsiRecoveryMaxEmaDistanceAtr)
      ? config.plainRsiRecoveryMaxEmaDistanceAtr
      : 1.0;
    var rsiTurn = Number.isFinite(config.plainRsiRecoveryRsiTurn) ? config.plainRsiRecoveryRsiTurn : 3;
    var rsiLookback = Math.max(1, Math.round(config.plainRsiRecoveryRsiLookbackBars || 10));

    if (!trendAligned || !Number.isFinite(adxValue) || adxValue < minimumAdx || !Number.isFinite(priorAdx) || adxValue <= priorAdx) {
      return false;
    }
    if (!Number.isFinite(distanceAtr) || distanceAtr > maximumDistance) {
      return false;
    }
    return recoveryRsiTurned(side, index, indicators.rsi, rsiTurn, rsiLookback);
  }

  function applyPlainRsiContextRecovery(signals, candles, lists, config, context) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var sourceSignals = signals || [];
    var output = [];
    var diagnostics = {
      eligible: 0,
      recovered: 0,
      expired: 0
    };
    var fifteenMinute;
    var fourHour;
    var indicators;
    var maximumWait;
    var bodyThreshold;

    if (!cfg.usePlainRsiContextRecovery || !sourceSignals.length) {
      return sourceSignals.slice();
    }

    fifteenMinute = buildTopDownTrendFrame(candles, {
      minutes: 15,
      fastPeriod: cfg.plainRsiRecovery15mFast || 13,
      slowPeriod: cfg.plainRsiRecovery15mSlow || 34,
      adxPeriod: 14,
      pivotSpan: 2,
      maxStructureAge: 32
    });
    fourHour = buildTopDownTrendFrame(candles, {
      minutes: 240,
      fastPeriod: cfg.plainRsiRecovery4hFast || 8,
      slowPeriod: cfg.plainRsiRecovery4hSlow || 21,
      adxPeriod: 14,
      pivotSpan: 2,
      maxStructureAge: 12
    });
    indicators = {
      lists: lists,
      atr: bot.atr(lists.highs, lists.lows, lists.closes, cfg.atrPeriod || 14),
      adx: bot.adx(lists.highs, lists.lows, lists.closes, cfg.adxPeriod || 14),
      rsi: bot.rsi(lists.closes, cfg.rsiPeriod || 14),
      emaFast: bot.ema(lists.closes, cfg.emaFast || 55),
      emaSlow: bot.ema(lists.closes, cfg.emaSlow || 200)
    };
    maximumWait = Math.max(1, Math.round(cfg.plainRsiRecoveryMaxWaitBars || 720));
    bodyThreshold = Number.isFinite(cfg.plainRsiRecoveryDirectionalBodyRatio)
      ? cfg.plainRsiRecoveryDirectionalBodyRatio
      : 0.35;

    sourceSignals.forEach(function (signal) {
      var recovered = null;
      var wait;

      if (!plainRsiHasDualEmaOpposition(signal, fifteenMinute, fourHour)) {
        output.push(signal);
        return;
      }

      diagnostics.eligible += 1;
      for (wait = 1; wait <= maximumWait; wait += 1) {
        var index = signal.index + wait;
        var candle = candles[index];
        var previous = candles[index - 1];
        var tsMs = lists.times[index];
        var candidate;
        var atrValue;

        if (!candle || !previous) {
          break;
        }
        candidate = Object.assign({}, signal, {
          index: index,
          tsMs: tsMs
        });
        if (!recoveryContextReady(candidate, fifteenMinute, fourHour)) {
          continue;
        }
        if (!directionalBodyConfirms(signal.side, bodyThreshold, candle, previous)) {
          continue;
        }
        if (!plainRsiRecoveryOneMinuteReady(signal.side, index, indicators, cfg)) {
          continue;
        }
        if (isTimestampEntryBlocked(tsMs, cfg)) {
          continue;
        }

        atrValue = indicators.atr[index];
        recovered = Object.assign(candidate, {
          price: lists.closes[index],
          atr: atrValue,
          atrPct: Number.isFinite(atrValue) && lists.closes[index] !== 0 ? atrValue / lists.closes[index] : null,
          adx: indicators.adx[index],
          contextRecoveryOriginalIndex: signal.index,
          contextRecoveryOriginalTsMs: signal.tsMs || lists.times[signal.index] || null,
          contextRecoveryWaitBars: wait,
          contextRecoveryPolicy: "plain_rsi_dual_ema_directional_720_pullback",
          entryReason: (signal.entryReason || signal.label || "Mode 1 RSI trend") + " | context recovery " + wait + "b"
        });
        break;
      }

      if (recovered) {
        diagnostics.recovered += 1;
        output.push(recovered);
      } else {
        diagnostics.expired += 1;
      }
    });

    if (context) {
      context.plainRsiRecovery = diagnostics;
    }
    return uniqueSignalsByIndex(output).sort(function (left, right) {
      if (left.index !== right.index) {
        return left.index - right.index;
      }
      return left.source === "exhaustion" ? -1 : 1;
    });
  }

  function buildExhaustionContext(candles, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var intervalMs = cfg.exhaustionIntervalMs;
    var exhaustionCandles = aggregateToExhaustionCandles(candles, intervalMs);
    var analysis = exhaustionCandles.length >= 12
      ? exhaustion.analyzeCandles(exhaustionCandles, cfg.exhaustionOptions || {})
      : { candles: exhaustionCandles, footprints: [], summary: {} };
    var byIndex = new Array(candles.length).fill(null);
    var markers = [];
    var pointer = 0;
    var active = null;

    candles.forEach(function (candle, index) {
      while (
        pointer < analysis.footprints.length &&
        analysis.footprints[pointer].time + intervalMs <= candle.openTime
      ) {
        active = analysis.footprints[pointer];
        if (active.signal.bias !== "neutral") {
          markers.push({
            time: active.time + intervalMs,
            price: active.close,
            signal: active.signal
          });
        }
        pointer += 1;
      }

      byIndex[index] = active;
    });

    return {
      analysis: analysis,
      byIndex: byIndex,
      markers: markers,
      filteredSignals: []
    };
  }

  function buildFootprintPositions(footprints) {
    var positions = {};

    footprints.forEach(function (footprint, index) {
      positions[footprint.time] = index;
    });

    return positions;
  }

  function opposingBiasForSide(side) {
    return side === "short" ? "bottom" : side === "long" ? "top" : "neutral";
  }

  function sideForFootprintBias(bias) {
    return bias === "bottom" ? "long" : bias === "top" ? "short" : "";
  }

  function scoreAllowedForExhaustionEntry(score, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var ranges = cfg.exhaustionEntryAllowedScoreRanges;

    if (!Array.isArray(ranges) || !ranges.length) {
      return true;
    }

    return ranges.some(function (range) {
      var min = Number.isFinite(range.min) ? range.min : -Infinity;
      var max = Number.isFinite(range.max) ? range.max : Infinity;

      return score >= min && score <= max;
    });
  }

  function emaConfirmedForEntry(side, close, emaFastValue) {
    return side === "long"
      ? Number.isFinite(emaFastValue) && close > emaFastValue
      : side === "short"
        ? Number.isFinite(emaFastValue) && close < emaFastValue
        : false;
  }

  function exhaustionConflictForSignal(signal, context, config, footprintPositions) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var footprints = context && context.analysis ? context.analysis.footprints || [] : [];
    var activeFootprint = context && context.byIndex ? context.byIndex[signal.index] : null;
    var positions = footprintPositions || buildFootprintPositions(footprints);
    var position = activeFootprint ? positions[activeFootprint.time] : null;
    var opposingBias = opposingBiasForSide(signal.side);
    var lookback = Math.max(1, Math.round(cfg.exhaustionConflictLookback || 1));
    var minCount = Math.max(1, Math.round(cfg.exhaustionConflictMinCount || 1));
    var minScore = Number.isFinite(cfg.exhaustionConflictMinScore) ? cfg.exhaustionConflictMinScore : 68;
    var strongScore = Number.isFinite(cfg.exhaustionConflictStrongScore) ? cfg.exhaustionConflictStrongScore : 82;
    var recent;
    var opposing;
    var strongestScore;

    if (!cfg.useExhaustionConflictFilter || opposingBias === "neutral" || !Number.isFinite(position)) {
      return null;
    }

    recent = footprints.slice(Math.max(0, position - lookback + 1), position + 1);
    opposing = recent.filter(function (footprint) {
      return (
        footprint.signal &&
        footprint.signal.bias === opposingBias &&
        footprint.signal.score >= minScore
      );
    });

    if (!opposing.length) {
      return null;
    }

    strongestScore = opposing.reduce(function (max, footprint) {
      return Math.max(max, footprint.signal.score || 0);
    }, 0);

    if (opposing.length < minCount && strongestScore < strongScore) {
      return null;
    }

    return {
      bias: opposingBias,
      count: opposing.length,
      lookback: lookback,
      strongestScore: Math.round(strongestScore),
      latestTime: opposing[opposing.length - 1].time,
      reason: opposingBias + "_exhaustion_conflict"
    };
  }

  function exhaustionClusterForSide(side, index, context, config, footprintPositions, purpose) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var footprints = context && context.analysis ? context.analysis.footprints || [] : [];
    var activeFootprint = context && context.byIndex ? context.byIndex[index] : null;
    var positions = footprintPositions || buildFootprintPositions(footprints);
    var position = activeFootprint ? positions[activeFootprint.time] : null;
    var opposingBias = opposingBiasForSide(side);
    var lookback = Math.max(1, Math.round(
      purpose === "exit" ? cfg.exhaustionExitLookback || 1 : cfg.exhaustionConflictLookback || 1
    ));
    var minCount = Math.max(1, Math.round(
      purpose === "exit" ? cfg.exhaustionExitMinCount || 1 : cfg.exhaustionConflictMinCount || 1
    ));
    var minScore = Number.isFinite(purpose === "exit" ? cfg.exhaustionExitMinScore : cfg.exhaustionConflictMinScore)
      ? purpose === "exit" ? cfg.exhaustionExitMinScore : cfg.exhaustionConflictMinScore
      : purpose === "exit" ? 70 : 68;
    var strongScore = Number.isFinite(purpose === "exit" ? cfg.exhaustionExitStrongScore : cfg.exhaustionConflictStrongScore)
      ? purpose === "exit" ? cfg.exhaustionExitStrongScore : cfg.exhaustionConflictStrongScore
      : purpose === "exit" ? 80 : 82;
    var recent;
    var opposing;
    var strongestScore;

    if (opposingBias === "neutral" || !Number.isFinite(position)) {
      return null;
    }

    recent = footprints.slice(Math.max(0, position - lookback + 1), position + 1);
    opposing = recent.filter(function (footprint) {
      return (
        footprint.signal &&
        footprint.signal.bias === opposingBias &&
        footprint.signal.score >= minScore
      );
    });

    if (!opposing.length) {
      return null;
    }

    strongestScore = opposing.reduce(function (max, footprint) {
      return Math.max(max, footprint.signal.score || 0);
    }, 0);

    if (opposing.length < minCount && strongestScore < strongScore) {
      return null;
    }

    return {
      bias: opposingBias,
      count: opposing.length,
      lookback: lookback,
      minScore: minScore,
      strongScore: strongScore,
      strongestScore: Math.round(strongestScore),
      latestTime: opposing[opposing.length - 1].time,
      reason: opposingBias + "_exhaustion_" + purpose
    };
  }

  function sameBiasExtremeCluster(bias, index, context, config, footprintPositions) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var footprints = context && context.analysis ? context.analysis.footprints || [] : [];
    var activeFootprint = context && context.byIndex ? context.byIndex[index] : null;
    var positions = footprintPositions || buildFootprintPositions(footprints);
    var position = activeFootprint ? positions[activeFootprint.time] : null;
    var lookback = Math.max(1, Math.round(cfg.exhaustionExtremeEntryLookback || 1));
    var minCount = Math.max(2, Math.round(cfg.exhaustionExtremeEntryMinCount || 2));
    var minScore = Number.isFinite(cfg.exhaustionEntryMinScore) ? cfg.exhaustionEntryMinScore : 68;
    var extremeScore = Number.isFinite(cfg.exhaustionExtremeScore) ? cfg.exhaustionExtremeScore : 90;
    var recent;
    var matching;
    var strongestScore;

    if ((bias !== "top" && bias !== "bottom") || !Number.isFinite(position)) {
      return null;
    }

    recent = footprints.slice(Math.max(0, position - lookback + 1), position + 1);
    matching = recent.filter(function (footprint) {
      return (
        footprint.signal &&
        footprint.signal.bias === bias &&
        footprint.signal.score >= minScore
      );
    });

    if (matching.length < minCount) {
      return null;
    }

    strongestScore = matching.reduce(function (max, footprint) {
      return Math.max(max, footprint.signal.score || 0);
    }, 0);

    if (strongestScore < extremeScore) {
      return null;
    }

    return {
      bias: bias,
      count: matching.length,
      lookback: lookback,
      minScore: minScore,
      extremeScore: extremeScore,
      strongestScore: Math.round(strongestScore),
      latestTime: matching[matching.length - 1].time,
      reason: bias + "_extreme_exhaustion_cluster"
    };
  }

  function sameBiasVolumeCluster(bias, index, context, config, footprintPositions) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var footprints = context && context.analysis ? context.analysis.footprints || [] : [];
    var activeFootprint = context && context.byIndex ? context.byIndex[index] : null;
    var positions = footprintPositions || buildFootprintPositions(footprints);
    var position = activeFootprint ? positions[activeFootprint.time] : null;
    var lookback = Math.max(1, Math.round(cfg.exhaustionExtremeEntryLookback || 1));
    var minCount = Math.max(2, Math.round(cfg.exhaustionExtremeEntryMinCount || 2));
    var minScore = Number.isFinite(cfg.exhaustionEntryMinScore) ? cfg.exhaustionEntryMinScore : 68;
    var minRvol = Number.isFinite(cfg.exhaustionClusterVolumeMinRvol)
      ? cfg.exhaustionClusterVolumeMinRvol
      : 1.8;
    var minHighRvolCount = Math.max(1, Math.round(cfg.exhaustionClusterVolumeMinHighRvolCount || 1));
    var requireLatestHighVolume = cfg.exhaustionClusterVolumeRequireLatestHighVolume !== false;
    var impulseLookback = Math.max(2, Math.round(cfg.exhaustionClusterVolumeImpulseLookback || 16));
    var impulseMultiplier = Number.isFinite(cfg.exhaustionClusterVolumeImpulseMultiplier)
      ? cfg.exhaustionClusterVolumeImpulseMultiplier
      : 1.35;
    var recent;
    var matching;
    var highVolume;
    var strongestScore;
    var maxRvol;
    var latestRvol;
    var priorRvols;
    var priorAverageRvol;

    if ((bias !== "top" && bias !== "bottom") || !Number.isFinite(position)) {
      return null;
    }

    latestRvol = Number.isFinite(activeFootprint.rvol) ? activeFootprint.rvol : 0;
    if (requireLatestHighVolume && latestRvol < minRvol) {
      return null;
    }

    priorRvols = footprints
      .slice(Math.max(0, position - impulseLookback), position)
      .map(function (footprint) {
        return footprint.rvol;
      })
      .filter(Number.isFinite);
    priorAverageRvol = priorRvols.length
      ? priorRvols.reduce(function (sum, value) { return sum + value; }, 0) / priorRvols.length
      : null;

    if (
      Number.isFinite(priorAverageRvol) &&
      priorAverageRvol > 0 &&
      impulseMultiplier > 0 &&
      latestRvol < priorAverageRvol * impulseMultiplier
    ) {
      return null;
    }

    recent = footprints.slice(Math.max(0, position - lookback + 1), position + 1);
    matching = recent.filter(function (footprint) {
      return (
        footprint.signal &&
        footprint.signal.bias === bias &&
        footprint.signal.score >= minScore
      );
    });

    if (matching.length < minCount) {
      return null;
    }

    highVolume = matching.filter(function (footprint) {
      return Number.isFinite(footprint.rvol) && footprint.rvol >= minRvol;
    });

    if (highVolume.length < minHighRvolCount) {
      return null;
    }

    strongestScore = matching.reduce(function (max, footprint) {
      return Math.max(max, footprint.signal.score || 0);
    }, 0);
    maxRvol = highVolume.reduce(function (max, footprint) {
      return Math.max(max, footprint.rvol || 0);
    }, 0);

    return {
      bias: bias,
      count: matching.length,
      highVolumeCount: highVolume.length,
      lookback: lookback,
      minScore: minScore,
      minRvol: minRvol,
      latestRvol: latestRvol,
      impulseMultiplier: impulseMultiplier,
      priorAverageRvol: priorAverageRvol,
      strongestScore: Math.round(strongestScore),
      maxRvol: maxRvol,
      latestTime: matching[matching.length - 1].time,
      reason: bias + "_volume_exhaustion_cluster"
    };
  }

  function rangeExtremeIndex(candles, startIndex, endIndex, field, mode) {
    var start = Math.max(0, startIndex);
    var end = Math.min(candles.length - 1, endIndex);
    var bestValue = mode === "high" ? -Infinity : Infinity;
    var bestIndex = -1;

    for (var cursor = start; cursor <= end; cursor += 1) {
      var candle = candles[cursor];
      var value = candle ? Number(candle[field]) : NaN;

      if (!Number.isFinite(value)) {
        continue;
      }
      if (
        (mode === "high" && value > bestValue) ||
        (mode !== "high" && value < bestValue)
      ) {
        bestValue = value;
        bestIndex = cursor;
      }
    }

    return bestIndex >= 0 ? { index: bestIndex, value: bestValue } : null;
  }

  function signalMatchesFibTrend(signal, study, index, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var fast = study.emaFast[index];
    var slow = study.emaSlow[index];

    if (!cfg.fibRequireTrend) {
      return true;
    }
    if (!Number.isFinite(fast) || !Number.isFinite(slow)) {
      return false;
    }

    return signal.side === "long" ? fast > slow : fast < slow;
  }

  function fibRetracementForSignal(signal, study, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var candles = study.candles || [];
    var index = signal && Number.isFinite(signal.index) ? signal.index : -1;
    var lookbackBars = Math.max(60, Math.round(cfg.fibLookbackBars || 1440));
    var maxRetraceBars = Math.max(12, Math.round(cfg.fibMaxRetraceBars || Math.min(720, lookbackBars)));
    var minImpulsePct = Number.isFinite(cfg.fibMinImpulsePct) ? cfg.fibMinImpulsePct : 1.0;
    var close = index >= 0 ? Number(study.lists.closes[index]) : NaN;
    var lookbackStart = Math.max(0, index - lookbackBars);
    var retraceStart;
    var swingStart;
    var swingEnd;
    var impulse;
    var ratio;
    var movePct;

    if (!signal || index <= 1 || !Number.isFinite(close) || !signalMatchesFibTrend(signal, study, index, cfg)) {
      return null;
    }

    if (signal.side === "short") {
      swingEnd = rangeExtremeIndex(candles, lookbackStart, index - 1, "low", "low");
      if (!swingEnd || swingEnd.index <= lookbackStart) {
        return null;
      }
      retraceStart = Math.max(swingEnd.index + 1, index - maxRetraceBars);
      if (index - swingEnd.index > maxRetraceBars || retraceStart > index) {
        return null;
      }
      swingStart = rangeExtremeIndex(candles, lookbackStart, swingEnd.index - 1, "high", "high");
      if (!swingStart || swingStart.index >= swingEnd.index || swingStart.value <= swingEnd.value) {
        return null;
      }
      impulse = swingStart.value - swingEnd.value;
      movePct = swingStart.value ? impulse / swingStart.value * 100 : 0;
      ratio = impulse > 0 ? (close - swingEnd.value) / impulse : NaN;
    } else {
      swingEnd = rangeExtremeIndex(candles, lookbackStart, index - 1, "high", "high");
      if (!swingEnd || swingEnd.index <= lookbackStart) {
        return null;
      }
      retraceStart = Math.max(swingEnd.index + 1, index - maxRetraceBars);
      if (index - swingEnd.index > maxRetraceBars || retraceStart > index) {
        return null;
      }
      swingStart = rangeExtremeIndex(candles, lookbackStart, swingEnd.index - 1, "low", "low");
      if (!swingStart || swingStart.index >= swingEnd.index || swingStart.value >= swingEnd.value) {
        return null;
      }
      impulse = swingEnd.value - swingStart.value;
      movePct = swingStart.value ? impulse / swingStart.value * 100 : 0;
      ratio = impulse > 0 ? (swingEnd.value - close) / impulse : NaN;
    }

    if (!Number.isFinite(ratio) || movePct < minImpulsePct) {
      return null;
    }

    return {
      ratio: ratio,
      movePct: movePct,
      swingStartIndex: swingStart.index,
      swingStartValue: swingStart.value,
      swingEndIndex: swingEnd.index,
      swingEndValue: swingEnd.value,
      impulse: impulse,
      retraceBars: index - swingEnd.index
    };
  }

  function fibZoneBounds(setup, zone, side) {
    var min = Number(zone[0]);
    var max = Number(zone[1]);
    var impulse = Number(setup && setup.impulse);
    var swingEnd = Number(setup && setup.swingEndValue);
    var lower;
    var upper;

    if (!Number.isFinite(min) || !Number.isFinite(max) || !Number.isFinite(impulse) || impulse <= 0 || !Number.isFinite(swingEnd)) {
      return null;
    }

    if (side === "short") {
      lower = swingEnd + impulse * min;
      upper = swingEnd + impulse * max;
    } else {
      lower = swingEnd - impulse * max;
      upper = swingEnd - impulse * min;
    }

    if (!Number.isFinite(lower) || !Number.isFinite(upper)) {
      return null;
    }

    return {
      minRatio: min,
      maxRatio: max,
      lower: Math.min(lower, upper),
      upper: Math.max(lower, upper),
      label: min.toFixed(3).replace(/0$/, "") + "-" + max.toFixed(3).replace(/0$/, "")
    };
  }

  function candleTouchesBounds(candle, bounds) {
    return (
      candle &&
      bounds &&
      Number(candle.high) >= bounds.lower &&
      Number(candle.low) <= bounds.upper
    );
  }

  function findFibWaitEntry(signal, study, setup, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var candles = study.candles || [];
    var zones = Array.isArray(cfg.fibZones) && cfg.fibZones.length ? cfg.fibZones : [[0.58, 0.66], [0.75, 0.786]];
    var waitBars = Math.max(1, Math.round(cfg.fibWaitBars || 720));
    var zoneBounds = zones
      .map(function (zone) { return fibZoneBounds(setup, zone, signal.side); })
      .filter(Boolean);
    var ratio = Number(setup && setup.ratio);
    var index = Number(signal && signal.index);
    var end = Math.min(candles.length - 1, index + waitBars);
    var cursor;
    var touched;

    if (!zoneBounds.length || !Number.isFinite(ratio) || !Number.isFinite(index)) {
      return null;
    }

    touched = zoneBounds.find(function (bounds) {
      return ratio >= bounds.minRatio && ratio <= bounds.maxRatio;
    });
    if (touched) {
      return {
        index: index,
        bounds: touched,
        waitedBars: 0
      };
    }

    for (cursor = index + 1; cursor <= end; cursor += 1) {
      touched = zoneBounds.find(function (bounds) {
        return candleTouchesBounds(candles[cursor], bounds);
      });
      if (touched) {
        return {
          index: cursor,
          bounds: touched,
          waitedBars: cursor - index
        };
      }
    }

    return null;
  }

  function uniqueSignalsByIndex(signals) {
    var seen = {};

    return signals.filter(function (signal) {
      var key = signal.index;

      if (seen[key]) {
        return false;
      }
      seen[key] = true;
      return true;
    });
  }

  function applyFibWaitToSignals(signals, candles, lists, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var study;
    var output;

    if (!cfg.useFibZoneWaitEntries) {
      return signals.slice().sort(function (left, right) {
        return left.index - right.index;
      });
    }

    study = {
      candles: candles || [],
      lists: lists || bot.candleLists(candles || []),
      emaFast: bot.ema((lists || bot.candleLists(candles || [])).closes, cfg.emaFast || 55),
      emaSlow: bot.ema((lists || bot.candleLists(candles || [])).closes, cfg.emaSlow || 200)
    };
    output = [];

    signals.forEach(function (signal) {
      var setup = fibRetracementForSignal(signal, study, cfg);
      var entry;
      var index;
      var close;
      var tsMs;
      var label;

      if (!setup) {
        if (cfg.fibKeepUnmappedSignals !== false) {
          output.push(signal);
        }
        return;
      }

      entry = findFibWaitEntry(signal, study, setup, cfg);
      if (!entry) {
        return;
      }

      index = entry.index;
      close = study.lists.closes[index];
      tsMs = study.lists.times[index] || signal.tsMs;
      label = "Fib " + entry.bounds.label + (entry.waitedBars ? " wait " + entry.waitedBars + "b" : " confirm");

      if (!Number.isFinite(close)) {
        return;
      }

      output.push(Object.assign({}, signal, {
        index: index,
        price: close,
        tsMs: tsMs,
        fibOriginalIndex: signal.index,
        fibOriginalPrice: signal.price,
        fibOriginalTsMs: signal.tsMs || study.lists.times[signal.index] || null,
        fibWaitBars: entry.waitedBars,
        fibRatio: setup.ratio,
        fibMovePct: setup.movePct,
        fibZoneLabel: entry.bounds.label,
        entryReason: (signal.entryReason || signal.label || "Mode 1 RSI trend") + " | " + label
      }));
    });

    return uniqueSignalsByIndex(output).sort(function (left, right) {
      if (left.index !== right.index) {
        return left.index - right.index;
      }
      return left.source === "exhaustion" ? -1 : 1;
    });
  }

  function finalizeMasterSignals(signals, candles, lists, config, context) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var finalized = applyFibWaitToSignals(signals, candles, lists, cfg);

    finalized = filterBlockedEntryTimeSignals(finalized, lists, cfg);
    finalized = applyRegimeBreakEvenBehavior(finalized, lists, cfg);
    finalized = filterEntryStudySignals(finalized, candles, lists, cfg, context);
    return applyPlainRsiContextRecovery(finalized, candles, lists, cfg, context);
  }

  function generateMasterSignals(candles, config, context) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var lists = bot.candleLists(candles);
    var baseSignals = bot
      .generateSignals(lists.times, lists.highs, lists.lows, lists.closes, lists.volumes, cfg)
      .map(function (signal) {
        return Object.assign({}, signal, {
          source: "mode1",
          label: "Mode 1 RSI trend"
        });
      });
    var exhaustionSignals = [];
    var seenFootprints = {};
    var footprintPositions = buildFootprintPositions(context.analysis ? context.analysis.footprints || [] : []);
    var filteredSignals = [];
    var acceptedBaseSignals = baseSignals.filter(function (signal) {
      var conflict = exhaustionConflictForSignal(signal, context, cfg, footprintPositions);

      if (!conflict) {
        return true;
      }

      filteredSignals.push(Object.assign({}, signal, {
        blockedByExhaustion: conflict
      }));
      return false;
    });

    context.filteredSignals = filteredSignals;

    if (!cfg.useExhaustionEntries) {
      return finalizeMasterSignals(acceptedBaseSignals, candles, lists, cfg, context);
    }

    var emaFast = bot.ema(lists.closes, cfg.emaFast);
    var emaSlow = bot.ema(lists.closes, cfg.emaSlow);
    var rsiValues = bot.rsi(lists.closes, cfg.rsiPeriod);
    var atrValues = bot.atr(lists.highs, lists.lows, lists.closes, cfg.atrPeriod);
    var adxValues = bot.adx(lists.highs, lists.lows, lists.closes, cfg.adxPeriod);

    lists.closes.forEach(function (close, index) {
      var footprint = context.byIndex[index];
      var bias = footprint && footprint.signal ? footprint.signal.bias : "neutral";
      var score = footprint && footprint.signal ? footprint.signal.score : 0;
      var bullish = emaFast[index] > emaSlow[index];
      var bearish = emaFast[index] < emaSlow[index];
      var aboveVwap = footprint && Number.isFinite(footprint.vwap) && close > footprint.vwap;
      var belowVwap = footprint && Number.isFinite(footprint.vwap) && close < footprint.vwap;
      var confirmation;
      var quality;
      var key;
      var side;
      var reason;
      var extremeCluster;
      var volumeCluster;
      var selectedCluster;
      var emaConfirmed;

      if ((bias !== "top" && bias !== "bottom") || score < cfg.exhaustionEntryMinScore) {
        return;
      }
      if (!scoreAllowedForExhaustionEntry(score, cfg)) {
        return;
      }

      key = footprint.time + ":" + bias;
      if (seenFootprints[key]) {
        return;
      }

      volumeCluster = sameBiasVolumeCluster(bias, index, context, cfg, footprintPositions);
      extremeCluster = sameBiasExtremeCluster(bias, index, context, cfg, footprintPositions);

      if (volumeCluster && cfg.useVolumeClusterExhaustionEntries) {
        side = sideForFootprintBias(bias);
        reason = volumeCluster.reason;
        selectedCluster = volumeCluster;
      } else if (extremeCluster && cfg.useExtremeClusterExhaustionEntries) {
        side = sideForFootprintBias(bias);
        reason = extremeCluster.reason;
        selectedCluster = extremeCluster;
      } else if (cfg.useTrendVwapExhaustionEntries && bias === "bottom" && bullish && aboveVwap) {
        side = "long";
        reason = "bottom_exhaustion_bull_vwap";
      } else if (cfg.useTrendVwapExhaustionEntries && bias === "top" && bearish && belowVwap) {
        side = "short";
        reason = "top_exhaustion_bear_vwap";
      } else {
        return;
      }

      confirmation = exhaustionEntryConfirmation(side, close, footprint, emaFast[index], cfg);
      if (!confirmation.confirmed) {
        return;
      }
      emaConfirmed = emaConfirmedForEntry(side, close, emaFast[index]);
      if (cfg.exhaustionEntryRequireEmaConfirmation && !emaConfirmed) {
        return;
      }
      if (cfg.exhaustionEntryRequireEmaConfirmation) {
        confirmation = {
          confirmed: true,
          method: "EMA 55 reclaim"
        };
      }

      quality = scoreMasterQuality({
        side: side,
        close: close,
        emaFast: emaFast[index],
        emaSlow: emaSlow[index],
        rsi: rsiValues[index],
        footprint: footprint,
        aboveVwap: aboveVwap,
        belowVwap: belowVwap,
        confirmation: confirmation
      });

      seenFootprints[key] = true;
      exhaustionSignals.push({
        tsMs: lists.times[index],
        index: index,
        side: side,
        price: close,
        reason: reason,
        atr: atrValues[index],
        atrPct: Number.isFinite(atrValues[index]) && close ? atrValues[index] / close : null,
        adx: adxValues[index],
        source: "exhaustion",
        label: footprint.signal.label,
        entryReason: entryReasonLabel(side, footprint.signal, confirmation, selectedCluster),
        qualityScore: quality.score,
        exhaustionScore: score,
        exhaustionBias: bias,
        exhaustionEntryType: volumeCluster ? "volume_cluster" : extremeCluster ? "extreme_cluster" : "trend_vwap",
        confirmationMethod: confirmation.method,
        vwapDistancePct: Number.isFinite(footprint.vwap) && footprint.vwap
          ? Math.abs((close - footprint.vwap) / footprint.vwap) * 100
          : null,
        exhaustionTsMs: footprint.time,
        extremeCluster: extremeCluster,
        volumeCluster: volumeCluster
      });
    });

    return finalizeMasterSignals(acceptedBaseSignals.concat(exhaustionSignals).sort(function (left, right) {
      if (left.index !== right.index) {
        return left.index - right.index;
      }
      return left.source === "exhaustion" ? -1 : 1;
    }), candles, lists, cfg, context);
  }

  function favorableReturnPct(side, entry, exit) {
    return side === "long" ? (exit - entry) / entry : (entry - exit) / entry;
  }

  function isPlainRsiSignal(signal) {
    var reason = String(signal && (signal.entryReason || signal.label) || "");
    var source = String(signal && signal.source || "").toLowerCase();

    return source !== "exhaustion" &&
      !Number.isFinite(Number(signal && signal.fibOriginalIndex)) &&
      !Number.isFinite(Number(signal && signal.contextRecoveryOriginalIndex)) &&
      !/\bfib\b|context recovery|exhaustion/i.test(reason);
  }

  function excursionForCandle(side, entry, high, low) {
    var favorable = side === "long" ? (high - entry) / entry : (entry - low) / entry;
    var adverse = side === "long" ? (entry - low) / entry : (high - entry) / entry;

    return {
      favorablePct: Math.max(0, Number.isFinite(favorable) ? favorable * 100 : 0),
      adversePct: Math.max(0, Number.isFinite(adverse) ? adverse * 100 : 0)
    };
  }

  function exhaustionEntryConfirmation(side, close, footprint, emaFastValue, config) {
    var cfg = Object.assign({}, STRATEGY, config || {});

    if (side !== "long" && side !== "short") {
      return { confirmed: false, method: "no directional setup" };
    }

    var reclaimedFootprint = side === "long"
      ? Number.isFinite(footprint.high) && close > footprint.high
      : Number.isFinite(footprint.low) && close < footprint.low;
    var reclaimedEma = side === "long"
      ? Number.isFinite(emaFastValue) && close > emaFastValue
      : Number.isFinite(emaFastValue) && close < emaFastValue;

    if (!cfg.useExhaustionEntryConfirmation) {
      return { confirmed: true, method: "confirmation disabled" };
    }

    if (reclaimedFootprint) {
      return {
        confirmed: true,
        method: side === "long" ? "reclaimed footprint high" : "lost footprint low"
      };
    }

    if (reclaimedEma) {
      return {
        confirmed: true,
        method: side === "long" ? "reclaimed EMA 55" : "lost EMA 55"
      };
    }

    return {
      confirmed: false,
      method: side === "long" ? "waiting for reclaim" : "waiting for breakdown"
    };
  }

  function entryReasonLabel(side, signal, confirmation, cluster) {
    var direction = side === "long" ? "Long" : "Short";
    var clusterText = cluster
      ? " after " + (cluster.maxRvol ? "high-volume " : "extreme ") +
        (signal && signal.bias === "top" ? "top" : "bottom") +
        " exhaustion cluster (" +
        cluster.count +
        "x / " +
        cluster.strongestScore +
        (cluster.maxRvol ? " / " + cluster.maxRvol.toFixed(2) + "x RVOL" : "") +
        ")"
      : " after " + (signal && signal.label ? signal.label : "exhaustion");

    return (
      direction +
      clusterText +
      (cluster ? " + " : " + VWAP/trend alignment + ") +
      confirmation.method
    );
  }

  function scoreMasterQuality(input) {
    var side = input.side || sideForFootprintBias(input.footprint && input.footprint.signal ? input.footprint.signal.bias : "");
    var trendAligned = side === "long"
      ? input.emaFast > input.emaSlow
      : side === "short"
        ? input.emaFast < input.emaSlow
        : false;
    var vwapAligned = side === "long" ? input.aboveVwap : side === "short" ? input.belowVwap : false;
    var footprintSignal = input.footprint && input.footprint.signal ? input.footprint.signal : null;
    var exhaustionAligned = footprintSignal && sideForFootprintBias(footprintSignal.bias) === side;
    var confirmation = input.confirmation && input.confirmation.confirmed;
    var rsiSupport = side === "long"
      ? Number.isFinite(input.rsi) && input.rsi < 72
      : side === "short"
        ? Number.isFinite(input.rsi) && input.rsi > 28
        : false;
    var score = 0;
    var components = {
      trend: trendAligned ? 24 : 0,
      vwap: vwapAligned ? 20 : 0,
      exhaustion: exhaustionAligned ? Math.min(24, Math.max(0, (footprintSignal.score || 0) / 100 * 24)) : 0,
      confirmation: confirmation ? 20 : 0,
      rsi: rsiSupport ? 12 : 0
    };

    Object.keys(components).forEach(function (key) {
      score += components[key];
    });

    return {
      score: Math.round(score),
      side: side || "neutral",
      label: score >= 75 ? "Ready" : score >= 55 ? "Watch" : "No setup",
      components: components
    };
  }

  function maxCompoundNotionalForPrice(price, cfg) {
    var usdCap = Number(cfg.compoundMaxNotional) || 0;
    var btcCap = Number.isFinite(price) && Number(cfg.compoundMaxBtc) > 0
      ? price * Number(cfg.compoundMaxBtc)
      : 0;

    return Math.max(usdCap, btcCap);
  }

  function cappedCompoundNotional(notional, price, cfg) {
    var maxNotional = maxCompoundNotionalForPrice(price, cfg);

    return maxNotional > 0 ? Math.min(notional, maxNotional) : notional;
  }

  function runMasterBacktest(candles, signals, config, context) {
    var cfg = Object.assign({}, STRATEGY, config || {});
    var lists = bot.candleLists(candles);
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
    var completedSlStreak = 0;
    var completedSlPauseUntil = -1000000000;
    var completedSlPauseActivations = 0;
    var completedSlPauseLastTriggerIndex = -1;
    var completedSlPauseLastTriggerTsMs = 0;
    var plainRsiHealthHistory = { long: [], short: [] };
    var plainRsiHealthState = {
      long: { active: false, suppressedUntilClear: false, activations: 0, lastActivationIndex: -1, lastActivationTsMs: 0 },
      short: { active: false, suppressedUntilClear: false, activations: 0, lastActivationIndex: -1, lastActivationTsMs: 0 }
    };
    var signalPointer = 0;
    var side = "";
    var source = "";
    var tradeCfg = cfg;
    var entryIndex = -1;
    var entry = 0;
    var tp = 0;
    var splitTp1 = 0;
    var splitTp2 = 0;
    var splitTp1Hit = false;
    var splitTp1ExitIndex = -1;
    var splitTp1ExitPrice = 0;
    var splitTp1Weight = 0.5;
    var splitTp2Weight = 0.5;
    var sl = 0;
    var initialSl = 0;
    var beArmed = false;
    var beArmedTsMs = 0;
    var signalAtr = null;
    var signalTsMs = 0;
    var entryReason = "";
    var entryQualityScore = null;
    var entryExhaustionScore = null;
    var entryExhaustionBias = "";
    var entryExhaustionType = "";
    var entryConfirmationMethod = "";
    var entryVwapDistancePct = null;
    var entryRegimeBehavior = "";
    var maxFavorablePct = 0;
    var maxAdversePct = 0;
    var tradePlainRsi = false;
    var tradeRiskMultiplier = 1;
    var tradeHealthSnapshot = null;
    var footprintPositions = buildFootprintPositions(context && context.analysis ? context.analysis.footprints || [] : []);

    function plainRsiHealthSnapshot(key) {
      var windowSize = Math.max(2, Math.round(Number(cfg.plainRsiHealthWindow) || 10));
      var rows = (plainRsiHealthHistory[key] || []).slice(-windowSize);
      var wins = rows.filter(function (row) {
        return Number(row && row.returnPct) > 0;
      }).length;

      return {
        side: key,
        window: windowSize,
        samples: rows.length,
        ready: rows.length >= windowSize,
        wins: wins,
        winratePct: rows.length ? wins / rows.length * 100 : 0
      };
    }

    function plainRsiHealthDecision(signal, index) {
      var key;
      var snapshot;
      var state;
      var threshold = Number(cfg.plainRsiHealthMinWinratePct) || 50;
      var belowThreshold;
      var multiplier;

      if (!cfg.usePlainRsiHealthRisk || !isPlainRsiSignal(signal)) {
        return { enabled: false, active: false, multiplier: 1 };
      }

      key = String(signal && signal.side || "long") === "short" ? "short" : "long";
      snapshot = plainRsiHealthSnapshot(key);
      state = plainRsiHealthState[key];
      belowThreshold = snapshot.ready && snapshot.winratePct < threshold;

      if (!belowThreshold) {
        state.active = false;
        state.suppressedUntilClear = false;
      } else if (!state.active && !state.suppressedUntilClear) {
        state.active = true;
        state.activations += 1;
        state.lastActivationIndex = index;
        state.lastActivationTsMs = Number(signal && signal.tsMs) || Number(lists.times[index]) || 0;
      }

      multiplier = state.active
        ? Math.max(0.05, Math.min(1, Number(cfg.plainRsiHealthRiskMultiplier) || 0.25))
        : 1;

      return Object.assign({}, snapshot, {
        enabled: true,
        thresholdPct: threshold,
        belowThreshold: belowThreshold,
        active: state.active,
        suppressedUntilClear: state.suppressedUntilClear,
        multiplier: multiplier,
        activations: state.activations
      });
    }

    function updatePlainRsiHealth(result, rawReturnPct) {
      var state;

      if (!cfg.usePlainRsiHealthRisk || !tradePlainRsi || result === "eod") {
        return;
      }

      plainRsiHealthHistory[side].push({
        result: result,
        returnPct: rawReturnPct
      });

      if (!tradeHealthSnapshot || !tradeHealthSnapshot.active) {
        return;
      }

      state = plainRsiHealthState[side];
      if (result === "tp" || result === "xtp") {
        state.active = false;
        state.suppressedUntilClear = true;
      }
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

    function splitTpPrice(percent) {
      if (side === "long") {
        return entry * (1 + percent);
      }
      return entry * (1 - percent);
    }

    function markSplitTp1(index) {
      if (!tradeCfg.useSplitTakeProfit || splitTp1Hit) {
        return;
      }
      splitTp1Hit = true;
      splitTp1ExitIndex = index;
      splitTp1ExitPrice = splitTp1;
    }

    function isOppositeExhaustion(bias) {
      return (
        (side === "long" && bias === "top") ||
        (side === "short" && bias === "bottom")
      );
    }

    // The closed 15-minute footprint and trade configuration stay constant between updates.
    var lastConfig, lastFootprint, lastCluster, volumeExitConfig;
    function exhaustionExitReason(currentReturn,index) {
      var currentFootprint = context && context.byIndex && context.byIndex[index];
      if (lastConfig !== tradeCfg || lastFootprint !== currentFootprint) {
        lastCluster=exhaustionClusterForSide(side,index,context,tradeCfg,footprintPositions,"exit");
        lastFootprint=currentFootprint;
      }
      var cluster=lastCluster;
      var opposingBias = opposingBiasForSide(side);
      if (lastConfig!==tradeCfg) {
        lastConfig=tradeCfg;
        volumeExitConfig = Object.assign({}, tradeCfg, {
        exhaustionClusterVolumeMinRvol: tradeCfg.exhaustionExitVolumeClusterMinRvol,
        exhaustionClusterVolumeMinHighRvolCount: tradeCfg.exhaustionExitVolumeClusterMinHighRvolCount,
        exhaustionClusterVolumeRequireLatestHighVolume: tradeCfg.exhaustionExitVolumeClusterRequireLatestHighVolume,
        exhaustionClusterVolumeImpulseLookback: tradeCfg.exhaustionExitVolumeClusterImpulseLookback,
        exhaustionClusterVolumeImpulseMultiplier: tradeCfg.exhaustionExitVolumeClusterImpulseMultiplier
      });
      }
      var volumeCluster;

      if (
        tradeCfg.useExhaustionProfitProtection &&
        cluster &&
        isOppositeExhaustion(cluster.bias) &&
        (cluster.strongestScore || 0) >= (tradeCfg.exhaustionExtremeScore || 90)
      ) {
        return {
          reason: "exhaustion_extreme_exit",
          cluster: cluster
        };
      }
      if (tradeCfg.useExhaustionDynamicTp && cluster && isOppositeExhaustion(cluster.bias) && currentReturn >= tradeCfg.exhaustionTakeProfitPct) {
        return {
          reason: "exhaustion_dynamic_tp",
          cluster: cluster
        };
      }
      if (tradeCfg.useExhaustionProfitProtection && currentReturn >= tradeCfg.exhaustionProfitProtectPct) {
        if (tradeCfg.useExhaustionVolumeClusterExit && opposingBias !== "neutral") {
          volumeCluster = sameBiasVolumeCluster(opposingBias, index, context, volumeExitConfig, footprintPositions);
          if (volumeCluster && isOppositeExhaustion(volumeCluster.bias)) {
            return {
              reason: "exhaustion_volume_cluster_exit",
              cluster: volumeCluster
            };
          }
        }
        if (cluster && isOppositeExhaustion(cluster.bias)) {
          return {
            reason: "exhaustion_profit_protect",
            cluster: cluster
          };
        }
      }
      return "";
    }

    function staleHoldExitReason(index) {
      var staleBars = Math.max(1, Math.round(tradeCfg.staleHoldBars || 720));
      var maxMfePct = Number.isFinite(tradeCfg.staleHoldMaxMfePct) ? tradeCfg.staleHoldMaxMfePct : 0.35;

      if (!tradeCfg.useStaleHoldCleanup) {
        return "";
      }
      if (index - entryIndex < staleBars) {
        return "";
      }
      if (maxFavorablePct >= maxMfePct) {
        return "";
      }

      return {
        reason: "stale_hold_cleanup",
        staleHoldBars: staleBars,
        staleHoldMaxMfePct: maxMfePct
      };
    }

    function closeTrade(exitIndex, exitPrice, result, exitFeeRate, exitInfo) {
      var notional = tradeCfg.useCompound === false
        ? tradeCfg.positionNotional || 10000
        : equity * tradeCfg.compoundLeverage;
      var gross;
      var net;
      var rawReturnPct;
      var resolvedExitFeeRate = Number.isFinite(exitInfo && exitInfo.exitFeeRate)
        ? exitInfo.exitFeeRate
        : exitFeeRate;

      if (tradeCfg.useCompound !== false) {
        notional = cappedCompoundNotional(notional, entry, tradeCfg);
      }
      notional *= tradeRiskMultiplier;

      rawReturnPct = Number.isFinite(exitInfo && exitInfo.returnPct)
        ? exitInfo.returnPct
        : favorableReturnPct(side, entry, exitPrice) * 100;
      gross = notional * (rawReturnPct / 100);
      net = gross - notional * tradeCfg.feeLimit - notional * resolvedExitFeeRate;
      equity += net;
      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, peak - equity);
      equityCurve.push(equity);
      trades.push({
        side: side,
        source: source,
        entryIndex: entryIndex,
        exitIndex: exitIndex,
        entry: entry,
        exit: exitPrice,
        result: result,
        notional: notional,
        grossPnl: gross,
        netPnl: net,
        returnPct: rawReturnPct,
        mfePct: maxFavorablePct,
        maePct: -maxAdversePct,
        barsHeld: exitIndex - entryIndex,
        equity: equity,
        tp: tp,
        splitTp1: tradeCfg.useSplitTakeProfit ? splitTp1 : null,
        splitTp2: tradeCfg.useSplitTakeProfit ? splitTp2 : null,
        splitTp1SizePct: tradeCfg.useSplitTakeProfit ? splitTp1Weight : null,
        splitTp2SizePct: tradeCfg.useSplitTakeProfit ? splitTp2Weight : null,
        splitTp1Hit: !!(tradeCfg.useSplitTakeProfit && splitTp1Hit),
        splitTp1ExitIndex: tradeCfg.useSplitTakeProfit && splitTp1Hit ? splitTp1ExitIndex : null,
        splitTp1ExitPrice: tradeCfg.useSplitTakeProfit && splitTp1Hit ? splitTp1ExitPrice : null,
        exitFeeRate: resolvedExitFeeRate,
        entryFeeRate: tradeCfg.feeLimit,
        sl: sl,
        initialSl: initialSl,
        beTriggerPct: tradeCfg.beTriggerPct,
        beLockPct: tradeCfg.beLockPct,
        beTriggerPrice: side === "long"
          ? entry * (1 + tradeCfg.beTriggerPct)
          : entry * (1 - tradeCfg.beTriggerPct),
        beArmedTsMs: beArmedTsMs,
        signalAtr: signalAtr,
        signalTsMs: signalTsMs,
        entryReason: entryReason,
        qualityScore: entryQualityScore,
        exhaustionScore: entryExhaustionScore,
        exhaustionBias: entryExhaustionBias,
        exhaustionEntryType: entryExhaustionType,
        confirmationMethod: entryConfirmationMethod,
        vwapDistancePct: entryVwapDistancePct,
        regimeBehavior: entryRegimeBehavior,
        entryTsMs: signalTsMs,
        exitTsMs: lists.times[exitIndex],
        exitReason: exitInfo && exitInfo.reason ? exitInfo.reason : result,
        exitSignalCount: exitInfo && exitInfo.cluster ? exitInfo.cluster.count : null,
        exitStrongestScore: exitInfo && exitInfo.cluster ? exitInfo.cluster.strongestScore : null,
        exitMaxRvol: exitInfo && exitInfo.cluster ? exitInfo.cluster.maxRvol : null,
        staleHoldBars: exitInfo && exitInfo.staleHoldBars ? exitInfo.staleHoldBars : null,
        staleHoldMaxMfePct: exitInfo && Number.isFinite(exitInfo.staleHoldMaxMfePct) ? exitInfo.staleHoldMaxMfePct : null,
        plainRsi: tradePlainRsi,
        riskMultiplier: tradeRiskMultiplier,
        plainRsiHealthActive: !!(tradeHealthSnapshot && tradeHealthSnapshot.active),
        plainRsiHealthWindow: tradeHealthSnapshot && tradeHealthSnapshot.window || null,
        plainRsiHealthSamples: tradeHealthSnapshot && tradeHealthSnapshot.samples || 0,
        plainRsiHealthWinratePct: tradeHealthSnapshot && Number.isFinite(tradeHealthSnapshot.winratePct)
          ? tradeHealthSnapshot.winratePct
          : null
      });

      updatePlainRsiHealth(result, rawReturnPct);

      inTrade = false;
      var exitingCfg = tradeCfg;
      var regularCooldownBars = result === "sl"
        ? Math.max(Number(exitingCfg.cooldownBars) || 0, Number(exitingCfg.slCooldownBars) || 0)
        : Number(exitingCfg.cooldownBars) || 0;
      var pauseThreshold = Math.max(1, Math.round(Number(cfg.completedSlPauseThreshold) || 4));
      var pauseBars = Math.max(0, Math.round(Number(cfg.completedSlPauseBars) || 0));

      if (cfg.useCompletedSlPause) {
        if (result === "sl") {
          completedSlStreak += 1;
          if (completedSlStreak >= pauseThreshold && pauseBars > 0) {
            // Match the validated study: block the next pauseBars completed candles.
            completedSlPauseUntil = Math.max(completedSlPauseUntil, exitIndex + pauseBars + 1);
            completedSlPauseActivations += 1;
            completedSlPauseLastTriggerIndex = exitIndex;
            completedSlPauseLastTriggerTsMs = Number(lists.times[exitIndex]) || 0;
          }
        } else if (
          result === "tp" ||
          result === "xtp" ||
          (result === "be" && rawReturnPct > 0)
        ) {
          completedSlStreak = 0;
        }
      }

      tradeCfg = cfg;
      cooldownUntil = Math.max(exitIndex + regularCooldownBars, completedSlPauseUntil);
    }

    function closePosition(exitIndex, exitPrice, result, exitFeeRate, exitInfo) {
      var finalWeight;
      var splitReturnPct;
      var splitExitFeeRate;
      var splitInfo;

      if (!tradeCfg.useSplitTakeProfit) {
        closeTrade(exitIndex, exitPrice, result, exitFeeRate, exitInfo);
        return;
      }

      finalWeight = splitTp1Hit ? splitTp2Weight : 1;
      splitReturnPct = 0;
      splitExitFeeRate = 0;

      if (splitTp1Hit) {
        splitReturnPct += splitTp1Weight * favorableReturnPct(side, entry, splitTp1ExitPrice) * 100;
        splitExitFeeRate += splitTp1Weight * tradeCfg.feeLimit;
      }

      splitReturnPct += finalWeight * favorableReturnPct(side, entry, exitPrice) * 100;
      splitExitFeeRate += finalWeight * exitFeeRate;
      splitInfo = Object.assign({}, exitInfo || {}, {
        returnPct: splitReturnPct,
        exitFeeRate: splitExitFeeRate
      });

      closeTrade(exitIndex, exitPrice, result, exitFeeRate, splitInfo);
    }

    for (var index = 0; index < lists.closes.length; index += 1) {
      var high = lists.highs[index];
      var low = lists.lows[index];
      var close = lists.closes[index];
      var footprint = context.byIndex[index];
      var exhaustionBias = footprint && footprint.signal ? footprint.signal.bias : "neutral";
      var currentReturn;
      var exitReason;
      var signal;
      var levels;

      if (!inTrade) {
        if (index < cooldownUntil) {
          continue;
        }

        while (signalPointer < sortedSignals.length && sortedSignals[signalPointer].index < index) {
          signalPointer += 1;
        }

        if (signalPointer < sortedSignals.length && sortedSignals[signalPointer].index === index) {
          signal = sortedSignals[signalPointer];
          if (isEntryTimeBlocked(signal, lists, cfg)) {
            signalPointer += 1;
            continue;
          }

          tradeCfg = Object.assign({}, cfg, signal.configPatch || {});
          tradePlainRsi = isPlainRsiSignal(signal);
          tradeHealthSnapshot = plainRsiHealthDecision(signal, index);
          tradeRiskMultiplier = tradeHealthSnapshot.multiplier;
          side = signal.side;
          source = signal.source || "mode1";
          entryIndex = index;
          entry = close;
          signalAtr = signal.atr;
          signalTsMs = signal.tsMs;
          entryReason = signal.entryReason || signal.label || "Mode 1 RSI trend";
          entryQualityScore = signal.qualityScore || null;
          entryExhaustionScore = Number.isFinite(signal.exhaustionScore) ? signal.exhaustionScore : null;
          entryExhaustionBias = signal.exhaustionBias || "";
          entryExhaustionType = signal.exhaustionEntryType || "";
          entryConfirmationMethod = signal.confirmationMethod || "";
          entryVwapDistancePct = Number.isFinite(signal.vwapDistancePct) ? signal.vwapDistancePct : null;
          entryRegimeBehavior = signal.regimeBehavior || "";
          levels = bot.computeTpSl(signal, tradeCfg);
          tp = levels.tp;
          splitTp1Weight = Math.max(0.05, Math.min(0.95, Number(tradeCfg.splitTp1SizePct) || 0.5));
          splitTp2Weight = 1 - splitTp1Weight;
          splitTp1 = splitTpPrice(Number.isFinite(tradeCfg.splitTp1Pct) ? tradeCfg.splitTp1Pct : tradeCfg.tpPct);
          splitTp2 = splitTpPrice(Number.isFinite(tradeCfg.splitTp2Pct) ? tradeCfg.splitTp2Pct : tradeCfg.tpPct);
          if (tradeCfg.useSplitTakeProfit) {
            tp = splitTp2;
          }
          splitTp1Hit = false;
          splitTp1ExitIndex = -1;
          splitTp1ExitPrice = 0;
          initialSl = levels.sl;
          sl = initialSl;
          beArmed = false;
          beArmedTsMs = 0;
          maxFavorablePct = 0;
          maxAdversePct = 0;
          inTrade = true;
          signalPointer += 1;
        }
        continue;
      }

      var excursion = excursionForCandle(side, entry, high, low);
      maxFavorablePct = Math.max(maxFavorablePct, excursion.favorablePct);
      maxAdversePct = Math.max(maxAdversePct, excursion.adversePct);

      if (side === "long") {
        if (low <= sl) {
          closePosition(index, sl, classifySlExit(), tradeCfg.feeMarket);
          continue;
        }
        if (tradeCfg.useSplitTakeProfit) {
          if (high >= splitTp2) {
            markSplitTp1(index);
            closePosition(index, splitTp2, "tp", tradeCfg.feeLimit);
            continue;
          }
          if (high >= splitTp1) {
            markSplitTp1(index);
          }
        } else if (high >= tp) {
          closeTrade(index, tp, "tp", tradeCfg.feeLimit);
          continue;
        }
        if (!beArmed && high >= entry * (1 + tradeCfg.beTriggerPct)) {
          beArmed = true;
          beArmedTsMs = lists.times[index];
          sl = Math.max(sl, entry * (1 + tradeCfg.beLockPct));
        }
        exitReason = staleHoldExitReason(index);
        if (exitReason) {
          closePosition(index, close, "guard", tradeCfg.feeMarket, exitReason);
          continue;
        }
        currentReturn = favorableReturnPct(side, entry, close);
        exitReason = exhaustionExitReason(currentReturn, index);
        if (exitReason) {
          closePosition(index, close, "xtp", tradeCfg.feeMarket, exitReason);
          continue;
        }
      } else {
        if (high >= sl) {
          closePosition(index, sl, classifySlExit(), tradeCfg.feeMarket);
          continue;
        }
        if (tradeCfg.useSplitTakeProfit) {
          if (low <= splitTp2) {
            markSplitTp1(index);
            closePosition(index, splitTp2, "tp", tradeCfg.feeLimit);
            continue;
          }
          if (low <= splitTp1) {
            markSplitTp1(index);
          }
        } else if (low <= tp) {
          closeTrade(index, tp, "tp", tradeCfg.feeLimit);
          continue;
        }
        if (!beArmed && low <= entry * (1 - tradeCfg.beTriggerPct)) {
          beArmed = true;
          beArmedTsMs = lists.times[index];
          sl = Math.min(sl, entry * (1 - tradeCfg.beLockPct));
        }
        exitReason = staleHoldExitReason(index);
        if (exitReason) {
          closePosition(index, close, "guard", tradeCfg.feeMarket, exitReason);
          continue;
        }
        currentReturn = favorableReturnPct(side, entry, close);
        exitReason = exhaustionExitReason(currentReturn, index);
        if (exitReason) {
          closePosition(index, close, "xtp", tradeCfg.feeMarket, exitReason);
          continue;
        }
      }
    }

    if (inTrade) {
      closePosition(lists.closes.length - 1, lists.closes[lists.closes.length - 1], "eod", tradeCfg.feeMarket);
    }

    var backtest = summarizeBacktest(trades, equity, maxDrawdown, equityCurve, cfg);
    var lastCandleIndex = Math.max(0, lists.closes.length - 1);
    var pauseActive = !!cfg.useCompletedSlPause && lastCandleIndex < completedSlPauseUntil;
    var intervalMs = Math.max(1, Number(cfg.intervalSec) || 60) * 1000;

    backtest.summary.completedSlPause = {
      enabled: !!cfg.useCompletedSlPause,
      threshold: Math.max(1, Math.round(Number(cfg.completedSlPauseThreshold) || 4)),
      pauseBars: Math.max(0, Math.round(Number(cfg.completedSlPauseBars) || 0)),
      consecutiveSl: completedSlStreak,
      active: pauseActive,
      barsRemaining: pauseActive ? completedSlPauseUntil - lastCandleIndex : 0,
      activations: completedSlPauseActivations,
      lastTriggerIndex: completedSlPauseLastTriggerIndex,
      lastTriggerTsMs: completedSlPauseLastTriggerTsMs,
      firstEligibleTsMs: completedSlPauseLastTriggerTsMs
        ? completedSlPauseLastTriggerTsMs + (Math.max(0, Math.round(Number(cfg.completedSlPauseBars) || 0)) + 1) * intervalMs
        : 0
    };
    backtest.summary.plainRsiHealth = {
      enabled: !!cfg.usePlainRsiHealthRisk,
      window: Math.max(2, Math.round(Number(cfg.plainRsiHealthWindow) || 10)),
      minWinratePct: Number(cfg.plainRsiHealthMinWinratePct) || 50,
      riskMultiplier: Math.max(0.05, Math.min(1, Number(cfg.plainRsiHealthRiskMultiplier) || 0.25)),
      recovery: String(cfg.plainRsiHealthRecovery || "tp"),
      activations: plainRsiHealthState.long.activations + plainRsiHealthState.short.activations,
      long: Object.assign({}, plainRsiHealthSnapshot("long"), plainRsiHealthState.long, {
        currentMultiplier: plainRsiHealthState.long.active
          ? Math.max(0.05, Math.min(1, Number(cfg.plainRsiHealthRiskMultiplier) || 0.25))
          : 1
      }),
      short: Object.assign({}, plainRsiHealthSnapshot("short"), plainRsiHealthState.short, {
        currentMultiplier: plainRsiHealthState.short.active
          ? Math.max(0.05, Math.min(1, Number(cfg.plainRsiHealthRiskMultiplier) || 0.25))
          : 1
      })
    };

    return backtest;
  }

  function isWinningTrade(trade) {
    return (
      trade.result === "tp" ||
      trade.result === "xtp" ||
      trade.result === "be" ||
      (trade.result === "guard" && trade.netPnl >= 0) ||
      (trade.result === "eod" && trade.netPnl > 0)
    );
  }

  function isLosingTrade(trade) {
    return trade.result === "sl" || (trade.result === "guard" && trade.netPnl < 0) || (trade.result === "eod" && trade.netPnl < 0);
  }

  function summarizeTradeGroup(trades) {
    var closed = trades.filter(function (trade) {
      return trade.result !== "eod";
    });
    var returnPct = closed.reduce(function (sum, trade) {
      return sum + trade.returnPct;
    }, 0);
    var mfePct = trades.length
      ? trades.reduce(function (sum, trade) { return sum + (trade.mfePct || 0); }, 0) / trades.length
      : 0;
    var maePct = trades.length
      ? trades.reduce(function (sum, trade) { return sum + (trade.maePct || 0); }, 0) / trades.length
      : 0;
    var avgBars = trades.length
      ? trades.reduce(function (sum, trade) { return sum + (trade.barsHeld || 0); }, 0) / trades.length
      : 0;

    return {
      count: trades.length,
      wins: trades.filter(isWinningTrade).length,
      losses: trades.filter(isLosingTrade).length,
      tp: trades.filter(function (trade) { return trade.result === "tp"; }).length,
      xtp: trades.filter(function (trade) { return trade.result === "xtp"; }).length,
      sl: trades.filter(function (trade) { return trade.result === "sl"; }).length,
      be: trades.filter(function (trade) { return trade.result === "be"; }).length,
      guard: trades.filter(function (trade) { return trade.result === "guard"; }).length,
      eod: trades.filter(function (trade) { return trade.result === "eod"; }).length,
      winratePct: trades.length ? trades.filter(isWinningTrade).length / trades.length * 100 : 0,
      returnPct: returnPct,
      avgReturnPct: closed.length ? returnPct / closed.length : 0,
      avgMfePct: mfePct,
      avgMaePct: maePct,
      bestMfePct: trades.length
        ? Math.max.apply(null, trades.map(function (trade) { return trade.mfePct || 0; }))
        : 0,
      worstMaePct: trades.length
        ? Math.min.apply(null, trades.map(function (trade) { return trade.maePct || 0; }))
        : 0,
      avgBars: avgBars
    };
  }

  function namedTradeGroup(key, label, trades) {
    return Object.assign({
      key: key,
      label: label
    }, summarizeTradeGroup(trades));
  }

  var SESSION_DEFINITIONS = [
    { key: "asia", label: "Asia", detail: "8 PM - 3 AM NY" },
    { key: "london", label: "London", detail: "3 AM - 8 AM NY" },
    { key: "new_york", label: "New York", detail: "8 AM - 4 PM NY" },
    { key: "after_hours", label: "After Hours", detail: "4 PM - 8 PM NY" }
  ];

  const nyHourFormatter = new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",hour:"2-digit",hourCycle:"h23"});
  const hours=new Map();
  function hourInNewYork(tsMs) {
    if (!Number.isFinite(tsMs))return 0;
    // NY offset changes at UTC hour boundaries in all covered years.
    const key=Math.floor(tsMs/3600000);
    if(!hours.has(key))hours.set(key,Number(nyHourFormatter.format(key*3600000)));
    return hours.get(key)+Math.floor((tsMs-key*3600000)/60000)/60;
  }
  function sessionForTimestamp(tsMs) {
    var hour = hourInNewYork(tsMs);

    if (hour >= 20 || hour < 3) {
      return "asia";
    }
    if (hour >= 3 && hour < 8) {
      return "london";
    }
    if (hour >= 8 && hour < 16) {
      return "new_york";
    }
    return "after_hours";
  }

  function sessionRangeForKey(sessionKey) {
    if (sessionKey === "asia") {
      return { start: 20 * 60, end: 3 * 60 };
    }
    if (sessionKey === "london") {
      return { start: 3 * 60, end: 8 * 60 };
    }
    if (sessionKey === "new_york") {
      return { start: 8 * 60, end: 16 * 60 };
    }
    if (sessionKey === "after_hours") {
      return { start: 16 * 60, end: 20 * 60 };
    }
    return null;
  }

  function minuteInSessionRange(dayMinute, startMinute, endMinute) {
    if (startMinute === endMinute) {
      return true;
    }
    if (startMinute < endMinute) {
      return dayMinute >= startMinute && dayMinute < endMinute;
    }
    return dayMinute >= startMinute || dayMinute < endMinute;
  }

  function sessionElapsedMinutes(dayMinute, sessionKey) {
    var range = sessionRangeForKey(sessionKey);
    var elapsed;

    if (!range || !minuteInSessionRange(dayMinute, range.start, range.end)) {
      return null;
    }

    elapsed = dayMinute - range.start;
    return elapsed >= 0 ? elapsed : elapsed + 24 * 60;
  }

  function sessionLengthMinutes(sessionKey) {
    var range = sessionRangeForKey(sessionKey);
    var length;

    if (!range) {
      return 0;
    }

    length = range.end - range.start;
    return length > 0 ? length : length + 24 * 60;
  }

  function entryMinuteInNewYork(tsMs) {
    var hour = hourInNewYork(tsMs);
    var wholeHour = Math.floor(hour);
    var minute = Math.round((hour - wholeHour) * 60);

    if (minute >= 60) {
      wholeHour = (wholeHour + 1) % 24;
      minute = 0;
    }

    return wholeHour * 60 + minute;
  }

  function isTimestampEntryBlocked(tsMs, cfg) {
    var blockedSessions = Array.isArray(cfg.blockedEntrySessions) ? cfg.blockedEntrySessions : [];
    var blockedHours = Array.isArray(cfg.blockedEntryHoursEt) ? cfg.blockedEntryHoursEt : [];
    var blockedEdges = Array.isArray(cfg.blockedEntrySessionEdges) ? cfg.blockedEntrySessionEdges : [];
    var session = sessionForTimestamp(tsMs);
    var dayMinute = entryMinuteInNewYork(tsMs);
    var hour = Math.floor(dayMinute / 60);
    var index;

    if (blockedSessions.indexOf(session) !== -1) {
      return true;
    }
    if (blockedHours.indexOf(hour) !== -1) {
      return true;
    }

    for (index = 0; index < blockedEdges.length; index += 1) {
      var edge = blockedEdges[index] || {};
      var minutes = Math.max(0, Number(edge.minutes) || 0);
      var elapsed = sessionElapsedMinutes(dayMinute, edge.session);
      var length = sessionLengthMinutes(edge.session);

      if (!Number.isFinite(elapsed) || !length || !minutes) {
        continue;
      }
      if ((edge.edge === "first" || edge.edge === "both") && elapsed < minutes) {
        return true;
      }
      if ((edge.edge === "last" || edge.edge === "both") && length - elapsed <= minutes) {
        return true;
      }
    }

    return false;
  }

  function isEntryTimeBlocked(signal, lists, cfg) {
    var tsMs;

    if (!signal) {
      return false;
    }

    tsMs = signal.tsMs || lists.times[signal.index] || 0;
    return isTimestampEntryBlocked(tsMs, cfg || {});
  }

  function filterBlockedEntryTimeSignals(signals, lists, cfg) {
    return signals.filter(function (signal) {
      return !isEntryTimeBlocked(signal, lists, cfg);
    });
  }

  function rollingAverage(values, lookback) {
    var output = new Array(values.length).fill(null);
    var sum = 0;
    var count = 0;
    var index;
    var removeIndex;

    for (index = 0; index < values.length; index += 1) {
      if (Number.isFinite(values[index])) {
        sum += values[index];
        count += 1;
      }
      removeIndex = index - lookback;
      if (removeIndex >= 0 && Number.isFinite(values[removeIndex])) {
        sum -= values[removeIndex];
        count -= 1;
      }
      output[index] = count > 0 ? sum / count : null;
    }

    return output;
  }

  function rollingExtreme(values, lookback, mode) {
    var output = new Array(values.length).fill(null);
    var deque = [];
    var compare = mode === "min"
      ? function (left, right) { return left >= right; }
      : function (left, right) { return left <= right; };
    var index;

    for (index = 0; index < values.length; index += 1) {
      while (deque.length && deque[0] <= index - lookback) {
        deque.shift();
      }
      if (Number.isFinite(values[index])) {
        while (deque.length && compare(values[deque[deque.length - 1]], values[index])) {
          deque.pop();
        }
        deque.push(index);
      }
      output[index] = deque.length ? values[deque[0]] : null;
    }

    return output;
  }

  function rollingRangePct(highs, lows, closes, lookback) {
    var highest = rollingExtreme(highs, lookback, "max");
    var lowest = rollingExtreme(lows, lookback, "min");
    var output = new Array(closes.length).fill(null);
    var index;

    for (index = 0; index < closes.length; index += 1) {
      output[index] = Number.isFinite(highest[index]) && Number.isFinite(lowest[index]) && Number.isFinite(closes[index]) && closes[index] !== 0
        ? (highest[index] - lowest[index]) / closes[index] * 100
        : null;
    }

    return output;
  }

  function rollingReturnPct(closes, lookback) {
    var output = new Array(closes.length).fill(null);
    var index;
    var previous;

    for (index = 0; index < closes.length; index += 1) {
      previous = closes[index - lookback];
      output[index] = Number.isFinite(closes[index]) && Number.isFinite(previous) && previous !== 0
        ? (closes[index] - previous) / previous * 100
        : null;
    }

    return output;
  }

  function buildRegimeBreakEvenMetrics(lists) {
    var range60 = rollingRangePct(lists.highs || [], lists.lows || [], lists.closes || [], 60);
    var range60Avg240 = rollingAverage(range60, 240);
    var ret720 = rollingReturnPct(lists.closes || [], 720);
    var metrics = new Array((lists.closes || []).length);
    var index;
    var ratio;

    for (index = 0; index < metrics.length; index += 1) {
      ratio = Number.isFinite(range60[index]) && Number.isFinite(range60Avg240[index]) && range60Avg240[index] > 0
        ? range60[index] / range60Avg240[index]
        : null;
      metrics[index] = {
        rangeRatio: ratio,
        ret720Pct: ret720[index]
      };
    }

    return metrics;
  }

  function applyRegimeBreakEvenBehavior(signals, lists, cfg) {
    var metrics = [];

    if (!cfg.useRegimeBreakEvenBehavior && !cfg.useLongBreakEvenOverride && !cfg.useShortBreakEvenOverride) {
      return signals;
    }

    if (cfg.useRegimeBreakEvenBehavior) {
      metrics = buildRegimeBreakEvenMetrics(lists);
    }

    return signals.map(function (signal) {
      var metric = metrics[signal.index] || {};
      var patch = {};
      var hasPatch = false;
      var behavior = "";
      var expansionThreshold = Number.isFinite(cfg.regimeExpansionRangeRatio) ? cfg.regimeExpansionRangeRatio : 1.15;
      var postMoveThreshold = Number.isFinite(cfg.regimePostMove720Pct) ? cfg.regimePostMove720Pct : 2.0;
      var postMoveAligned = Number.isFinite(metric.ret720Pct) && (
        (signal.side === "long" && metric.ret720Pct <= -postMoveThreshold) ||
        (signal.side === "short" && metric.ret720Pct >= postMoveThreshold)
      );

      if (cfg.useRegimeBreakEvenBehavior && Number.isFinite(metric.rangeRatio) && metric.rangeRatio >= expansionThreshold) {
        patch.beTriggerPct = 0.010;
        patch.beLockPct = 0.0020;
        hasPatch = true;
        behavior = "expansion_be_slow";
      }

      if (cfg.useRegimeBreakEvenBehavior && postMoveAligned) {
        patch.beTriggerPct = 0.008;
        patch.beLockPct = 0.0015;
        hasPatch = true;
        behavior = "post_move_720_be_fast";
      }

      if (cfg.useLongBreakEvenOverride && signal.side === "long") {
        patch.beTriggerPct = Number.isFinite(cfg.longBeTriggerPct) ? cfg.longBeTriggerPct : 0.010;
        patch.beLockPct = Number.isFinite(cfg.longBeLockPct) ? cfg.longBeLockPct : 0.0020;
        hasPatch = true;
        behavior = "long_fixed_be_100_003";
      }

      if (cfg.useShortBreakEvenOverride && signal.side === "short") {
        patch.beTriggerPct = Number.isFinite(cfg.shortBeTriggerPct) ? cfg.shortBeTriggerPct : 0.010;
        patch.beLockPct = Number.isFinite(cfg.shortBeLockPct) ? cfg.shortBeLockPct : 0.0020;
        hasPatch = true;
        behavior = "short_fixed_be_100_003";
      }

      if (!hasPatch) {
        return signal;
      }

      return Object.assign({}, signal, {
        configPatch: Object.assign({}, signal.configPatch || {}, patch),
        regimeBehavior: behavior
      });
    });
  }

  function filterEntryStudySignals(signals, candles, lists, cfg, context) {
    if (typeof cfg.entrySignalFilter !== "function") {
      return signals;
    }

    return signals.filter(function (signal) {
      try {
        return cfg.entrySignalFilter(signal, {
          candles: candles,
          lists: lists,
          context: context
        }) !== false;
      } catch (_error) {
        return true;
      }
    });
  }

  function buildSessionBreakdown(trades) {
    return SESSION_DEFINITIONS.map(function (session) {
      var group = namedTradeGroup(
        session.key,
        session.label,
        trades.filter(function (trade) {
          return sessionForTimestamp(trade.entryTsMs || trade.signalTsMs || 0) === session.key;
        })
      );

      group.detail = session.detail;
      return group;
    });
  }

  function buildTradeBreakdown(trades) {
    return {
      bySource: [
        namedTradeGroup("mode1", "Mode 1", trades.filter(function (trade) { return trade.source === "mode1"; })),
        namedTradeGroup("exhaustion", "Exhaustion", trades.filter(function (trade) { return trade.source === "exhaustion"; }))
      ],
      byExit: [
        namedTradeGroup("tp", "TP", trades.filter(function (trade) { return trade.result === "tp"; })),
        namedTradeGroup("xtp", "XTP", trades.filter(function (trade) { return trade.result === "xtp"; })),
        namedTradeGroup("sl", "SL", trades.filter(function (trade) { return trade.result === "sl"; })),
        namedTradeGroup("be", "BE", trades.filter(function (trade) { return trade.result === "be"; })),
        namedTradeGroup("guard", "Guard", trades.filter(function (trade) { return trade.result === "guard"; })),
        namedTradeGroup("eod", "Open", trades.filter(function (trade) { return trade.result === "eod"; }))
      ],
      bySession: buildSessionBreakdown(trades),
      quality: summarizeTradeGroup(trades)
    };
  }

  function scoreBucketForTrade(trade) {
    var score = trade.exhaustionScore;

    if (!Number.isFinite(score)) {
      return "unknown";
    }
    if (score >= 95) {
      return "95+";
    }
    if (score >= 85) {
      return "85-94";
    }
    if (score >= 75) {
      return "75-84";
    }
    return "68-74";
  }

  function vwapDistanceBucketForTrade(trade) {
    var distance = trade.vwapDistancePct;

    if (!Number.isFinite(distance)) {
      return "n/a";
    }
    if (distance <= 0.15) {
      return "<= 0.15%";
    }
    if (distance <= 0.35) {
      return "0.15-0.35%";
    }
    return "> 0.35%";
  }

  function confirmationBucketForTrade(trade) {
    var method = trade.confirmationMethod || "";

    if (method.indexOf("EMA") !== -1) {
      return "EMA 55 reclaim";
    }
    if (method.indexOf("footprint") !== -1) {
      return "Footprint reclaim";
    }
    return method || "Unknown";
  }

  function groupTradesBy(keys, trades, resolver) {
    return keys.map(function (item) {
      var groupTrades = trades.filter(function (trade) {
        return resolver(trade) === item.key;
      });

      return namedTradeGroup(item.key, item.label, groupTrades);
    });
  }

  function buildExhaustionEntryStudy(trades) {
    var exhaustionTrades = trades.filter(function (trade) {
      return trade.source === "exhaustion";
    });

    return {
      total: namedTradeGroup("all", "All exhaustion entries", exhaustionTrades),
      byType: groupTradesBy([
        { key: "trend_vwap", label: "Trend + VWAP" },
        { key: "extreme_cluster", label: "Extreme cluster" },
        { key: "volume_cluster", label: "Volume cluster" }
      ], exhaustionTrades, function (trade) {
        return trade.exhaustionEntryType || "";
      }),
      byScore: groupTradesBy([
        { key: "68-74", label: "Score 68-74" },
        { key: "75-84", label: "Score 75-84" },
        { key: "85-94", label: "Score 85-94" },
        { key: "95+", label: "Score 95+" }
      ], exhaustionTrades, scoreBucketForTrade),
      byConfirmation: groupTradesBy([
        { key: "Footprint reclaim", label: "Footprint reclaim" },
        { key: "EMA 55 reclaim", label: "EMA 55 reclaim" },
        { key: "Unknown", label: "Unknown" }
      ], exhaustionTrades, confirmationBucketForTrade),
      byVwapDistance: groupTradesBy([
        { key: "<= 0.15%", label: "VWAP <= 0.15%" },
        { key: "0.15-0.35%", label: "VWAP 0.15-0.35%" },
        { key: "> 0.35%", label: "VWAP > 0.35%" },
        { key: "n/a", label: "VWAP N/A" }
      ], exhaustionTrades, vwapDistanceBucketForTrade)
    };
  }

  function compoundedLeverageScenario(trades, leverage, cfg) {
    var startingEquity = Number.isFinite(cfg.initialEquity) ? cfg.initialEquity : 1000;
    var equity = startingEquity;
    var peak = startingEquity;
    var maxDrawdown = 0;
    var liquidated = false;
    var closedTrades = trades.filter(function (trade) {
      return trade.result !== "eod";
    });

    closedTrades.forEach(function (trade) {
      var exitFeeRate = Number.isFinite(trade.exitFeeRate)
        ? trade.exitFeeRate
        : trade.result === "tp" ? cfg.feeLimit : cfg.feeMarket;
      var riskMultiplier = Number.isFinite(Number(trade.riskMultiplier))
        ? Math.max(0.05, Math.min(1, Number(trade.riskMultiplier)))
        : 1;
      var notional = cappedCompoundNotional(equity * leverage, trade.entry, cfg) * riskMultiplier;
      var entryFeeRate = Number.isFinite(trade.entryFeeRate)
        ? trade.entryFeeRate
        : cfg.feeLimit;
      var netTradeReturn = notional * ((trade.returnPct || 0) / 100 - entryFeeRate - exitFeeRate);

      if (liquidated) {
        return;
      }

      equity += netTradeReturn;

      if (equity <= 0) {
        equity = 0;
        liquidated = true;
      }

      peak = Math.max(peak, equity);
      maxDrawdown = Math.max(maxDrawdown, peak - equity);
    });

    return {
      leverage: leverage,
      startingEquity: startingEquity,
      finalEquity: equity,
      returnPct: startingEquity ? (equity - startingEquity) / startingEquity * 100 : 0,
      maxDrawdown: maxDrawdown,
      maxDrawdownPct: peak ? maxDrawdown / peak * 100 : 0,
      trades: closedTrades.length,
      liquidated: liquidated
    };
  }

  function buildCompoundedLeverageStudy(trades, cfg) {
    return [10].map(function (leverage) {
      return compoundedLeverageScenario(trades, leverage, cfg);
    });
  }

  function summarizeBacktest(trades, equity, maxDrawdown, equityCurve, cfg) {
    var tpCount = trades.filter(function (trade) { return trade.result === "tp"; }).length;
    var xtpCount = trades.filter(function (trade) { return trade.result === "xtp"; }).length;
    var slCount = trades.filter(function (trade) { return trade.result === "sl"; }).length;
    var beCount = trades.filter(function (trade) { return trade.result === "be"; }).length;
    var guardCount = trades.filter(function (trade) { return trade.result === "guard"; }).length;
    var guardWins = trades.filter(function (trade) { return trade.result === "guard" && trade.netPnl >= 0; }).length;
    var guardLosses = trades.filter(function (trade) { return trade.result === "guard" && trade.netPnl < 0; }).length;
    var eodCount = trades.filter(function (trade) { return trade.result === "eod"; }).length;
    var eodWins = trades.filter(function (trade) { return trade.result === "eod" && trade.netPnl > 0; }).length;
    var eodLosses = trades.filter(function (trade) { return trade.result === "eod" && trade.netPnl < 0; }).length;
    var splitTp1Count = trades.filter(function (trade) { return trade.splitTp1Hit; }).length;
    var splitTp2Count = trades.filter(function (trade) { return trade.result === "tp" && trade.splitTp1Hit; }).length;
    var wins = tpCount + xtpCount + beCount + guardWins + eodWins;
    var losses = slCount + guardLosses + eodLosses;
    var totalNetPnl = trades.reduce(function (sum, trade) { return sum + trade.netPnl; }, 0);
    var closedReturnPct = trades
      .filter(function (trade) { return trade.result !== "eod"; })
      .reduce(function (sum, trade) { return sum + trade.returnPct; }, 0);
    var avgReturnPct = trades.length
      ? trades.reduce(function (sum, trade) { return sum + trade.returnPct; }, 0) / trades.length
      : 0;
    var breakdown = buildTradeBreakdown(trades);

    return {
      summary: {
        count: trades.length,
        wins: wins,
        losses: losses,
        winratePct: trades.length ? wins / trades.length * 100 : 0,
        totalNetPnl: totalNetPnl,
        finalEquity: equity,
        maxDrawdown: maxDrawdown,
        closedReturnPct: closedReturnPct,
        leveragedClosedReturnPct: closedReturnPct * (cfg.compoundLeverage || 1),
        avgReturnPct: avgReturnPct,
        tp: tpCount,
        xtp: xtpCount,
        sl: slCount,
        be: beCount,
        guard: guardCount,
        eod: eodCount,
        splitTp1: splitTp1Count,
        splitTp2: splitTp2Count,
        dynamicTpPct: cfg.exhaustionTakeProfitPct * 100,
        profitProtectPct: cfg.exhaustionProfitProtectPct * 100,
        compoundedLeverageStudy: buildCompoundedLeverageStudy(trades, cfg),
        breakdown: breakdown,
        exhaustionEntryStudy: buildExhaustionEntryStudy(trades)
      },
      trades: trades,
      equityCurve: equityCurve
    };
  }

  function detectActiveTrade(backtest) {
    var lastTrade = backtest.trades[backtest.trades.length - 1];
    return lastTrade && lastTrade.result === "eod" ? lastTrade : null;
  }

  function normalizeActiveSignal(activeTrade, config) {
    if (!activeTrade) {
      return null;
    }
    var beTriggerPct = Number.isFinite(activeTrade.beTriggerPct) ? activeTrade.beTriggerPct : config.beTriggerPct;
    var beLockPct = Number.isFinite(activeTrade.beLockPct) ? activeTrade.beLockPct : config.beLockPct;
    var resolvedConfig = Object.assign({}, config, {
      beTriggerPct: beTriggerPct,
      beLockPct: beLockPct
    });
    var levels = bot.computeTpSl({
      side: activeTrade.side,
      price: activeTrade.entry,
      atr: activeTrade.signalAtr
    }, resolvedConfig);
    var currentSl = Number.isFinite(activeTrade.sl) ? activeTrade.sl : levels.sl;
    var initialSl = Number.isFinite(activeTrade.initialSl) ? activeTrade.initialSl : levels.sl;
    var beTriggerPrice = Number.isFinite(activeTrade.beTriggerPrice)
      ? activeTrade.beTriggerPrice
      : activeTrade.side === "long"
        ? activeTrade.entry * (1 + beTriggerPct)
        : activeTrade.entry * (1 - beTriggerPct);

    return Object.assign({}, levels, {
      side: activeTrade.side,
      entry: activeTrade.entry,
      tp: Number.isFinite(activeTrade.tp) ? activeTrade.tp : levels.tp,
      sl: currentSl,
      initialSl: initialSl,
      beTriggerPct: beTriggerPct,
      beLockPct: beLockPct,
      beTriggerPrice: beTriggerPrice,
      beArmed: activeTrade.side === "long" ? currentSl > activeTrade.entry : currentSl < activeTrade.entry,
      beArmedTsMs: activeTrade.beArmedTsMs || 0,
      lastPrice: activeTrade.exit,
      returnPct: activeTrade.returnPct,
      source: activeTrade.source,
      entryReason: activeTrade.entryReason,
      regimeBehavior: activeTrade.regimeBehavior || "",
      qualityScore: activeTrade.qualityScore,
      notional: activeTrade.notional,
      plainRsi: !!activeTrade.plainRsi,
      riskMultiplier: Number.isFinite(Number(activeTrade.riskMultiplier)) ? Number(activeTrade.riskMultiplier) : 1,
      plainRsiHealthActive: !!activeTrade.plainRsiHealthActive,
      plainRsiHealthWindow: activeTrade.plainRsiHealthWindow,
      plainRsiHealthSamples: activeTrade.plainRsiHealthSamples,
      plainRsiHealthWinratePct: activeTrade.plainRsiHealthWinratePct,
      tsMs: activeTrade.entryTsMs || activeTrade.signalTsMs || 0,
      exitTsMs: activeTrade.exitTsMs || 0
    });
  }

  function setupReason(label, detail, state) {
    return {
      label: label,
      detail: detail,
      state: state || "blocked"
    };
  }

  function buildSetupReasons(input) {
    var cfg = input.config;
    var reasons = [];
    var signal = input.lastFootprint && input.lastFootprint.signal ? input.lastFootprint.signal : null;
    var score = signal ? signal.score || 0 : 0;
    var side = signal ? sideForFootprintBias(signal.bias) : input.latestSide;
    var trendBullish = input.lastFast > input.lastSlow;
    var trendBearish = input.lastFast < input.lastSlow;
    var aboveVwap = input.lastFootprint && Number.isFinite(input.lastFootprint.vwap) && input.latestClose > input.lastFootprint.vwap;
    var belowVwap = input.lastFootprint && Number.isFinite(input.lastFootprint.vwap) && input.latestClose < input.lastFootprint.vwap;
    var lastFiltered = input.filteredSignals && input.filteredSignals.length
      ? input.filteredSignals[input.filteredSignals.length - 1]
      : null;
    var guardBarsAgo = lastFiltered ? input.candleCount - 1 - lastFiltered.index : Infinity;
    var completedSlPause = input.completedSlPause || null;

    if (completedSlPause && completedSlPause.active) {
      reasons.push(setupReason(
        "36-hour loss pause",
        completedSlPause.barsRemaining + " bars remaining after " + completedSlPause.threshold + " completed SLs"
      ));
    }

    if (!signal || signal.bias === "neutral" || score < cfg.exhaustionEntryMinScore) {
      reasons.push(setupReason(
        "No exhaustion",
        signal ? Math.round(score) + " / " + cfg.exhaustionEntryMinScore : "No active footprint"
      ));
    }

    if (side === "long") {
      if (!trendBullish) {
        reasons.push(setupReason("Trend not aligned", "Needs bullish EMA trend"));
      }
      if (!aboveVwap) {
        reasons.push(setupReason("Below VWAP", "Long needs price above VWAP"));
      }
      if (!(Number.isFinite(input.latestRsi) && input.latestRsi < 72)) {
        reasons.push(setupReason("RSI not aligned", "Long RSI should stay below 72"));
      }
    } else if (side === "short") {
      if (!trendBearish) {
        reasons.push(setupReason("Trend not aligned", "Needs bearish EMA trend"));
      }
      if (!belowVwap) {
        reasons.push(setupReason("Above VWAP", "Short needs price below VWAP"));
      }
      if (!(Number.isFinite(input.latestRsi) && input.latestRsi > 28)) {
        reasons.push(setupReason("RSI not aligned", "Short RSI should stay above 28"));
      }
    }

    if (input.latestConfirmation && !input.latestConfirmation.confirmed) {
      reasons.push(setupReason("Confirmation missing", input.latestConfirmation.method));
    }

    if (guardBarsAgo >= 0 && guardBarsAgo <= cfg.cooldownBars) {
      reasons.push(setupReason("Guard active", guardBarsAgo + " bars ago"));
    }

    if (!reasons.length) {
      reasons.push(setupReason("Setup aligned", "Waiting for trigger candle", "ok"));
    }

    return reasons;
  }

  function analyze(candles, options) {
    var cfg = Object.assign({}, STRATEGY, options || {});
    var normalized = bot.dedupeCandles(candles);
    var completed = bot.completeCandles(normalized, cfg.intervalSec);
    var lists = bot.candleLists(completed);
    var context = buildExhaustionContext(completed, cfg);
    var signals = generateMasterSignals(completed, cfg, context);
    var backtest = runMasterBacktest(completed, signals, cfg, context);
    var activeTrade = detectActiveTrade(backtest);
    var chartCandles = completed.slice(-cfg.chartPoints);
    var chartLists = bot.candleLists(chartCandles);
    var emaFastValues = bot.ema(chartLists.closes, cfg.emaFast);
    var emaSlowValues = bot.ema(chartLists.closes, cfg.emaSlow);
    var rsiValues = bot.rsi(chartLists.closes, cfg.rsiPeriod);
    var latestClose = chartLists.closes[chartLists.closes.length - 1];
    var latestRsi = rsiValues[rsiValues.length - 1];
    var lastFast = emaFastValues[emaFastValues.length - 1];
    var lastSlow = emaSlowValues[emaSlowValues.length - 1];
    var trend = Number.isFinite(lastFast) && Number.isFinite(lastSlow)
      ? lastFast > lastSlow ? "Bullish momentum" : "Bearish momentum"
      : "Neutral";
    var lastFootprint = context.byIndex[context.byIndex.length - 1] || null;
    var latestSide = lastFootprint && lastFootprint.signal
      ? sideForFootprintBias(lastFootprint.signal.bias)
      : lastFast > lastSlow ? "long" : lastFast < lastSlow ? "short" : "";
    var latestConfirmation = lastFootprint
      ? exhaustionEntryConfirmation(latestSide, latestClose, lastFootprint, lastFast, cfg)
      : { confirmed: false, method: "no footprint" };
    var masterQuality = scoreMasterQuality({
      side: latestSide,
      close: latestClose,
      emaFast: lastFast,
      emaSlow: lastSlow,
      rsi: latestRsi,
      footprint: lastFootprint,
      aboveVwap: lastFootprint && Number.isFinite(lastFootprint.vwap) && latestClose > lastFootprint.vwap,
      belowVwap: lastFootprint && Number.isFinite(lastFootprint.vwap) && latestClose < lastFootprint.vwap,
      confirmation: latestConfirmation
    });
    var chartStart = chartCandles.length ? chartCandles[0].openTime : 0;
    var chartEnd = chartCandles.length ? chartCandles[chartCandles.length - 1].openTime : 0;

    return {
      config: cfg,
      candles: completed,
      chartCandles: chartCandles,
      chart: {
        emaFast: emaFastValues,
        emaSlow: emaSlowValues,
        rsi: rsiValues,
        lastCrossTs: bot.findLastCrossTs(chartLists.times, emaFastValues, emaSlowValues),
        exhaustionMarkers: context.markers.filter(function (marker) {
          return marker.time >= chartStart && marker.time <= chartEnd;
        })
      },
      signals: signals,
      exhaustion: context.analysis,
      backtest: backtest,
      activeSignal: normalizeActiveSignal(activeTrade, cfg),
      lastClosedTrade: backtest.trades
        .slice()
        .reverse()
        .find(function (trade) { return trade.result !== "eod"; }) || null,
      summary: {
        lastPrice: latestClose,
        latestRsi: latestRsi,
        trend: trend,
        rawSignalCount: signals.length,
        modeSignalCount: signals.filter(function (signal) { return signal.source === "mode1"; }).length,
        exhaustionSignalCount: signals.filter(function (signal) { return signal.source === "exhaustion"; }).length,
        filteredSignalCount: context.filteredSignals ? context.filteredSignals.length : 0,
        plainRsiRecovery: context.plainRsiRecovery || { eligible: 0, recovered: 0, expired: 0 },
        lastFilteredSignal: context.filteredSignals && context.filteredSignals.length
          ? context.filteredSignals[context.filteredSignals.length - 1]
          : null,
        masterQuality: masterQuality,
        setupReasons: buildSetupReasons({
          config: cfg,
          candleCount: completed.length,
          filteredSignals: context.filteredSignals,
          latestClose: latestClose,
          latestRsi: latestRsi,
          lastFast: lastFast,
          lastSlow: lastSlow,
          lastFootprint: lastFootprint,
          latestSide: latestSide,
          latestConfirmation: latestConfirmation,
          completedSlPause: backtest.summary.completedSlPause,
          plainRsiHealth: backtest.summary.plainRsiHealth
        }),
        exhaustionSignal: lastFootprint ? lastFootprint.signal : null,
        exhaustionVwap: lastFootprint ? lastFootprint.vwap : null,
        tradeCount: backtest.summary.count || 0,
        completedSlPause: backtest.summary.completedSlPause,
        plainRsiHealth: backtest.summary.plainRsiHealth
      }
    };
  }

  return {
    STRATEGY: STRATEGY,
    aggregateToExhaustionCandles: aggregateToExhaustionCandles,
    analyze: analyze,
    applyFibWaitToSignals: applyFibWaitToSignals,
    applyPlainRsiContextRecovery: applyPlainRsiContextRecovery,
    applyRegimeBreakEvenBehavior: applyRegimeBreakEvenBehavior,
    buildConfirmedStructureSeries: buildConfirmedStructureSeries,
    buildExhaustionContext: buildExhaustionContext,
    buildTopDownTrendFrame: buildTopDownTrendFrame,
    candleLists: bot.candleLists,
    completedTopDownIndex: completedTopDownIndex,
    dedupeCandles: bot.dedupeCandles,
    exhaustionClusterForSide: exhaustionClusterForSide,
    exhaustionConflictForSignal: exhaustionConflictForSignal,
    exhaustionEntryConfirmation: exhaustionEntryConfirmation,
    generateMasterSignals: generateMasterSignals,
    isTimestampEntryBlocked: isTimestampEntryBlocked,
    passesTopDownTrendPolicy: passesTopDownTrendPolicy,
    sameBiasVolumeCluster: sameBiasVolumeCluster,
    sessionForTimestamp: sessionForTimestamp,
    topDownTrendState: topDownTrendState,
    formatMoney: bot.formatMoney,
    formatPercent: bot.formatPercent,
    parseCoinbaseCandles: bot.parseCoinbaseCandles,
    runMasterBacktest: runMasterBacktest
  };
});
