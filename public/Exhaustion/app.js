(function () {
  "use strict";

  var engine = window.BtcExhaustion;
  var storageKey = "exhaustion-footprint-settings";
  var languageStorageKey = "exhaustion-footprint-language";
  var standardTimeframe = "15m";
  var chartHistoryPoints = 192;
  var historyPageSize = 24;
  var historyPageCount = 8;
  var standardSettings = {
    lookback: 48,
    vwapWindow: 120,
    sweepLookback: 24,
    rvolThreshold: 1.8,
    zThreshold: 2,
    wickThreshold: 0.42,
    triggerScore: 68
  };
  var productSettings = {};
  var followThroughHorizons = [
    { candles: 16, labelKey: "avg4Hours" },
    { candles: 24, labelKey: "avg6Hours" },
    { candles: 32, labelKey: "avg8Hours" }
  ];
  var chartOnlyValue = "MULTI-6";
  var customProductValue = "CUSTOM";
  var chartOnlyProducts = ["BTC-USD", "ETH-USD", "SOL-USD", "DOGE-USD", "LTC-USD", "XRP-USD"];
  var supportedProducts = chartOnlyProducts.concat([customProductValue, chartOnlyValue]);
  var refreshOptions = ["60", "120", "300"];
  var autoRefreshTimer = null;
  var historyPage = 1;
  var lastAnalysis = null;
  var lastMultiAnalyses = null;
  var lastLoadedAt = null;
  var lastQualityStudy = null;

  var elements = {
    absorptionScore: document.getElementById("absorptionScore"),
    appShell: document.getElementById("exhaustionApp"),
    autoRefresh: document.getElementById("autoRefresh"),
    chartPanel: document.getElementById("chartPanel"),
    componentList: document.getElementById("componentList"),
    customProductField: document.getElementById("customProductField"),
    customProductId: document.getElementById("customProductId"),
    fetchLiveButton: document.getElementById("fetchLiveButton"),
    footprintBody: document.getElementById("footprintBody"),
    followThroughPanel: document.getElementById("followThroughPanel"),
    historyPager: document.getElementById("historyPager"),
    lastSignalList: document.getElementById("lastSignalList"),
    lastUpdated: document.getElementById("lastUpdated"),
    lastUpdatedValue: document.getElementById("lastUpdatedValue"),
    languageSelect: document.getElementById("languageSelect"),
    metricsGrid: document.querySelector(".exhaustion-metrics"),
    multiChartGrid: document.getElementById("multiChartGrid"),
    multiChartSection: document.getElementById("multiChartSection"),
    priceValue: document.getElementById("priceValue"),
    productId: document.getElementById("productId"),
    qualityFeatureBody: document.getElementById("qualityFeatureBody"),
    qualityStudyDays: document.getElementById("qualityStudyDays"),
    qualityStudySection: document.getElementById("signalQualityStudy"),
    qualityStudyStatus: document.getElementById("qualityStudyStatus"),
    qualityStudySummary: document.getElementById("qualityStudySummary"),
    qualityVariantGrid: document.getElementById("qualityVariantGrid"),
    refreshSeconds: document.getElementById("refreshSeconds"),
    runQualityStudy: document.getElementById("runQualityStudy"),
    rvolValue: document.getElementById("rvolValue"),
    scoreRing: document.getElementById("scoreRing"),
    signalLabel: document.getElementById("signalLabel"),
    statusPill: document.getElementById("statusPill"),
    visualGrid: document.querySelector(".exhaustion-visual-grid"),
    vwapBadge: document.getElementById("vwapBadge"),
    workspaceGrid: document.querySelector(".exhaustion-workspace"),
    zScoreValue: document.getElementById("zScoreValue")
  };

  var translations = {
    en: {
      eyebrow: "Crypto exhaustion footprint monitor",
      title: "Exhaustion",
      navRelative: "BTC/Alts Performance",
      navExhaustion: "Exhaustion",
      navLiquidity: "Liquidity",
      navBot1: "Beta Scalping Bot",
      createdBy: "By",
      toolDescription: "Tracks footprint-style exhaustion, absorption, VWAP stretch, and RVOL context.",
      language: "Language",
      ready: "Ready",
      lastUpdatedEmpty: "Last updated --",
      lastUpdated: "Last updated",
      market: "Market",
      product: "Product",
      selectYourOwn: "Select your own",
      customProduct: "Custom Coinbase product",
      sixCoinChartOnly: "6 Coins - Chart only",
      timeframe: "Timeframe",
      refreshSeconds: "Refresh seconds",
      autoRefresh: "Auto refresh",
      fetchLive: "Load live data",
      exhaustionScore: "Exhaustion score",
      signal: "Signal",
      assetPrice: "Asset price",
      absorption: "Absorption",
      exhaustionFootprint: "Exhaustion Footprint",
      view48h: "48h View",
      signalStack: "Signal Stack",
      last10Signals: "Last 10 Footprint Signals",
      followThroughStats: "Follow-Through Stats",
      topExhaustionFollow: "Top exhaustion",
      bottomExhaustionFollow: "Bottom exhaustion",
      sampleSize: "Samples",
      avg4Hours: "4h signal result",
      avg6Hours: "6h signal result",
      avg8Hours: "8h signal result",
      followThroughRate: "8h directional hit",
      hitRate: "hit",
      noFollowThroughStats: "No completed Top or Bottom signals with at least 4h of follow-through yet.",
      history15m: "15 Min History (Last 6 hours)",
      bottom: "Bottom",
      top: "Top",
      watch: "Watch",
      time: "Time",
      close: "Close",
      move: "Move",
      low: "Low",
      high: "High",
      disclaimer:
        "Uses public Coinbase candle data as an OHLCV proxy for exhaustion footprint research. This is not financial advice.",
      "No exhaustion": "No exhaustion",
      "Top exhaustion": "Top exhaustion",
      "Bottom exhaustion": "Bottom exhaustion",
      "VWAP support reclaim": "VWAP support reclaim",
      "VWAP resistance rejection": "VWAP resistance rejection",
      "Absorption watch": "Absorption watch",
      "Last candle": "Last candle",
      "RVOL surge": "RVOL surge",
      "VWAP stretch": "VWAP stretch",
      "Wick rejection": "Wick rejection",
      "Sweep reclaim": "Sweep reclaim",
      "Effort vs result": "Effort vs result",
      "Momentum fade": "Momentum fade",
      "High swept": "High swept",
      "Low swept": "Low swept",
      None: "None",
      Range: "Range",
      body: "body",
      at: "at",
      "No live scan loaded.": "No live scan loaded.",
      "Click Fetch live to load the footprint.": "Refresh live data to load the footprint.",
      "Select Fetch live to load all six charts.": "Refresh live data to load all six charts.",
      "Enter a Coinbase product to load.": "Enter a Coinbase product to load.",
      "Data temporarily unavailable. Please try again in a moment.":
        "Data temporarily unavailable. Please try again in a moment.",
      "Rate limited by Coinbase. Wait a minute and retry.": "Rate limited by Coinbase. Wait a minute and retry.",
      "This Coinbase product is unavailable right now.": "This Coinbase product is unavailable right now.",
      "No candles loaded yet.": "No candles loaded yet.",
      "No exhaustion signals yet.": "No exhaustion signals yet.",
      Fetching: "Fetching",
      "Fetching six coin charts": "Fetching six coin charts",
      Live: "Live",
      "footprint loaded": "footprint loaded",
      "six coin charts loaded": "six coin charts loaded",
      "Demo footprint loaded": "Demo footprint loaded",
      Analyzed: "Analyzed",
      candles: "candles"
    },
    es: {
      eyebrow: "Monitor de agotamiento cripto",
      title: "Agotamiento",
      navRelative: "Rendimiento relativo",
      navExhaustion: "Agotamiento",
      navLiquidity: "Liquidez",
      navBot1: "Beta Scalping Bot",
      createdBy: "Por",
      toolDescription: "Sigue agotamiento footprint, absorcion, extension VWAP y contexto RVOL.",
      language: "Idioma",
      ready: "Listo",
      lastUpdatedEmpty: "Ultima actualizacion --",
      lastUpdated: "Ultima actualizacion",
      market: "Mercado",
      product: "Producto",
      selectYourOwn: "Seleccionar una moneda",
      customProduct: "Producto personalizado de Coinbase",
      sixCoinChartOnly: "6 monedas - solo grafico",
      timeframe: "Temporalidad",
      refreshSeconds: "Segundos de refresco",
      autoRefresh: "Auto refrescar",
      fetchLive: "Cargar datos en vivo",
      exhaustionScore: "Puntuacion de agotamiento",
      signal: "Senal",
      assetPrice: "Precio del activo",
      absorption: "Absorcion",
      exhaustionFootprint: "Huella de agotamiento",
      view48h: "Vista 48h",
      signalStack: "Pila de senales",
      last10Signals: "Ultimas 10 senales de footprint",
      followThroughStats: "Estadisticas de continuidad",
      topExhaustionFollow: "Agotamiento superior",
      bottomExhaustionFollow: "Agotamiento inferior",
      sampleSize: "Muestras",
      avg4Hours: "Resultado senal 4h",
      avg6Hours: "Resultado senal 6h",
      avg8Hours: "Resultado senal 8h",
      followThroughRate: "Continuidad direccional 8h",
      hitRate: "acierto",
      noFollowThroughStats: "Aun no hay senales superiores o inferiores con al menos 4h de seguimiento.",
      history15m: "Historial 15 min (ultimas 6 horas)",
      bottom: "Fondo",
      top: "Techo",
      watch: "Vigilancia",
      time: "Hora",
      close: "Cierre",
      move: "Movimiento",
      low: "Minimo",
      high: "Maximo",
      disclaimer:
        "Usa velas publicas de Coinbase como proxy OHLCV para investigar huellas de agotamiento. No es asesoria financiera.",
      "No exhaustion": "Sin agotamiento",
      "Top exhaustion": "Agotamiento superior",
      "Bottom exhaustion": "Agotamiento inferior",
      "VWAP support reclaim": "Recuperacion de soporte VWAP",
      "VWAP resistance rejection": "Rechazo de resistencia VWAP",
      "Absorption watch": "Vigilancia de absorcion",
      "Last candle": "Ultima vela",
      "RVOL surge": "Aumento RVOL",
      "VWAP stretch": "Extension VWAP",
      "Wick rejection": "Rechazo de mecha",
      "Sweep reclaim": "Barrida recuperada",
      "Effort vs result": "Esfuerzo vs resultado",
      "Momentum fade": "Perdida de momentum",
      "High swept": "Maximo barrido",
      "Low swept": "Minimo barrido",
      None: "Ninguno",
      Range: "Rango",
      body: "cuerpo",
      at: "en",
      "No live scan loaded.": "No hay escaneo en vivo cargado.",
      "Click Fetch live to load the footprint.": "Haz clic en Cargar datos en vivo para cargar la huella.",
      "Select Fetch live to load all six charts.": "Haz clic en Cargar datos en vivo para cargar los seis graficos.",
      "Enter a Coinbase product to load.": "Ingresa un producto de Coinbase para cargar.",
      "Data temporarily unavailable. Please try again in a moment.":
        "Datos temporalmente no disponibles. Intenta de nuevo en un momento.",
      "Rate limited by Coinbase. Wait a minute and retry.":
        "Coinbase limito las solicitudes. Espera un minuto y vuelve a intentar.",
      "This Coinbase product is unavailable right now.":
        "Este producto de Coinbase no esta disponible ahora mismo.",
      "No candles loaded yet.": "Todavia no hay velas cargadas.",
      "No exhaustion signals yet.": "Todavia no hay senales de agotamiento.",
      Fetching: "Buscando",
      "Fetching six coin charts": "Cargando seis graficos",
      Live: "Huella en vivo de",
      "footprint loaded": "cargada",
      "six coin charts loaded": "seis graficos cargados",
      "Demo footprint loaded": "Demo cargada",
      Analyzed: "Analizadas",
      candles: "velas"
    },
    de: {
      eyebrow: "Krypto-Erschopfungsmonitor",
      title: "Erschopfung",
      navRelative: "BTC/Alts Performance",
      navExhaustion: "Erschopfung",
      navLiquidity: "Liquiditat",
      navBot1: "Beta Scalping Bot",
      createdBy: "Von",
      toolDescription: "Verfolgt Footprint-Erschopfung, Absorption, VWAP-Dehnung und RVOL-Kontext.",
      language: "Sprache",
      ready: "Bereit",
      lastUpdatedEmpty: "Zuletzt aktualisiert --",
      lastUpdated: "Zuletzt aktualisiert",
      market: "Markt",
      product: "Produkt",
      selectYourOwn: "Eigenes auswahlen",
      customProduct: "Eigenes Coinbase-Produkt",
      sixCoinChartOnly: "6 Coins - nur Chart",
      timeframe: "Zeitrahmen",
      refreshSeconds: "Aktualisierung Sekunden",
      autoRefresh: "Auto-Aktualisierung",
      fetchLive: "Live-Daten laden",
      exhaustionScore: "Erschopfungswert",
      signal: "Signal",
      assetPrice: "Asset-Preis",
      absorption: "Absorption",
      exhaustionFootprint: "Erschopfungs-Footprint",
      view48h: "48h Ansicht",
      signalStack: "Signal-Stack",
      last10Signals: "Letzte 10 Footprint-Signale",
      followThroughStats: "Follow-through Statistik",
      topExhaustionFollow: "Top-Erschopfung",
      bottomExhaustionFollow: "Bottom-Erschopfung",
      sampleSize: "Samples",
      avg4Hours: "4h Signal-Ergebnis",
      avg6Hours: "6h Signal-Ergebnis",
      avg8Hours: "8h Signal-Ergebnis",
      followThroughRate: "8h Richtungs-Treffer",
      hitRate: "Treffer",
      noFollowThroughStats: "Noch keine Top- oder Bottom-Signale mit mindestens 4h Follow-through.",
      history15m: "15 Min Historie (letzte 6 Stunden)",
      bottom: "Boden",
      top: "Top",
      watch: "Watch",
      time: "Zeit",
      close: "Schluss",
      move: "Bewegung",
      low: "Tief",
      high: "Hoch",
      disclaimer:
        "Nutzt offentliche Coinbase-Kerzen als OHLCV-Proxy fur Erschopfungs-Footprint-Recherche. Keine Finanzberatung.",
      "No exhaustion": "Keine Erschopfung",
      "Top exhaustion": "Top-Erschopfung",
      "Bottom exhaustion": "Bottom-Erschopfung",
      "VWAP support reclaim": "VWAP-Unterstutzung zuruckerobert",
      "VWAP resistance rejection": "VWAP-Widerstand abgewiesen",
      "Absorption watch": "Absorption beobachten",
      "Last candle": "Letzte Kerze",
      "RVOL surge": "RVOL-Anstieg",
      "VWAP stretch": "VWAP-Dehnung",
      "Wick rejection": "Docht-Ablehnung",
      "Sweep reclaim": "Sweep-Reclaim",
      "Effort vs result": "Aufwand vs Ergebnis",
      "Momentum fade": "Momentum lasst nach",
      "High swept": "Hoch gesweept",
      "Low swept": "Tief gesweept",
      None: "Keins",
      Range: "Range",
      body: "Korper",
      at: "um",
      "No live scan loaded.": "Noch kein Live-Scan geladen.",
      "Click Fetch live to load the footprint.": "Klicke auf Live-Daten laden, um den Footprint zu laden.",
      "Select Fetch live to load all six charts.": "Klicke auf Live-Daten laden, um alle sechs Charts zu laden.",
      "Enter a Coinbase product to load.": "Gib ein Coinbase-Produkt ein.",
      "Data temporarily unavailable. Please try again in a moment.":
        "Daten vorubergehend nicht verfugbar. Bitte gleich erneut versuchen.",
      "Rate limited by Coinbase. Wait a minute and retry.":
        "Coinbase hat limitiert. Warte kurz und versuche es erneut.",
      "This Coinbase product is unavailable right now.":
        "Dieses Coinbase-Produkt ist aktuell nicht verfugbar.",
      "No candles loaded yet.": "Noch keine Kerzen geladen.",
      "No exhaustion signals yet.": "Noch keine Erschopfungs-Signale.",
      Fetching: "Lade",
      "Fetching six coin charts": "Sechs Charts werden geladen",
      Live: "Live-Footprint fur",
      "footprint loaded": "geladen",
      "six coin charts loaded": "sechs Charts geladen",
      "Demo footprint loaded": "Demo-Footprint geladen",
      Analyzed: "Analysiert",
      candles: "Kerzen"
    }
  };

  function setStatus(message, state) {
    elements.statusPill.textContent = message;
    elements.statusPill.classList.toggle("loading", state === "loading");
  }

  function translateText(key) {
    var language = elements.languageSelect ? elements.languageSelect.value : "en";
    var dictionary = translations[language] || {};

    return dictionary[key] || key;
  }

  function isLocalRuntime() {
    var hostname = window.location.hostname;

    return (
      window.location.protocol === "file:" ||
      !hostname ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "::1" ||
      hostname.endsWith(".local")
    );
  }

  function applyLanguage(language) {
    var activeLanguage = language || "en";

    document.documentElement.lang = activeLanguage;
    elements.languageSelect.value = activeLanguage;
    document.querySelectorAll("[data-i18n]").forEach(function (element) {
      element.textContent = translateText(element.getAttribute("data-i18n"));
    });
    localStorage.setItem(languageStorageKey, activeLanguage);

    setChartOnlyMode(isChartOnlyMode());

    if (isChartOnlyMode() && lastMultiAnalyses) {
      renderMultiCharts(lastMultiAnalyses);
    } else if (lastAnalysis) {
      renderAnalysis(lastAnalysis);
    } else {
      renderEmptyState();
    }
    setLastUpdated(lastLoadedAt);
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

  function formatTime(timestamp) {
    if (!Number.isFinite(timestamp)) {
      return "--";
    }

    return new Date(timestamp).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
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
    if (/404|not found|unavailable|invalid|unknown/i.test(message)) {
      return translateText("This Coinbase product is unavailable right now.");
    }
    return translateText("Data temporarily unavailable. Please try again in a moment.");
  }

  function formatAxisTime(timestamp) {
    if (!Number.isFinite(timestamp)) {
      return "--";
    }

    return new Date(timestamp).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function formatCompact(value, digits) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return value.toLocaleString("en-US", {
      notation: Math.abs(value) >= 1000000 ? "compact" : "standard",
      maximumFractionDigits: digits || 0
    });
  }

  function priceDigits(value) {
    var absolute = Math.abs(value);

    if (absolute < 1) {
      return 4;
    }

    if (absolute < 10) {
      return 3;
    }

    if (absolute < 100) {
      return 2;
    }

    return 0;
  }

  function formatPrice(value) {
    return Number.isFinite(value) ? "$" + engine.formatNumber(value, priceDigits(value)) : "--";
  }

  function getSettings(productId) {
    return Object.assign({}, standardSettings, productSettings[productId] || {});
  }

  function selectedProductValue() {
    return elements.productId.value;
  }

  function isCustomMode() {
    return selectedProductValue() === customProductValue;
  }

  function updateCustomProductVisibility() {
    elements.customProductField.hidden = !isCustomMode();
  }

  function getCustomProductId() {
    var raw = String(elements.customProductId.value || "").trim();

    return raw ? engine.normalizeProductId(raw) : "";
  }

  function getProductId() {
    var rawValue = selectedProductValue();
    var value;

    if (rawValue === chartOnlyValue) {
      return chartOnlyValue;
    }

    if (rawValue === customProductValue) {
      return getCustomProductId();
    }

    value = engine.normalizeProductId(rawValue);

    return supportedProducts.indexOf(value) === -1 ? "BTC-USD" : value;
  }

  function isChartOnlyMode() {
    return getProductId() === chartOnlyValue;
  }

  function setChartOnlyMode(active) {
    elements.appShell.classList.toggle("chart-only-mode", active);
    elements.multiChartSection.hidden = !active;
    elements.metricsGrid.hidden = active;
    elements.visualGrid.hidden = active;
    elements.workspaceGrid.hidden = active;
    if (elements.qualityStudySection) {
      elements.qualityStudySection.hidden = active || !isLocalRuntime();
    }
  }

  function saveSettings() {
    var payload = {
      productId: getProductId(),
      selectedProductId: selectedProductValue(),
      customProductId: elements.customProductId.value,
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

      if (payload.selectedProductId === customProductValue) {
        elements.productId.value = customProductValue;
        elements.customProductId.value = payload.customProductId || payload.productId || "";
      } else if (supportedProducts.indexOf(payload.productId) !== -1) {
        elements.productId.value = payload.productId;
      } else if (payload.productId) {
        elements.productId.value = customProductValue;
        elements.customProductId.value = payload.productId;
      } else {
        elements.productId.value = "BTC-USD";
      }

      updateCustomProductVisibility();
      elements.refreshSeconds.value = normalizeRefreshSeconds(payload.refreshSeconds);
      elements.autoRefresh.checked = Boolean(payload.autoRefresh);
    } catch (_error) {
      localStorage.removeItem(storageKey);
    }
  }

  function getToneClass(signal) {
    if (!signal) {
      return "neutral";
    }

    return signal.tone || "neutral";
  }

  function renderMetricTone(signal) {
    elements.scoreRing.classList.remove("bearish", "bullish", "watch", "neutral");
    elements.scoreRing.classList.add(getToneClass(signal));
    elements.signalLabel.classList.remove("bearish", "bullish", "watch", "neutral");
    elements.signalLabel.classList.add(getToneClass(signal));
  }

  function renderEmptyState() {
    var chartOnly = isChartOnlyMode();
    historyPage = 1;
    lastAnalysis = null;
    lastMultiAnalyses = null;
    updateCustomProductVisibility();
    setChartOnlyMode(chartOnly);
    elements.multiChartGrid.innerHTML = chartOnly
      ? '<div class="empty-state multi-empty-state">' +
        escapeHtml(translateText("Select Fetch live to load all six charts.")) +
        "</div>"
      : "";
    elements.scoreRing.style.setProperty("--score", "0");
    elements.scoreRing.querySelector("strong").textContent = "--";
    elements.signalLabel.textContent = "--";
    elements.priceValue.textContent = "--";
    elements.vwapBadge.textContent = "VWAP --";
    elements.rvolValue.textContent = "--";
    elements.zScoreValue.textContent = "--";
    elements.absorptionScore.textContent = "--";
    elements.lastUpdated.textContent = translateText("Last candle") + " --";
    renderMetricTone(null);
    elements.componentList.innerHTML =
      '<div class="empty-state">' + escapeHtml(translateText("No live scan loaded.")) + "</div>";
    elements.chartPanel.innerHTML =
      '<div class="empty-state">' +
      escapeHtml(translateText("Click Fetch live to load the footprint.")) +
      "</div>";
    elements.lastSignalList.innerHTML =
      '<div class="empty-state">' + escapeHtml(translateText("No live scan loaded.")) + "</div>";
    elements.followThroughPanel.innerHTML =
      '<div class="empty-state">' + escapeHtml(translateText("No live scan loaded.")) + "</div>";
    elements.footprintBody.innerHTML =
      '<tr><td colspan="6" class="empty-state">' +
      escapeHtml(translateText("No candles loaded yet.")) +
      "</td></tr>";
    elements.historyPager.innerHTML = "";
    setLastUpdated(null);
    setStatus(translateText("Ready"));
  }

  function renderSummary(analysis) {
    var latest = analysis.summary.latest;
    var signal = latest.signal;

    elements.scoreRing.style.setProperty("--score", String(Math.max(0, Math.min(100, signal.score))));
    elements.scoreRing.querySelector("strong").textContent = signal.score;
    elements.signalLabel.textContent = translateText(signal.label);
    elements.priceValue.textContent = formatPrice(latest.close);
    elements.vwapBadge.textContent =
      "VWAP " + formatPrice(latest.vwap);
    elements.rvolValue.textContent = latest.rvol.toFixed(2) + "x";
    elements.zScoreValue.textContent = latest.zScore.toFixed(2);
    elements.absorptionScore.textContent = Math.round(latest.absorptionScore);
    elements.lastUpdated.textContent = translateText("Last candle") + " " + formatTime(latest.time);
    renderMetricTone(signal);
  }

  function componentState(label, active, value, tone) {
    return {
      label: label,
      active: Boolean(active),
      value: value,
      tone: tone || (active ? "active" : "quiet")
    };
  }

  function renderComponents(analysis) {
    var latest = analysis.summary.latest;
    var settings = analysis.settings;
    var topWick = latest.upperWickRatio >= settings.wickThreshold;
    var bottomWick = latest.lowerWickRatio >= settings.wickThreshold;
    var components = [
      componentState(
        "RVOL surge",
        latest.rvol >= settings.rvolThreshold,
        latest.rvol.toFixed(2) + "x / " + settings.rvolThreshold.toFixed(2) + "x"
      ),
      componentState(
        "VWAP stretch",
        Math.abs(latest.zScore) >= settings.zThreshold,
        latest.zScore.toFixed(2) + "z / " + settings.zThreshold.toFixed(2) + "z",
        latest.zScore >= settings.zThreshold
          ? "bearish"
          : latest.zScore <= -settings.zThreshold
            ? "bullish"
            : "quiet"
      ),
      componentState(
        "Wick rejection",
        topWick || bottomWick,
        "U " +
          Math.round(latest.upperWickRatio * 100) +
          "% / L " +
          Math.round(latest.lowerWickRatio * 100) +
          "%",
        topWick ? "bearish" : bottomWick ? "bullish" : "quiet"
      ),
      componentState(
        "Sweep reclaim",
        latest.sweepTop || latest.sweepBottom,
        latest.sweepTop
          ? translateText("High swept")
          : latest.sweepBottom
            ? translateText("Low swept")
            : translateText("None"),
        latest.sweepTop ? "bearish" : latest.sweepBottom ? "bullish" : "quiet"
      ),
      componentState(
        "Effort vs result",
        latest.highEffortLowResult,
        translateText("Range") +
          " " +
          latest.rangeRatio.toFixed(2) +
          "x / " +
          translateText("body") +
          " " +
          Math.round(latest.bodyRatio * 100) +
          "%"
      ),
      componentState(
        "Momentum fade",
        latest.fadeTop || latest.fadeBottom,
        engine.formatPercent(latest.previousRoc3) + " -> " + engine.formatPercent(latest.roc3),
        latest.fadeTop ? "bearish" : latest.fadeBottom ? "bullish" : "quiet"
      )
    ];

    elements.componentList.innerHTML = components
      .map(function (component) {
        return (
          '<div class="component-row ' +
          component.tone +
          '">' +
          '<span class="component-dot"></span>' +
          "<strong>" +
          escapeHtml(translateText(component.label)) +
          "</strong>" +
          "<em>" +
          escapeHtml(component.value) +
          "</em>" +
          "</div>"
        );
      })
      .join("");
  }

  function scaleY(value, min, max, top, height) {
    if (!Number.isFinite(value) || max === min) {
      return top + height / 2;
    }

    return top + height - ((value - min) / (max - min)) * height;
  }

  function buildFootprintChart(analysis, options) {
    var chartOptions = options || {};
    var compact = Boolean(chartOptions.compact);
    var points = analysis.footprints.slice(-(chartOptions.historyPoints || chartHistoryPoints));
    var candleDurationMs = (engine.GRANULARITIES[standardTimeframe] || 900) * 1000;
    var chartRenderTime = Date.now();
    var width = chartOptions.width || 1000;
    var height = chartOptions.height || (compact ? 743 : 430);
    var priceTop = compact ? 18 : 24;
    var priceHeight = compact ? 604 : 292;
    var volumeTop = compact ? 676 : 352;
    var volumeHeight = compact ? 48 : 56;
    var left = 22;
    var right = width - 22;

    if (!points.length) {
      return "";
    }

    var prices = points
      .map(function (point) {
        return [point.high, point.low, point.vwap];
      })
      .reduce(function (all, values) {
        return all.concat(values);
      }, [])
      .filter(Number.isFinite);
    var min = Math.min.apply(null, prices);
    var max = Math.max.apply(null, prices);
    var pad = (max - min) * 0.08 || max * 0.002;
    var minPrice = min - pad;
    var maxPrice = max + pad;
    var maxVolume = Math.max.apply(
      null,
      points.map(function (point) {
        return point.volume;
      })
    );
    var step = points.length > 1 ? (width - 44) / (points.length - 1) : 1;
    var pricePath = points
      .map(function (point, index) {
        var x = left + index * step;
        var y = scaleY(point.close, minPrice, maxPrice, priceTop, priceHeight);
        return (index ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2);
      })
      .join(" ");
    var vwapPath = points
      .map(function (point, index) {
        var x = left + index * step;
        var y = scaleY(point.vwap, minPrice, maxPrice, priceTop, priceHeight);
        return (index ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2);
      })
      .join(" ");
    var bars = points
      .map(function (point, index) {
        var x = left + index * step - Math.max(2, step * 0.3) / 2;
        var barHeight = maxVolume ? (point.volume / maxVolume) * volumeHeight : 0;
        var tone = point.signal.tone;
        return (
          '<rect class="volume-bar ' +
          tone +
          '" x="' +
          x.toFixed(2) +
          '" y="' +
          (volumeTop + volumeHeight - barHeight).toFixed(2) +
          '" width="' +
          Math.max(2, step * 0.3).toFixed(2) +
          '" height="' +
          barHeight.toFixed(2) +
          '"></rect>'
        );
      })
      .join("");
    var markers = points
      .map(function (point, index) {
        if (point.signal.bias === "neutral") {
          return "";
        }

        var x = left + index * step;
        var y = scaleY(point.close, minPrice, maxPrice, priceTop, priceHeight);

        return (
          '<circle class="chart-marker ' +
          point.signal.tone +
          '" cx="' +
          x.toFixed(2) +
          '" cy="' +
          y.toFixed(2) +
          '" r="' +
          (4 + Math.min(6, point.signal.score / 18)).toFixed(2) +
          '"><title>' +
          escapeHtml(
            translateText(point.signal.label) +
              " " +
              point.signal.score +
              " " +
              translateText("at") +
              " " +
              formatTime(point.time)
          ) +
          "</title></circle>"
        );
      })
      .join("");
    var strongLabels = points
      .map(function (point, index) {
        var nextPoint = points[index + 1];
        var bias = point.signal.bias;
        var nextPointCompleted =
          nextPoint &&
          Number.isFinite(nextPoint.time) &&
          nextPoint.time + candleDurationMs <= chartRenderTime;
        var confirmed =
          nextPointCompleted &&
          (bias === "top"
            ? nextPoint.close < point.low
            : bias === "bottom"
              ? nextPoint.close > point.high
              : false);
        var x;
        var y;
        var radius;
        var labelX;
        var labelY;
        var placeAbove;

        if (!confirmed) {
          return "";
        }

        x = left + index * step;
        y = scaleY(point.close, minPrice, maxPrice, priceTop, priceHeight);
        radius = 4 + Math.min(6, point.signal.score / 18);
        labelX = Math.max(left + 23, Math.min(right - 23, x));
        placeAbove = bias === "top";
        labelY = placeAbove ? y - radius - 20 : y + radius + 5;

        if (labelY < priceTop + 2) {
          labelY = y + radius + 5;
        } else if (labelY + 16 > priceTop + priceHeight - 2) {
          labelY = y - radius - 20;
        }

        return (
          '<g class="chart-strong-label ' +
          point.signal.tone +
          '" aria-label="Strong one-candle confirmation">' +
          '<rect x="' +
          (labelX - 22).toFixed(2) +
          '" y="' +
          labelY.toFixed(2) +
          '" width="44" height="16" rx="3"></rect>' +
          '<text x="' +
          labelX.toFixed(2) +
          '" y="' +
          (labelY + 11.5).toFixed(2) +
          '">Strong</text>' +
          '<title>' +
          escapeHtml(
            bias === "top"
              ? "Strong: next completed candle closed below the signal low"
              : "Strong: next completed candle closed above the signal high"
          ) +
          "</title></g>"
        );
      })
      .join("");
    var timeTicks = points
      .map(function (point, index) {
        var date = new Date(point.time);
        var x = left + index * step;

        if (
          compact ||
          date.getMinutes() !== 0 ||
          date.getHours() % 4 !== 0 ||
          x < 54 ||
          x > width - 110
        ) {
          return "";
        }

        return (
          '<line class="chart-time-tick" x1="' +
          x.toFixed(2) +
          '" y1="' +
          (volumeTop + volumeHeight + 5) +
          '" x2="' +
          x.toFixed(2) +
          '" y2="' +
          (height - 26) +
          '"></line><text class="chart-time-label" x="' +
          x.toFixed(2) +
          '" y="' +
          (height - 12) +
          '">' +
          escapeHtml(formatAxisTime(point.time)) +
          "</text>"
        );
      })
      .join("");
    var latestTimeLabel = compact
      ? ""
      : '<text class="chart-label right" x="' +
        (width - 22) +
        '" y="' +
        (height - 12) +
        '">' +
        escapeHtml(formatTime(points[points.length - 1].time)) +
        "</text>";

    return (
      '<svg viewBox="0 0 ' +
      width +
      " " +
      height +
      '" role="img" aria-label="Price, VWAP, volume, and exhaustion markers">' +
      '<line class="chart-grid" x1="18" y1="' +
      priceTop +
      '" x2="' +
      (right + 4) +
      '" y2="' +
      priceTop +
      '"></line>' +
      '<line class="chart-grid" x1="18" y1="' +
      (priceTop + priceHeight / 2) +
      '" x2="' +
      (right + 4) +
      '" y2="' +
      (priceTop + priceHeight / 2) +
      '"></line>' +
      '<line class="chart-grid" x1="18" y1="' +
      (priceTop + priceHeight) +
      '" x2="' +
      (right + 4) +
      '" y2="' +
      (priceTop + priceHeight) +
      '"></line>' +
      bars +
      '<path class="vwap-path" d="' +
      vwapPath +
      '"></path>' +
      '<path class="price-path" d="' +
      pricePath +
      '"></path>' +
      markers +
      strongLabels +
      timeTicks +
      '<text class="chart-label" x="22" y="18">' +
      formatPrice(maxPrice) +
      '</text><text class="chart-label" x="22" y="' +
      (priceTop + priceHeight + 20) +
      '">' +
      formatPrice(minPrice) +
      "</text>" +
      latestTimeLabel +
      "</svg>"
    );
  }

  function renderChart(analysis) {
    elements.chartPanel.innerHTML = buildFootprintChart(analysis);
  }

  function productLabel(productId) {
    return String(productId || "").replace("-USD", "");
  }

  function renderMultiCharts(results) {
    lastAnalysis = null;
    lastMultiAnalyses = results;
    setChartOnlyMode(true);

    elements.multiChartGrid.innerHTML = results
      .map(function (result) {
        if (result.error || !result.analysis) {
          var errorMessage = result.error ? friendlyDataError(result.error) : friendlyDataError();
          return (
            '<article class="multi-chart-card error">' +
            '<div class="multi-chart-header"><div><strong>' +
            escapeHtml(productLabel(result.productId)) +
            "</strong><span>--</span></div>" +
            '<span class="multi-signal-badge neutral">--</span></div>' +
            '<div class="empty-state">' +
            escapeHtml(errorMessage) +
            "</div></article>"
          );
        }

        var latest = result.analysis.summary.latest;
        var signal = latest.signal;
        var tone = getToneClass(signal);

        return (
          '<article class="multi-chart-card ' +
          tone +
          '">' +
          '<div class="multi-chart-header"><div><strong>' +
          escapeHtml(productLabel(result.productId)) +
          "</strong><span>" +
          formatPrice(latest.close) +
          "</span></div>" +
          '<span class="multi-signal-badge ' +
          tone +
          '">' +
          escapeHtml(translateText(signal.label)) +
          " " +
          signal.score +
          "</span></div>" +
          '<div class="multi-chart-meta">' +
          escapeHtml(translateText("Last candle") + " " + formatTime(latest.time)) +
          "</div>" +
          '<div class="multi-chart-canvas">' +
          buildFootprintChart(result.analysis, { compact: true }) +
          "</div></article>"
        );
      })
      .join("");
  }

  function renderLastSignals(analysis) {
    var signals = analysis.summary.alerts.slice(0, 10);

    if (!signals.length) {
      elements.lastSignalList.innerHTML =
        '<div class="empty-state">' +
        escapeHtml(translateText("No exhaustion signals yet.")) +
        "</div>";
      return;
    }

    elements.lastSignalList.innerHTML = signals
      .map(function (signal) {
        return (
          '<article class="last-signal-card ' +
          signal.signal.tone +
          '">' +
          '<div class="last-signal-title"><strong>' +
          escapeHtml(translateText(signal.signal.label)) +
          "</strong><span>" +
          signal.signal.score +
          "</span></div>" +
          '<div class="last-signal-meta">' +
          escapeHtml(formatTime(signal.time)) +
          " | $" +
          engine.formatNumber(signal.close, 2) +
          ' | <span class="' +
          (signal.movePercent >= 0 ? "value-positive" : "value-negative") +
          '">' +
          engine.formatPercent(signal.movePercent) +
          "</span></div>" +
          '<div class="last-signal-stats">RVOL ' +
          signal.rvol.toFixed(2) +
          "x | Z " +
          signal.zScore.toFixed(2) +
          "</div>" +
          '<div class="last-signal-range">' +
          escapeHtml(translateText("low")) +
          " $" +
          engine.formatNumber(signal.low, 2) +
          " | " +
          escapeHtml(translateText("high")) +
          " $" +
          engine.formatNumber(signal.high, 2) +
          "</div></article>"
        );
      })
      .join("");
  }

  function getFollowThroughLabel(horizon) {
    var match = followThroughHorizons.find(function (item) {
      return item.candles === horizon;
    });

    return translateText(match ? match.labelKey : "avg8Hours");
  }

  function summarizeFollowThrough(records, bias) {
    var summary = {
      bias: bias,
      count: records.length,
      averages: {},
      rates: {},
      samples: {}
    };

    followThroughHorizons.forEach(function (item) {
      var horizon = item.candles;
      var values = records
        .map(function (record) {
          return record.moves[horizon];
        })
        .filter(Number.isFinite);
      var directionalValues = values.map(function (value) {
        return bias === "top" ? -value : value;
      });
      var directional = directionalValues.filter(function (value) {
        return value > 0;
      }).length;

      summary.averages[horizon] = values.length
        ? directionalValues.reduce(function (total, value) {
            return total + value;
          }, 0) / values.length
        : null;
      summary.rates[horizon] = values.length ? (directional / values.length) * 100 : null;
      summary.samples[horizon] = values.length;
    });

    return summary;
  }

  function getFollowThroughStats(analysis) {
    var footprints = (analysis.footprints || []).slice(-chartHistoryPoints);
    var groups = {
      top: [],
      bottom: []
    };

    footprints.forEach(function (footprint, index) {
      var bias = footprint.signal ? footprint.signal.bias : "neutral";
      var future;
      var record;

      if (
        (bias !== "top" && bias !== "bottom") ||
        index + followThroughHorizons[0].candles >= footprints.length
      ) {
        return;
      }

      record = {
        moves: {}
      };

      followThroughHorizons.forEach(function (item) {
        var horizon = item.candles;
        future = footprints[index + horizon];
        record.moves[horizon] = future ? engine.percentChange(footprint.close, future.close) : null;
      });

      groups[bias].push(record);
    });

    return {
      top: summarizeFollowThrough(groups.top.slice(-20), "top"),
      bottom: summarizeFollowThrough(groups.bottom.slice(-20), "bottom")
    };
  }

  function renderFollowThroughCard(summary) {
    var titleKey = summary.bias === "top" ? "topExhaustionFollow" : "bottomExhaustionFollow";
    var tone = summary.bias === "top" ? "bearish" : "bullish";
    var rows = followThroughHorizons
      .map(function (item) {
        var horizon = item.candles;
        var value = summary.averages[horizon];
        var hitRate = Number.isFinite(summary.rates[horizon])
          ? Math.round(summary.rates[horizon]) + "% " + translateText("hitRate")
          : "--";
        var valueClass = !Number.isFinite(value)
          ? ""
          : value >= 0
            ? "value-positive"
            : "value-negative";

        return (
          '<div class="follow-through-row"><span>' +
          escapeHtml(getFollowThroughLabel(horizon)) +
          '<em>' +
          summary.samples[horizon] +
          " " +
          escapeHtml(translateText("sampleSize")) +
          '</em></span><div class="follow-through-values"><strong class="' +
          valueClass +
          '">' +
          engine.formatPercent(value) +
          "</strong><small>" +
          escapeHtml(hitRate) +
          "</small></div></div>"
        );
      })
      .join("");
    var finalHorizon = followThroughHorizons[followThroughHorizons.length - 1].candles;
    var rate = Number.isFinite(summary.rates[finalHorizon])
      ? Math.round(summary.rates[finalHorizon]) + "%"
      : "--";

    return (
      '<article class="follow-through-card ' +
      tone +
      '">' +
      '<div class="follow-through-title"><strong>' +
      escapeHtml(translateText(titleKey)) +
      "</strong><span>" +
      escapeHtml(translateText("sampleSize")) +
      " " +
      summary.count +
      "</span></div>" +
      rows +
      '<div class="follow-through-rate"><span>' +
      escapeHtml(translateText("followThroughRate")) +
      "</span><strong>" +
      rate +
      "</strong></div></article>"
    );
  }

  function renderFollowThrough(analysis) {
    var stats = getFollowThroughStats(analysis);
    var summaries = [stats.top, stats.bottom].filter(function (summary) {
      return summary.count > 0;
    });

    if (!summaries.length) {
      elements.followThroughPanel.innerHTML =
        '<div class="empty-state">' +
        escapeHtml(translateText("noFollowThroughStats")) +
        "</div>";
      return;
    }

    elements.followThroughPanel.innerHTML =
      '<div class="follow-through-grid">' +
      summaries.map(renderFollowThroughCard).join("") +
      "</div>";
  }

  function renderHistoryPager(availablePages) {
    var pages = Math.max(1, Math.min(historyPageCount, availablePages || 1));
    var buttons = [];
    var page;

    for (page = 1; page <= historyPageCount; page += 1) {
      buttons.push(
        '<button type="button" class="history-page-button' +
          (page === historyPage ? " active" : "") +
          '" data-history-page="' +
          page +
          '"' +
          (page === historyPage ? ' aria-current="page"' : "") +
          (page > pages ? " disabled" : "") +
          ">" +
          page +
          "</button>"
      );
    }

    elements.historyPager.innerHTML = buttons.join("");
  }

  function renderFootprints(analysis) {
    var recent48h = analysis.footprints.slice(-chartHistoryPoints);
    var availablePages = Math.max(1, Math.ceil(recent48h.length / historyPageSize));
    var boundedPage = Math.max(1, Math.min(historyPage, historyPageCount, availablePages));
    var endIndex = recent48h.length - (boundedPage - 1) * historyPageSize;
    var startIndex = Math.max(0, endIndex - historyPageSize);
    var pageFootprints = recent48h.slice(startIndex, endIndex);

    historyPage = boundedPage;
    renderHistoryPager(availablePages);

    elements.footprintBody.innerHTML = pageFootprints
      .reverse()
      .map(function (footprint) {
        return (
          '<tr class="' +
          (footprint.signal.bias === "neutral" ? "" : "signal-history-row " + footprint.signal.tone) +
          '">' +
          "<td>" +
          escapeHtml(formatTime(footprint.time)) +
          "</td>" +
          "<td>$" +
          engine.formatNumber(footprint.close, 2) +
          "</td>" +
          '<td class="' +
          (footprint.movePercent >= 0 ? "value-positive" : "value-negative") +
          '">' +
          engine.formatPercent(footprint.movePercent) +
          "</td>" +
          "<td>$" +
          engine.formatNumber(footprint.low, 2) +
          "</td>" +
          "<td>$" +
          engine.formatNumber(footprint.high, 2) +
          "</td>" +
          '<td><span class="signal-pill ' +
          footprint.signal.tone +
          '">' +
          escapeHtml(translateText(footprint.signal.label)) +
          "</span></td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function qualityPercent(value, signed) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    return (signed && value > 0 ? "+" : "") + value.toFixed(1) + "%";
  }

  function qualityVariantDescription(id) {
    var descriptions = {
      baseline: "Every current Top and Bottom footprint, frozen when its signal candle closes.",
      "rejection-at-close": "Uses only rejection evidence visible on the completed signal candle.",
      "context-at-close": "Uses only cluster position, score, volume, and momentum context available at signal close.",
      "same-candle-consensus": "Combines same-candle rejection and context without waiting for another bar."
    };

    return descriptions[id] || "Signal-quality research variant.";
  }

  function qualityVariantRank(variant) {
    if (!variant || variant.evaluated < 8 || !Number.isFinite(variant.hitRate)) {
      return -Infinity;
    }

    return (
      variant.hitRate * 0.45 +
      (variant.clusterCaptureRate || 0) * 0.25 +
      (variant.medianNet || 0) * 12 +
      Math.min(variant.retentionPercent || 0, 65) * 0.08
    );
  }

  function renderSignalQualityStudy(analysis, sourceLabel) {
    var quality;
    var baseline;
    var candidates;
    var bestProfile;
    var displayedProfiles;
    var rankedFeatures;
    var strongestFeature;
    var topCount;
    var bottomCount;

    if (!isLocalRuntime() || !elements.qualityStudySection || !engine.evaluateSignalQuality) {
      return;
    }

    quality = engine.evaluateSignalQuality(analysis);
    lastQualityStudy = quality;
    baseline = quality.tierProfiles[0];
    candidates = quality.candidates;
    topCount = candidates.filter(function (candidate) {
      return candidate.bias === "top";
    }).length;
    bottomCount = candidates.length - topCount;
    displayedProfiles = quality.tierProfiles
      .slice(1)
      .filter(function (profile) {
        return profile.robust && Number.isFinite(profile.rankScore);
      })
      .sort(function (left, right) {
        return right.rankScore - left.rankScore;
      })
      .filter(function (profile, index, profiles) {
        var signature = [
          profile.signals,
          profile.watchSignals,
          profile.hiddenSignals,
          Number.isFinite(profile.oneBarConfirmationRate) ? profile.oneBarConfirmationRate.toFixed(3) : "--",
          Number.isFinite(profile.twoBarConfirmationRate) ? profile.twoBarConfirmationRate.toFixed(3) : "--",
          Number.isFinite(profile.shiftRate) ? profile.shiftRate.toFixed(3) : "--",
          Number.isFinite(profile.adverseFirstRate) ? profile.adverseFirstRate.toFixed(3) : "--"
        ].join("|");

        return profiles.findIndex(function (other) {
          return [
            other.signals,
            other.watchSignals,
            other.hiddenSignals,
            Number.isFinite(other.oneBarConfirmationRate) ? other.oneBarConfirmationRate.toFixed(3) : "--",
            Number.isFinite(other.twoBarConfirmationRate) ? other.twoBarConfirmationRate.toFixed(3) : "--",
            Number.isFinite(other.shiftRate) ? other.shiftRate.toFixed(3) : "--",
            Number.isFinite(other.adverseFirstRate) ? other.adverseFirstRate.toFixed(3) : "--"
          ].join("|") === signature;
        }) === index;
      })
      .slice(0, 9);
    if (!displayedProfiles.length) {
      displayedProfiles = quality.tierProfiles
        .slice(1)
        .filter(function (profile) {
          return Number.isFinite(profile.rankScore);
        })
        .sort(function (left, right) {
          return right.rankScore - left.rankScore;
        })
        .slice(0, 9);
    }
    bestProfile = displayedProfiles[0] || null;
    rankedFeatures = quality.features.slice().sort(function (left, right) {
      var leftRate = left.oneBarEvaluated >= 12 && Number.isFinite(left.oneBarConfirmationRate)
        ? left.oneBarConfirmationRate
        : -Infinity;
      var rightRate = right.oneBarEvaluated >= 12 && Number.isFinite(right.oneBarConfirmationRate)
        ? right.oneBarConfirmationRate
        : -Infinity;
      return rightRate - leftRate;
    });
    strongestFeature = rankedFeatures[0] && rankedFeatures[0].oneBarEvaluated >= 12
      ? rankedFeatures[0]
      : null;

    elements.qualityStudyStatus.textContent =
      (sourceLabel || "Loaded sample") +
      " | " +
      analysis.footprints.length.toLocaleString("en-US") +
      " completed 15-minute candles | Frozen at signal close | Later bars evaluate only | Production markers unchanged";

    elements.qualityStudySummary.innerHTML =
      '<article><span>Candidate footprints</span><strong>' +
      candidates.length +
      "</strong><small>" +
      topCount +
      " top / " +
      bottomCount +
      " bottom</small></article>" +
      '<article><span>Signal clusters</span><strong>' +
      quality.clusters.length +
      "</strong><small>3-hour same-side grouping</small></article>" +
      '<article><span>Recommended frozen mix</span><strong>' +
      (bestProfile
        ? '<b class="tier-strong">' + bestProfile.signals + " strong</b> / " +
          '<b class="tier-watch">' + bestProfile.watchSignals + " watch</b> / " +
          '<b class="tier-hidden">' + bestProfile.hiddenSignals + " hidden</b>"
        : "Need more samples") +
      "</strong><small>Classification is frozen at signal close; later candles only grade it</small></article>" +
      '<article><span>Strongest live-time characteristic</span><strong>' +
      escapeHtml(strongestFeature ? strongestFeature.label : "Need more samples") +
      "</strong><small>" +
      (strongestFeature
        ? qualityPercent(
            strongestFeature.oneBarConfirmationRate - baseline.oneBarConfirmationRate,
            true
          ) + " one-bar confirmation difference"
        : "Minimum 12 evaluated signals") +
      "</small></article>";

    elements.qualityVariantGrid.innerHTML = [baseline]
      .concat(displayedProfiles)
      .map(function (profile) {
        var lift = Number.isFinite(profile.oneBarConfirmationRate) &&
          Number.isFinite(baseline.oneBarConfirmationRate)
          ? profile.oneBarConfirmationRate - baseline.oneBarConfirmationRate
          : null;
        var isBest = bestProfile && profile.id === bestProfile.id;

        return (
          '<article class="quality-variant-card' +
          (profile.id === "tier-baseline" ? " baseline" : "") +
          (isBest ? " best" : "") +
          '"><div class="quality-card-title"><span>' +
          (profile.id === "tier-baseline" ? "Current markers" : isBest ? "Best frozen policy" : "Robust frozen policy") +
          "</span><strong>" +
          escapeHtml(profile.label) +
          "</strong></div>" +
          '<div class="quality-tier-strip"><span class="tier-strong">Strong ' +
          profile.signals +
          " (" +
          profile.topSignals +
          " red / " +
          profile.bottomSignals +
          ' green)</span><span class="tier-watch">Watch ' +
          profile.watchSignals +
          '</span><span class="tier-hidden">Hidden ' +
          profile.hiddenSignals +
          "</span></div>" +
          '<div class="quality-card-metrics"><div><span>Strong / evaluated</span><strong>' +
          profile.signals +
          " / " +
          profile.evaluated +
          "</strong></div><div><span>Frozen decision</span><strong>Signal close</strong>" +
          "</div><div><span>One-bar confirmation</span><strong>" +
          profile.oneBarConfirmations +
          " / " +
          profile.oneBarEvaluated +
          " (" +
          qualityPercent(profile.oneBarConfirmationRate) +
          ")</strong></div><div><span>Two-bar confirmation</span><strong>" +
          profile.twoBarConfirmations +
          " / " +
          profile.twoBarEvaluated +
          " (" +
          qualityPercent(profile.twoBarConfirmationRate) +
          ")</strong></div><div><span>One-bar vs current</span><strong class=\"" +
          (Number.isFinite(lift) && lift >= 0 ? "value-positive" : "value-negative") +
          "\">" +
          qualityPercent(lift, true) +
          "</strong></div><div><span>Shift before adverse</span><strong>" +
          qualityPercent(profile.shiftRate) +
          "</strong></div><div><span>Top / bottom 1-bar</span><strong>" +
          qualityPercent(profile.topOneBarConfirmationRate) +
          " / " +
          qualityPercent(profile.bottomOneBarConfirmationRate) +
          "</strong></div><div><span>Side gap</span><strong>" +
          qualityPercent(profile.confirmationSideGap) +
          "</strong></div><div><span>Visible retention</span><strong>" +
          qualityPercent(profile.visibleRetentionPercent) +
          "</strong></div><div><span>Cluster leaders captured</span><strong>" +
          qualityPercent(profile.clusterCaptureRate) +
          "</strong></div></div><p>" +
          (profile.id === "tier-baseline"
            ? "Every current directional footprint is frozen at its signal-candle close; this is the comparison anchor."
            : "Strong, watch, and hidden status uses only the signal candle and prior history. Later candles measure confirmation and shift quality, but cannot recolor, move, or remove the marker.") +
          "</p></article>"
        );
      })
      .join("");

    elements.qualityFeatureBody.innerHTML = rankedFeatures
      .map(function (feature) {
        var oneBarLift = Number.isFinite(feature.oneBarConfirmationRate) &&
          Number.isFinite(baseline.oneBarConfirmationRate)
          ? feature.oneBarConfirmationRate - baseline.oneBarConfirmationRate
          : null;
        var twoBarLift = Number.isFinite(feature.twoBarConfirmationRate) &&
          Number.isFinite(baseline.twoBarConfirmationRate)
          ? feature.twoBarConfirmationRate - baseline.twoBarConfirmationRate
          : null;

        return (
          "<tr><td><strong>" +
          escapeHtml(feature.label) +
          "</strong></td><td>" +
          feature.signals +
          '</td><td><span class="' +
          (Number.isFinite(oneBarLift) && oneBarLift >= 0 ? "value-positive" : "value-negative") +
          '">' +
          qualityPercent(feature.oneBarConfirmationRate) +
          " (" +
          qualityPercent(oneBarLift, true) +
          ")</span></td><td>" +
          '<span class="' +
          (Number.isFinite(twoBarLift) && twoBarLift >= 0 ? "value-positive" : "value-negative") +
          '">' +
          qualityPercent(feature.twoBarConfirmationRate) +
          " (" +
          qualityPercent(twoBarLift, true) +
          ")</span>" +
          "</td><td>" +
          qualityPercent(feature.shiftRate) +
          "</td><td>" +
          qualityPercent(feature.clusterCaptureRate) +
          "</td></tr>"
        );
      })
      .join("");
  }

  function renderAnalysis(analysis, statusMessage) {
    lastAnalysis = analysis;
    try {
      var contextLatest = analysis.summary.latest;
      localStorage.setItem("market-tools-context-exhaustion-v1", JSON.stringify({ updatedAt: Date.now(), label: contextLatest.signal.label, score: contextLatest.signal.score, rvol: contextLatest.rvol, price: contextLatest.close }));
    } catch (_) { /* Context sharing is optional. */ }
    lastMultiAnalyses = null;
    setChartOnlyMode(false);
    renderSummary(analysis);
    renderComponents(analysis);
    renderChart(analysis);
    renderLastSignals(analysis);
    renderFollowThrough(analysis);
    renderFootprints(analysis);
    renderSignalQualityStudy(analysis, "Current Coinbase sample");
    setStatus(
      statusMessage ||
        translateText("Analyzed") + " " + analysis.footprints.length + " " + translateText("candles")
    );
  }

  function candleUrl(productId) {
    var granularity = engine.GRANULARITIES[standardTimeframe] || 900;

    return (
      "/api/cb/products/" +
      encodeURIComponent(productId) +
      "/candles?granularity=" +
      encodeURIComponent(granularity)
    );
  }

  function rangedCandleUrl(productId, startSeconds, endSeconds) {
    var granularity = engine.GRANULARITIES[standardTimeframe] || 900;

    return (
      "/api/cb/products/" +
      encodeURIComponent(productId) +
      "/candles?granularity=" +
      encodeURIComponent(granularity) +
      "&start=" +
      encodeURIComponent(new Date(startSeconds * 1000).toISOString()) +
      "&end=" +
      encodeURIComponent(new Date(endSeconds * 1000).toISOString())
    );
  }

  function wait(milliseconds) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, milliseconds);
    });
  }

  function fetchHistoricalStudyCandles(productId, range, onProgress) {
    var granularity = engine.GRANULARITIES[standardTimeframe] || 900;
    var endSeconds = Math.floor(Date.now() / 1000 / granularity) * granularity;
    var startSeconds = Math.max(0, Number(range && range.startSeconds) || endSeconds - 90 * 24 * 60 * 60);
    var chunkSeconds = granularity * 299;
    var chunks = [];
    var candleMap = {};
    var cursor = startSeconds;

    while (cursor < endSeconds) {
      chunks.push({
        start: cursor,
        end: Math.min(endSeconds, cursor + chunkSeconds)
      });
      cursor += chunkSeconds;
    }

    function fetchChunk(index) {
      if (index >= chunks.length) {
        return Promise.resolve(
          Object.keys(candleMap)
            .map(function (key) {
              return candleMap[key];
            })
            .filter(function (candle) {
              return candle.time / 1000 < endSeconds;
            })
            .sort(function (left, right) {
              return left.time - right.time;
            })
        );
      }

      if (onProgress) {
        onProgress(index + 1, chunks.length);
      }

      return fetch(rangedCandleUrl(productId, chunks[index].start, chunks[index].end))
        .then(function (response) {
          if (!response.ok) {
            throw new Error(productId + " historical candles unavailable (" + response.status + ")");
          }
          return response.json();
        })
        .then(function (payload) {
          engine.parseCoinbaseCandles(payload).forEach(function (candle) {
            candleMap[String(candle.time)] = candle;
          });
          return wait(140);
        })
        .then(function () {
          return fetchChunk(index + 1);
        });
    }

    return fetchChunk(0);
  }

  function runSignalQualityStudy() {
    var productId = getProductId();
    var selection = elements.qualityStudyDays ? elements.qualityStudyDays.value : "since-2025-10-01";
    var endSeconds = Math.floor(Date.now() / 1000);
    var days = Number(selection);
    var range = selection === "since-2025-10-01"
      ? {
          startSeconds: Math.floor(Date.parse("2025-10-01T00:00:00Z") / 1000),
          label: "Since Oct 1, 2025"
        }
      : {
          startSeconds: endSeconds - Math.max(30, Math.min(365, Number.isFinite(days) ? days : 90)) * 24 * 60 * 60,
          label: (Number.isFinite(days) ? days : 90) + "-day"
        };

    if (!isLocalRuntime() || !elements.runQualityStudy || productId === chartOnlyValue || !productId) {
      return Promise.resolve();
    }

    elements.runQualityStudy.disabled = true;
    elements.qualityStudyStatus.textContent = "Preparing " + range.label + " study...";

    return fetchHistoricalStudyCandles(productId, range, function (current, total) {
      elements.qualityStudyStatus.textContent =
        "Fetching historical candle batch " + current + " / " + total + "...";
    })
      .then(function (candles) {
        var analysis = engine.analyzeCandles(candles, getSettings(productId));
        renderSignalQualityStudy(analysis, range.label + " " + productId + " study");
      })
      .catch(function (error) {
        elements.qualityStudyStatus.textContent = friendlyDataError(error);
      })
      .finally(function () {
        elements.runQualityStudy.disabled = false;
      });
  }

  function fetchProductAnalysis(productId) {
    return fetch(candleUrl(productId))
      .then(function (response) {
        if (!response.ok) {
          throw new Error(productId + " is not available from Coinbase candles (" + response.status + ")");
        }

        return response.json();
      })
      .then(function (payload) {
        return {
          productId: productId,
          analysis: engine.analyzeCandles(engine.parseCoinbaseCandles(payload), getSettings(productId))
        };
      });
  }

  function fetchMultiLive() {
    saveSettings();
    setChartOnlyMode(true);
    setStatus(translateText("Fetching six coin charts") + "...", "loading");
    elements.fetchLiveButton.disabled = true;

    return Promise.all(
      chartOnlyProducts.map(function (productId) {
        return fetchProductAnalysis(productId).catch(function (error) {
          return {
            productId: productId,
            error: error
          };
        });
      })
    )
      .then(function (results) {
        if (!isChartOnlyMode()) return;
        renderMultiCharts(results);
        setLastUpdated(new Date());
        setStatus(translateText("Live") + " " + translateText("six coin charts loaded"));
        scheduleAutoRefresh();
      })
      .finally(function () {
        elements.fetchLiveButton.disabled = false;
        if (!isChartOnlyMode() && getProductId()) fetchLive();
      });
  }

  function fetchLive() {
    if (elements.fetchLiveButton.disabled) return;
    var productId = getProductId();

    if (productId === chartOnlyValue) {
      return fetchMultiLive();
    }

    if (!productId) {
      setStatus(translateText("Enter a Coinbase product to load."));
      return Promise.resolve();
    }

    saveSettings();
    setStatus(translateText("Fetching") + " " + productId + "...", "loading");
    elements.fetchLiveButton.disabled = true;

    return fetchProductAnalysis(productId)
      .then(function (result) {
        if (getProductId() !== productId) return;
        renderAnalysis(
          result.analysis,
          translateText("Live") + " " + productId + " " + translateText("footprint loaded")
        );
        setLastUpdated(new Date());
        scheduleAutoRefresh();
      })
      .catch(function (error) {
        if (getProductId() !== productId) return;
        var friendly = friendlyDataError(error);
        setStatus(friendly);
        elements.chartPanel.innerHTML = '<div class="empty-state">' + escapeHtml(friendly) + "</div>";
      })
      .finally(function () {
        elements.fetchLiveButton.disabled = false;
        if (getProductId() && getProductId() !== productId) fetchLive();
      });
  }

  function scheduleAutoRefresh() {
    if (autoRefreshTimer) {
      window.clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }

    saveSettings();

    if (!elements.autoRefresh.checked || (isChartOnlyMode() ? !lastMultiAnalyses : !lastAnalysis)) {
      return;
    }

    autoRefreshTimer = window.setInterval(function () {
      fetchLive();
    }, Math.max(60, numberValue(elements.refreshSeconds, 60)) * 1000);
  }

  elements.fetchLiveButton.addEventListener("click", fetchLive);
  if (elements.runQualityStudy) {
    elements.runQualityStudy.addEventListener("click", runSignalQualityStudy);
  }
  elements.autoRefresh.addEventListener("change", scheduleAutoRefresh);
  elements.languageSelect.addEventListener("change", function () {
    applyLanguage(elements.languageSelect.value);
  });
  elements.historyPager.addEventListener("click", function (event) {
    var button = event.target.closest("button[data-history-page]");
    var page = button ? Number(button.getAttribute("data-history-page")) : null;

    if (!button || button.disabled || !Number.isFinite(page)) {
      return;
    }

    historyPage = page;
    if (lastAnalysis) {
      renderFootprints(lastAnalysis);
    }
  });
  elements.productId.addEventListener("change", function () {
    updateCustomProductVisibility();
    renderEmptyState();
    scheduleAutoRefresh();
    if (getProductId()) fetchLive();
  });
  elements.customProductId.addEventListener("change", function () {
    saveSettings();
    renderEmptyState();
    scheduleAutoRefresh();
    if (getProductId()) fetchLive();
  });
  elements.customProductId.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      fetchLive();
    }
  });
  elements.refreshSeconds.addEventListener("change", function () {
    saveSettings();
    scheduleAutoRefresh();
  });

  loadSettings();
  applyLanguage(localStorage.getItem(languageStorageKey) || "en");
  scheduleAutoRefresh();
  document.addEventListener("DOMContentLoaded", fetchLive, { once: true });
})();
