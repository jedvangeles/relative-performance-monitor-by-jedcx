(function () {
  "use strict";

  var REFRESH_INTERVAL_MS = 5 * 60 * 1000;
  var RETRY_INTERVAL_MS = 60 * 1000;
  var API_URL = "../api/liquidation-exposure";
  var engine = window.LiquidationExposureEngine;
  var directService = window.LiquidationExposureDirectService;
  var refreshTimer = null;
  var countdownTimer = null;
  var nextRefreshAt = 0;
  var lastSuccessfulAt = 0;
  var loading = false;
  var lastPayload = null;
  var scanProgress = "";
  var currentLanguage = "en";
  var currentStatusKey = "loadingLiveScan";
  var currentStatusClass = "";
  var messages = {
    en: {
      loadingLiveScan: "Loading live scan", refreshingLiveScan: "Refreshing live scan", verifyingInBrowser: "Verifying directly in browser",
      liveVerified: "Live · officially verified", refreshFailed: "Refresh failed · retrying", refreshingUniverse: "Refreshing the live wallet universe…",
      nextAutomaticRefresh: "Next automatic refresh in", upsidePressure: "Upside pressure", downsidePressure: "Downside pressure", balanced: "Balanced",
      btcCurrentMark: "BTC CURRENT MARK", officialHyperliquid: "Official Hyperliquid", long: "long", short: "short", level: "level", levels: "levels",
      position: "position", positions: "positions", risk_critical: "critical", risk_very_high: "very high", risk_high: "high", risk_watch: "watch",
      margin_cross: "cross", margin_isolated: "isolated", walletsDiscovered: "wallets discovered", officiallyChecked: "officially checked",
      noneInRange: "None in range", away: "away", noQualifyingWallet: "No qualifying verified wallet", directVerification: "Direct browser verification",
      sameOriginVerification: "Local server verification", nearRangeCandidates: "near-range candidates", officialWalletChecks: "official wallet checks",
      qualifiedPositions: "qualified positions", verificationFailures: "verification failures", deferredCandidates: "candidates deferred by the online safety cap",
      windowPositions: "positions within the ±10% window",
      rejectedCandidates: "checked candidates outside the displayed size/range criteria",
      snapshot: "snapshot", lastVerified: "Last verified", liveScanUnavailable: "Live scan unavailable",
      retainedSnapshot: "The previous verified snapshot, if any, is visibly retained while a retry runs in one minute.",
      noSnapshot: "No verified snapshot is available. Retrying in one minute.",
      staleSnapshot: "The displayed snapshot is older data, not a live scan. Retrying in one minute.",
      partialScan: "Partial scan - some wallets were not verified",
      documentTitle: "Liquidation Exposure",
      documentDescription: "Officially verified Hyperliquid BTC whale liquidation exposure within 10% above or below the current mark, refreshed every five minutes.",
      toolHeader: "Tool header", toolNavigation: "Tool navigation", language: "Language", scanSettings: "Liquidation scan settings",
      exposureSummary: "Liquidation exposure summary", biasAria: "Short versus long liquidation exposure"
    },
    es: {
      loadingLiveScan: "Cargando escaneo en vivo", refreshingLiveScan: "Actualizando escaneo en vivo", verifyingInBrowser: "Verificando directamente en el navegador",
      liveVerified: "En vivo · verificado oficialmente", refreshFailed: "Error de actualización · reintentando", refreshingUniverse: "Actualizando el universo de carteras en vivo…",
      nextAutomaticRefresh: "Próxima actualización automática en", upsidePressure: "Presión alcista", downsidePressure: "Presión bajista", balanced: "Equilibrado",
      btcCurrentMark: "MARCA ACTUAL DE BTC", officialHyperliquid: "Hyperliquid oficial", long: "largo", short: "corto", level: "nivel", levels: "niveles",
      position: "posición", positions: "posiciones", risk_critical: "crítico", risk_very_high: "muy alto", risk_high: "alto", risk_watch: "vigilancia",
      margin_cross: "cruzado", margin_isolated: "aislado", walletsDiscovered: "carteras descubiertas", officiallyChecked: "verificadas oficialmente",
      noneInRange: "Ninguna en el rango", away: "de distancia", noQualifyingWallet: "Ninguna cartera verificada cumple los requisitos", directVerification: "Verificación directa en el navegador",
      sameOriginVerification: "API verificada del mismo origen", nearRangeCandidates: "candidatos cercanos al rango", officialWalletChecks: "comprobaciones oficiales de carteras",
      qualifiedPositions: "posiciones aptas", verificationFailures: "fallos de verificación", deferredCandidates: "candidatos aplazados por el límite de seguridad en línea",
      windowPositions: "posiciones dentro de la ventana de ±10%",
      rejectedCandidates: "candidatos comprobados fuera de los criterios de tamaño/rango mostrados",
      snapshot: "instantánea", lastVerified: "Última verificación", liveScanUnavailable: "Escaneo en vivo no disponible",
      retainedSnapshot: "La instantánea verificada anterior, si existe, permanece visible mientras se reintenta en un minuto.",
      noSnapshot: "No hay una instantánea verificada. Nuevo intento en un minuto.",
      staleSnapshot: "La instantánea mostrada es anterior, no es un escaneo en vivo. Nuevo intento en un minuto.",
      partialScan: "Escaneo parcial - algunas carteras no se verificaron",
      documentTitle: "Exposición de Liquidaciones",
      documentDescription: "Exposición oficialmente verificada a liquidaciones de ballenas BTC en Hyperliquid dentro de un 10% por encima o por debajo de la marca actual, actualizada cada cinco minutos.",
      toolHeader: "Encabezado de la herramienta", toolNavigation: "Navegación de herramientas", language: "Idioma", scanSettings: "Configuración del escaneo de liquidaciones",
      exposureSummary: "Resumen de exposición a liquidaciones", biasAria: "Exposición de liquidación de cortos frente a largos"
    },
    de: {
      loadingLiveScan: "Live-Scan wird geladen", refreshingLiveScan: "Live-Scan wird aktualisiert", verifyingInBrowser: "Direkte Überprüfung im Browser",
      liveVerified: "Live · offiziell verifiziert", refreshFailed: "Aktualisierung fehlgeschlagen · neuer Versuch", refreshingUniverse: "Live-Wallet-Universum wird aktualisiert…",
      nextAutomaticRefresh: "Nächste automatische Aktualisierung in", upsidePressure: "Aufwärtsdruck", downsidePressure: "Abwärtsdruck", balanced: "Ausgeglichen",
      btcCurrentMark: "AKTUELLER BTC-MARKTPREIS", officialHyperliquid: "Offizielles Hyperliquid", long: "Long", short: "Short", level: "Stufe", levels: "Stufen",
      position: "Position", positions: "Positionen", risk_critical: "kritisch", risk_very_high: "sehr hoch", risk_high: "hoch", risk_watch: "beobachten",
      margin_cross: "Cross", margin_isolated: "isoliert", walletsDiscovered: "Wallets entdeckt", officiallyChecked: "offiziell geprüft",
      noneInRange: "Keine im Bereich", away: "entfernt", noQualifyingWallet: "Kein verifiziertes Wallet erfüllt die Kriterien", directVerification: "Direkte Browser-Überprüfung",
      sameOriginVerification: "Verifizierte Same-Origin-API", nearRangeCandidates: "Kandidaten im erweiterten Bereich", officialWalletChecks: "offizielle Wallet-Prüfungen",
      qualifiedPositions: "qualifizierte Positionen", verificationFailures: "Überprüfungsfehler", deferredCandidates: "durch das Online-Sicherheitslimit zurückgestellte Kandidaten",
      windowPositions: "Positionen innerhalb des ±10%-Fensters",
      rejectedCandidates: "geprüfte Kandidaten außerhalb der angezeigten Größen-/Entfernungskriterien",
      snapshot: "Snapshot", lastVerified: "Zuletzt verifiziert", liveScanUnavailable: "Live-Scan nicht verfügbar",
      retainedSnapshot: "Der vorherige verifizierte Snapshot bleibt, falls vorhanden, sichtbar, während in einer Minute ein neuer Versuch erfolgt.",
      noSnapshot: "Kein verifizierter Snapshot verfügbar. Neuer Versuch in einer Minute.",
      staleSnapshot: "Der angezeigte Snapshot ist veraltet, kein Live-Scan. Neuer Versuch in einer Minute.",
      partialScan: "Teilscan - einige Wallets wurden nicht verifiziert",
      documentTitle: "Liquidationsrisiko",
      documentDescription: "Offiziell verifiziertes Hyperliquid-BTC-Whale-Liquidationsrisiko innerhalb von 10% oberhalb oder unterhalb des aktuellen Marktpreises, alle fünf Minuten aktualisiert.",
      toolHeader: "Werkzeugkopf", toolNavigation: "Werkzeugnavigation", language: "Sprache", scanSettings: "Liquidations-Scan-Einstellungen",
      exposureSummary: "Zusammenfassung des Liquidationsrisikos", biasAria: "Liquidationsrisiko von Shorts gegenüber Longs"
    }
  };

  function byId(id) { return document.getElementById(id); }
  function tr(key) { return (messages[currentLanguage] && messages[currentLanguage][key]) || messages.en[key] || key; }
  function locale() { return currentLanguage === "es" ? "es-ES" : currentLanguage === "de" ? "de-DE" : "en-US"; }
  function finite(value) { var number = Number(value); return Number.isFinite(number) ? number : 0; }
  function numberText(value, options) { return finite(value).toLocaleString(locale(), options); }
  function money(value, digits) { return "$" + numberText(value, { minimumFractionDigits: digits || 0, maximumFractionDigits: digits || 0 }); }
  function btc(value) { return numberText(value, { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + " BTC"; }
  function compactMoney(value) { return "$" + Intl.NumberFormat(locale(), { notation: "compact", maximumFractionDigits: 1 }).format(Math.abs(finite(value))); }
  function shortWallet(value) { var wallet = String(value || ""); return wallet.length === 42 ? wallet.slice(0, 6) + "…" + wallet.slice(-4) : wallet || "--"; }
  function validWallet(value) { return /^0x[0-9a-f]{40}$/i.test(String(value || "")); }

  function setStatus(key, className) {
    var pill = byId("statusPill");
    currentStatusKey = key;
    currentStatusClass = className || "";
    pill.textContent = tr(key);
    pill.classList.remove("error", "refreshing");
    if (className) pill.classList.add(className);
  }

  function makeCell(row, text, className) {
    var cell = document.createElement("td");
    cell.textContent = text;
    if (className) cell.className = className;
    row.appendChild(cell);
    return cell;
  }

  function renderExposure(summary) {
    var body = byId("exposureBody");
    body.replaceChildren();
    summary.exposure.forEach(function (item) {
      var row = document.createElement("tr");
      makeCell(row, "±$" + numberText(Math.round(item.distance)));
      makeCell(row, btc(item.shortBtc), "number-cell negative");
      makeCell(row, btc(item.longBtc), "number-cell positive");
      body.appendChild(row);
    });
  }

  function renderBias(summary) {
    var bias = summary.bias;
    var label = byId("biasLabel");
    label.textContent = bias.label === "upside" ? tr("upsidePressure") : bias.label === "downside" ? tr("downsidePressure") : tr("balanced");
    label.className = "bias-label " + (bias.label === "balanced" ? "neutral" : bias.label);
    byId("shortBiasBar").style.width = bias.shortPct.toFixed(2) + "%";
    byId("longBiasBar").style.width = bias.longPct.toFixed(2) + "%";
    byId("shortBiasValue").textContent = btc(bias.shortBtc);
    byId("longBiasValue").textContent = btc(bias.longBtc);
  }

  function renderLadder(positions, btcPrice) {
    var ladder = byId("liquidationLadder");
    var maxSize = positions.reduce(function (max, item) { return Math.max(max, item.size); }, 1);
    var above = positions.filter(function (item) { return item.liquidationPrice >= btcPrice; }).sort(function (a, b) { return b.liquidationPrice - a.liquidationPrice; });
    var below = positions.filter(function (item) { return item.liquidationPrice < btcPrice; }).sort(function (a, b) { return b.liquidationPrice - a.liquidationPrice; });
    var rows = above.concat([{ current: true, liquidationPrice: btcPrice }], below);
    ladder.replaceChildren();
    rows.forEach(function (item) {
      var row = document.createElement("div");
      var price = document.createElement("span");
      var track = document.createElement("span");
      var fill = document.createElement("span");
      var meta = document.createElement("span");
      row.className = item.current ? "ladder-row current" : "ladder-row " + item.side;
      price.className = "ladder-price";
      price.textContent = money(item.liquidationPrice);
      if (item.current) {
        track.textContent = tr("btcCurrentMark");
        meta.textContent = tr("officialHyperliquid");
      } else {
        track.className = "ladder-track";
        fill.style.width = Math.max(3, item.size / maxSize * 100).toFixed(2) + "%";
        track.appendChild(fill);
        meta.className = "ladder-meta";
        meta.textContent = tr(item.side) + " · " + btc(item.size);
      }
      row.append(price, track, meta);
      ladder.appendChild(row);
    });
    byId("ladderCount").textContent = positions.length + " " + tr(positions.length === 1 ? "level" : "levels");
  }

  function renderPositions(positions, bodyId, countId, emptyId) {
    var body = byId(bodyId || "positionBody");
    body.replaceChildren();
    positions.forEach(function (item) {
      var row = document.createElement("tr");
      var riskCell = makeCell(row, "");
      var risk = document.createElement("span");
      risk.className = "risk-badge " + item.risk;
      risk.textContent = tr("risk_" + item.risk.replace(/-/g, "_"));
      riskCell.appendChild(risk);
      var sideCell = makeCell(row, "");
      var side = document.createElement("span");
      side.className = "side-badge " + item.side;
      side.textContent = tr(item.side);
      sideCell.appendChild(side);
      var walletCell = makeCell(row, "");
      if (validWallet(item.wallet)) {
        var link = document.createElement("a");
        link.className = "wallet-link";
        link.href = "https://hyperbot.network/trader/" + item.wallet;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = shortWallet(item.wallet);
        link.title = item.wallet;
        walletCell.appendChild(link);
      } else walletCell.textContent = shortWallet(item.wallet);
      makeCell(row, numberText(item.size, { maximumFractionDigits: 3 }), "number-cell");
      makeCell(row, compactMoney(item.positionValue), "number-cell");
      makeCell(row, numberText(item.leverage, { maximumFractionDigits: 1 }) + "× " + (item.marginMode ? tr("margin_" + item.marginMode) : ""), "number-cell");
      makeCell(row, money(item.entryPrice), "number-cell");
      makeCell(row, money(item.liquidationPrice), "number-cell");
      makeCell(row, (item.distance >= 0 ? "+" : "−") + money(Math.abs(item.distance)), "number-cell " + (item.distance >= 0 ? "negative" : "positive"));
      makeCell(row, (item.unrealizedPnl >= 0 ? "+" : "−") + compactMoney(item.unrealizedPnl), "number-cell " + (item.unrealizedPnl >= 0 ? "positive" : "negative"));
      makeCell(row, new Date(item.verifiedAt).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }), "number-cell");
      body.appendChild(row);
    });
    byId(countId || "positionCount").textContent = positions.length + " " + tr(positions.length === 1 ? "position" : "positions");
    byId(emptyId || "emptyState").hidden = positions.length !== 0;
  }

  function render(payload) {
    lastPayload = payload;
    var btcPrice = finite(payload.btcPrice);
    var filters = payload.filters || { liquidationWindowPct: 0.10, liquidationWindowUsd: btcPrice * 0.10 };
    var windowDistance = Math.max(1, Math.round(finite(filters.liquidationWindowUsd)));
    var buckets = engine.DEFAULT_BUCKETS.filter(function (distance) { return distance < windowDistance; });
    if (buckets.indexOf(windowDistance) === -1) buckets.push(windowDistance);
    var summary = engine.summarize(payload.positions, btcPrice, buckets);
    var closest = summary.closest;
    byId("btcPriceValue").textContent = money(btcPrice, 1);
    byId("scanRangeValue").textContent = money(btcPrice - finite(filters.liquidationWindowUsd)) + " – " + money(btcPrice + finite(filters.liquidationWindowUsd));
    byId("verifiedCountValue").textContent = numberText(summary.positions.length);
    var uniqueDiscoveryCount = finite(payload.uniqueDiscoveryCount || payload.discoveryCount);
    byId("discoveryCountValue").textContent = numberText(uniqueDiscoveryCount) + " " + tr("walletsDiscovered") + " · " + numberText(payload.candidateCount) + " " + tr("officiallyChecked");
    byId("closestValue").textContent = closest ? money(closest.liquidationPrice) : tr("noneInRange");
    byId("closestWalletValue").textContent = closest ? shortWallet(closest.wallet) + " · " + money(closest.distanceAbs) + " " + tr("away") : tr("noQualifyingWallet");
    renderExposure(summary);
    renderBias(summary);
    renderLadder(summary.positions, btcPrice);
    renderPositions(summary.positions);
    var verificationPath = payload.transport === "direct-browser" ? tr("directVerification") : tr("sameOriginVerification");
    byId("scanAuditValue").textContent = verificationPath + ": " + numberText(uniqueDiscoveryCount) + " " + tr("walletsDiscovered") + " → " + numberText(payload.candidatePoolCount) + " " + tr("nearRangeCandidates") + " → " + numberText(payload.candidateCount) + " " + tr("officialWalletChecks") + " → " + numberText(summary.positions.length) + " " + tr("windowPositions") + "; " + numberText(payload.rejectedCandidateCount) + " " + tr("rejectedCandidates") + "; " + numberText(payload.failedVerificationCount) + " " + tr("verificationFailures") + "; " + numberText(payload.candidateTruncatedCount) + " " + tr("deferredCandidates") + "; " + tr("snapshot") + " " + (payload.snapshotId || "--") + ".";
    var updatedAt = new Date(payload.updatedAt);
    byId("lastUpdatedValue").textContent = tr("lastVerified") + " " + window.marketLocalTime(updatedAt);
    lastSuccessfulAt = updatedAt.getTime();
  }

  function scheduleRefresh(delay) {
    window.clearTimeout(refreshTimer);
    nextRefreshAt = Date.now() + delay;
    refreshTimer = window.setTimeout(loadData, delay);
  }

  function updateCountdown() {
    var remaining = Math.max(0, nextRefreshAt - Date.now());
    var seconds = Math.ceil(remaining / 1000);
    var minutes = Math.floor(seconds / 60);
    var tail = String(seconds % 60).padStart(2, "0");
    byId("nextRefreshValue").textContent = loading ? (scanProgress || tr("refreshingUniverse")) : tr("nextAutomaticRefresh") + " " + minutes + ":" + tail;
  }

  async function requestDataset(force) {
    var query = "?ts=" + Date.now() + (force === true ? "&force=1" : "");
    var apiError;
    var controller = new AbortController();
    var timer = window.setTimeout(function () { controller.abort(); }, 75000);
    try {
      var response = await fetch(API_URL + query, { cache: "no-store", credentials: "same-origin", signal: controller.signal });
      var payload = await response.json().catch(function () { return {}; });
      if (!response.ok || !payload.ok) {
        var failure = new Error(payload.message || (response.status === 404 ? "The online scan API is missing (HTTP 404)" : "Liquidation scan API unavailable (HTTP " + response.status + ")"));
        failure.upstreamFailure = payload.ok === false && Boolean(payload.message);
        throw failure;
      }
      if (!payload.transport) payload.transport = "same-origin-api";
      return payload;
    } catch (error) {
      apiError = controller.signal.aborted ? new Error("The scan API timed out") : error;
    } finally {
      window.clearTimeout(timer);
    }
    // A working proxy already tried the providers. Do not duplicate that failing scan.
    if (apiError.upstreamFailure) throw apiError;
    if (!directService || typeof directService.buildDataset !== "function") throw apiError;
    setStatus("verifyingInBrowser", "refreshing");
    try {
      return await directService.buildDataset({ onProgress: function (completed, total) {
        scanProgress = tr("officialWalletChecks") + ": " + completed + " / " + total;
        updateCountdown();
      } });
    } catch (directError) {
      throw new Error("Online API failed (" + (apiError && apiError.message || "unknown") + "); direct verification failed (" + (directError && directError.message || "unknown") + ")");
    }
  }

  async function loadData(force) {
    if (loading) return;
    loading = true;
    scanProgress = "";
    byId("scanError").hidden = true;
    byId("refreshButton").disabled = true;
    setStatus("refreshingLiveScan", "refreshing");
    updateCountdown();
    try {
      var payload = await requestDataset(force);
      // Older deployed APIs or cached responses may label an empty discovery feed as success.
      if (!payload || !(Number(payload.discoveryCount) > 0)) {
        throw new Error("Hyperbot returned no discovery wallets. Liquidation exposure is unavailable; this does not confirm zero positions");
      }
      render(payload);
      var partial = finite(payload.failedVerificationCount) > 0 || finite(payload.candidateTruncatedCount) > 0;
      setStatus(partial ? "partialScan" : "liveVerified", partial ? "refreshing" : "");
      scheduleRefresh(REFRESH_INTERVAL_MS);
    } catch (error) {
      setStatus("refreshFailed", "error");
      var message = (error && error.message ? error.message : tr("liveScanUnavailable")) + ". " + tr(lastPayload ? "staleSnapshot" : "noSnapshot");
      byId("scanAuditValue").textContent = message;
      byId("scanError").textContent = message;
      byId("scanError").hidden = false;
      scheduleRefresh(RETRY_INTERVAL_MS);
    } finally {
      loading = false;
      byId("refreshButton").disabled = false;
      updateCountdown();
    }
  }

  byId("refreshButton").addEventListener("click", function () { loadData(true); });
  function translatePageMetadata() {
    document.title = tr("documentTitle");
    var description = document.querySelector('meta[name="description"]');
    if (description) description.setAttribute("content", tr("documentDescription"));
    var attributes = [
      [".liquidation-topbar", "aria-label", "toolHeader"], [".site-nav", "aria-label", "toolNavigation"],
      ["#languageSelect", "aria-label", "language"], [".scan-controls", "aria-label", "scanSettings"],
      [".metric-grid", "aria-label", "exposureSummary"], [".bias-bar", "aria-label", "biasAria"]
    ];
    attributes.forEach(function (item) {
      var element = document.querySelector(item[0]);
      if (element) element.setAttribute(item[1], tr(item[2]));
    });
  }
  window.addEventListener("market-tools-language", function (event) {
    var language = event && event.detail && event.detail.language;
    currentLanguage = messages[language] ? language : "en";
    translatePageMetadata();
    setStatus(currentStatusKey, currentStatusClass);
    if (lastPayload) render(lastPayload);
    updateCountdown();
  });
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden && (!lastSuccessfulAt || Date.now() - lastSuccessfulAt >= REFRESH_INTERVAL_MS)) loadData();
  });
  countdownTimer = window.setInterval(updateCountdown, 1000);
  window.addEventListener("pagehide", function () { window.clearInterval(countdownTimer); window.clearTimeout(refreshTimer); });
  translatePageMetadata();
  setStatus("loadingLiveScan");
  loadData();
})();
