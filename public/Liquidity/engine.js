(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.VisibleLiquidity = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULT_OPTIONS = {
    depthPercent: 1.25,
    bucketCount: 96
  };

  function normalizeProductId(value) {
    var product = String(value || "BTC-USD")
      .trim()
      .replace(/[^A-Za-z0-9:_-]/g, "")
      .toUpperCase()
      .replace("_", "-");

    if (product === "BTCUSDT" || product === "BTCUSD") {
      return "BTC-USD";
    }

    if (product === "ETHUSDT" || product === "ETHUSD") {
      return "ETH-USD";
    }

    return product === "ETH-USD" ? "ETH-USD" : "BTC-USD";
  }

  function toNumber(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function formatMoney(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return "$" + value.toLocaleString("en-US", {
      minimumFractionDigits: value >= 1000 ? 2 : 3,
      maximumFractionDigits: value >= 1000 ? 2 : 3
    });
  }

  function formatCompact(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return value.toLocaleString("en-US", {
      notation: "compact",
      maximumFractionDigits: 2
    });
  }

  function parseLevel(row) {
    if (!Array.isArray(row) || row.length < 2) {
      return null;
    }

    var price = toNumber(row[0]);
    var size = toNumber(row[1]);
    var orderCount = toNumber(row[2]) || 0;

    if (!Number.isFinite(price) || !Number.isFinite(size) || size <= 0) {
      return null;
    }

    return {
      price: price,
      size: size,
      orderCount: orderCount,
      notional: price * size
    };
  }

  function parseBook(payload) {
    var bids = Array.isArray(payload && payload.bids)
      ? payload.bids.map(parseLevel).filter(Boolean)
      : [];
    var asks = Array.isArray(payload && payload.asks)
      ? payload.asks.map(parseLevel).filter(Boolean)
      : [];

    bids.sort(function (left, right) {
      return right.price - left.price;
    });
    asks.sort(function (left, right) {
      return left.price - right.price;
    });

    if (!bids.length || !asks.length) {
      throw new Error("Order book payload was incomplete.");
    }

    return {
      bids: bids,
      asks: asks,
      sequence: payload.sequence || null
    };
  }

  function sumNotional(levels) {
    return levels.reduce(function (sum, level) {
      return sum + level.notional;
    }, 0);
  }

  function sumSize(levels) {
    return levels.reduce(function (sum, level) {
      return sum + level.size;
    }, 0);
  }

  function bucketLevels(levels, side, minPrice, maxPrice, bucketCount) {
    var buckets = [];
    var step = (maxPrice - minPrice) / bucketCount;

    for (var index = 0; index < bucketCount; index += 1) {
      var low = minPrice + index * step;
      var high = index === bucketCount - 1 ? maxPrice : low + step;

      buckets.push({
        side: side,
        low: low,
        high: high,
        price: (low + high) / 2,
        size: 0,
        notional: 0,
        orderCount: 0,
        levelCount: 0
      });
    }

    levels.forEach(function (level) {
      if (level.price < minPrice || level.price > maxPrice) {
        return;
      }

      var bucketIndex = Math.floor((level.price - minPrice) / step);
      var bucket = buckets[Math.max(0, Math.min(bucketCount - 1, bucketIndex))];

      bucket.size += level.size;
      bucket.notional += level.notional;
      bucket.orderCount += level.orderCount;
      bucket.levelCount += 1;
    });

    return buckets.filter(function (bucket) {
      return bucket.notional > 0;
    });
  }

  function applyIntensity(buckets) {
    var maxNotional = buckets.reduce(function (max, bucket) {
      return Math.max(max, bucket.notional);
    }, 0);

    return buckets.map(function (bucket) {
      var ratio = maxNotional > 0 ? bucket.notional / maxNotional : 0;

      return Object.assign({}, bucket, {
        intensity: Math.min(1, Math.log10(1 + ratio * 99) / 2)
      });
    });
  }

  function getTopWalls(buckets, side, count) {
    return buckets
      .filter(function (bucket) {
        return bucket.side === side;
      })
      .slice()
      .sort(function (left, right) {
        return right.notional - left.notional;
      })
      .slice(0, count || 8);
  }

  function analyzeBook(payload, options) {
    var settings = Object.assign({}, DEFAULT_OPTIONS, options || {});
    var book = parseBook(payload);
    var bestBid = book.bids[0].price;
    var bestAsk = book.asks[0].price;
    var mid = (bestBid + bestAsk) / 2;
    var spread = bestAsk - bestBid;
    var depth = Math.max(0.25, settings.depthPercent) / 100;
    var minPrice = mid * (1 - depth);
    var maxPrice = mid * (1 + depth);
    var nearbyBids = book.bids.filter(function (level) {
      return level.price >= minPrice && level.price <= mid;
    });
    var nearbyAsks = book.asks.filter(function (level) {
      return level.price <= maxPrice && level.price >= mid;
    });
    var bidBuckets = bucketLevels(nearbyBids, "bid", minPrice, mid, settings.bucketCount / 2);
    var askBuckets = bucketLevels(nearbyAsks, "ask", mid, maxPrice, settings.bucketCount / 2);
    var buckets = applyIntensity(bidBuckets.concat(askBuckets));
    var bidNotional = sumNotional(nearbyBids);
    var askNotional = sumNotional(nearbyAsks);
    var bidSize = sumSize(nearbyBids);
    var askSize = sumSize(nearbyAsks);
    var imbalance = bidNotional + askNotional > 0
      ? ((bidNotional - askNotional) / (bidNotional + askNotional)) * 100
      : 0;

    return {
      sequence: book.sequence,
      mid: mid,
      bestBid: bestBid,
      bestAsk: bestAsk,
      spread: spread,
      spreadPercent: (spread / mid) * 100,
      minPrice: minPrice,
      maxPrice: maxPrice,
      bidNotional: bidNotional,
      askNotional: askNotional,
      bidSize: bidSize,
      askSize: askSize,
      imbalance: imbalance,
      buckets: buckets,
      bidWalls: getTopWalls(buckets, "bid", 8),
      askWalls: getTopWalls(buckets, "ask", 8),
      settings: settings
    };
  }

  return {
    analyzeBook: analyzeBook,
    formatCompact: formatCompact,
    formatMoney: formatMoney,
    normalizeProductId: normalizeProductId,
    parseBook: parseBook
  };
});
