(function () {
  "use strict";

  var engine = window.VisibleLiquidity;
  var storageKey = "visible-liquidity-settings";
  var languageStorageKey = "visible-liquidity-language";
  var supportedProducts = ["BTC-USD", "ETH-USD"];
  var refreshOptions = ["60", "120", "300"];
  var autoRefreshTimer = null;
  var lastAnalysis = null;
  var lastBookPayload = null;
  var lastLoadedAt = null;

  var elements = {
    askLiquidityValue: document.getElementById("askLiquidityValue"),
    autoRefresh: document.getElementById("autoRefresh"),
    bidLiquidityValue: document.getElementById("bidLiquidityValue"),
    depthPercent: document.getElementById("depthPercent"),
    fetchLiveButton: document.getElementById("fetchLiveButton"),
    heatmapPanel: document.getElementById("heatmapPanel"),
    imbalanceValue: document.getElementById("imbalanceValue"),
    ladderBody: document.getElementById("ladderBody"),
    languageSelect: document.getElementById("languageSelect"),
    lastUpdatedValue: document.getElementById("lastUpdatedValue"),
    midPriceValue: document.getElementById("midPriceValue"),
    productId: document.getElementById("productId"),
    refreshSeconds: document.getElementById("refreshSeconds"),
    sequenceBadge: document.getElementById("sequenceBadge"),
    spreadValue: document.getElementById("spreadValue"),
    statusPill: document.getElementById("statusPill"),
    wallList: document.getElementById("wallList")
  };

  var translations = {
    en: {
      eyebrow: "Coinbase spot order-book heatmap",
      title: "Liquidity Heatmap",
      createdBy: "By",
      navRelative: "BTC/Alts Performance",
      navExhaustion: "Exhaustion",
      navLiquidity: "Liquidity",
      navBot1: "Beta Scalping Bot",
      toolDescription: "Maps visible Coinbase spot order-book walls around the current market.",
      language: "Language",
      ready: "Ready",
      lastUpdatedEmpty: "Last updated --",
      lastUpdated: "Last updated",
      market: "Market",
      spotOnly: "Spot order book",
      product: "Product",
      depth: "Depth range",
      refreshSeconds: "Refresh seconds",
      autoRefresh: "Auto refresh",
      fetchLive: "Load live data",
      midPrice: "Mid price",
      spread: "Spread",
      bidLiquidity: "Bid liquidity",
      askLiquidity: "Ask liquidity",
      imbalance: "Imbalance",
      heatmapTitle: "Visible Liquidity Heatmap",
      currentSnapshot: "Current snapshot",
      topWalls: "Top Liquidity Walls",
      depthLadder: "Depth Ladder",
      bids: "Bids",
      asks: "Asks",
      side: "Side",
      priceZone: "Price zone",
      size: "Size",
      notional: "Notional",
      orders: "Orders",
      strength: "Strength",
      disclaimer:
        "This page shows visible Coinbase spot order-book liquidity only. It is not a futures liquidation map and is not financial advice.",
      Fetching: "Fetching",
      "Liquidity loaded": "Liquidity loaded",
      "No liquidity loaded.": "No liquidity loaded.",
      "Data temporarily unavailable. Please try again in a moment.":
        "Data temporarily unavailable. Please try again in a moment.",
      "Rate limited by Coinbase. Wait a minute and retry.": "Rate limited by Coinbase. Wait a minute and retry.",
      "Order-book data is unavailable right now.": "Order-book data is unavailable right now.",
      Bid: "Bid",
      Ask: "Ask",
      "Bid wall": "Bid wall",
      "Ask wall": "Ask wall",
      Mid: "Mid",
      Sequence: "Seq"
    },
    es: {
      eyebrow: "Mapa del libro spot de Coinbase",
      title: "Mapa de Liquidez",
      createdBy: "Por",
      navRelative: "Rendimiento relativo",
      navExhaustion: "Agotamiento",
      navLiquidity: "Liquidez",
      navBot1: "Beta Scalping Bot",
      toolDescription: "Mapea muros visibles del libro spot de Coinbase alrededor del mercado actual.",
      language: "Idioma",
      ready: "Listo",
      lastUpdatedEmpty: "Ultima actualizacion --",
      lastUpdated: "Ultima actualizacion",
      market: "Mercado",
      spotOnly: "Libro spot",
      product: "Producto",
      depth: "Rango de profundidad",
      refreshSeconds: "Segundos de refresco",
      autoRefresh: "Auto refrescar",
      fetchLive: "Cargar datos en vivo",
      midPrice: "Precio medio",
      spread: "Spread",
      bidLiquidity: "Liquidez bid",
      askLiquidity: "Liquidez ask",
      imbalance: "Desequilibrio",
      heatmapTitle: "Mapa de Liquidez Visible",
      currentSnapshot: "Captura actual",
      topWalls: "Muros de Liquidez",
      depthLadder: "Escalera de profundidad",
      bids: "Bids",
      asks: "Asks",
      side: "Lado",
      priceZone: "Zona de precio",
      size: "Tamano",
      notional: "Notional",
      orders: "Ordenes",
      strength: "Fuerza",
      disclaimer:
        "Esta pagina muestra solo liquidez visible del libro spot de Coinbase. No es un mapa de liquidaciones de futuros ni asesoria financiera.",
      Fetching: "Buscando",
      "Liquidity loaded": "Liquidez cargada",
      "No liquidity loaded.": "No hay liquidez cargada.",
      "Data temporarily unavailable. Please try again in a moment.":
        "Datos temporalmente no disponibles. Intenta de nuevo en un momento.",
      "Rate limited by Coinbase. Wait a minute and retry.":
        "Coinbase limito las solicitudes. Espera un minuto y vuelve a intentar.",
      "Order-book data is unavailable right now.": "El libro de ordenes no esta disponible ahora mismo.",
      Bid: "Bid",
      Ask: "Ask",
      "Bid wall": "Muro bid",
      "Ask wall": "Muro ask",
      Mid: "Medio",
      Sequence: "Sec"
    },
    de: {
      eyebrow: "Coinbase Spot-Orderbuch Heatmap",
      title: "Liquiditats-Heatmap",
      createdBy: "Von",
      navRelative: "BTC/Alts Performance",
      navExhaustion: "Erschopfung",
      navLiquidity: "Liquiditat",
      navBot1: "Beta Scalping Bot",
      toolDescription: "Kartiert sichtbare Coinbase Spot-Orderbuch-Wande rund um den aktuellen Markt.",
      language: "Sprache",
      ready: "Bereit",
      lastUpdatedEmpty: "Zuletzt aktualisiert --",
      lastUpdated: "Zuletzt aktualisiert",
      market: "Markt",
      spotOnly: "Spot-Orderbuch",
      product: "Produkt",
      depth: "Tiefe",
      refreshSeconds: "Aktualisierung Sekunden",
      autoRefresh: "Auto-Aktualisierung",
      fetchLive: "Live-Daten laden",
      midPrice: "Mittelpreis",
      spread: "Spread",
      bidLiquidity: "Bid-Liquiditat",
      askLiquidity: "Ask-Liquiditat",
      imbalance: "Ungleichgewicht",
      heatmapTitle: "Sichtbare Liquiditats-Heatmap",
      currentSnapshot: "Aktueller Snapshot",
      topWalls: "Top-Liquiditatswande",
      depthLadder: "Depth Ladder",
      bids: "Bids",
      asks: "Asks",
      side: "Seite",
      priceZone: "Preiszone",
      size: "Grosse",
      notional: "Notional",
      orders: "Orders",
      strength: "Starke",
      disclaimer:
        "Diese Seite zeigt nur sichtbare Coinbase Spot-Orderbuch-Liquiditat. Sie ist keine Futures-Liquidationskarte und keine Finanzberatung.",
      Fetching: "Lade",
      "Liquidity loaded": "Liquiditat geladen",
      "No liquidity loaded.": "Keine Liquiditat geladen.",
      "Data temporarily unavailable. Please try again in a moment.":
        "Daten vorubergehend nicht verfugbar. Bitte gleich erneut versuchen.",
      "Rate limited by Coinbase. Wait a minute and retry.":
        "Coinbase hat limitiert. Warte kurz und versuche es erneut.",
      "Order-book data is unavailable right now.": "Orderbuchdaten sind aktuell nicht verfugbar.",
      Bid: "Bid",
      Ask: "Ask",
      "Bid wall": "Bid-Wand",
      "Ask wall": "Ask-Wand",
      Mid: "Mitte",
      Sequence: "Seq"
    }
  };

  function translateText(key) {
    var language = elements.languageSelect ? elements.languageSelect.value : "en";
    var dictionary = translations[language] || {};

    return dictionary[key] || key;
  }

  function applyLanguage(language) {
    var activeLanguage = language || "en";

    document.documentElement.lang = activeLanguage;
    elements.languageSelect.value = activeLanguage;
    document.querySelectorAll("[data-i18n]").forEach(function (element) {
      element.textContent = translateText(element.getAttribute("data-i18n"));
    });
    localStorage.setItem(languageStorageKey, activeLanguage);

    if (lastAnalysis) {
      renderAnalysis(lastAnalysis);
    }
    setLastUpdated(lastLoadedAt);
  }

  function setStatus(message, state) {
    elements.statusPill.textContent = message;
    elements.statusPill.classList.toggle("loading", state === "loading");
  }

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function numberValue(element, fallback) {
    var number = Number(element.value);
    return Number.isFinite(number) ? number : fallback;
  }

  function normalizeRefreshSeconds(value) {
    var text = String(value || "60");
    return refreshOptions.indexOf(text) === -1 ? "60" : text;
  }

  function formatUpdatedAt(date) {
    return date.toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function setLastUpdated(date) {
    lastLoadedAt = date || null;
    if (!elements.lastUpdatedValue) {
      return;
    }
    elements.lastUpdatedValue.textContent = date
      ? translateText("lastUpdated") + " " + window.marketLocalTime(date)
      : translateText("lastUpdatedEmpty");
  }

  function friendlyDataError(error) {
    var message = String((error && error.message) || "");

    if (/\b429\b|rate/i.test(message)) {
      return translateText("Rate limited by Coinbase. Wait a minute and retry.");
    }
    if (/404|unavailable|invalid|book/i.test(message)) {
      return translateText("Order-book data is unavailable right now.");
    }
    return translateText("Data temporarily unavailable. Please try again in a moment.");
  }

  function getDepthPercent() {
    var depthPercent = numberValue(elements.depthPercent, 1.25);
    var supportedDepths = [1.25, 2.5, 5];

    return supportedDepths.indexOf(depthPercent) === -1 ? 1.25 : depthPercent;
  }

  function getProductId() {
    var productId = engine.normalizeProductId(elements.productId.value);
    return supportedProducts.indexOf(productId) === -1 ? "BTC-USD" : productId;
  }

  function saveSettings() {
    var payload = {
      productId: getProductId(),
      depthPercent: String(getDepthPercent()),
      refreshSeconds: elements.refreshSeconds.value,
      autoRefresh: elements.autoRefresh.checked
    };

    localStorage.setItem(storageKey, JSON.stringify(payload));
  }

  function loadSettings() {
    try {
      var payload = JSON.parse(localStorage.getItem(storageKey) || "null");

      if (!payload) {
        return;
      }

      elements.productId.value =
        supportedProducts.indexOf(payload.productId) === -1 ? "BTC-USD" : payload.productId;
      elements.depthPercent.value =
        ["1.25", "2.5", "5"].indexOf(String(payload.depthPercent)) === -1
          ? "1.25"
          : String(payload.depthPercent);
      elements.refreshSeconds.value = normalizeRefreshSeconds(payload.refreshSeconds);
      elements.autoRefresh.checked = Boolean(payload.autoRefresh);
    } catch (_error) {
      localStorage.removeItem(storageKey);
    }
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return (value > 0 ? "+" : "") + value.toFixed(1) + "%";
  }

  function renderSummary(analysis) {
    elements.midPriceValue.textContent = engine.formatMoney(analysis.mid);
    elements.spreadValue.textContent =
      engine.formatMoney(analysis.spread) + " / " + analysis.spreadPercent.toFixed(3) + "%";
    elements.bidLiquidityValue.textContent = "$" + engine.formatCompact(analysis.bidNotional);
    elements.askLiquidityValue.textContent = "$" + engine.formatCompact(analysis.askNotional);
    elements.imbalanceValue.textContent = formatPercent(analysis.imbalance);
    elements.imbalanceValue.className =
      analysis.imbalance >= 0 ? "value-positive" : "value-negative";
    elements.sequenceBadge.textContent =
      translateText("Sequence") + " " + (analysis.sequence ? String(analysis.sequence).slice(-8) : "--");
  }

  function renderHeatmap(analysis) {
    var width = 1000;
    var height = 560;
    var left = 36;
    var right = width - 36;
    var top = 24;
    var bottom = height - 36;
    var plotHeight = bottom - top;
    var centerX = width / 2;
    var maxBandWidth = (right - left) * 0.42;
    var rowHeight = Math.max(3, plotHeight / 96);
    var minPrice = analysis.minPrice;
    var maxPrice = analysis.maxPrice;

    function yForPrice(price) {
      return top + ((maxPrice - price) / (maxPrice - minPrice)) * plotHeight;
    }

    function label(price, x, anchor) {
      return (
        '<text class="heatmap-price-label" x="' +
        x +
        '" y="' +
        yForPrice(price).toFixed(2) +
        '" text-anchor="' +
        anchor +
        '">' +
        escapeHtml(engine.formatMoney(price)) +
        "</text>"
      );
    }

    var bands = analysis.buckets
      .map(function (bucket) {
        var y = yForPrice(bucket.price) - rowHeight / 2;
        var bandWidth = Math.max(4, bucket.intensity * maxBandWidth);
        var x = bucket.side === "bid" ? centerX - bandWidth : centerX;
        var opacity = 0.13 + bucket.intensity * 0.82;

        return (
          '<rect class="heatmap-band ' +
          bucket.side +
          '" x="' +
          x.toFixed(2) +
          '" y="' +
          y.toFixed(2) +
          '" width="' +
          bandWidth.toFixed(2) +
          '" height="' +
          rowHeight.toFixed(2) +
          '" opacity="' +
          opacity.toFixed(2) +
          '"><title>' +
          escapeHtml(
            translateText(bucket.side === "bid" ? "Bid" : "Ask") +
              " " +
              engine.formatMoney(bucket.low) +
              " - " +
              engine.formatMoney(bucket.high) +
              " | $" +
              engine.formatCompact(bucket.notional)
          ) +
          "</title></rect>"
        );
      })
      .join("");
    var gridLines = [analysis.maxPrice, analysis.mid, analysis.minPrice]
      .map(function (price) {
        var y = yForPrice(price).toFixed(2);
        return '<line class="heatmap-grid" x1="' + left + '" x2="' + right + '" y1="' + y + '" y2="' + y + '"></line>';
      })
      .join("");
    var midY = yForPrice(analysis.mid).toFixed(2);

    elements.heatmapPanel.innerHTML =
      '<svg viewBox="0 0 ' +
      width +
      " " +
      height +
      '" preserveAspectRatio="none" role="img" aria-label="Visible order-book liquidity heatmap">' +
      '<rect class="heatmap-bg" x="' +
      left +
      '" y="' +
      top +
      '" width="' +
      (right - left) +
      '" height="' +
      plotHeight +
      '" rx="6"></rect>' +
      gridLines +
      bands +
      '<line class="heatmap-mid" x1="' +
      left +
      '" x2="' +
      right +
      '" y1="' +
      midY +
      '" y2="' +
      midY +
      '"></line>' +
      '<text class="heatmap-mid-label" x="' +
      (centerX + 10) +
      '" y="' +
      (Number(midY) - 8) +
      '">' +
      escapeHtml(translateText("Mid") + " " + engine.formatMoney(analysis.mid)) +
      "</text>" +
      label(analysis.maxPrice, left + 4, "start") +
      label(analysis.mid, right - 4, "end") +
      label(analysis.minPrice, left + 4, "start") +
      '<text class="heatmap-axis-label" x="' +
      (left + 8) +
      '" y="' +
      (height - 12) +
      '">' +
      escapeHtml(translateText("Bids")) +
      '</text><text class="heatmap-axis-label right" x="' +
      (right - 8) +
      '" y="' +
      (height - 12) +
      '">' +
      escapeHtml(translateText("Asks")) +
      "</text></svg>";
  }

  function wallCard(bucket) {
    var sideLabel = bucket.side === "bid" ? translateText("Bid wall") : translateText("Ask wall");

    var article = document.createElement("article");
    var title = document.createElement("div");
    var label = document.createElement("strong");
    var price = document.createElement("span");
    var meta = document.createElement("div");
    var track = document.createElement("div");
    var bar = document.createElement("span");

    article.className = "wall-card " + bucket.side;
    title.className = "wall-card-title";
    label.textContent = sideLabel;
    price.textContent = engine.formatMoney(bucket.price);
    meta.className = "wall-card-meta";
    meta.textContent =
      "$" +
      engine.formatCompact(bucket.notional) +
      " | " +
      engine.formatCompact(bucket.size) +
      " " +
      getProductId().slice(0, 3) +
      " | " +
      Math.round(bucket.intensity * 100) +
      "%";
    track.className = "strength-track";
    bar.className = "strength-bar " + bucket.side;
    bar.style.width = Math.round(bucket.intensity * 100) + "%";

    title.appendChild(label);
    title.appendChild(price);
    track.appendChild(bar);
    article.appendChild(title);
    article.appendChild(meta);
    article.appendChild(track);

    return article;
  }

  function renderWalls(analysis) {
    var walls = analysis.bidWalls
      .slice(0, 4)
      .concat(analysis.askWalls.slice(0, 4));

    elements.wallList.textContent = "";
    if (!walls.length) {
      elements.wallList.innerHTML = '<div class="empty-state">' + escapeHtml(translateText("No liquidity loaded.")) + "</div>";
      return;
    }

    walls.forEach(function (wall) {
      elements.wallList.appendChild(wallCard(wall));
    });
  }

  function renderLadder(analysis) {
    var rows = analysis.bidWalls.concat(analysis.askWalls).sort(function (left, right) {
      return right.notional - left.notional;
    });

    elements.ladderBody.innerHTML = rows
      .map(function (bucket) {
        return (
          "<tr>" +
          '<td><span class="side-pill ' +
          bucket.side +
          '">' +
          escapeHtml(translateText(bucket.side === "bid" ? "Bid" : "Ask")) +
          "</span></td>" +
          "<td>" +
          escapeHtml(engine.formatMoney(bucket.low) + " - " + engine.formatMoney(bucket.high)) +
          "</td>" +
          "<td>" +
          escapeHtml(engine.formatCompact(bucket.size)) +
          "</td>" +
          "<td>$" +
          escapeHtml(engine.formatCompact(bucket.notional)) +
          "</td>" +
          "<td>" +
          escapeHtml(engine.formatCompact(bucket.orderCount)) +
          "</td>" +
          "<td>" +
          Math.round(bucket.intensity * 100) +
          "%</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function renderAnalysis(analysis, statusMessage) {
    lastAnalysis = analysis;
    try {
      localStorage.setItem("market-tools-context-liquidity-v1", JSON.stringify({ updatedAt: Date.now(), mid: analysis.mid, imbalance: analysis.imbalance, bidNotional: analysis.bidNotional, askNotional: analysis.askNotional }));
    } catch (_) { /* Context sharing is optional. */ }
    renderSummary(analysis);
    renderHeatmap(analysis);
    renderWalls(analysis);
    renderLadder(analysis);
    if (statusMessage) {
      setStatus(statusMessage);
    }
  }

  function analyzePayload(payload, statusMessage) {
    var analysis = engine.analyzeBook(payload, {
      depthPercent: getDepthPercent(),
      bucketCount: 96
    });

    renderAnalysis(analysis, statusMessage);
    setLastUpdated(new Date());
  }

  function fetchLive() {
    if (elements.fetchLiveButton.disabled) return;
    var productId = getProductId();
    var url =
      "/api/cb/products/" +
      encodeURIComponent(productId) +
      "/book?level=2";

    saveSettings();
    setStatus(translateText("Fetching") + " " + productId + "...", "loading");
    elements.fetchLiveButton.disabled = true;

    return fetch(url)
      .then(function (response) {
        if (!response.ok) {
          throw new Error("Coinbase returned " + response.status);
        }

        return response.json();
      })
      .then(function (payload) {
        if (productId !== getProductId()) return;
        lastBookPayload = payload;
        analyzePayload(payload, translateText("Liquidity loaded") + " " + productId);
      })
      .catch(function (error) {
        if (productId !== getProductId()) return;
        var friendly = friendlyDataError(error);
        setStatus(friendly);
        elements.heatmapPanel.innerHTML =
          '<div class="empty-state">' + escapeHtml(friendly) + "</div>";
      })
      .finally(function () {
        elements.fetchLiveButton.disabled = false;
        if (productId !== getProductId()) fetchLive();
      });
  }

  function scheduleAutoRefresh() {
    if (autoRefreshTimer) {
      window.clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }

    saveSettings();

    if (!elements.autoRefresh.checked) {
      return;
    }

    autoRefreshTimer = window.setInterval(function () {
      fetchLive();
    }, Math.max(60, numberValue(elements.refreshSeconds, 60)) * 1000);
  }

  elements.fetchLiveButton.addEventListener("click", fetchLive);
  elements.autoRefresh.addEventListener("change", scheduleAutoRefresh);
  elements.languageSelect.addEventListener("change", function () {
    applyLanguage(elements.languageSelect.value);
  });
  elements.depthPercent.addEventListener("change", function () {
    saveSettings();
    if (lastBookPayload) {
      analyzePayload(lastBookPayload);
    }
  });
  elements.productId.addEventListener("change", function () {
    lastBookPayload = null;
    saveSettings();
    fetchLive();
    scheduleAutoRefresh();
  });
  [elements.refreshSeconds].forEach(function (element) {
    element.addEventListener("change", function () {
      saveSettings();
      scheduleAutoRefresh();
    });
  });

  loadSettings();
  applyLanguage(localStorage.getItem(languageStorageKey) || "en");
  elements.heatmapPanel.innerHTML =
    '<div class="empty-state">' + escapeHtml(translateText("No liquidity loaded.")) + "</div>";
  setLastUpdated(null);
  fetchLive();
  scheduleAutoRefresh();
})();
