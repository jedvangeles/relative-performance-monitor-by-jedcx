(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.BtcExhaustion = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var GRANULARITIES = {
    "1m": 60,
    "5m": 300,
    "15m": 900,
    "1h": 3600,
    "6h": 21600,
    "1D": 86400
  };

  var DEFAULT_OPTIONS = {
    lookback: 48,
    vwapWindow: 120,
    sweepLookback: 24,
    rvolThreshold: 1.8,
    zThreshold: 2,
    wickThreshold: 0.42,
    triggerScore: 68,
    minDirectionalZ: 0,
    vwapNeutralZ: 0.25,
    vwapReclaimMaxZ: 0.75,
    vwapContextLookback: 4,
    vwapPressureRvol: 1.2,
    vwapRejectionWick: 0.35,
    vwapBullishCloseLocation: 0.55,
    vwapBearishCloseLocation: 0.45,
    sameBiasCooldown: 0,
    sameBiasCooldownScoreGap: 8,
    sameBiasCooldownExtremeScore: 95
  };

  function finiteNumber(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeProductId(value) {
    var cleaned = String(value || "BTC-USD")
      .trim()
      .replace(/[^A-Za-z0-9:_-]/g, "")
      .toUpperCase();

    if (!cleaned) {
      return "BTC-USD";
    }

    if (cleaned.indexOf("-") === -1 && cleaned.indexOf("_") === -1) {
      return cleaned + "-USD";
    }

    return cleaned.replace("_", "-");
  }

  function average(values) {
    var valid = values.filter(Number.isFinite);

    if (!valid.length) {
      return null;
    }

    return (
      valid.reduce(function (sum, value) {
        return sum + value;
      }, 0) / valid.length
    );
  }

  function maxPrior(candles, index, length, key) {
    var start = Math.max(0, index - length);
    var values = candles.slice(start, index).map(function (candle) {
      return candle[key];
    });

    return values.length ? Math.max.apply(null, values) : null;
  }

  function minPrior(candles, index, length, key) {
    var start = Math.max(0, index - length);
    var values = candles.slice(start, index).map(function (candle) {
      return candle[key];
    });

    return values.length ? Math.min.apply(null, values) : null;
  }

  function percentChange(start, end) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || start === 0) {
      return null;
    }

    return ((end - start) / start) * 100;
  }

  function scale(value, threshold, maxMultiplier) {
    if (!Number.isFinite(value) || !Number.isFinite(threshold) || threshold <= 0) {
      return 0;
    }

    return clamp(value / threshold, 0, maxMultiplier || 1);
  }

  function parseCoinbaseCandles(payload) {
    if (!Array.isArray(payload)) {
      return [];
    }

    return payload
      .map(function (row) {
        if (!Array.isArray(row) || row.length < 6) {
          return null;
        }

        var time = finiteNumber(row[0]);
        var low = finiteNumber(row[1]);
        var high = finiteNumber(row[2]);
        var open = finiteNumber(row[3]);
        var close = finiteNumber(row[4]);
        var volume = finiteNumber(row[5]);

        if (
          !Number.isFinite(time) ||
          !Number.isFinite(low) ||
          !Number.isFinite(high) ||
          !Number.isFinite(open) ||
          !Number.isFinite(close) ||
          !Number.isFinite(volume)
        ) {
          return null;
        }

        return {
          time: time * 1000,
          low: low,
          high: high,
          open: open,
          close: close,
          volume: volume
        };
      })
      .filter(Boolean)
      .sort(function (left, right) {
        return left.time - right.time;
      });
  }

  function rollingVwap(candles, index, windowLength) {
    var start = Math.max(0, index - windowLength + 1);
    var active = candles.slice(start, index + 1);
    var volumeSum = active.reduce(function (sum, candle) {
      return sum + candle.volume;
    }, 0);

    if (!volumeSum) {
      return {
        vwap: null,
        stdev: null,
        zScore: null
      };
    }

    var vwap =
      active.reduce(function (sum, candle) {
        var typical = (candle.high + candle.low + candle.close) / 3;
        return sum + typical * candle.volume;
      }, 0) / volumeSum;
    var variance =
      active.reduce(function (sum, candle) {
        var typical = (candle.high + candle.low + candle.close) / 3;
        var diff = typical - vwap;
        return sum + diff * diff * candle.volume;
      }, 0) / volumeSum;
    var stdev = Math.sqrt(variance);
    var zScore = stdev > 0 ? (candles[index].close - vwap) / stdev : 0;

    return {
      vwap: vwap,
      stdev: stdev,
      zScore: zScore
    };
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return (value > 0 ? "+" : "") + value.toFixed(2) + "%";
  }

  function formatNumber(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return value.toLocaleString("en-US", {
      minimumFractionDigits: digits || 0,
      maximumFractionDigits: digits || 0
    });
  }

  function classifySignal(topScore, bottomScore, absorptionScore, settings, zScore, vwapContext) {
    var triggerScore = settings.triggerScore;
    var minDirectionalZ = Number.isFinite(settings.minDirectionalZ)
      ? Math.max(0, settings.minDirectionalZ)
      : 0;
    var leader = Math.max(topScore, bottomScore);
    var neutralZ = Number.isFinite(settings.vwapNeutralZ)
      ? Math.max(0, settings.vwapNeutralZ)
      : 0;
    var insideNeutralBand = Number.isFinite(zScore) && Math.abs(zScore) < neutralZ;
    var supportReclaim = Boolean(vwapContext && vwapContext.supportReclaim);
    var resistanceRejection = Boolean(vwapContext && vwapContext.resistanceRejection);
    var topLocationAllowed =
      resistanceRejection ||
      !Number.isFinite(zScore) ||
      (!insideNeutralBand && zScore >= (minDirectionalZ || 0));
    var bottomLocationAllowed =
      supportReclaim ||
      !Number.isFinite(zScore) ||
      (!insideNeutralBand && zScore <= -(minDirectionalZ || 0));

    if (topLocationAllowed && leader >= triggerScore && topScore >= bottomScore + 8) {
      return {
        bias: "top",
        label: resistanceRejection ? "VWAP resistance rejection" : "Top exhaustion",
        tone: "bearish",
        score: Math.round(topScore)
      };
    }

    if (bottomLocationAllowed && leader >= triggerScore && bottomScore >= topScore + 8) {
      return {
        bias: "bottom",
        label: supportReclaim ? "VWAP support reclaim" : "Bottom exhaustion",
        tone: "bullish",
        score: Math.round(bottomScore)
      };
    }

    if (absorptionScore >= Math.max(52, triggerScore - 14)) {
      return {
        bias: "absorption",
        label: "Absorption watch",
        tone: "watch",
        score: Math.round(absorptionScore)
      };
    }

    return {
      bias: "neutral",
      label: "No exhaustion",
      tone: "neutral",
      score: Math.round(leader)
    };
  }

  function analyzeCandle(candles, index, options) {
    var settings = Object.assign({}, DEFAULT_OPTIONS, options || {});
    var candle = candles[index];
    var priorVolumes = candles
      .slice(Math.max(0, index - settings.lookback), index)
      .map(function (item) {
        return item.volume;
      });
    var priorRanges = candles
      .slice(Math.max(0, index - settings.lookback), index)
      .map(function (item) {
        return item.high - item.low;
      });
    var volumeAverage = average(priorVolumes);
    var rangeAverage = average(priorRanges);
    var range = candle.high - candle.low;
    var body = Math.abs(candle.close - candle.open);
    var upperWick = candle.high - Math.max(candle.open, candle.close);
    var lowerWick = Math.min(candle.open, candle.close) - candle.low;
    var rvol = volumeAverage ? candle.volume / volumeAverage : 1;
    var rangeRatio = rangeAverage ? range / rangeAverage : 1;
    var bodyRatio = range > 0 ? body / range : 0;
    var upperWickRatio = range > 0 ? upperWick / range : 0;
    var lowerWickRatio = range > 0 ? lowerWick / range : 0;
    var closeLocation = range > 0 ? (candle.close - candle.low) / range : 0.5;
    var priorHigh = maxPrior(candles, index, settings.sweepLookback, "high");
    var priorLow = minPrior(candles, index, settings.sweepLookback, "low");
    var sweepTop = Number.isFinite(priorHigh) && candle.high > priorHigh && candle.close < priorHigh;
    var sweepBottom = Number.isFinite(priorLow) && candle.low < priorLow && candle.close > priorLow;
    var vwapStats = rollingVwap(candles, index, settings.vwapWindow);
    var vwapContextLookback = Number.isFinite(settings.vwapContextLookback)
      ? Math.max(1, Math.round(settings.vwapContextLookback))
      : 4;
    var vwapContextIndex = Math.max(0, index - vwapContextLookback);
    var priorVwapStats = rollingVwap(candles, vwapContextIndex, settings.vwapWindow);
    var vwapSlopePercent = percentChange(priorVwapStats.vwap, vwapStats.vwap);
    var vwapPressureRvol = Number.isFinite(settings.vwapPressureRvol)
      ? Math.max(0, settings.vwapPressureRvol)
      : 1.2;
    var vwapRejectionWick = Number.isFinite(settings.vwapRejectionWick)
      ? clamp(settings.vwapRejectionWick, 0, 1)
      : 0.35;
    var bullishCloseLocation = Number.isFinite(settings.vwapBullishCloseLocation)
      ? clamp(settings.vwapBullishCloseLocation, 0, 1)
      : 0.55;
    var bearishCloseLocation = Number.isFinite(settings.vwapBearishCloseLocation)
      ? clamp(settings.vwapBearishCloseLocation, 0, 1)
      : 0.45;
    var vwapReclaimMaxZ = Number.isFinite(settings.vwapReclaimMaxZ)
      ? Math.max(0, settings.vwapReclaimMaxZ)
      : 0.75;
    var nearVwapReclaim =
      !Number.isFinite(vwapStats.zScore) || Math.abs(vwapStats.zScore) <= vwapReclaimMaxZ;
    var risingVwap = Number.isFinite(vwapSlopePercent) && vwapSlopePercent > 0;
    var fallingVwap = Number.isFinite(vwapSlopePercent) && vwapSlopePercent < 0;
    var vwapSupportReclaim =
      Number.isFinite(vwapStats.vwap) &&
      nearVwapReclaim &&
      risingVwap &&
      candle.low <= vwapStats.vwap &&
      candle.close > vwapStats.vwap &&
      rvol >= vwapPressureRvol &&
      lowerWickRatio >= vwapRejectionWick &&
      closeLocation >= bullishCloseLocation;
    var vwapResistanceRejection =
      Number.isFinite(vwapStats.vwap) &&
      nearVwapReclaim &&
      fallingVwap &&
      candle.high >= vwapStats.vwap &&
      candle.close < vwapStats.vwap &&
      rvol >= vwapPressureRvol &&
      upperWickRatio >= vwapRejectionWick &&
      closeLocation <= bearishCloseLocation;
    var roc3 =
      index >= 3 ? percentChange(candles[index - 3].close, candles[index].close) : null;
    var previousRoc3 =
      index >= 6 ? percentChange(candles[index - 6].close, candles[index - 3].close) : null;
    var fadeTop =
      Number.isFinite(previousRoc3) &&
      Number.isFinite(roc3) &&
      previousRoc3 > 0 &&
      roc3 < previousRoc3;
    var fadeBottom =
      Number.isFinite(previousRoc3) &&
      Number.isFinite(roc3) &&
      previousRoc3 < 0 &&
      roc3 > previousRoc3;
    var highEffortLowResult =
      rvol >= settings.rvolThreshold &&
      rangeRatio <= 1.05 &&
      bodyRatio <= 0.58;
    var volumeScore = scale(rvol, settings.rvolThreshold, 1.45) * 18;
    var topStretchScore = scale(vwapStats.zScore, settings.zThreshold, 1.35) * 17;
    var bottomStretchScore = scale(-vwapStats.zScore, settings.zThreshold, 1.35) * 17;
    var topWickScore = scale(upperWickRatio, settings.wickThreshold, 1.35) * 18;
    var bottomWickScore = scale(lowerWickRatio, settings.wickThreshold, 1.35) * 18;
    var effortScore = highEffortLowResult
      ? 14
      : rvol >= settings.rvolThreshold && rangeRatio <= 1.35
        ? 8
        : 0;
    var topScore =
      volumeScore +
      topStretchScore +
      topWickScore +
      (sweepTop ? 18 : 0) +
      (closeLocation <= 0.45 ? 7 : 0) +
      effortScore +
      (fadeTop ? 8 : 0);
    var bottomScore =
      volumeScore +
      bottomStretchScore +
      bottomWickScore +
      (sweepBottom ? 18 : 0) +
      (closeLocation >= 0.55 ? 7 : 0) +
      effortScore +
      (fadeBottom ? 8 : 0);
    var absorptionScore =
      volumeScore +
      effortScore +
      Math.max(topWickScore, bottomWickScore) +
      (sweepTop || sweepBottom ? 12 : 0) +
      (bodyRatio <= 0.38 ? 7 : 0);
    var signal = classifySignal(
      topScore,
      bottomScore,
      absorptionScore,
      settings,
      vwapStats.zScore,
      {
        supportReclaim: vwapSupportReclaim,
        resistanceRejection: vwapResistanceRejection
      }
    );

    return {
      time: candle.time,
      open: candle.open,
      high: candle.high,
      low: candle.low,
      close: candle.close,
      volume: candle.volume,
      movePercent: percentChange(candle.open, candle.close),
      rvol: rvol,
      volumeAverage: volumeAverage,
      range: range,
      rangeAverage: rangeAverage,
      rangeRatio: rangeRatio,
      bodyRatio: bodyRatio,
      upperWickRatio: upperWickRatio,
      lowerWickRatio: lowerWickRatio,
      closeLocation: closeLocation,
      priorHigh: priorHigh,
      priorLow: priorLow,
      sweepTop: sweepTop,
      sweepBottom: sweepBottom,
      vwap: vwapStats.vwap,
      vwapStdev: vwapStats.stdev,
      zScore: vwapStats.zScore,
      vwapSlopePercent: vwapSlopePercent,
      vwapSupportReclaim: vwapSupportReclaim,
      vwapResistanceRejection: vwapResistanceRejection,
      roc3: roc3,
      previousRoc3: previousRoc3,
      fadeTop: fadeTop,
      fadeBottom: fadeBottom,
      highEffortLowResult: highEffortLowResult,
      topScore: clamp(topScore, 0, 100),
      bottomScore: clamp(bottomScore, 0, 100),
      absorptionScore: clamp(absorptionScore, 0, 100),
      signal: signal
    };
  }

  function summarize(footprints) {
    var latest = footprints[footprints.length - 1] || null;
    var previous = footprints[footprints.length - 2] || null;
    var alerts = footprints
      .filter(function (footprint) {
        return footprint.signal.bias !== "neutral";
      })
      .slice(-12)
      .reverse();
    var topCount = footprints.filter(function (footprint) {
      return footprint.signal.bias === "top";
    }).length;
    var bottomCount = footprints.filter(function (footprint) {
      return footprint.signal.bias === "bottom";
    }).length;
    var absorptionCount = footprints.filter(function (footprint) {
      return footprint.signal.bias === "absorption";
    }).length;

    return {
      latest: latest,
      previous: previous,
      alerts: alerts,
      topCount: topCount,
      bottomCount: bottomCount,
      absorptionCount: absorptionCount
    };
  }

  function applySignalCooldown(footprints, settings) {
    var cooldown = Math.max(0, Math.round(settings.sameBiasCooldown || 0));
    var scoreGap = Number.isFinite(settings.sameBiasCooldownScoreGap)
      ? Math.max(0, settings.sameBiasCooldownScoreGap)
      : 8;
    var extremeScore = Number.isFinite(settings.sameBiasCooldownExtremeScore)
      ? settings.sameBiasCooldownExtremeScore
      : 95;
    var lastAccepted = {
      top: null,
      bottom: null
    };

    if (!cooldown) {
      return footprints;
    }

    footprints.forEach(function (footprint, index) {
      var bias = footprint.signal ? footprint.signal.bias : "neutral";
      var score = footprint.signal ? footprint.signal.score || 0 : 0;
      var previous;

      if (bias !== "top" && bias !== "bottom") {
        return;
      }

      previous = lastAccepted[bias];
      if (
        previous &&
        index - previous.index <= cooldown &&
        score < previous.score + scoreGap &&
        score < extremeScore
      ) {
        footprint.signal = {
          bias: "neutral",
          label: "No exhaustion",
          tone: "neutral",
          score: score,
          suppressedByCooldown: true
        };
        return;
      }

      lastAccepted[bias] = {
        index: index,
        score: score
      };
    });

    return footprints;
  }

  function median(values) {
    var sorted = values.filter(Number.isFinite).slice().sort(function (left, right) {
      return left - right;
    });
    var middle;

    if (!sorted.length) {
      return null;
    }

    middle = Math.floor(sorted.length / 2);
    return sorted.length % 2
      ? sorted[middle]
      : (sorted[middle - 1] + sorted[middle]) / 2;
  }

  function evaluateForwardShift(footprints, index, bias, settings) {
    var entry = footprints[index];
    var future = footprints.slice(index + 1, index + 1 + settings.horizonBars);
    var favorablePercent = null;
    var adversePercent = null;
    var firstTouch = "none";
    var barsToTouch = null;

    if (
      !entry ||
      !Number.isFinite(entry.close) ||
      future.length !== settings.horizonBars
    ) {
      return {
        eligible: false,
        favorablePercent: null,
        adversePercent: null,
        firstTouch: "unavailable",
        meaningfulShift: false,
        barsToTouch: null
      };
    }

    future.forEach(function (footprint, offset) {
      var favorable = bias === "top"
        ? percentChange(entry.close, footprint.low) * -1
        : percentChange(entry.close, footprint.high);
      var adverse = bias === "top"
        ? percentChange(entry.close, footprint.high)
        : percentChange(entry.close, footprint.low) * -1;
      var touchedFavorable = favorable >= settings.favorableThresholdPercent;
      var touchedAdverse = adverse >= settings.adverseThresholdPercent;

      favorablePercent = favorablePercent === null
        ? favorable
        : Math.max(favorablePercent, favorable);
      adversePercent = adversePercent === null
        ? adverse
        : Math.max(adversePercent, adverse);

      if (firstTouch !== "none" || (!touchedFavorable && !touchedAdverse)) {
        return;
      }

      firstTouch = touchedFavorable && touchedAdverse
        ? "ambiguous"
        : touchedFavorable
          ? "favorable"
          : "adverse";
      barsToTouch = offset + 1;
    });

    return {
      eligible: true,
      favorablePercent: favorablePercent,
      adversePercent: adversePercent,
      firstTouch: firstTouch,
      meaningfulShift: firstTouch === "favorable",
      barsToTouch: barsToTouch
    };
  }

  function wilsonLowerBound(hits, total) {
    var z = 1.96;
    var proportion;
    var denominator;
    var center;
    var margin;

    if (!total) {
      return null;
    }

    proportion = hits / total;
    denominator = 1 + (z * z) / total;
    center = proportion + (z * z) / (2 * total);
    margin = z * Math.sqrt(
      (proportion * (1 - proportion) + (z * z) / (4 * total)) / total
    );
    return ((center - margin) / denominator) * 100;
  }

  function candidateOutcome(candidate, confirmationMode) {
    var delay = 0;

    if (confirmationMode === "one") {
      delay = candidate.confirmationOneDelay;
    } else if (confirmationMode === "two") {
      delay = candidate.confirmationTwoDelay;
    }

    return Number.isFinite(delay) && candidate.forwardOutcomes
      ? candidate.forwardOutcomes[String(delay)]
      : null;
  }

  function summarizeTierSelection(candidates, selector, clusterCount, confirmationMode) {
    var selected = candidates.filter(selector);
    var outcomes = selected
      .map(function (candidate) {
        return {
          candidate: candidate,
          outcome: candidateOutcome(candidate, confirmationMode)
        };
      })
      .filter(function (item) {
        return item.outcome && item.outcome.eligible;
      });
    var shifts = outcomes.filter(function (item) {
      return item.outcome.meaningfulShift;
    });
    var adverseFirst = outcomes.filter(function (item) {
      return item.outcome.firstTouch === "adverse" || item.outcome.firstTouch === "ambiguous";
    });
    var oneBarEligible = selected.filter(function (candidate) {
      return candidate.confirmationOneEligible;
    });
    var twoBarEligible = selected.filter(function (candidate) {
      return candidate.confirmationTwoEligible;
    });
    var oneBarHits = oneBarEligible.filter(function (candidate) {
      return candidate.confirmationOneBar;
    });
    var twoBarHits = twoBarEligible.filter(function (candidate) {
      return candidate.confirmationTwoBars;
    });
    var topOneBarEligible = oneBarEligible.filter(function (candidate) {
      return candidate.bias === "top";
    });
    var bottomOneBarEligible = oneBarEligible.filter(function (candidate) {
      return candidate.bias === "bottom";
    });
    var topOneBarHits = topOneBarEligible.filter(function (candidate) {
      return candidate.confirmationOneBar;
    });
    var bottomOneBarHits = bottomOneBarEligible.filter(function (candidate) {
      return candidate.confirmationOneBar;
    });
    var topOneBarRate = topOneBarEligible.length
      ? (topOneBarHits.length / topOneBarEligible.length) * 100
      : null;
    var bottomOneBarRate = bottomOneBarEligible.length
      ? (bottomOneBarHits.length / bottomOneBarEligible.length) * 100
      : null;
    var capturedClusters = {};

    selected.forEach(function (candidate) {
      if (candidate.isOutcomeLeader) {
        capturedClusters[candidate.clusterId] = true;
      }
    });

    return {
      signals: selected.length,
      selectedKeys: selected.map(function (candidate) {
        return String(candidate.time) + "|" + candidate.bias;
      }),
      evaluated: outcomes.length,
      topSignals: selected.filter(function (candidate) {
        return candidate.bias === "top";
      }).length,
      bottomSignals: selected.filter(function (candidate) {
        return candidate.bias === "bottom";
      }).length,
      shiftHits: shifts.length,
      shiftRate: outcomes.length ? (shifts.length / outcomes.length) * 100 : null,
      shiftWilsonLower: wilsonLowerBound(shifts.length, outcomes.length),
      adverseFirstRate: outcomes.length ? (adverseFirst.length / outcomes.length) * 100 : null,
      oneBarEvaluated: oneBarEligible.length,
      oneBarConfirmations: oneBarHits.length,
      oneBarConfirmationRate: oneBarEligible.length
        ? (oneBarHits.length / oneBarEligible.length) * 100
        : null,
      oneBarWilsonLower: wilsonLowerBound(oneBarHits.length, oneBarEligible.length),
      twoBarEvaluated: twoBarEligible.length,
      twoBarConfirmations: twoBarHits.length,
      twoBarConfirmationRate: twoBarEligible.length
        ? (twoBarHits.length / twoBarEligible.length) * 100
        : null,
      twoBarWilsonLower: wilsonLowerBound(twoBarHits.length, twoBarEligible.length),
      topOneBarConfirmationRate: topOneBarRate,
      bottomOneBarConfirmationRate: bottomOneBarRate,
      confirmationSideGap:
        Number.isFinite(topOneBarRate) && Number.isFinite(bottomOneBarRate)
          ? Math.abs(topOneBarRate - bottomOneBarRate)
          : null,
      retentionPercent: candidates.length ? (selected.length / candidates.length) * 100 : null,
      medianFavorable: median(outcomes.map(function (item) {
        return item.outcome.favorablePercent;
      })),
      medianAdverse: median(outcomes.map(function (item) {
        return item.outcome.adversePercent;
      })),
      medianBarsToShift: median(shifts.map(function (item) {
        return item.outcome.barsToTouch;
      })),
      clusterCaptureRate: clusterCount
        ? (Object.keys(capturedClusters).length / clusterCount) * 100
        : null
    };
  }

  function summarizeQualitySelection(candidates, selector, clusterCount) {
    var selected = candidates.filter(selector);
    var eligible = selected.filter(function (candidate) {
      return candidate.outcomeEligible;
    });
    var hits = eligible.filter(function (candidate) {
      return candidate.hit;
    });
    var capturedClusters = {};

    selected.forEach(function (candidate) {
      if (candidate.isOutcomeLeader) {
        capturedClusters[candidate.clusterId] = true;
      }
    });

    return {
      signals: selected.length,
      evaluated: eligible.length,
      retentionPercent: candidates.length ? (selected.length / candidates.length) * 100 : null,
      hitRate: eligible.length ? (hits.length / eligible.length) * 100 : null,
      medianFavorable: median(eligible.map(function (candidate) {
        return candidate.favorablePercent;
      })),
      medianAdverse: median(eligible.map(function (candidate) {
        return candidate.adversePercent;
      })),
      medianNet: median(eligible.map(function (candidate) {
        return candidate.netExcursion;
      })),
      clusterCaptureRate: clusterCount
        ? (Object.keys(capturedClusters).length / clusterCount) * 100
        : null
    };
  }

  function evaluateSignalQuality(analysis, options) {
    var settings = Object.assign(
      {
        clusterGapBars: 12,
        horizonBars: 32,
        favorableThresholdPercent: 0.45,
        adverseThresholdPercent: 0.35,
        rewardToAdverseRatio: 1.15,
        strongWickRatio: 0.5
      },
      options || {}
    );
    var footprints = analysis && Array.isArray(analysis.footprints) ? analysis.footprints : [];
    var candidates = [];
    var clusters = [];
    var activeCluster = null;

    footprints.forEach(function (footprint, index) {
      var bias = footprint.signal ? footprint.signal.bias : "neutral";
      var sameCluster;
      var priorCandidates;
      var candidate;
      var future;
      var favorablePercent = null;
      var adversePercent = null;
      var confirmationOneBar = false;
      var confirmationTwoBars = false;
      var confirmationOneDelay = null;
      var confirmationTwoDelay = null;
      var directionalWick;
      var vwapInteraction;

      if (bias !== "top" && bias !== "bottom") {
        return;
      }

      sameCluster =
        activeCluster &&
        activeCluster.bias === bias &&
        index - activeCluster.lastIndex <= settings.clusterGapBars;

      if (!sameCluster) {
        activeCluster = {
          id: clusters.length,
          bias: bias,
          lastIndex: index,
          candidates: []
        };
        clusters.push(activeCluster);
      }

      priorCandidates = activeCluster.candidates;
      directionalWick = bias === "top" ? footprint.upperWickRatio : footprint.lowerWickRatio;
      vwapInteraction = bias === "top"
        ? footprint.vwapResistanceRejection
        : footprint.vwapSupportReclaim;

      future = footprints.slice(index + 1, index + 1 + settings.horizonBars);
      if (future.length === settings.horizonBars && Number.isFinite(footprint.close)) {
        if (bias === "top") {
          favorablePercent = percentChange(
            footprint.close,
            Math.min.apply(null, future.map(function (item) {
              return item.low;
            }))
          ) * -1;
          adversePercent = percentChange(
            footprint.close,
            Math.max.apply(null, future.map(function (item) {
              return item.high;
            }))
          );
        } else {
          favorablePercent = percentChange(
            footprint.close,
            Math.max.apply(null, future.map(function (item) {
              return item.high;
            }))
          );
          adversePercent = percentChange(
            footprint.close,
            Math.min.apply(null, future.map(function (item) {
              return item.low;
            }))
          ) * -1;
        }
      }

      if (footprints[index + 1]) {
        confirmationOneBar = bias === "top"
          ? footprints[index + 1].close < footprint.low
          : footprints[index + 1].close > footprint.high;
      }
      confirmationOneDelay = confirmationOneBar ? 1 : null;
      confirmationTwoBars = confirmationOneBar;
      confirmationTwoDelay = confirmationOneBar ? 1 : null;
      if (!confirmationTwoBars && footprints[index + 2]) {
        confirmationTwoBars = bias === "top"
          ? footprints[index + 2].close < footprint.low
          : footprints[index + 2].close > footprint.high;
        confirmationTwoDelay = confirmationTwoBars ? 2 : null;
      }

      candidate = {
        index: index,
        time: footprint.time,
        bias: bias,
        score: footprint.signal.score || 0,
        clusterId: activeCluster.id,
        clusterPosition: priorCandidates.length + 1,
        newExtreme: !priorCandidates.length || (bias === "top"
          ? footprint.high >= Math.max.apply(null, priorCandidates.map(function (item) {
              return item.high;
            }))
          : footprint.low <= Math.min.apply(null, priorCandidates.map(function (item) {
              return item.low;
            }))),
        scoreLeader: !priorCandidates.length || (footprint.signal.score || 0) >= Math.max.apply(
          null,
          priorCandidates.map(function (item) {
            return item.score;
          })
        ),
        volumeLeader: !priorCandidates.length || footprint.rvol >= Math.max.apply(
          null,
          priorCandidates.map(function (item) {
            return item.rvol;
          })
        ),
        strongWick: directionalWick >= settings.strongWickRatio,
        sweep: bias === "top" ? footprint.sweepTop : footprint.sweepBottom,
        momentumFade: bias === "top" ? footprint.fadeTop : footprint.fadeBottom,
        effortFailure: footprint.highEffortLowResult,
        vwapInteraction: Boolean(vwapInteraction),
        confirmationOneEligible: Boolean(footprints[index + 1]),
        confirmationTwoEligible: Boolean(footprints[index + 2]),
        confirmationOneBar: confirmationOneBar,
        confirmationTwoBars: confirmationTwoBars,
        confirmationOneDelay: confirmationOneDelay,
        confirmationTwoDelay: confirmationTwoDelay,
        high: footprint.high,
        low: footprint.low,
        rvol: footprint.rvol,
        zScore: footprint.zScore,
        closeLocation: Number.isFinite(footprint.closeLocation)
          ? footprint.closeLocation
          : footprint.high > footprint.low
            ? clamp((footprint.close - footprint.low) / (footprint.high - footprint.low), 0, 1)
            : 0.5,
        bodyRatio: Number.isFinite(footprint.bodyRatio)
          ? footprint.bodyRatio
          : footprint.high > footprint.low
            ? Math.abs(footprint.close - footprint.open) / (footprint.high - footprint.low)
            : 0,
        directionalBody: bias === "top"
          ? footprint.close < footprint.open
          : footprint.close > footprint.open,
        directionalClose: bias === "top"
          ? footprint.closeLocation <= 0.45
          : footprint.closeLocation >= 0.55,
        favorablePercent: favorablePercent,
        adversePercent: adversePercent,
        outcomeEligible: Number.isFinite(favorablePercent) && Number.isFinite(adversePercent),
        netExcursion:
          Number.isFinite(favorablePercent) && Number.isFinite(adversePercent)
            ? favorablePercent - adversePercent
            : null,
        forwardOutcomes: {
          "0": evaluateForwardShift(footprints, index, bias, settings),
          "1": evaluateForwardShift(footprints, index + 1, bias, settings),
          "2": evaluateForwardShift(footprints, index + 2, bias, settings)
        }
      };
      candidate.rejectionEvidence =
        candidate.strongWick || candidate.sweep || candidate.vwapInteraction;
      candidate.directionalClose =
        bias === "top"
          ? candidate.closeLocation <= 0.45
          : candidate.closeLocation >= 0.55;
      candidate.stallEvidence = candidate.momentumFade || candidate.effortFailure;
      candidate.evidencePoints =
        (candidate.newExtreme ? 1 : 0) +
        (candidate.scoreLeader ? 1 : 0) +
        (candidate.volumeLeader ? 1 : 0) +
        (candidate.rejectionEvidence ? 2 : 0) +
        (candidate.stallEvidence ? 1 : 0) +
        (candidate.vwapInteraction ? 1 : 0);
      candidate.causalLeader = Boolean(
        candidate.newExtreme && (candidate.scoreLeader || candidate.volumeLeader)
      );
      candidate.rejectionQuality = clamp(
        directionalWick * 38 +
          (candidate.sweep ? 22 : 0) +
          (candidate.vwapInteraction ? 18 : 0) +
          (candidate.directionalClose ? 12 : 0) +
          (candidate.directionalBody ? Math.min(10, candidate.bodyRatio * 18) : 0),
        0,
        100
      );
      candidate.contextQuality = clamp(
        (candidate.newExtreme ? 24 : 0) +
          (candidate.scoreLeader ? 20 : 0) +
          (candidate.volumeLeader ? 16 : 0) +
          (candidate.momentumFade ? 14 : 0) +
          (candidate.effortFailure ? 14 : 0) +
          (candidate.vwapInteraction ? 12 : 0),
        0,
        100
      );
      candidate.frozenScores = {
        balanced: clamp(
          candidate.score * 0.62 +
            candidate.rejectionQuality * 0.22 +
            candidate.contextQuality * 0.16,
          0,
          100
        ),
        rejection: clamp(
          candidate.score * 0.52 + candidate.rejectionQuality * 0.48,
          0,
          100
        ),
        context: clamp(
          candidate.score * 0.56 + candidate.contextQuality * 0.44,
          0,
          100
        ),
        efficiency: clamp(
          candidate.score * 0.58 +
            candidate.rejectionQuality * 0.20 +
            candidate.contextQuality * 0.12 +
            (candidate.effortFailure ? 10 : 0),
          0,
          100
        )
      };
      candidate.hit =
        candidate.outcomeEligible &&
        candidate.favorablePercent >= settings.favorableThresholdPercent &&
        candidate.favorablePercent >=
          candidate.adversePercent * settings.rewardToAdverseRatio;
      candidate.dominanceScore = clamp(
        candidate.score * 0.62 +
          (candidate.newExtreme ? 8 : 0) +
          (candidate.scoreLeader ? 6 : 0) +
          (candidate.volumeLeader ? 5 : 0) +
          (candidate.rejectionEvidence ? 7 : 0) +
          (candidate.stallEvidence ? 5 : 0) +
          (candidate.directionalBody ? 7 : 0),
        0,
        100
      );

      priorCandidates.push(candidate);
      candidates.push(candidate);
      activeCluster.lastIndex = index;
    });

    clusters.forEach(function (cluster) {
      var eligible = cluster.candidates.filter(function (candidate) {
        return candidate.outcomeEligible;
      });
      var outcomeLeader;

      if (!eligible.length) {
        return;
      }

      outcomeLeader = eligible.reduce(function (best, candidate) {
        return !best || candidate.netExcursion > best.netExcursion ? candidate : best;
      }, null);
      outcomeLeader.isOutcomeLeader = true;
    });

    var evaluatedClusterCount = clusters.filter(function (cluster) {
      return cluster.candidates.some(function (candidate) {
        return candidate.outcomeEligible;
      });
    }).length;
    var variants = [
      {
        id: "baseline",
        label: "All current directional markers",
        delayBars: 0,
        decisionTiming: "signal-close",
        usesFutureSelection: false,
        selector: function () {
          return true;
        }
      },
      {
        id: "cluster-dominance",
        label: "Cluster leader + rejection",
        delayBars: 0,
        decisionTiming: "signal-close",
        usesFutureSelection: false,
        selector: function (candidate) {
          return (
            candidate.newExtreme &&
            candidate.scoreLeader &&
            candidate.rejectionEvidence
          );
        }
      },
      {
        id: "rejection-at-close",
        label: "Rejection confirmed at candle close",
        delayBars: 0,
        decisionTiming: "signal-close",
        usesFutureSelection: false,
        selector: function (candidate) {
          return (
            candidate.rejectionEvidence &&
            candidate.directionalClose &&
            candidate.directionalBody
          );
        }
      },
      {
        id: "context-at-close",
        label: "Cluster context confirmed at candle close",
        delayBars: 0,
        decisionTiming: "signal-close",
        usesFutureSelection: false,
        selector: function (candidate) {
          return (
            candidate.causalLeader &&
            (candidate.stallEvidence || candidate.rejectionEvidence)
          );
        }
      },
      {
        id: "same-candle-consensus",
        label: "Same-candle evidence consensus",
        delayBars: 0,
        decisionTiming: "signal-close",
        usesFutureSelection: false,
        selector: function (candidate) {
          return (
            candidate.evidencePoints >= 4 &&
            candidate.rejectionEvidence &&
            (candidate.directionalBody || candidate.stallEvidence)
          );
        }
      }
    ].map(function (variant) {
      return Object.assign(
        {},
        variant,
        summarizeQualitySelection(candidates, variant.selector, evaluatedClusterCount)
      );
    });
    var featureDefinitions = [
      ["newExtreme", "New cluster price extreme"],
      ["scoreLeader", "Highest score so far"],
      ["volumeLeader", "Highest relative volume so far"],
      ["causalLeader", "Causal cluster leader"],
      ["strongWick", "Strong rejection wick"],
      ["sweep", "Prior high/low sweep"],
      ["momentumFade", "Momentum deceleration"],
      ["effortFailure", "High effort / low result"],
      ["vwapInteraction", "VWAP reclaim / rejection"],
      ["directionalBody", "Directional candle body"],
      ["directionalClose", "Directional close location"]
    ];
    var features = featureDefinitions.map(function (definition) {
      var selector = function (candidate) {
        return Boolean(candidate[definition[0]]);
      };

      return Object.assign(
        {
          id: definition[0],
          label: definition[1]
        },
        summarizeQualitySelection(
          candidates,
          selector,
          evaluatedClusterCount
        ),
        summarizeTierSelection(candidates, selector, evaluatedClusterCount, "none")
      );
    });
    var baselineTier = Object.assign(
      {
        id: "tier-baseline",
        label: "Current directional markers",
        model: "production",
        decisionTiming: "signal-close",
        usesFutureSelection: false,
        strongScore: settings.triggerScore || 68,
        minEvidence: 0,
        confirmationMode: "none",
        leaderRequired: false,
        watchSignals: 0,
        hiddenSignals: 0,
        visibleRetentionPercent: 100,
        noiseReductionPercent: 0,
        rankScore: null,
        robust: true
      },
      summarizeTierSelection(
        candidates,
        function () {
          return true;
        },
        evaluatedClusterCount,
        "none"
      )
    );
    var tierProfiles = [baselineTier];
    var strongScores = [58, 64, 70, 76];
    var evidenceFloors = [1, 2, 3];
    var frozenModels = [
      ["balanced", "Balanced signal-close score"],
      ["rejection", "Rejection-weighted signal-close score"],
      ["context", "Context-weighted signal-close score"],
      ["efficiency", "Effort/response signal-close score"]
    ];
    var leaderModes = [false, true];

    strongScores.forEach(function (strongScore) {
      evidenceFloors.forEach(function (minEvidence) {
        frozenModels.forEach(function (modelDefinition) {
          var model = modelDefinition[0];
          var modelLabel = modelDefinition[1];

          leaderModes.forEach(function (leaderRequired) {
            var strongSelector = function (candidate) {
              var leaderQualified = !leaderRequired || candidate.causalLeader;

              return (
                candidate.frozenScores[model] >= strongScore &&
                candidate.evidencePoints >= minEvidence &&
                leaderQualified
              );
            };
            var watchScore = Math.max(settings.triggerScore || 68, strongScore - 12);
            var watchEvidence = Math.max(1, minEvidence - 2);
            var watchSelector = function (candidate) {
              return (
                !strongSelector(candidate) &&
                candidate.frozenScores[model] >= watchScore &&
                candidate.evidencePoints >= watchEvidence
              );
            };
            var strongSummary = summarizeTierSelection(
              candidates,
              strongSelector,
              evaluatedClusterCount,
              "none"
            );
            var watchSignals = candidates.filter(watchSelector).length;
            var watchCandidateKeys = candidates.filter(watchSelector).map(function (candidate) {
              return String(candidate.time) + "|" + candidate.bias;
            });
            var hiddenSignals = Math.max(0, candidates.length - strongSummary.signals - watchSignals);
            var minimumEvaluated = Math.max(20, Math.round(candidates.length * 0.06));
            var robust =
              strongSummary.evaluated >= minimumEvaluated &&
              strongSummary.topSignals >= 8 &&
              strongSummary.bottomSignals >= 8;
            var visibleRetentionPercent = candidates.length
              ? ((strongSummary.signals + watchSignals) / candidates.length) * 100
              : null;
            var noiseReductionPercent = candidates.length
              ? (hiddenSignals / candidates.length) * 100
              : null;
            var rankScore = strongSummary.evaluated >= 8
              ? (strongSummary.oneBarWilsonLower || 0) * 0.28 +
                (strongSummary.twoBarWilsonLower || 0) * 0.18 +
                (strongSummary.shiftWilsonLower || 0) * 0.22 +
                (strongSummary.clusterCaptureRate || 0) * 0.12 +
                (Math.min(strongSummary.retentionPercent || 0, 55) / 55) * 10 +
                (Math.min(noiseReductionPercent || 0, 70) / 70) * 10 -
                Math.min(strongSummary.confirmationSideGap || 0, 25) * 0.35
              : -Infinity;

            tierProfiles.push(Object.assign(
              {
                id:
                  "frozen-" +
                  model +
                  "-" +
                  strongScore +
                  "-" +
                  minEvidence +
                  "-" +
                  (leaderRequired ? "leader" : "open"),
                label:
                  modelLabel +
                  " | " +
                  strongScore +
                  "+ | evidence " +
                  minEvidence +
                  "+" +
                  (leaderRequired ? " | causal leader" : ""),
                model: model,
                decisionTiming: "signal-close",
                usesFutureSelection: false,
                strongScore: strongScore,
                minEvidence: minEvidence,
                confirmationMode: "none",
                leaderRequired: leaderRequired,
                watchScore: watchScore,
                watchEvidence: watchEvidence,
                watchSignals: watchSignals,
                watchCandidateKeys: watchCandidateKeys,
                hiddenSignals: hiddenSignals,
                visibleRetentionPercent: visibleRetentionPercent,
                noiseReductionPercent: noiseReductionPercent,
                rankScore: rankScore,
                robust: robust
              },
              strongSummary
            ));
          });
        });
      });
    });

    return {
      settings: settings,
      candidates: candidates,
      clusters: clusters,
      variants: variants,
      features: features,
      tierProfiles: tierProfiles
    };
  }

  function analyzeCandles(candles, options) {
    var normalized = candles
      .filter(function (candle) {
        return (
          candle &&
          Number.isFinite(candle.time) &&
          Number.isFinite(candle.open) &&
          Number.isFinite(candle.high) &&
          Number.isFinite(candle.low) &&
          Number.isFinite(candle.close) &&
          Number.isFinite(candle.volume)
        );
      })
      .sort(function (left, right) {
        return left.time - right.time;
      });

    if (normalized.length < 12) {
      throw new Error("At least 12 candles are required for exhaustion analysis.");
    }

    var settings = Object.assign({}, DEFAULT_OPTIONS, options || {});
    var footprints = normalized.map(function (_candle, index) {
      return analyzeCandle(normalized, index, settings);
    });
    footprints = applySignalCooldown(footprints, settings);
    var summary = summarize(footprints);

    return {
      candles: normalized,
      footprints: footprints,
      settings: settings,
      summary: summary
    };
  }

  return {
    DEFAULT_OPTIONS: DEFAULT_OPTIONS,
    GRANULARITIES: GRANULARITIES,
    analyzeCandles: analyzeCandles,
    evaluateSignalQuality: evaluateSignalQuality,
    formatNumber: formatNumber,
    formatPercent: formatPercent,
    normalizeProductId: normalizeProductId,
    parseCoinbaseCandles: parseCoinbaseCandles,
    percentChange: percentChange
  };
});
