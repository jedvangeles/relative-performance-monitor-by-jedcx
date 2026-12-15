(function (global, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  global.LiquidationExposureDirectService = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var HYPERBOT_URL = "https://hyperbot.network/api/whales/open-positions";
  var HYPERLIQUID_URL = "https://api.hyperliquid.xyz/info";

  function number(value, fallback) {
    var parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  async function fetchJson(url, options, label, scan) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 12000);
    function abortScan() { controller.abort(); }
    if (scan.signal.aborted) controller.abort();
    scan.signal.addEventListener("abort", abortScan, { once: true });
    try {
      var requestOptions = Object.assign({}, options || {}, { signal: controller.signal, cache: "no-store" });
      var response = await fetch(url, requestOptions);
      if (!response.ok) throw new Error(label + " failed: HTTP " + response.status);
      var payload;
      try { payload = await response.json(); }
      catch (error) {
        if (controller.signal.aborted) throw error;
        throw new Error(label + " returned invalid JSON");
      }
      return payload;
    } catch (error) {
      if (controller.signal.aborted) throw new Error(label + " timed out; no new snapshot was verified");
      throw error;
    } finally {
      clearTimeout(timer);
      scan.signal.removeEventListener("abort", abortScan);
    }
  }

  async function discoverHyperbotBtcWhales(scan) {
    async function discoverDirection(direction) {
      var target = new URL(HYPERBOT_URL);
      target.searchParams.set("take", "200");
      target.searchParams.set("coin", "BTC");
      target.searchParams.set("dir", direction);
      target.searchParams.set("npnl-side", "");
      target.searchParams.set("fr-side", "");
      target.searchParams.set("top-by", "position-value");
      target.searchParams.set("lang", "en");
      target.searchParams.set("tags", "");
      // Keep this a simple CORS GET. Hyperbot explicitly permits the production origin.
      var payload = await fetchJson(target.toString(), { headers: { accept: "application/json" } }, "Hyperbot " + direction + " discovery", scan);
      if (!payload || payload.code !== 0 || !Array.isArray(payload.data)) {
        throw new Error(payload && payload.msg ? "Hyperbot " + direction + " discovery failed: " + payload.msg : "Hyperbot " + direction + " discovery returned no position list");
      }
      return payload.data;
    }
    var sides = await Promise.all([discoverDirection("long"), discoverDirection("short")]);
    if (!sides[0].length && !sides[1].length) {
      throw new Error("Hyperbot returned no discovery wallets on either side. Liquidation exposure is unavailable; this does not confirm zero positions");
    }
    return sides[0].concat(sides[1]);
  }

  function hyperliquidInfo(body, scan) {
    return fetchJson(HYPERLIQUID_URL, {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify(body)
    }, "Hyperliquid official API", scan);
  }

  async function mapWithConcurrency(items, concurrency, worker) {
    var results = new Array(items.length);
    var cursor = 0;
    async function runner() {
      while (cursor < items.length) {
        var index = cursor++;
        try { results[index] = await worker(items[index], index); }
        catch (error) { results[index] = { error: error && error.message ? error.message : "Verification failed" }; }
      }
    }
    var runners = [];
    var runnerCount = Math.min(Math.max(1, concurrency), items.length || 1);
    for (var index = 0; index < runnerCount; index += 1) runners.push(runner());
    await Promise.all(runners);
    return results;
  }

  function normalizeOfficialBtcPosition(wallet, state, btcPrice) {
    var assetPositions = state && Array.isArray(state.assetPositions) ? state.assetPositions : [];
    var wrapper = assetPositions.find(function (item) { return item && item.position && item.position.coin === "BTC"; });
    var position = wrapper && wrapper.position;
    var signedSize = number(position && position.szi, NaN);
    var liquidationPrice = number(position && position.liquidationPx, NaN);
    var positionValue = Math.abs(number(position && position.positionValue, NaN));
    var stateTime = number(state && state.time, Date.now());
    if (!position || !Number.isFinite(signedSize) || signedSize === 0 || !Number.isFinite(liquidationPrice)) return null;
    return {
      wallet: String(wallet || "").toLowerCase(),
      side: signedSize < 0 ? "short" : "long",
      signedSize: signedSize,
      size: Math.abs(signedSize),
      positionValue: Number.isFinite(positionValue) ? positionValue : Math.abs(signedSize) * btcPrice,
      leverage: number(position.leverage && position.leverage.value, 0),
      marginMode: position.leverage && position.leverage.type || "",
      entryPrice: number(position.entryPx, 0),
      markPrice: btcPrice,
      liquidationPrice: liquidationPrice,
      distance: liquidationPrice - btcPrice,
      distanceAbs: Math.abs(liquidationPrice - btcPrice),
      unrealizedPnl: number(position.unrealizedPnl, 0),
      marginUsed: number(position.marginUsed, 0),
      accountEquity: number(state.marginSummary && state.marginSummary.accountValue, 0),
      returnOnEquity: number(position.returnOnEquity, 0),
      fundingSinceOpen: number(position.cumFunding && position.cumFunding.sinceOpen, 0),
      verifiedAt: new Date(stateTime).toISOString()
    };
  }

  function snapshotId(material) {
    var hash = 2166136261;
    for (var index = 0; index < material.length; index += 1) {
      hash ^= material.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(16).padStart(8, "0");
  }

  async function scanDataset(scan) {
    var minimumBtc = 30;
    var discoveryMinimumBtc = minimumBtc * 0.9;
    var liquidationWindowPct = 0.10;
    var sourceData = await Promise.all([
      hyperliquidInfo({ type: "allMids" }, scan),
      discoverHyperbotBtcWhales(scan)
    ]);
    var mids = sourceData[0];
    var discovered = sourceData[1];
    var btcPrice = number(mids && mids.BTC, NaN);
    if (!Number.isFinite(btcPrice) || btcPrice <= 0) throw new Error("Hyperliquid official BTC mark is unavailable");
    var liquidationWindowUsd = btcPrice * liquidationWindowPct;
    var discoverySlackUsd = liquidationWindowUsd * 0.25;

    var seen = new Set();
    var candidatePool = discovered.filter(function (item) {
      var wallet = String(item && item.user || "").toLowerCase();
      var size = Math.abs(number(item && item.positionSize, NaN));
      var liquidationPrice = number(item && item.liqPrice, NaN);
      if (!/^0x[0-9a-f]{40}$/.test(wallet) || seen.has(wallet)) return false;
      if (!Number.isFinite(size) || size < discoveryMinimumBtc || !Number.isFinite(liquidationPrice)) return false;
      if (Math.abs(liquidationPrice - btcPrice) > liquidationWindowUsd + discoverySlackUsd) return false;
      seen.add(wallet);
      return true;
    }).sort(function (left, right) {
      return Math.abs(number(left.liqPrice, 0) - btcPrice) - Math.abs(number(right.liqPrice, 0) - btcPrice) ||
        Math.abs(number(right.positionSize, 0)) - Math.abs(number(left.positionSize, 0));
    });

    // The browser has no Worker subrequest ceiling, so verify every near-range candidate.
    var completed = 0;
    scan.onProgress(0, candidatePool.length);
    var verified = await mapWithConcurrency(candidatePool, 5, async function (candidate) {
      if (scan.signal.aborted) throw new Error("Scan deadline reached");
      var wallet = String(candidate.user).toLowerCase();
      try {
        var state = await hyperliquidInfo({ type: "clearinghouseState", user: wallet }, scan);
        return normalizeOfficialBtcPosition(wallet, state, btcPrice);
      } finally { scan.onProgress(++completed, candidatePool.length); }
    });
    if (scan.signal.aborted) throw new Error("Liquidation scan timed out; no new snapshot was verified");
    var failedVerificationCount = verified.filter(function (item) { return item && item.error; }).length;
    if (candidatePool.length && failedVerificationCount === candidatePool.length) {
      throw new Error("Hyperliquid wallet verification failed for every candidate; no new snapshot was verified");
    }
    var positions = verified.filter(function (position) {
      return position && !position.error && position.size >= minimumBtc && position.distanceAbs <= liquidationWindowUsd;
    }).sort(function (left, right) { return left.distanceAbs - right.distanceAbs || right.size - left.size; });
    var updatedAt = new Date().toISOString();
    var material = updatedAt + "|" + btcPrice + "|" + positions.map(function (item) {
      return item.wallet + ":" + item.signedSize + ":" + item.liquidationPrice;
    }).join("|");
    return {
      ok: true,
      updatedAt: updatedAt,
      snapshotId: snapshotId(material),
      btcPrice: btcPrice,
      filters: { minimumBtc: minimumBtc, liquidationWindowPct: liquidationWindowPct, liquidationWindowUsd: liquidationWindowUsd },
      discoveryCount: discovered.length,
      uniqueDiscoveryCount: new Set(discovered.map(function (item) { return String(item && item.user || "").toLowerCase(); }).filter(function (wallet) { return /^0x[0-9a-f]{40}$/.test(wallet); })).size,
      candidatePoolCount: candidatePool.length,
      candidateCount: candidatePool.length,
      candidateTruncatedCount: 0,
      verifiedCount: positions.length,
      rejectedCandidateCount: Math.max(0, candidatePool.length - failedVerificationCount - positions.length),
      failedVerificationCount: failedVerificationCount,
      positions: positions,
      transport: "same-origin-api",
      sources: {
        discovery: "Hyperbot live whale positions",
        verification: "Hyperliquid official clearinghouseState",
        price: "Hyperliquid official allMids BTC"
      }
    };
  }

  async function buildDataset(options) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 60000);
    try {
      return await scanDataset({ signal: controller.signal, onProgress: options && options.onProgress || function () {} });
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }

  return { buildDataset: buildDataset };
});
