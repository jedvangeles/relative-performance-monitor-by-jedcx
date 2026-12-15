(function (global, factory) {
  "use strict";

  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  global.LiquidationExposureEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DEFAULT_BUCKETS = [500, 1000, 2000, 3000, 5000];

  function finite(value, fallback) {
    var number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function riskForDistance(distance) {
    var value = Math.abs(finite(distance, Infinity));
    if (value <= 300) return "critical";
    if (value <= 750) return "very-high";
    if (value <= 1500) return "high";
    return "watch";
  }

  function normalizePosition(raw, btcPrice) {
    var signedSize = finite(raw && (raw.signedSize != null ? raw.signedSize : raw.size), 0);
    var size = Math.abs(finite(raw && raw.size, signedSize));
    var liquidationPrice = finite(raw && raw.liquidationPrice, NaN);
    var markPrice = finite(btcPrice, finite(raw && raw.markPrice, NaN));
    var distance = Number.isFinite(liquidationPrice) && Number.isFinite(markPrice)
      ? liquidationPrice - markPrice
      : NaN;
    var side = raw && raw.side === "short" || raw && raw.side === "long"
      ? raw.side
      : signedSize < 0 ? "short" : "long";

    return Object.assign({}, raw || {}, {
      side: side,
      signedSize: signedSize,
      size: size,
      leverage: finite(raw && raw.leverage, 0),
      entryPrice: finite(raw && raw.entryPrice, NaN),
      liquidationPrice: liquidationPrice,
      markPrice: markPrice,
      positionValue: Math.abs(finite(raw && raw.positionValue, size * markPrice)),
      unrealizedPnl: finite(raw && raw.unrealizedPnl, 0),
      distance: distance,
      distanceAbs: Math.abs(distance),
      risk: riskForDistance(distance)
    });
  }

  function normalizeAndSort(rawPositions, btcPrice) {
    return (Array.isArray(rawPositions) ? rawPositions : [])
      .map(function (item) { return normalizePosition(item, btcPrice); })
      .filter(function (item) {
        return item.size > 0 && Number.isFinite(item.liquidationPrice) && Number.isFinite(item.distanceAbs);
      })
      .sort(function (left, right) {
        return left.distanceAbs - right.distanceAbs || right.size - left.size;
      });
  }

  function exposureForSide(positions, side, distance) {
    return positions.reduce(function (total, item) {
      return item.side === side && item.distanceAbs <= distance ? total + item.size : total;
    }, 0);
  }

  function summarize(rawPositions, btcPrice, buckets) {
    var positions = normalizeAndSort(rawPositions, btcPrice);
    var distances = Array.isArray(buckets) && buckets.length ? buckets : DEFAULT_BUCKETS;
    var exposure = distances.map(function (distance) {
      return {
        distance: distance,
        shortBtc: exposureForSide(positions, "short", distance),
        longBtc: exposureForSide(positions, "long", distance)
      };
    });
    var oneThousand = exposure.find(function (item) { return item.distance === 1000; }) || {
      shortBtc: exposureForSide(positions, "short", 1000),
      longBtc: exposureForSide(positions, "long", 1000)
    };
    var totalBias = oneThousand.shortBtc + oneThousand.longBtc;
    var shortPct = totalBias > 0 ? oneThousand.shortBtc / totalBias * 100 : 50;
    var label = "balanced";
    if (shortPct >= 57.5) label = "upside";
    else if (shortPct <= 42.5) label = "downside";

    return {
      positions: positions,
      exposure: exposure,
      closest: positions[0] || null,
      shortTotalBtc: exposureForSide(positions, "short", Infinity),
      longTotalBtc: exposureForSide(positions, "long", Infinity),
      bias: {
        label: label,
        shortBtc: oneThousand.shortBtc,
        longBtc: oneThousand.longBtc,
        shortPct: shortPct,
        longPct: 100 - shortPct
      }
    };
  }

  return {
    DEFAULT_BUCKETS: DEFAULT_BUCKETS.slice(),
    normalizeAndSort: normalizeAndSort,
    normalizePosition: normalizePosition,
    riskForDistance: riskForDistance,
    summarize: summarize
  };
});
