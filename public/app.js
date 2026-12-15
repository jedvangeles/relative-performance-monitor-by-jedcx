(function () {
  "use strict";

  var engine = window.RelativePerformance;
  var lastAnalysis = null;
  var autoRefreshTimer = null;
  var storageKey = "relative-performance-alert-tool-snapshot";
  var historyStorageKey = "relative-performance-alert-tool-history";
  var languageStorageKey = "relative-performance-alert-tool-language";
  var telegramSettingsKey = "relative-performance-alert-tool-telegram-settings";
  var telegramSentKey = "relative-performance-alert-tool-telegram-sent-alerts";
  var telegramCooldownKey = "relative-performance-alert-tool-telegram-cooldowns";
  var telegramPendingKey = "relative-performance-alert-tool-telegram-pending";
  var lastHistory = [];
  var maxHistoryPoints = 36;
  var lastCoverageSummary = null;
  var productCache = {};
  var isFetchingLive = false;
  var activeScan = null;
  var previewKey = "relative-default-preview-v1";
  var currentPresetLabel = "Manual";
  var marketProviders = {
    coinbase: ["/api/cb"]
  };
  var coinGeckoBaseUrl = "/api/gecko";
  var stablecoinSymbols = [
    "USDT", "USDS", "USDC", "USDF", "BUSD", "GHO", "USD0", "USDA", "USDT0", "USDD", "USDSC", "USDX", "USDH",
    "DAI",
    "USD1",
    "USDE",
    "PYUSD",
    "USDG",
    "RLUSD",
    "USDD",
    "TUSD",
    "EURC",
    "FDUSD",
    "STABLE",
    "FRAX",
    "LUSD",
    "GUSD",
    "USDP"
  ];
  var wrappedCoinSymbols = [
    "WBTC",
    "WETH",
    "WBNB",
    "WSOL",
    "WAVAX",
    "WSTETH",
    "STETH",
    "CBETH",
    "RETH",
    "LBTC",
    "TBTC"
  ];

  var cmcTop100Symbols = [
    "BTC",
    "ETH",
    "USDT",
    "XRP",
    "BNB",
    "USDC",
    "SOL",
    "TRX",
    "DOGE",
    "HYPE",
    "LEO",
    "ADA",
    "BCH",
    "XMR",
    "LINK",
    "ZEC",
    "CC",
    "DAI",
    "XLM",
    "USD1",
    "LTC",
    "USDE",
    "AVAX",
    "M",
    "HBAR",
    "SUI",
    "SHIB",
    "TON",
    "PYUSD",
    "TAO",
    "CRO",
    "XAUT",
    "USDG",
    "PAXG",
    "MNT",
    "UNI",
    "DOT",
    "SKY",
    "PI",
    "OKB",
    "WLFI",
    "ASTER",
    "NEAR",
    "PEPE",
    "RLUSD",
    "USDD",
    "AAVE",
    "BGB",
    "ONDO",
    "ETC",
    "ICP",
    "KCS",
    "U",
    "ALGO",
    "POL",
    "ATOM",
    "RENDER",
    "KAS",
    "MORPHO",
    "ENA",
    "DEXE",
    "QNT",
    "GT",
    "APT",
    "WLD",
    "STABLE",
    "ARB",
    "JST",
    "FIL",
    "FLR",
    "VET",
    "PENGU",
    "PUMP",
    "JUP",
    "NEXO",
    "XDC",
    "BONK",
    "TRUMP",
    "NIGHT",
    "H",
    "SIREN",
    "B",
    "TUSD",
    "VIRTUAL",
    "CAKE",
    "DASH",
    "FET",
    "LUNC",
    "ZRO",
    "EDGE",
    "EURC",
    "VVV",
    "AERO",
    "CHZ",
    "STX",
    "SEI",
    "FDUSD",
    "\u5e01\u5b89\u4eba\u751f",
    "XTZ",
    "INJ"
  ];
  var cmcTop100Csv = ["symbol"].concat(cmcTop100Symbols).join("\n");

  var elements = {
    alertCount: document.getElementById("alertCount"),
    alertList: document.getElementById("alertList"),
    analyzeButton: document.getElementById("analyzeButton"),
    autoRefresh: document.getElementById("autoRefresh"),
    baseSymbol: document.getElementById("baseSymbol"),
    bearishCount: document.getElementById("bearishCount"),
    bullishCount: document.getElementById("bullishCount"),
    clearHistoryButton: document.getElementById("clearHistoryButton"),
    clearButton: document.getElementById("clearButton"),
    coverageCoinbase: document.getElementById("coverageCoinbase"),
    coverageCoingecko: document.getElementById("coverageCoingecko"),
    coverageFiltered: document.getElementById("coverageFiltered"),
    coverageFilteredList: document.getElementById("coverageFilteredList"),
    coverageLoaded: document.getElementById("coverageLoaded"),
    coverageSkipped: document.getElementById("coverageSkipped"),
    coverageSkippedList: document.getElementById("coverageSkippedList"),
    csvInput: document.getElementById("csvInput"),
    snapshotInput: document.getElementById("snapshotInput"),
    currentBaseMove: document.getElementById("currentBaseMove"),
    dataSource: document.getElementById("dataSource"),
    desktopToggle: document.getElementById("desktopToggle"),
    excludeStablecoins: document.getElementById("excludeStablecoins"),
    excludeWrapped: document.getElementById("excludeWrapped"),
    exportButton: document.getElementById("exportButton"),
    explainerCount: document.getElementById("explainerCount"),
    explainerList: document.getElementById("explainerList"),
    explainerPanel: document.getElementById("explainerPanel"),
    fetchLiveButton: document.getElementById("fetchLiveButton"),
    historyFrequentLeader: document.getElementById("historyFrequentLeader"),
    historyLeaderStreak: document.getElementById("historyLeaderStreak"),
    historySnapshotCount: document.getElementById("historySnapshotCount"),
    historySpan: document.getElementById("historySpan"),
    lastUpdatedValue: document.getElementById("lastUpdatedValue"),
    languageSelect: document.getElementById("languageSelect"),
    leaderboardChart: document.getElementById("leaderboardChart"),
    leaderboardCount: document.getElementById("leaderboardCount"),
    watchlist: document.getElementById("watchlist"),
    marketProvider: document.getElementById("marketProvider"),
    minimumFlip: document.getElementById("minimumFlip"),
    previousBaseMove: document.getElementById("previousBaseMove"),
    presetStatus: document.getElementById("presetStatus"),
    quoteAsset: document.getElementById("quoteAsset"),
    refreshSeconds: document.getElementById("refreshSeconds"),
    regimeBtcMove: document.getElementById("regimeBtcMove"),
    regimeDeviationCount: document.getElementById("regimeDeviationCount"),
    regimeLabel: document.getElementById("regimeLabel"),
    regimeOutperforming: document.getElementById("regimeOutperforming"),
    regimeUnderperforming: document.getElementById("regimeUnderperforming"),
    resultsBody: document.getElementById("resultsBody"),
    rotationMap: document.getElementById("rotationMap"),
    signalFilter: document.getElementById("signalFilter"),
    soundToggle: document.getElementById("soundToggle"),
    sortBy: document.getElementById("sortBy"),
    statusFilter: document.getElementById("statusFilter"),
    statusPill: document.getElementById("statusPill"),
    storeSnapshot: document.getElementById("storeSnapshot"),
    strongestValue: document.getElementById("strongestValue"),
    tierHeatmap: document.getElementById("tierHeatmap"),
    tierFilter: document.getElementById("tierFilter"),
    timeframe: document.getElementById("timeframe"),
    telegramChatId: document.getElementById("telegramChatId"),
    telegramConfirm: document.getElementById("telegramConfirm"),
    telegramCooldownHours: document.getElementById("telegramCooldownHours"),
    telegramEnabled: document.getElementById("telegramEnabled"),
    telegramGradeOnly: document.getElementById("telegramGradeOnly"),
    telegramMinDeviation: document.getElementById("telegramMinDeviation"),
    telegramPanel: document.getElementById("telegramPanel"),
    telegramRemember: document.getElementById("telegramRemember"),
    telegramStatus: document.getElementById("telegramStatus"),
    telegramTestButton: document.getElementById("telegramTestButton"),
    telegramToken: document.getElementById("telegramToken"),
    telegramTopN: document.getElementById("telegramTopN"),
    tokenSearch: document.getElementById("tokenSearch"),
    visibleResultCount: document.getElementById("visibleResultCount"),
    trackedCount: document.getElementById("trackedCount")
  };

  function setStatus(message) {
    elements.statusPill.textContent = message;
  }

  function delay(milliseconds) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, milliseconds);
    });
  }

  var uiTranslations = {
    es: {
      "BTC-relative rotation monitor": "Monitor de rotación relativa a BTC",
      By: "Por",
      "Ranks crypto strength against BTC and maps rotation across the market.":
        "Clasifica la fuerza cripto contra BTC y mapea la rotacion del mercado.",
      Language: "Idioma",
      "Preset Modes": "Modos predefinidos",
      Manual: "Manual",
      Scalp: "Scalp",
      Intraday: "Intradía",
      Swing: "Swing",
      "Presets adjust timeframe, refresh speed, minimum flip, and Telegram threshold. BTC and USD stay fixed.":
        "Los modos ajustan temporalidad, refresco, cruce mínimo y umbral de Telegram. BTC y USD se mantienen fijos.",
      Base: "Base",
      "Base symbol": "Símbolo base",
      Timeframe: "Temporalidad",
      "Previous BTC move %": "Movimiento BTC previo %",
      "Current BTC move %": "Movimiento BTC actual %",
      Alerts: "Alertas",
      "Minimum flip %": "Cruce mínimo %",
      Sound: "Sonido",
      "Desktop notice": "Aviso de escritorio",
      "Remember snapshot": "Recordar captura",
      "Market Data": "Datos de mercado",
      "Data source": "Fuente de datos",
      "CSV snapshot": "Captura CSV",
      "Live candles": "Velas en vivo",
      Provider: "Proveedor",
      "Quote asset": "Activo de cotización",
      "Refresh seconds": "Segundos de refresco",
      "Auto refresh": "Auto refrescar",
      "Exclude stablecoins": "Excluir stablecoins",
      "Exclude wrapped": "Excluir wrapped",
      "Telegram Alerts": "Alertas Telegram",
      "Enable Telegram": "Activar Telegram",
      "Bot token": "Token del bot",
      "Group chat ID": "ID del grupo",
      "Alert threshold %": "Umbral de alerta %",
      "Top alerts": "Alertas top",
      "Cooldown hours": "Horas de pausa",
      "Confirm 2 scans": "Confirmar 2 escaneos",
      "Remember settings": "Recordar ajustes",
      Test: "Probar",
      "Token Index": "Índice de tokens",
      "Load CMC Top 100": "Cargar Top 100 CMC",
      "Load live data": "Cargar datos en vivo",
      "Fetch live": "Cargar datos en vivo",
      Clear: "Limpiar",
      "CMC Top 100 includes BTC as the base reference; the live scan skips the base symbol, unmappable symbols, and any Coinbase product that is unavailable.":
        "El Top 100 de CMC incluye BTC como referencia base; el escaneo en vivo omite la base, símbolos no mapeables y productos no disponibles en Coinbase.",
      "Analyze flips": "Analizar cruces",
      "Fetching...": "Cargando...",
      "Export alerts": "Exportar alertas",
      "Live Alerts": "Alertas en vivo",
      "Telegram-grade": "Nivel Telegram",
      "Signal Explainer": "Explicador de señales",
      "Shows why top coins did or did not qualify for a Telegram-style signal.":
        "Muestra por qué las monedas principales calificaron o no para una señal tipo Telegram.",
      "Fetch live data to see signal reasons.": "Busca datos en vivo para ver razones de señal.",
      Tracked: "Monedas",
      "Bullish flips": "Cruces alcistas",
      "Bearish flips": "Cruces short",
      "Top coin": "Moneda top",
      "Market Regime": "Régimen de mercado",
      Waiting: "Esperando",
      "Last updated": "Ultima actualizacion",
      "Data temporarily unavailable. Please try again in a moment.":
        "Datos temporalmente no disponibles. Intenta de nuevo en un momento.",
      "Rate limited by the data provider. Wait a minute and retry.":
        "El proveedor limito las solicitudes. Espera un minuto y vuelve a intentar.",
      "No token candles loaded. Check provider, quote asset, and filters.":
        "No se cargaron velas. Revisa proveedor, activo de cotizacion y filtros.",
      Outperforming: "Superando",
      Underperforming: "Rindiendo menos",
      Matched: "Empatado",
      "3%+ deviations": "Desviaciones 3%+",
      "BTC move": "Movimiento BTC",
      "Scan Coverage": "Cobertura del escaneo",
      Coinbase: "Coinbase",
      CoinGecko: "CoinGecko",
      Filtered: "Filtrados",
      Skipped: "Omitidos",
      "Filtered coins": "Monedas filtradas",
      "Skipped coins": "Monedas omitidas",
      "History Memory": "Memoria histórica",
      "Clear history": "Limpiar historial",
      Snapshots: "Capturas",
      "Leader streak": "Racha líder",
      "Frequent leader": "Líder frecuente",
      Span: "Rango",
      "Relative Strength Leaderboard": "Ranking de fuerza relativa",
      "Rotation Map": "Mapa de rotación",
      "Tier Heatmap": "Mapa por niveles",
      "Index Results": "Resultados del índice",
      Token: "Token",
      Status: "Estado",
      Flip: "Cruce",
      Tier: "Nivel",
      Sort: "Ordenar",
      "All status": "Todos los estados",
      "All flip states": "Todos los cruces",
      "Crossovers only": "Solo cruces",
      "Bullish flip": "Cruce alcista",
      "Bearish flip": "Cruce short",
      "No flip": "Sin cruce",
      "All tiers": "Todos los niveles",
      "Top relative strength": "Mayor fuerza relativa",
      "Weakest relative strength": "Menor fuerza relativa",
      "Biggest deviation": "Mayor desviación",
      Acceleration: "Aceleración",
      "Token move": "Movimiento token",
      Symbol: "Símbolo",
      Rank: "Rango",
      "Prev move": "Mov. previo",
      "Current move": "Mov. actual",
      "Prev RS": "RS previo",
      "Current RS": "RS actual",
      Severity: "Severidad",
      Source: "Fuente",
      Trend: "Tendencia",
      "Market data is for monitoring and research only. This tool is not financial advice.":
        "Los datos de mercado son solo para monitoreo e investigación. Esta herramienta no es asesoría financiera.",
      "Search coin": "Buscar moneda"
    },
    de: {
      "BTC-relative rotation monitor": "BTC-relativer Rotationsmonitor",
      By: "Von",
      "Ranks crypto strength against BTC and maps rotation across the market.":
        "Ordnet Krypto-Starke gegen BTC ein und kartiert Marktrotation.",
      Language: "Sprache",
      "Preset Modes": "Voreinstellungen",
      Manual: "Manuell",
      Scalp: "Scalp",
      Intraday: "Intraday",
      Swing: "Swing",
      "Presets adjust timeframe, refresh speed, minimum flip, and Telegram threshold. BTC and USD stay fixed.":
        "Voreinstellungen ändern Zeitraum, Aktualisierung, Mindest-Flip und Telegram-Schwelle. BTC und USD bleiben fest.",
      Base: "Basis",
      "Base symbol": "Basissymbol",
      Timeframe: "Zeitrahmen",
      "Previous BTC move %": "Vorherige BTC-Bewegung %",
      "Current BTC move %": "Aktuelle BTC-Bewegung %",
      Alerts: "Alarme",
      "Minimum flip %": "Mindest-Flip %",
      Sound: "Ton",
      "Desktop notice": "Desktop-Hinweis",
      "Remember snapshot": "Snapshot merken",
      "Market Data": "Marktdaten",
      "Data source": "Datenquelle",
      "CSV snapshot": "CSV-Snapshot",
      "Live candles": "Live-Kerzen",
      Provider: "Anbieter",
      "Quote asset": "Quote-Asset",
      "Refresh seconds": "Aktualisierung Sekunden",
      "Auto refresh": "Auto-Aktualisierung",
      "Exclude stablecoins": "Stablecoins ausschließen",
      "Exclude wrapped": "Wrapped ausschließen",
      "Telegram Alerts": "Telegram-Alarme",
      "Enable Telegram": "Telegram aktivieren",
      "Bot token": "Bot-Token",
      "Group chat ID": "Gruppenchat-ID",
      "Alert threshold %": "Alarmschwelle %",
      "Top alerts": "Top-Alarme",
      "Cooldown hours": "Cooldown Stunden",
      "Confirm 2 scans": "2 Scans bestätigen",
      "Remember settings": "Einstellungen merken",
      Test: "Test",
      "Token Index": "Token-Index",
      "Load CMC Top 100": "CMC Top 100 laden",
      "Load live data": "Live-Daten laden",
      "Fetch live": "Live-Daten laden",
      Clear: "Leeren",
      "CMC Top 100 includes BTC as the base reference; the live scan skips the base symbol, unmappable symbols, and any Coinbase product that is unavailable.":
        "CMC Top 100 enthält BTC als Basisreferenz; der Live-Scan überspringt die Basis, nicht zuordenbare Symbole und nicht verfügbare Coinbase-Produkte.",
      "Analyze flips": "Flips analysieren",
      "Fetching...": "Lädt...",
      "Export alerts": "Alarme exportieren",
      "Live Alerts": "Live-Alarme",
      "Telegram-grade": "Telegram-Niveau",
      "Signal Explainer": "Signal-Erklärung",
      "Shows why top coins did or did not qualify for a Telegram-style signal.":
        "Zeigt, warum Top-Coins für ein Telegram-artiges Signal qualifiziert waren oder nicht.",
      "Fetch live data to see signal reasons.": "Live-Daten laden, um Signalgründe zu sehen.",
      Tracked: "Verfolgt",
      "Bullish flips": "Bullische Flips",
      "Bearish flips": "Short-Flips",
      "Top coin": "Top-Coin",
      "Market Regime": "Marktregime",
      Waiting: "Warten",
      "Last updated": "Zuletzt aktualisiert",
      "Data temporarily unavailable. Please try again in a moment.":
        "Daten vorubergehend nicht verfugbar. Bitte gleich erneut versuchen.",
      "Rate limited by the data provider. Wait a minute and retry.":
        "Der Datenanbieter hat limitiert. Warte kurz und versuche es erneut.",
      "No token candles loaded. Check provider, quote asset, and filters.":
        "Keine Kerzen geladen. Prufe Anbieter, Quote-Asset und Filter.",
      Outperforming: "Outperforming",
      Underperforming: "Underperforming",
      Matched: "Gleich",
      "3%+ deviations": "3%+ Abweichungen",
      "BTC move": "BTC-Bewegung",
      "Scan Coverage": "Scan-Abdeckung",
      Coinbase: "Coinbase",
      CoinGecko: "CoinGecko",
      Filtered: "Gefiltert",
      Skipped: "Übersprungen",
      "Filtered coins": "Gefilterte Coins",
      "Skipped coins": "Übersprungene Coins",
      "History Memory": "Historie",
      "Clear history": "Historie löschen",
      Snapshots: "Snapshots",
      "Leader streak": "Leader-Serie",
      "Frequent leader": "Häufiger Leader",
      Span: "Spanne",
      "Relative Strength Leaderboard": "Relative-Stärke-Ranking",
      "Rotation Map": "Rotationskarte",
      "Tier Heatmap": "Tier-Heatmap",
      "Index Results": "Index-Ergebnisse",
      Token: "Token",
      Status: "Status",
      Flip: "Flip",
      Tier: "Tier",
      Sort: "Sortieren",
      "All status": "Alle Status",
      "All flip states": "Alle Flip-Status",
      "Crossovers only": "Nur Crossovers",
      "Bullish flip": "Bullischer Flip",
      "Bearish flip": "Short-Flip",
      "No flip": "Kein Flip",
      "All tiers": "Alle Tiers",
      "Top relative strength": "Höchste relative Stärke",
      "Weakest relative strength": "Schwächste relative Stärke",
      "Biggest deviation": "Größte Abweichung",
      Acceleration: "Beschleunigung",
      "Token move": "Token-Bewegung",
      Symbol: "Symbol",
      Rank: "Rang",
      "Prev move": "Vorh. Bewegung",
      "Current move": "Aktuelle Bewegung",
      "Prev RS": "Vorh. RS",
      "Current RS": "Aktuelle RS",
      Severity: "Schweregrad",
      Source: "Quelle",
      Trend: "Trend",
      "Market data is for monitoring and research only. This tool is not financial advice.":
        "Marktdaten dienen nur der Beobachtung und Forschung. Dieses Tool ist keine Finanzberatung.",
      "Search coin": "Coin suchen"
    }
  };
  var uiTranslationKeys = {
    eyebrow: "BTC-relative rotation monitor",
    createdBy: "By",
    language: "Language",
    presetModes: "Preset Modes",
    manualMode: "Manual",
    presetScalp: "Scalp",
    presetIntraday: "Intraday",
    presetSwing: "Swing",
    presetNote:
      "Presets adjust timeframe, refresh speed, minimum flip, and Telegram threshold. BTC and USD stay fixed.",
    relativeDescription: "Ranks crypto strength against BTC and maps rotation across the market.",
    signalExplainer: "Signal Explainer",
    signalExplainerNote: "Shows why top coins did or did not qualify for a Telegram-style signal.",
    explainerEmpty: "Fetch live data to see signal reasons.",
    disclaimer: "Market data is for monitoring and research only. This tool is not financial advice."
  };

  function translateText(text) {
    var language = elements.languageSelect ? elements.languageSelect.value : "en";
    var dictionary = uiTranslations[language] || {};
    var key = uiTranslationKeys[text] || text;

    return dictionary[key] || key;
  }

  function applyLanguage(language) {
    var activeLanguage = language || "en";
    var translatableSelector =
      "h2, label span, button, option, summary, th, .metric span, .input-note, .empty-state, [data-i18n]";

    document.documentElement.lang = activeLanguage;
    if (elements.languageSelect) {
      elements.languageSelect.value = activeLanguage;
    }

    document.querySelectorAll(translatableSelector).forEach(function (element) {
      var key = element.getAttribute("data-i18n") || element.dataset.i18nAuto;
      if (!key) {
        key = element.textContent.trim();
        element.dataset.i18nAuto = key;
      }

      if (key && element.children.length === 0) {
        element.textContent = translateText(key);
      }
    });

    document.querySelectorAll("[placeholder]").forEach(function (element) {
      var key = element.dataset.i18nPlaceholder || element.getAttribute("placeholder");
      element.dataset.i18nPlaceholder = key;
      element.setAttribute("placeholder", translateText(key));
    });

    localStorage.setItem(languageStorageKey, activeLanguage);
    if (elements.presetStatus) {
      paintPreset();
    }
    if (elements.analyzeButton && elements.fetchLiveButton) {
      updateAnalyzeButton();
    }
  }

  function setLiveLoading(isLoading, message) {
    isFetchingLive = isLoading;
    elements.analyzeButton.disabled = isLoading;
    elements.fetchLiveButton.disabled = isLoading;
    elements.fetchLiveButton.setAttribute("aria-busy", String(isLoading));
    elements.statusPill.classList.toggle("loading", isLoading);
    updateAnalyzeButton();

    if (message) {
      setStatus(message);
    }
  }

  function format(value) {
    return engine.formatPercent(value);
  }

  function formatUpdatedAt(date) {
    return window.marketLocalTime(date);
  }

  function setLastUpdated(date) {
    elements.lastUpdatedValue.textContent = date
      ? translateText("Last updated") + " " + formatUpdatedAt(date)
      : translateText("Last updated") + " --";
  }

  function friendlyDataError(error) {
    var message = String((error && error.message) || "");

    if (/\b429\b|rate/i.test(message)) {
      return translateText("Rate limited by the data provider. Wait a minute and retry.");
    }
    if (/No token candles loaded/i.test(message)) {
      return translateText("No token candles loaded. Check provider, quote asset, and filters.");
    }
    return translateText("Data temporarily unavailable. Please try again in a moment.");
  }

  function formatRawPercent(value) {
    return Number.isFinite(value) ? value.toFixed(4) : "";
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value).replace(/[&<>"']/g, function (character) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      }[character];
    });
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function valueClass(value) {
    if (value > 0) {
      return "value-positive";
    }

    if (value < 0) {
      return "value-negative";
    }

    return "";
  }

  function compareSymbol(left, right) {
    return left.symbol.localeCompare(right.symbol);
  }

  function enforceCanonicalDomain() {}
  function hasLocalTelegramAccess() {return false;}

  function setTelegramControlsDisabled(disabled) {
    [
      elements.telegramEnabled,
      elements.telegramToken,
      elements.telegramChatId,
      elements.telegramMinDeviation,
      elements.telegramTopN,
      elements.telegramCooldownHours,
      elements.telegramConfirm,
      elements.telegramRemember,
      elements.telegramTestButton
    ].forEach(function (element) {
      element.disabled = disabled;
    });
  }

  function configureTelegramAccess() {
    var allowed = hasLocalTelegramAccess();

    elements.telegramPanel.hidden = !allowed;
    elements.explainerPanel.hidden = !allowed;
    setTelegramControlsDisabled(!allowed);

    if (!allowed) {
      elements.telegramEnabled.checked = false;
      elements.telegramToken.value = "";
      elements.telegramChatId.value = "";
      setTelegramStatus("Local only");
    }
  }

  function getTopOutperformer(results) {
    return results.reduce(function (leader, result) {
      if (!leader || result.currentRelativeStrength > leader.currentRelativeStrength) {
        return result;
      }

      return leader;
    }, null);
  }

  function getPerformanceStatus(result) {
    if (result.currentRelativeStrength > 0) {
      return {
        key: "outperforming",
        label: "Outperforming"
      };
    }

    if (result.currentRelativeStrength < 0) {
      return {
        key: "underperforming",
        label: "Underperforming"
      };
    }

    return {
      key: "matched",
      label: "Matched"
    };
  }

  function getSeverity(value) {
    var absolute = Math.abs(value);

    if (absolute >= 8) {
      return {
        key: "extreme",
        label: "Extreme"
      };
    }

    if (absolute >= 3) {
      return {
        key: "strong",
        label: "Strong"
      };
    }

    if (absolute >= 1) {
      return {
        key: "active",
        label: "Active"
      };
    }

    return {
      key: "watch",
      label: "Watch"
    };
  }

  function getAcceleration(result) {
    if (!Number.isFinite(result.previousRelativeStrength) || !Number.isFinite(result.currentRelativeStrength)) {
      return 0;
    }

    return result.currentRelativeStrength - result.previousRelativeStrength;
  }

  function buildSnapshotRows(rows, previousSnapshot) {
    if (!previousSnapshot) {
      return rows;
    }

    return rows.map(function (row) {
      if (Number.isFinite(row.previousTokenMove) || Number.isFinite(row.currentBaseOverride)) {
        return row;
      }

      var previous = previousSnapshot[row.symbol];
      if (!previous) {
        return row;
      }

      return Object.assign({}, row, {
        previousTokenMove: previous.currentTokenMove
      });
    });
  }

  function toCoinbaseGranularity(timeframe) {
    var map = {
      "1m": 60,
      "5m": 300,
      "15m": 900,
      "1h": 3600,
      "6h": 21600,
      "1D": 86400
    };

    return map[timeframe] || 3600;
  }

  function makeProductId(symbol, quoteAsset) {
    var normalizedSymbol = engine.normalizeSymbol(symbol)
      .replace("/", "-")
      .replace("_", "-");
    var normalizedQuote = engine.normalizeSymbol(quoteAsset || "USD");

    if (normalizedSymbol.indexOf("-") !== -1) {
      return normalizedSymbol;
    }

    if (normalizedSymbol.endsWith(normalizedQuote) && normalizedSymbol.length > normalizedQuote.length) {
      return normalizedSymbol.slice(0, -normalizedQuote.length) + "-" + normalizedQuote;
    }

    return normalizedSymbol + "-" + normalizedQuote;
  }

  function displaySymbolFromProduct(symbol, quoteAsset) {
    var normalizedSymbol = engine.normalizeSymbol(symbol)
      .replace("/", "-")
      .replace("_", "-");
    var normalizedQuote = engine.normalizeSymbol(quoteAsset || "USD");

    if (normalizedSymbol.indexOf("-") !== -1) {
      return normalizedSymbol.split("-")[0];
    }

    if (normalizedSymbol.endsWith(normalizedQuote) && normalizedSymbol.length > normalizedQuote.length) {
      return normalizedSymbol.slice(0, -normalizedQuote.length);
    }

    return normalizedSymbol;
  }

  function parseWatchSymbols(text) {
    var lines = String(text || "")
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);

    if (lines.length === 0) {
      return [];
    }

    var firstLine = lines[0].toLowerCase();
    var symbols;

    if (
      firstLine.indexOf("symbol") !== -1 ||
      firstLine.indexOf("token") !== -1 ||
      firstLine.indexOf("asset") !== -1 ||
      firstLine.indexOf("ticker") !== -1
    ) {
      symbols = engine.parseCsv(text).map(function (row) {
        return row.symbol;
      });
    } else {
      symbols = lines.reduce(function (memo, line) {
        return memo.concat(line.split(/[,\s]+/));
      }, []);
    }

    var baseSymbol = engine.normalizeSymbol(elements.baseSymbol.value || "BTC");
    var quoteAsset = engine.normalizeSymbol(elements.quoteAsset.value || "USD");
    var seen = {};

    return symbols
      .map(function (symbol) {
        return displaySymbolFromProduct(symbol, quoteAsset);
      })
      .filter(function (symbol) {
        if (!symbol || symbol === baseSymbol || seen[symbol]) {
          return false;
        }

        seen[symbol] = true;
        return true;
      });
  }

  function getFilterReason(symbol) {
    if (elements.excludeStablecoins.checked && stablecoinSymbols.indexOf(symbol) !== -1) {
      return "stablecoin";
    }

    if (elements.excludeWrapped.checked && wrappedCoinSymbols.indexOf(symbol) !== -1) {
      return "wrapped";
    }

    return "";
  }

  function applyWatchFilters(symbols) {
    var included = [];
    var filtered = [];

    symbols.forEach(function (symbol) {
      var reason = getFilterReason(symbol);

      if (reason) {
        filtered.push({
          symbol: symbol,
          reason: reason
        });
      } else {
        included.push(symbol);
      }
    });

    return {
      included: included,
      filtered: filtered
    };
  }

  function formatCoverageItems(items) {
    if (!items || items.length === 0) {
      return "None";
    }

    return items
      .map(function (item) {
        return item.reason ? item.symbol + " (" + item.reason + ")" : item.symbol;
      })
      .join(", ");
  }

  function getUnmappableWatchItems(text) {
    return String(text || "")
      .split(/\r?\n/)
      .slice(1)
      .map(function (line) {
        return line.split(",")[0].trim();
      })
      .filter(function (value) {
        return value && !engine.normalizeSymbol(value);
      })
      .map(function (value) {
        return {
          symbol: value,
          reason: "unmappable symbol"
        };
      });
  }

  function resetCoverage() {
    renderCoverage({
      loaded: 0,
      coinbase: 0,
      coingecko: 0,
      filtered: [],
      skipped: []
    });
  }

  function renderCoverage(summary) {
    var data = summary || {};
    var filtered = data.filtered || [];
    var skipped = data.skipped || [];

    lastCoverageSummary = data;
    elements.coverageLoaded.textContent = (data.loaded || 0) + " loaded";
    elements.coverageCoinbase.textContent = String(data.coinbase || 0);
    elements.coverageCoingecko.textContent = String(data.coingecko || 0);
    elements.coverageFiltered.textContent = String(filtered.length);
    elements.coverageSkipped.textContent = String(skipped.length);
    elements.coverageFilteredList.textContent = formatCoverageItems(filtered);
    elements.coverageSkippedList.textContent = formatCoverageItems(skipped);
  }

  function candleMove(kline) {
    if (!Array.isArray(kline) || kline.length < 5) {
      return null;
    }

    return engine.percentFromPrices(kline[3], kline[4]);
  }

  function buildRelativeTrendFromCandles(tokenKlines, baseKlines) {
    var baseMovesByTime = baseKlines.reduce(function (memo, kline) {
      var time = Number(kline[0]);
      var move = candleMove(kline);

      if (Number.isFinite(time) && Number.isFinite(move)) {
        memo[time] = move;
      }

      return memo;
    }, {});

    return tokenKlines
      .map(function (kline) {
        var time = Number(kline[0]);
        var tokenMove = candleMove(kline);
        var baseMove = baseMovesByTime[time];

        if (!Number.isFinite(tokenMove) || !Number.isFinite(baseMove)) {
          return null;
        }

        return tokenMove - baseMove;
      })
      .filter(Number.isFinite)
      .slice(-24);
  }

  function getCoinGeckoSparklinePrices(market) {
    return market && market.sparkline_in_7d && Array.isArray(market.sparkline_in_7d.price)
      ? market.sparkline_in_7d.price
      : [];
  }

  function buildRelativeTrendFromPrices(tokenPrices, basePrices) {
    var length = Math.min(tokenPrices.length, basePrices.length);
    var start = Math.max(1, length - 25);
    var values = [];

    for (var index = start; index < length; index += 1) {
      var tokenMove = engine.percentFromPrices(tokenPrices[index - 1], tokenPrices[index]);
      var baseMove = engine.percentFromPrices(basePrices[index - 1], basePrices[index]);

      if (Number.isFinite(tokenMove) && Number.isFinite(baseMove)) {
        values.push(tokenMove - baseMove);
      }
    }

    return values.slice(-24);
  }

  function sortCoinbaseCandles(candles) {
    return candles.slice().sort(function (left, right) {
      return Number(left[0]) - Number(right[0]);
    });
  }

  function readErrorText(response) {
    return response.text().then(function (text) {
      return text || response.statusText || "Request failed";
    });
  }

  function fetchKlines(productId, granularity, providerKey, scan) {
    var endpoints = marketProviders[providerKey] || marketProviders.coinbase;
    var path =
      "/products/" +
      encodeURIComponent(productId) +
      "/candles?granularity=" +
      encodeURIComponent(granularity);
    var lastError = null;

    return endpoints.reduce(function (chain, endpoint) {
      return chain.catch(function () {
        return fetch(endpoint + path, { signal: scan.signal }).then(function (response) {
          if (!response.ok) {
            return readErrorText(response).then(function (message) {
              throw new Error(productId + " " + response.status + ": " + message);
            });
          }

          return response.json().then(sortCoinbaseCandles).then(function(rows){
            return rows.filter(x=>x[0]+Number(granularity)<=scan.boundary);
          });
        });
      }).catch(function (error) {
        lastError = error;
        throw error;
      });
    }, Promise.reject(new Error("Trying market endpoints"))).catch(function () {
      throw lastError || new Error("Unable to fetch " + productId);
    });
  }

  function fetchKlinesWithRetry(productId, granularity, providerKey, attempts, scan) {
    var maxAttempts = attempts || 4;
    var attempt = 0;

    function run() {
      attempt += 1;

      return fetchKlines(productId, granularity, providerKey, scan)
        .then(function (klines) {
          if (!Array.isArray(klines) || klines.length < 2) {
            throw new Error(productId + " returned incomplete candle data.");
          }

          return klines;
        })
        .catch(function (error) {
          if (scan.signal.aborted || attempt >= maxAttempts) {
            throw error;
          }

          return delay(650 * attempt + 250).then(run);
        });
    }

    return run();
  }

  function fetchProductIds(providerKey) {
    var key = providerKey || "coinbase";
    var endpoints = marketProviders[key] || marketProviders.coinbase;

    if (productCache[key]) {
      return Promise.resolve(productCache[key]);
    }

    return fetch(endpoints[0] + "/products")
      .then(function (response) {
        if (!response.ok) {
          return readErrorText(response).then(function (message) {
            throw new Error("Products " + response.status + ": " + message);
          });
        }

        return response.json();
      })
      .then(function (products) {
        var ids = new Set(
          products.map(function (product) {
            return product.id;
          })
        );

        productCache[key] = ids;
        return ids;
      });
  }

  function mapWithConcurrency(items, limit, mapper) {
    var results = new Array(items.length);
    var nextIndex = 0;
    var workerCount = Math.min(limit, items.length);

    function runNext() {
      var index = nextIndex;
      nextIndex += 1;

      if (index >= items.length) {
        return Promise.resolve();
      }

      return Promise.resolve(mapper(items[index], index))
        .then(function (result) {
          results[index] = result;
        })
        .then(runNext);
    }

    return Promise.all(
      Array.from({ length: workerCount }, function () {
        return runNext();
      })
    ).then(function () {
      return results;
    });
  }

  function chunkArray(items, size) {
    var chunks = [];

    for (var index = 0; index < items.length; index += size) {
      chunks.push(items.slice(index, index + size));
    }

    return chunks;
  }

  function getCoinGeckoChangeKey(timeframe) {
    if (timeframe === "1D" || timeframe === "6h") {
      return "price_change_percentage_24h_in_currency";
    }

    return "price_change_percentage_1h_in_currency";
  }

  function fetchCoinGeckoFallbackRows(symbols, timeframe, baseSymbol, scan) {
    var uniqueSymbols = symbols.filter(function (symbol, index) {
      return symbols.indexOf(symbol) === index;
    });
    var normalizedBaseSymbol = engine.normalizeSymbol(baseSymbol || "BTC");
    var requestSymbols = uniqueSymbols
      .concat([normalizedBaseSymbol])
      .filter(function (symbol, index, all) {
        return symbol && all.indexOf(symbol) === index;
      });

    if (!["1h","1D"].includes(timeframe)||elements.quoteAsset.value.trim().toUpperCase()!=="USD") return Promise.resolve({rows:[],missing:uniqueSymbols.map(symbol=>({symbol,reason:"No aligned Coinbase pair. Rolling fallback only supports USD 1h and 1D."}))});
    if (uniqueSymbols.length === 0) {
      return Promise.resolve({
        rows: [],
        missing: []
      });
    }

    var batches = chunkArray(requestSymbols, 50);
    var changeKey = getCoinGeckoChangeKey(timeframe);

    return mapWithConcurrency(
      batches,
      1,
      function (batch) {
        var url =
          coinGeckoBaseUrl +
          "/coins/markets?vs_currency=usd&symbols=" +
          encodeURIComponent(batch.join(",")) +
          "&include_tokens=all&order=market_cap_desc&per_page=250&page=1&sparkline=true&price_change_percentage=1h,24h";

        return fetch(url, { signal: scan.signal }).then(function (response) {
          if (!response.ok) {
            return readErrorText(response).then(function (message) {
              throw new Error("CoinGecko " + response.status + ": " + message);
            });
          }

          return response.json();
        });
      }
    ).then(function (responses) {
      var markets = responses.reduce(function (memo, response) {
        return memo.concat(Array.isArray(response) ? response : []);
      }, []);
      var bySymbol = markets.reduce(function (memo, market) {
        var symbol = engine.normalizeSymbol(market.symbol);
        var current = memo[symbol];

        if (!symbol) {
          return memo;
        }

        if (
          !current ||
          (Number(market.market_cap_rank || Infinity) < Number(current.market_cap_rank || Infinity))
        ) {
          memo[symbol] = market;
        }

        return memo;
      }, {});
      var baseMarket = bySymbol[normalizedBaseSymbol];
      var baseChange = baseMarket && engine.parsePercent(baseMarket[changeKey]);
      var baseSparklinePrices = getCoinGeckoSparklinePrices(baseMarket);
      var rows = [];
      var missing = [];

      uniqueSymbols.forEach(function (symbol) {
        var market = bySymbol[symbol];
        var move = market ? engine.parsePercent(market[changeKey]) : null;

        if (!market || !Number.isFinite(move) || !Number.isFinite(baseChange) || !(Date.now()-Date.parse(baseMarket.last_updated)<900000) || !(Date.now()-Date.parse(market.last_updated)<900000)) {
          missing.push({
            symbol: symbol,
            reason: market ? "CoinGecko change unavailable" : "no Coinbase/CoinGecko market"
          });
          return;
        }

        rows.push({
          symbol: symbol,
          previousTokenMove: null,
          currentTokenMove: move,
          trendValues: buildRelativeTrendFromPrices(
            getCoinGeckoSparklinePrices(market),
            baseSparklinePrices
          ),
          source: "CoinGecko · rolling", currentBaseOverride:baseChange,
          sourceId: market.id,
          providerNote: timeframe === "6h" ? "24h fallback change" : timeframe === "1D" ? "24h change" : "1h change",
          currentCandleTime: market.last_updated ? Date.parse(market.last_updated) : Date.now()
        });
      });

      return {
        rows: rows,
        missing: missing
      };
    });
  }

  function getStoredSnapshot() {
    try {
      return JSON.parse(localStorage.getItem(storageKey) || "null");
    } catch (error) {
      return null;
    }
  }

  function getStoredHistory() {
    try {
      var parsed = JSON.parse(localStorage.getItem(historyStorageKey) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function saveSnapshot(analysis) {
    if (!elements.storeSnapshot.checked) {
      return;
    }

    var snapshot = analysis.results.reduce(function (memo, result) {
      memo[result.symbol] = {
        currentTokenMove: result.currentTokenMove,
        currentRelativeStrength: result.currentRelativeStrength
      };
      return memo;
    }, {});

    localStorage.setItem(storageKey, JSON.stringify(snapshot));
  }

  function saveHistory(analysis) {
    if (!elements.storeSnapshot.checked) {
      return;
    }

    var points = analysis.results.reduce(function (memo, result) {
      if (Number.isFinite(result.currentRelativeStrength)) {
        memo[result.symbol] = result.currentRelativeStrength;
      }

      return memo;
    }, {});

    var history = getStoredHistory();
    history.push({
      timestamp: Date.now(),
      baseSymbol: analysis.baseSymbol,
      timeframe: analysis.timeframe,
      points: points
    });

    lastHistory = history.slice(-maxHistoryPoints);
    localStorage.setItem(historyStorageKey, JSON.stringify(lastHistory));
  }

  function getTrendValues(result) {
    if (Array.isArray(result.trendValues)) {
      var liveValues = result.trendValues.filter(Number.isFinite);

      if (liveValues.length >= 2) {
        return liveValues.slice(-24);
      }
    }

    var values = lastHistory
      .map(function (entry) {
        return entry.points ? entry.points[result.symbol] : null;
      })
      .filter(Number.isFinite);
    var latest = values[values.length - 1];

    if (values.length < 2 && Number.isFinite(result.previousRelativeStrength)) {
      values.unshift(result.previousRelativeStrength);
    }

    if (!Number.isFinite(latest) || Math.abs(latest - result.currentRelativeStrength) > 0.000001) {
      values.push(result.currentRelativeStrength);
    }

    return values.slice(-24);
  }

  function renderAlerts(alerts) {
    var visibleAlerts = elements.telegramGradeOnly.checked
      ? alerts.filter(function (alert) {
          return Math.abs(alert.currentRelativeStrength) >= getTelegramSettings().minDeviation;
        })
      : alerts;

    elements.alertCount.textContent =
      visibleAlerts.length === alerts.length
        ? String(alerts.length)
        : visibleAlerts.length + "/" + alerts.length;

    if (visibleAlerts.length === 0) {
      elements.alertList.innerHTML = '<div class="empty-state">No BTC-base crossovers in this snapshot.</div>';
      return;
    }

    elements.alertList.innerHTML = visibleAlerts
      .map(function (alert) {
        var label = alert.direction === "bullish" ? "Bullish flip" : "Bearish flip";
        var baseMove = format(alert.currentBaseMove);
        var tokenMove = format(alert.currentTokenMove);
        var relative = format(alert.currentRelativeStrength);
        var severity = getSeverity(alert.currentRelativeStrength);
        var why =
          "Why: previous RS was " +
          format(alert.previousRelativeStrength) +
          " and current RS is " +
          format(alert.currentRelativeStrength) +
          ", crossing the " +
          alert.baseSymbol +
          " base";
        var safeSymbol = escapeHtml(alert.symbol);
        return [
          '<article class="alert-card ' + alert.direction + '">',
          '  <div class="alert-title">',
          "    <span>" + label + ": " + safeSymbol + "</span>",
          '    <span><span class="severity-badge ' +
            severity.key +
            '">' +
            severity.label +
            "</span> " +
            relative +
            "</span>",
          "  </div>",
          '  <div class="alert-meta">',
          escapeHtml(alert.signal) +
            ". " +
            safeSymbol +
            " move " +
            tokenMove +
            " vs " +
            escapeHtml(alert.baseSymbol) +
            " " +
            baseMove +
            ". Tier: " +
            escapeHtml(alert.tier) +
            ". Timeframe: " +
            escapeHtml(alert.timeframe) +
            ". " +
            escapeHtml(why) +
            ".",
          "  </div>",
          "</article>"
        ].join("");
      })
      .join("");
  }

  function getFilteredResults() {
    if (!lastAnalysis) {
      return [];
    }

    var search = String(elements.tokenSearch.value || "").trim().toUpperCase();
    var signal = elements.signalFilter.value;
    var status = elements.statusFilter.value;
    var tier = elements.tierFilter.value;
    var sortBy = elements.sortBy.value;

    return lastAnalysis.results
      .filter(function (result) {
        if (search && result.symbol.indexOf(search) === -1) {
          return false;
        }

        if (signal === "flips" && result.direction === "none") {
          return false;
        }

        if (signal !== "all" && signal !== "flips" && result.direction !== signal) {
          return false;
        }

        if (status !== "all" && getPerformanceStatus(result).key !== status) {
          return false;
        }

        if (tier !== "all" && result.tier !== tier) {
          return false;
        }

        return true;
      })
      .slice()
      .sort(function (left, right) {
        if (sortBy === "bottom-rs") {
          return left.currentRelativeStrength - right.currentRelativeStrength || compareSymbol(left, right);
        }

        if (sortBy === "abs-rs") {
          return (
            Math.abs(right.currentRelativeStrength) - Math.abs(left.currentRelativeStrength) ||
            compareSymbol(left, right)
          );
        }

        if (sortBy === "current-move") {
          return right.currentTokenMove - left.currentTokenMove || compareSymbol(left, right);
        }

        if (sortBy === "acceleration") {
          return getAcceleration(right) - getAcceleration(left) || compareSymbol(left, right);
        }

        if (sortBy === "symbol") {
          return compareSymbol(left, right);
        }

        return right.currentRelativeStrength - left.currentRelativeStrength || compareSymbol(left, right);
      });
  }

  function renderSparkline(result) {
    var values = getTrendValues(result).filter(Number.isFinite);
    var width = 96;
    var height = 32;
    var padding = 4;

    if (values.length === 0) {
      values = [0, 0];
    }

    if (values.length === 1) {
      values = [values[0], values[0]];
    }

    var minValue = Math.min.apply(null, values);
    var maxValue = Math.max.apply(null, values);

    if (minValue === maxValue) {
      var pad = Math.max(0.1, Math.abs(maxValue) * 0.2);
      minValue -= pad;
      maxValue += pad;
    }

    var xStep = (width - padding * 2) / Math.max(1, values.length - 1);
    var points = values.map(function (value, index) {
      var x = padding + index * xStep;
      var y =
        height -
        padding -
        ((value - minValue) / Math.max(0.000001, maxValue - minValue)) * (height - padding * 2);

      return {
        x: x,
        y: y
      };
    });
    var path = points
      .map(function (point, index) {
        return (index === 0 ? "M" : "L") + point.x.toFixed(2) + " " + point.y.toFixed(2);
      })
      .join(" ");
    var zeroY =
      minValue <= 0 && maxValue >= 0
        ? height -
          padding -
          ((0 - minValue) / Math.max(0.000001, maxValue - minValue)) * (height - padding * 2)
        : height - padding;
    var tone = result.currentRelativeStrength >= 0 ? "positive" : "negative";
    var lastPoint = points[points.length - 1];

    return [
      '<svg class="sparkline" viewBox="0 0 ' + width + " " + height + '" aria-label="RS trend">',
      '  <line class="sparkline-axis" x1="' +
        padding +
        '" y1="' +
        zeroY.toFixed(2) +
        '" x2="' +
        (width - padding) +
        '" y2="' +
        zeroY.toFixed(2) +
        '"></line>',
      '  <path class="sparkline-path ' + tone + '" d="' + path + '"></path>',
      '  <circle class="sparkline-dot ' +
        tone +
        '" cx="' +
        lastPoint.x.toFixed(2) +
        '" cy="' +
        lastPoint.y.toFixed(2) +
        '" r="3"></circle>',
      "</svg>"
    ].join("");
  }

  function renderTable(results) {
    if (results.length === 0) {
      elements.resultsBody.innerHTML =
        '<tr><td colspan="12" class="empty-table">No coins match the current filters.</td></tr>';
      return;
    }

    elements.resultsBody.innerHTML = results
      .map(function (result, index) {
        var directionClass = result.direction === "none" ? "neutral" : result.direction;
        var signalText =
          result.direction === "bullish"
            ? "Bullish flip"
            : result.direction === "bearish"
              ? "Bearish flip"
              : "No flip";
        var safeSymbol = escapeHtml(result.symbol);
        var performanceStatus = getPerformanceStatus(result);
        var severity = getSeverity(result.currentRelativeStrength);

        return [
          '<tr class="' + (index === 0 ? "top-row" : "") + '">',
          '  <td><span class="rank-badge">' + (index + 1) + "</span></td>",
          '  <td class="token">' + safeSymbol + "</td>",
          '  <td class="' + valueClass(result.previousTokenMove) + '">' + format(result.previousTokenMove) + "</td>",
          '  <td class="' + valueClass(result.currentTokenMove) + '">' + format(result.currentTokenMove) + "</td>",
          '  <td class="' + valueClass(result.previousRelativeStrength) + '">' + format(result.previousRelativeStrength) + "</td>",
          '  <td class="' + valueClass(result.currentRelativeStrength) + '">' + format(result.currentRelativeStrength) + "</td>",
          '  <td><span class="severity-badge ' +
            severity.key +
            '">' +
            severity.label +
            "</span></td>",
          '  <td><span class="status-badge ' +
            performanceStatus.key +
            '">' +
            performanceStatus.label +
            "</span></td>",
          "  <td>" + escapeHtml(result.tier) + "</td>",
          "  <td>" + escapeHtml(result.source || "Market") + "</td>",
          "  <td>" + renderSparkline(result) + "</td>",
          '  <td><span class="signal-pill ' + directionClass + '">' + signalText + "</span></td>",
          "</tr>"
        ].join("");
      })
      .join("");
  }

  function renderTierOptions(results) {
    var selectedTier = elements.tierFilter.value || "all";
    var tiers = results.reduce(function (memo, result) {
      if (memo.indexOf(result.tier) === -1) {
        memo.push(result.tier);
      }

      return memo;
    }, []);

    tiers.sort(function (left, right) {
      var order = engine.DEFAULT_TIERS.map(function (tier) {
        return tier.name;
      });
      var leftIndex = order.indexOf(left);
      var rightIndex = order.indexOf(right);

      if (leftIndex === -1 && rightIndex === -1) {
        return left.localeCompare(right);
      }

      if (leftIndex === -1) {
        return 1;
      }

      if (rightIndex === -1) {
        return -1;
      }

      return leftIndex - rightIndex;
    });

    elements.tierFilter.innerHTML =
      '<option value="all">All tiers</option>' +
      tiers
        .map(function (tier) {
          return '<option value="' + escapeHtml(tier) + '">' + escapeHtml(tier) + "</option>";
        })
        .join("");

    elements.tierFilter.value = tiers.indexOf(selectedTier) !== -1 ? selectedTier : "all";
  }

  function renderLeaderboard(results) {
    var ranked = results
      .slice()
      .filter(function (result) {
        return Number.isFinite(result.currentRelativeStrength);
      })
      .sort(function (left, right) {
        return right.currentRelativeStrength - left.currentRelativeStrength || compareSymbol(left, right);
      })
      .slice(0, 12);

    elements.leaderboardCount.textContent = "Top " + ranked.length;

    if (ranked.length === 0) {
      elements.leaderboardChart.innerHTML = '<div class="empty-state">No coins to chart.</div>';
      return;
    }

    var maxAbs = ranked.reduce(function (max, result) {
      return Math.max(max, Math.abs(result.currentRelativeStrength));
    }, 0.1);

    elements.leaderboardChart.textContent = "";
    ranked.forEach(function (result) {
      var tone = result.currentRelativeStrength >= 0 ? "positive" : "negative";
      var strength = Math.abs(result.currentRelativeStrength);
      var width = Number.isFinite(strength) && Number.isFinite(maxAbs) && maxAbs > 0
        ? clamp((strength / maxAbs) * 100, 2, 100)
        : 2;
      var row = document.createElement("div");
      var symbol = document.createElement("div");
      var track = document.createElement("div");
      var bar = document.createElement("span");
      var value = document.createElement("div");

      row.className = "leaderboard-row";
      symbol.className = "leaderboard-symbol";
      symbol.textContent = result.symbol;
      track.className = "leaderboard-track";
      bar.className = "leaderboard-bar " + tone;
      bar.style.width = width.toFixed(2) + "%";
      value.className = "leaderboard-value " + valueClass(result.currentRelativeStrength);
      value.textContent = format(result.currentRelativeStrength);

      track.appendChild(bar);
      row.appendChild(symbol);
      row.appendChild(track);
      row.appendChild(value);
      elements.leaderboardChart.appendChild(row);
    });
  }

  function renderRotationMap(results) {
    var points = results
      .filter(function (result) {
        return (
          Number.isFinite(result.currentRelativeStrength) &&
          Number.isFinite(result.previousRelativeStrength)
        );
      })
      .map(function (result) {
        return Object.assign({}, result, {
          acceleration: result.currentRelativeStrength - result.previousRelativeStrength
        });
      });

    if (points.length === 0) {
      elements.rotationMap.innerHTML = '<div class="empty-state">No rotation points available.</div>';
      return;
    }

    var width = 640;
    var height = 360;
    var margin = {
      top: 24,
      right: 34,
      bottom: 42,
      left: 46
    };
    var plotWidth = width - margin.left - margin.right;
    var plotHeight = height - margin.top - margin.bottom;
    var maxX = points.reduce(function (max, point) {
      return Math.max(max, Math.abs(point.currentRelativeStrength));
    }, 0.1);
    var maxY = points.reduce(function (max, point) {
      return Math.max(max, Math.abs(point.acceleration));
    }, 0.1);

    maxX *= 1.12;
    maxY *= 1.12;

    function xScale(value) {
      return margin.left + ((value + maxX) / (maxX * 2)) * plotWidth;
    }

    function yScale(value) {
      return margin.top + (1 - (value + maxY) / (maxY * 2)) * plotHeight;
    }

    var xZero = xScale(0);
    var yZero = yScale(0);
    var xTicks = [-maxX, -maxX / 2, 0, maxX / 2, maxX];
    var yTicks = [-maxY, -maxY / 2, 0, maxY / 2, maxY];
    var grid = xTicks
      .map(function (tick) {
        var x = xScale(tick);
        return (
          '<line class="rotation-grid" x1="' +
          x.toFixed(2) +
          '" y1="' +
          margin.top +
          '" x2="' +
          x.toFixed(2) +
          '" y2="' +
          (height - margin.bottom) +
          '"></line>'
        );
      })
      .concat(
        yTicks.map(function (tick) {
          var y = yScale(tick);
          return (
            '<line class="rotation-grid" x1="' +
            margin.left +
            '" y1="' +
            y.toFixed(2) +
            '" x2="' +
            (width - margin.right) +
            '" y2="' +
            y.toFixed(2) +
            '"></line>'
          );
        })
      )
      .join("");
    var pointSvg = points
      .map(function (point) {
        var x = xScale(point.currentRelativeStrength);
        var y = yScale(point.acceleration);
        var labelX = x > width - 110 ? x - 42 : x + 9;
        var labelY = y < margin.top + 18 ? y + 18 : y - 8;
        var tone = point.currentRelativeStrength >= 0 ? "positive" : "negative";
        var radius = point.direction === "none" ? 5 : 6.8;

        return [
          '<g>',
          '  <circle class="rotation-point ' +
            tone +
            '" cx="' +
            x.toFixed(2) +
            '" cy="' +
            y.toFixed(2) +
            '" r="' +
            radius +
            '">',
          "    <title>" +
            escapeHtml(point.symbol) +
            " RS " +
            format(point.currentRelativeStrength) +
            " / Accel " +
            format(point.acceleration) +
            "</title>",
          "  </circle>",
          '  <text class="rotation-token" x="' +
            labelX.toFixed(2) +
            '" y="' +
            labelY.toFixed(2) +
            '">' +
            escapeHtml(point.symbol) +
            "</text>",
          "</g>"
        ].join("");
      })
      .join("");

    elements.rotationMap.innerHTML = [
      '<svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Rotation map">',
      grid,
      '<line class="rotation-axis" x1="' +
        xZero.toFixed(2) +
        '" y1="' +
        margin.top +
        '" x2="' +
        xZero.toFixed(2) +
        '" y2="' +
        (height - margin.bottom) +
        '"></line>',
      '<line class="rotation-axis" x1="' +
        margin.left +
        '" y1="' +
        yZero.toFixed(2) +
        '" x2="' +
        (width - margin.right) +
        '" y2="' +
        yZero.toFixed(2) +
        '"></line>',
      '<text class="rotation-label" x="' +
        (width / 2 - 42) +
        '" y="' +
        (height - 12) +
        '">Current RS</text>',
      '<text class="rotation-label" x="8" y="' + (margin.top + 14) + '">Acceleration</text>',
      pointSvg,
      "</svg>"
    ].join("");
  }

  function renderTierHeatmap(results) {
    var tierOrder = engine.DEFAULT_TIERS.map(function (tier) {
      return tier.name;
    }).concat(["Under threshold"]);
    var grouped = results.reduce(function (memo, result) {
      if (!memo[result.tier]) {
        memo[result.tier] = [];
      }

      memo[result.tier].push(result);
      return memo;
    }, {});
    var extraTiers = Object.keys(grouped).filter(function (tier) {
      return tierOrder.indexOf(tier) === -1;
    });
    var tiers = tierOrder.concat(extraTiers).filter(function (tier) {
      return grouped[tier] || results.length > 0;
    });

    if (results.length === 0) {
      elements.tierHeatmap.innerHTML = '<div class="empty-state">No coins to group.</div>';
      return;
    }

    elements.tierHeatmap.textContent = "";
    tiers.forEach(function (tier) {
      var members = (grouped[tier] || []).slice().sort(function (left, right) {
        return right.currentRelativeStrength - left.currentRelativeStrength || compareSymbol(left, right);
      });
      var group = document.createElement("div");
      var heading = document.createElement("div");
      var headingName = document.createElement("span");
      var count = document.createElement("span");
      var tiles = document.createElement("div");

      group.className = "tier-group";
      heading.className = "tier-heading";
      headingName.textContent = tier;
      count.className = "tier-count";
      count.textContent = members.length;
      tiles.className = "tier-tiles";

      heading.appendChild(headingName);
      heading.appendChild(count);
      group.appendChild(heading);
      group.appendChild(tiles);

      members.forEach(function (member) {
        var tone = member.currentRelativeStrength >= 0 ? "positive" : "negative";
        var intensity = clamp(Math.abs(member.currentRelativeStrength) / 20, 0.18, 0.95);
        var tile = document.createElement("div");
        var symbol = document.createElement("span");
        var value = document.createElement("span");

        tile.className = "heat-tile " + tone;
        tile.style.setProperty("--heat-alpha", intensity.toFixed(2));
        symbol.className = "heat-symbol";
        symbol.textContent = member.symbol;
        value.className = "heat-value " + valueClass(member.currentRelativeStrength);
        value.textContent = format(member.currentRelativeStrength);

        tile.appendChild(symbol);
        tile.appendChild(value);
        tiles.appendChild(tile);
      });

      elements.tierHeatmap.appendChild(group);
    });
  }

  function renderIndexResults() {
    var filteredResults = getFilteredResults();
    var total = lastAnalysis ? lastAnalysis.results.length : 0;

    renderTable(filteredResults);
    renderLeaderboard(filteredResults);
    renderRotationMap(filteredResults);
    renderTierHeatmap(filteredResults);
    elements.visibleResultCount.textContent =
      "Showing " + filteredResults.length + " / " + total;
  }

  function renderSummary(analysis) {
    var topCoin = getTopOutperformer(analysis.results || []);

    elements.trackedCount.textContent = String(analysis.summary.tracked);
    elements.bullishCount.textContent = String(analysis.summary.bullish);
    elements.bearishCount.textContent = String(analysis.summary.bearish);
    elements.strongestValue.textContent = topCoin
      ? topCoin.symbol + " " + format(topCoin.currentRelativeStrength)
      : "0.00%";
  }

  function getLeaderFromPoints(points) {
    return Object.keys(points || {}).reduce(function (leader, symbol) {
      if (!leader || points[symbol] > points[leader]) {
        return symbol;
      }

      return leader;
    }, "");
  }

  function renderHistorySummary() {
    var history = lastHistory || [];
    var leaders = history
      .map(function (entry) {
        return getLeaderFromPoints(entry.points);
      })
      .filter(Boolean);
    var currentLeader = leaders[leaders.length - 1] || "";
    var streak = 0;
    var counts = {};

    for (var index = leaders.length - 1; index >= 0; index -= 1) {
      if (leaders[index] === currentLeader) {
        streak += 1;
      } else {
        break;
      }
    }

    leaders.forEach(function (leader) {
      counts[leader] = (counts[leader] || 0) + 1;
    });

    var frequentLeader = Object.keys(counts).reduce(function (leader, symbol) {
      if (!leader || counts[symbol] > counts[leader]) {
        return symbol;
      }

      return leader;
    }, "");
    var first = history[0];
    var last = history[history.length - 1];
    var span = "--";

    if (first && last && first.timestamp !== last.timestamp) {
      var minutes = Math.max(1, Math.round((last.timestamp - first.timestamp) / 60000));
      span = minutes < 60 ? minutes + "m" : Math.round(minutes / 60) + "h";
    }

    elements.historySnapshotCount.textContent = String(history.length);
    elements.historyLeaderStreak.textContent = currentLeader ? currentLeader + " x" + streak : "--";
    elements.historyFrequentLeader.textContent = frequentLeader ? frequentLeader + " x" + counts[frequentLeader] : "--";
    elements.historySpan.textContent = span;
  }

  function getMarketRegimeStats(analysis) {
    var results = analysis.results || [];
    var outperforming = results.filter(function (result) {
      return result.currentRelativeStrength > 0;
    }).length;
    var underperforming = results.filter(function (result) {
      return result.currentRelativeStrength < 0;
    }).length;
    var deviationCount = results.filter(function (result) {
      return Math.abs(result.currentRelativeStrength) >= 3;
    }).length;
    var averageRs =
      results.length === 0
        ? 0
        : results.reduce(function (sum, result) {
            return sum + result.currentRelativeStrength;
          }, 0) / results.length;
    var label = "Mixed Rotation";
    var shareOut = results.length ? outperforming / results.length : 0;
    var shareUnder = results.length ? underperforming / results.length : 0;

    if (results.length === 0) {
      label = "Waiting";
    } else if (deviationCount >= 5) {
      label = "High Deviation Rotation";
    } else if (shareOut >= 0.6 && averageRs > 0) {
      label = "Broad Alt Strength";
    } else if (shareUnder >= 0.6 && averageRs < 0) {
      label = "BTC Defensive";
    }

    return {
      label: label,
      outperforming: outperforming,
      underperforming: underperforming,
      deviationCount: deviationCount,
      btcMove: analysis.currentBaseMove || 0
    };
  }

  function renderMarketRegime(analysis) {
    var stats = getMarketRegimeStats(analysis);

    elements.regimeLabel.textContent = stats.label;
    elements.regimeOutperforming.textContent = String(stats.outperforming);
    elements.regimeUnderperforming.textContent = String(stats.underperforming);
    elements.regimeDeviationCount.textContent = String(stats.deviationCount);
    elements.regimeBtcMove.textContent = format(stats.btcMove);
  }

  function getSignalCandidateBySymbol(analysis, settings) {
    return getTelegramSignals(analysis, settings).reduce(function (memo, alert) {
      memo[alert.symbol] = alert;
      return memo;
    }, {});
  }

  // Local filter and explanations are independent of messaging or stored credentials.
  function renderSignalExplainer(analysis) {
    elements.explainerPanel.hidden = !analysis || !analysis.results.length;
    if (elements.explainerPanel.hidden) return;
    const min = getTelegramSettings().minDeviation;
    const flips = new Set(analysis.alerts.map(a=>a.symbol));
    const rows = analysis.results.slice().sort((a,b)=>Math.abs(b.currentRelativeStrength)-Math.abs(a.currentRelativeStrength)).slice(0,12);
    elements.explainerCount.textContent = rows.length + " checked";
    elements.explainerList.innerHTML = rows.map(r=>{
      const flip = flips.has(r.symbol), qualifies = flip && Math.abs(r.currentRelativeStrength)>=min;
      const reason = !Number.isFinite(r.previousRelativeStrength) ? "No comparable previous observation" :
         !flip ? "No crossover meeting the flip threshold" : qualifies ? "Meets alert grade" : "Flip below the "+format(min)+" alert grade";
      return '<article class="explainer-item '+(qualifies?'eligible':'ineligible')+'"><div class="explainer-symbol">'+escapeHtml(r.symbol)+'</div><div>'+reason+'</div><div class="explainer-score '+valueClass(r.currentRelativeStrength)+'">'+format(r.currentRelativeStrength)+'</div></article>';
    }).join("");
  }

  function renderOperationalViews(analysis, coverageSummary) {
    renderMarketRegime(analysis);
    renderHistorySummary();
    renderSignalExplainer(analysis);
    renderCoverage(
      coverageSummary || {
        loaded: analysis.summary ? analysis.summary.tracked : 0,
        coinbase: 0,
        coingecko: 0,
        filtered: [],
        skipped: []
      }
    );
  }

  function beep() {
    if (!elements.soundToggle.checked || !lastAnalysis || lastAnalysis.alerts.length === 0) {
      return;
    }

    var AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      return;
    }

    var context = new AudioContext();
    var oscillator = context.createOscillator();
    var gain = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, context.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 0.22);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.24);
  }

  function notify(alerts) {
    if (!elements.desktopToggle.checked || alerts.length === 0 || !("Notification" in window)) {
      return;
    }

    function send() {
      var title = alerts.length + " BTC-base crossover" + (alerts.length === 1 ? "" : "s");
      var body = alerts
        .slice(0, 3)
        .map(function (alert) {
          return alert.symbol + " " + alert.direction + " " + format(alert.currentRelativeStrength);
        })
        .join(" | ");
      new Notification(title, { body: body });
    }

    if (Notification.permission === "granted") {
      send();
    } else if (Notification.permission !== "denied") {
      Notification.requestPermission().then(function (permission) {
        if (permission === "granted") {
          send();
        }
      });
    }
  }

  function getTelegramSettings() {
    var localAccess = hasLocalTelegramAccess();

    return {
      enabled: localAccess && elements.telegramEnabled.checked,
      token: localAccess ? elements.telegramToken.value.trim() : "",
      chatId: localAccess ? elements.telegramChatId.value.trim() : "",
      minDeviation: Math.max(0, Number(document.getElementById("gradeLimit").value || 3)),
      topN: clamp(Math.round(Number(elements.telegramTopN.value) || 10), 1, 25),
      cooldownHours: Math.max(0, Number(elements.telegramCooldownHours.value) || 0),
      requireConfirmation: elements.telegramConfirm.checked,
      remember: elements.telegramRemember.checked
    };
  }

  function setTelegramStatus(message) {
    elements.telegramStatus.textContent = message;
  }

  function loadTelegramSettings() {
    if (!hasLocalTelegramAccess()) {
      setTelegramStatus("Local only");
      return;
    }

    try {
      var saved = JSON.parse(localStorage.getItem(telegramSettingsKey) || "null");

      if (!saved) {
        setTelegramStatus("Off");
        return;
      }

      elements.telegramEnabled.checked = Boolean(saved.enabled);
      elements.telegramToken.value = saved.token || "";
      elements.telegramChatId.value = saved.chatId || "";
      elements.telegramMinDeviation.value = saved.minDeviation || 3;
      elements.telegramTopN.value = saved.topN || 10;
      elements.telegramCooldownHours.value = saved.cooldownHours === undefined ? 4 : saved.cooldownHours;
      elements.telegramConfirm.checked = Boolean(saved.requireConfirmation);
      elements.telegramRemember.checked = true;
      setTelegramStatus(saved.enabled ? "Ready" : "Off");
    } catch (error) {
      setTelegramStatus("Off");
    }
  }

  function saveTelegramSettings() {
    if (!hasLocalTelegramAccess()) {
      localStorage.removeItem(telegramSettingsKey);
      setTelegramStatus("Local only");
      return;
    }

    var settings = getTelegramSettings();

    if (!settings.remember) {
      localStorage.removeItem(telegramSettingsKey);
      setTelegramStatus(settings.enabled ? "Session only" : "Off");
      if (lastAnalysis && elements.telegramGradeOnly.checked) {
        renderAlerts(lastAnalysis.alerts);
      }
      if (lastAnalysis) {
        renderSignalExplainer(lastAnalysis);
      }
      return;
    }

    localStorage.setItem(
      telegramSettingsKey,
      JSON.stringify({
        enabled: settings.enabled,
        token: settings.token,
        chatId: settings.chatId,
        minDeviation: settings.minDeviation,
        topN: settings.topN,
        cooldownHours: settings.cooldownHours,
        requireConfirmation: settings.requireConfirmation
      })
    );
    setTelegramStatus(settings.enabled ? "Ready" : "Off");
    if (lastAnalysis && elements.telegramGradeOnly.checked) {
      renderAlerts(lastAnalysis.alerts);
    }
    if (lastAnalysis) {
      renderSignalExplainer(lastAnalysis);
    }
  }

  function getSentTelegramKeys() {
    try {
      var parsed = JSON.parse(localStorage.getItem(telegramSentKey) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function rememberTelegramKeys(keys) {
    var existing = getSentTelegramKeys();
    var merged = existing.concat(keys).filter(function (key, index, all) {
      return all.indexOf(key) === index;
    });

    localStorage.setItem(telegramSentKey, JSON.stringify(merged.slice(-300)));
  }

  function getTelegramCooldowns() {
    try {
      return JSON.parse(localStorage.getItem(telegramCooldownKey) || "{}") || {};
    } catch (error) {
      return {};
    }
  }

  function rememberTelegramCooldowns(alerts) {
    var cooldowns = getTelegramCooldowns();
    var now = Date.now();

    alerts.forEach(function (alert) {
      cooldowns[getTelegramCooldownKey(alert)] = now;
    });

    localStorage.setItem(telegramCooldownKey, JSON.stringify(cooldowns));
  }

  function getTelegramPendingKeys() {
    try {
      var parsed = JSON.parse(localStorage.getItem(telegramPendingKey) || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function setTelegramPendingKeys(keys) {
    localStorage.setItem(telegramPendingKey, JSON.stringify(keys.slice(-300)));
  }

  function getTelegramAlertKey(alert) {
    return [
      alert.baseSymbol,
      alert.timeframe,
      alert.symbol,
      alert.direction,
      alert.currentCandleTime || Math.round(Date.now() / 60000)
    ].join(":");
  }

  function getTelegramCooldownKey(alert) {
    return [alert.baseSymbol, alert.timeframe, alert.symbol, alert.direction].join(":");
  }

  function getExtremeTelegramAlerts(results, settings) {
    var threshold = Math.max(8, settings.minDeviation);

    return results
      .filter(function (result) {
        return (
          result.direction === "none" &&
          Number.isFinite(result.currentRelativeStrength) &&
          Math.abs(result.currentRelativeStrength) >= threshold
        );
      })
      .map(function (result) {
        var alert = {};

        Object.keys(result).forEach(function (key) {
          alert[key] = result[key];
        });

        alert.direction = result.currentRelativeStrength >= 0 ? "extreme-bullish" : "extreme-bearish";
        alert.signal =
          result.symbol +
          (result.currentRelativeStrength >= 0
            ? " has extreme outperformance vs "
            : " has extreme underperformance vs ") +
          result.baseSymbol;

        return alert;
      });
  }

  function getTelegramSignals(analysis, settings) {
    return (analysis.alerts || []).concat(getExtremeTelegramAlerts(analysis.results || [], settings));
  }

  function formatTelegramMessage(alerts, analysis, eligibleTotal) {
    var stats = getMarketRegimeStats(analysis);
    var coverage = lastCoverageSummary || {};
    var bullish = alerts.filter(function (alert) {
      return alert.direction === "bullish";
    });
    var bearish = alerts.filter(function (alert) {
      return alert.direction === "bearish";
    });
    var extremeBullish = alerts.filter(function (alert) {
      return alert.direction === "extreme-bullish";
    });
    var extremeBearish = alerts.filter(function (alert) {
      return alert.direction === "extreme-bearish";
    });
    var totalText =
      alerts.length +
      (eligibleTotal > alerts.length ? " of " + eligibleTotal : "") +
      " eligible " +
      (alerts.length === 1 ? "signal" : "signals");

    function bold(value) {
      return "<b>" + escapeHtml(value) + "</b>";
    }

    function formatSection(title, marker, sectionAlerts) {
      if (sectionAlerts.length === 0) {
        return [];
      }

      return ["", marker + " === " + bold(title) + " ==="].concat(
        sectionAlerts.map(function (alert, index) {
          return formatTelegramAlertLine(alert, index);
        })
      );
    }

    function formatTelegramAlertLine(alert, index) {
      var isBullish = alert.direction === "bullish" || alert.direction === "extreme-bullish";
      var marker = isBullish ? "&#128994;" : "&#128308;";
      var label =
        alert.direction === "bullish"
          ? "BULLISH FLIP"
          : alert.direction === "bearish"
            ? "SHORT FLIP"
            : alert.direction === "extreme-bullish"
              ? "EXTREME OUTPERFORMANCE"
              : "EXTREME UNDERPERFORMANCE";
      var severity = getSeverity(alert.currentRelativeStrength).label;
      var symbol = alert.symbol;
      var source = escapeHtml(alert.source || "Market");

      return [
        index + 1 + ". " + marker + " " + bold(symbol + " " + label),
        "   " +
          bold("RS " + format(alert.currentRelativeStrength)) +
          " | Prev " +
          format(alert.previousRelativeStrength) +
          " | " +
          escapeHtml(severity),
        "   Move: " +
          escapeHtml(symbol) +
          " " +
          format(alert.currentTokenMove) +
          " vs BTC " +
          format(alert.currentBaseMove) +
          " | " +
          source
      ].join("\n");
    }

    return [
      bold("BTC RELATIVE ALERT") + " | " + escapeHtml(analysis.timeframe),
      escapeHtml(formatUpdatedAt(new Date())),
      bold("Showing top " + totalText + " by absolute RS")
    ]
      .concat(formatSection("BULLISH FLIPS", "&#128994;", bullish))
      .concat(formatSection("SHORT FLIPS", "&#128308;", bearish))
      .concat(formatSection("EXTREME OUTPERFORMANCE", "&#128994;", extremeBullish))
      .concat(formatSection("EXTREME UNDERPERFORMANCE", "&#128308;", extremeBearish))
      .concat([
        "",
        "--- " + bold("CONTEXT") + " ---",
        "<code>Regime</code> " +
          escapeHtml(stats.label) +
          " | BTC " +
          format(stats.btcMove),
        "<code>Market</code> " +
          stats.outperforming +
          " outperforming / " +
          stats.underperforming +
          " underperforming",
        "<code>Coverage</code> " +
          (coverage.loaded || analysis.summary.tracked) +
          " loaded | " +
          (coverage.filtered ? coverage.filtered.length : 0) +
          " filtered | " +
          (coverage.skipped ? coverage.skipped.length : 0) +
          " skipped"
      ])
      .join("\n");
  }

  function postTelegramMessage(settings, text) {
    var token = settings.token.replace(/[^A-Za-z0-9:_-]/g, "");
    var body = new URLSearchParams();

    body.set("chat_id", settings.chatId);
    body.set("text", text);
    body.set("parse_mode", "HTML");
    body.set("disable_web_page_preview", "true");

    return fetch("https://api.telegram.org/bot" + token + "/sendMessage", {
      method: "POST",
      body: body
    })
      .then(function (response) {
        return response.json().then(function (payload) {
          if (!response.ok || !payload.ok) {
            throw new Error(payload.description || "Telegram send failed");
          }

          return payload;
        });
      });
  }

  function sendTelegramAlerts(analysis) {
    if (!hasLocalTelegramAccess()) {
      return;
    }

    var settings = getTelegramSettings();

    if (!settings.enabled) {
      setTelegramStatus("Off");
      return;
    }

    if (!settings.token || !settings.chatId) {
      setTelegramStatus("Missing token/chat");
      return;
    }

    var sentKeys = getSentTelegramKeys();
    var cooldowns = getTelegramCooldowns();
    var now = Date.now();
    var telegramSignals = getTelegramSignals(analysis, settings);
    var eligibleAlerts = telegramSignals.filter(function (alert) {
      var cooldownAt = cooldowns[getTelegramCooldownKey(alert)];
      var inCooldown =
        settings.cooldownHours > 0 &&
        cooldownAt &&
        now - cooldownAt < settings.cooldownHours * 60 * 60 * 1000;

      return (
        Math.abs(alert.currentRelativeStrength) >= settings.minDeviation &&
        sentKeys.indexOf(getTelegramAlertKey(alert)) === -1 &&
        !inCooldown
      );
    });
    var pendingKeys = getTelegramPendingKeys();
    var eligibleKeys = eligibleAlerts.map(getTelegramAlertKey);
    var confirmedAlerts = settings.requireConfirmation
      ? eligibleAlerts.filter(function (alert) {
          return pendingKeys.indexOf(getTelegramAlertKey(alert)) !== -1;
        })
      : eligibleAlerts;
    var freshAlerts = confirmedAlerts
      .slice()
      .sort(function (left, right) {
        return Math.abs(right.currentRelativeStrength) - Math.abs(left.currentRelativeStrength);
      })
      .slice(0, settings.topN);

    if (settings.requireConfirmation) {
      setTelegramPendingKeys(eligibleKeys);
    }

    if (freshAlerts.length === 0) {
      setTelegramStatus(
        settings.requireConfirmation && eligibleAlerts.length
          ? "Confirming " + eligibleAlerts.length
          : "Watching " + settings.minDeviation + "%+ signals"
      );
      return;
    }

    postTelegramMessage(settings, formatTelegramMessage(freshAlerts, analysis, confirmedAlerts.length))
      .then(function () {
        rememberTelegramKeys(confirmedAlerts.map(getTelegramAlertKey));
        rememberTelegramCooldowns(confirmedAlerts);
        setTelegramStatus(
          confirmedAlerts.length > freshAlerts.length
            ? "Sent top " + freshAlerts.length + "/" + confirmedAlerts.length
            : "Sent top " + freshAlerts.length
        );
      })
      .catch(function (error) {
        setTelegramStatus(error.message);
      });
  }

  function sendTelegramTest() {
    if (!hasLocalTelegramAccess()) {
      setTelegramStatus("Local only");
      return;
    }

    var settings = getTelegramSettings();

    if (!settings.token || !settings.chatId) {
      setTelegramStatus("Missing token/chat");
      return;
    }

    setTelegramStatus("Sending test...");
    postTelegramMessage(
      settings,
      "<b>Relative Performance Alert</b> test message | " + escapeHtml(formatUpdatedAt(new Date()))
    )
      .then(function () {
        setTelegramStatus("Test sent");
      })
      .catch(function (error) {
        setTelegramStatus(error.message);
      });
  }

  function showAnalysis(analysis, coverage, timestamp) {
    lastAnalysis = analysis;
    renderAlerts(analysis.alerts);
    renderTierOptions(analysis.results);
    renderIndexResults();
    renderSummary(analysis);
    setLastUpdated(timestamp);
    renderOperationalViews(analysis, coverage);
  }

  // Only the built-in default scan can be previewed. Never replay alerts or
  // record another history point while drawing a saved result.
  function rememberDefault(analysis, coverage) {
    if (!coverage || !elements.storeSnapshot.checked ||
        elements.csvInput.value !== cmcTop100Csv || elements.baseSymbol.value !== "BTC" ||
        elements.quoteAsset.value !== "USD" || elements.timeframe.value !== "1h" ||
        Number(elements.minimumFlip.value) !== 0.1 ||
        !elements.excludeStablecoins.checked || !elements.excludeWrapped.checked) return;
    try {
      sessionStorage.setItem(previewKey, JSON.stringify({time: Date.now(), analysis, coverage}));
    } catch (_) { /* A storage limit must not interrupt a live scan. */ }
  }

  function previewDefault() {
    if (!elements.storeSnapshot.checked) return;
    try {
      var previous = JSON.parse(sessionStorage.getItem(previewKey));
      if (!previous || Date.now() - previous.time > 15 * 60000) return;
      showAnalysis(previous.analysis, previous.coverage, new Date(previous.time));
    } catch (_) { /* A live request follows even if storage is unavailable. */ }
  }

  function analyzeRowsSnapshot(rows, statusMessage, coverageSummary) {
    try {
      var previousSnapshot = elements.storeSnapshot.checked?getStoredSnapshot():null;
      var hydratedRows = buildSnapshotRows(rows, previousSnapshot);
      var analysis = engine.analyzeRows(hydratedRows, {
        baseSymbol: elements.baseSymbol.value,
        previousBaseMove: elements.previousBaseMove.value,
        currentBaseMove: elements.currentBaseMove.value,
        minimumFlip: elements.minimumFlip.value,
        timeframe: elements.timeframe.value
      });

      saveSnapshot(analysis);
      saveHistory(analysis);
      showAnalysis(analysis, coverageSummary, new Date());
      rememberDefault(analysis, coverageSummary);
      beep();
      notify(analysis.alerts);
      sendTelegramAlerts(analysis);
      setStatus(statusMessage || "Analyzed " + analysis.summary.tracked + " tokens");
    } catch (error) {
      setStatus(error.message);
      elements.alertList.innerHTML = '<div class="empty-state">' + escapeHtml(error.message) + "</div>";
    }
  }

  function analyzeCurrentSnapshot() {
    analyzeRowsSnapshot(engine.parseCsv(elements.snapshotInput.value), "CSV snapshot analyzed · manual data");
  }



  // Stop the old scan before it can replace the list you just edited. -jedcx
  function cancelScan() {
    if (!activeScan) return;
    activeScan.abort();
    activeScan = null;
    setLiveLoading(false);
    if (!lastAnalysis) elements.alertList.replaceChildren();
    setStatus("Inputs changed. Refresh live data to scan.");
  }

  async function fetchLiveMarket() {
    if (isFetchingLive || elements.dataSource.value !== "live") return;
    var scan = new AbortController();
    activeScan = scan;
    if (lastAnalysis) {
      elements.lastUpdatedValue.textContent = elements.lastUpdatedValue.textContent.replace(/^Previous · /, "");
      elements.lastUpdatedValue.textContent = "Previous · " + elements.lastUpdatedValue.textContent;
    }
    setLiveLoading(true, "Loading market data…");
    try {
      if (elements.watchlist.value === "gecko") {
        setStatus("Updating the CoinGecko Top 100…");
        var response = await fetch("/api/top", {signal: scan.signal});
        var list = await response.json();
        scan.signal.throwIfAborted();
        if (!response.ok || !list.length) throw Error(list.error || "Rankings unavailable");
        elements.csvInput.value = ["symbol", ...new Set(list.map(row => row.symbol.toUpperCase()))].join("\n");
      }
      await scanWatchlist(scan);
    } catch (error) {
      if (scan.signal.aborted) return;
      var friendly = friendlyDataError(error);
      setStatus((lastAnalysis ? "Previous results retained · " : "") + friendly);
      if (!lastAnalysis) elements.alertList.textContent = friendly;
    } finally {
      if (activeScan === scan) {
        activeScan = null;
        setLiveLoading(false);
      }
    }
  }

  function scanWatchlist(scan) {
    var rawSymbols = parseWatchSymbols(elements.csvInput.value);
    var filterResult = applyWatchFilters(rawSymbols);
    var symbols = filterResult.included;
    var baseSymbol = engine.normalizeSymbol(elements.baseSymbol.value || "BTC");
    var quoteAsset = engine.normalizeSymbol(elements.quoteAsset.value || "USD");
    var granularity = toCoinbaseGranularity(elements.timeframe.value);
    var providerKey = elements.marketProvider.value;
    var baseProduct = makeProductId(baseSymbol, quoteAsset);
    var watchCount = rawSymbols.filter(symbol=>symbol!==baseSymbol).length;
    var missingProducts = [];
    var unmappable = getUnmappableWatchItems(elements.csvInput.value);

    if (rawSymbols.length === 0) {
      setStatus("Add symbols first");
      return Promise.resolve();
    }

    if (!lastAnalysis) {
      elements.alertList.innerHTML = '<div class="empty-state">Scanning the watchlist…</div>';
    }
    scan.boundary = Math.floor(Date.now() / 1000 / granularity) * granularity;
    return fetchProductIds(providerKey)
      .catch(function () {
        return null;
      })
      .then(function (productIds) {
        scan.signal.throwIfAborted();
        var supportedSymbols = symbols;
        var fallbackSymbols = [];

        if (productIds) {
          supportedSymbols = symbols.filter(function (symbol) {
            var productId = makeProductId(symbol, quoteAsset);
            var isSupported = productIds.has(productId);

            if (!isSupported) {
              missingProducts.push({
                symbol: symbol,
                reason: "not on Coinbase"
              });
              fallbackSymbols.push(symbol);
            }

            return isSupported;
          });
        }

        if (supportedSymbols.length === 0 && fallbackSymbols.length === 0) {
          throw new Error("No market products found for this watchlist.");
        }

        setStatus(
          "Fetching live candles for " +
            supportedSymbols.length +
            " Coinbase products; fallback will cover missing coins..."
        );

        return fetchKlinesWithRetry(baseProduct, granularity, providerKey, 4, scan).then(function (baseKlines) {
          return {
            baseKlines: baseKlines,
            supportedSymbols: supportedSymbols,
            fallbackSymbols: fallbackSymbols
          };
        });
      })
      .then(function (payload) {
        var baseKlines = payload.baseKlines;
        var supportedSymbols = payload.supportedSymbols;
        var fallbackSymbols = payload.fallbackSymbols;
        scan.signal.throwIfAborted();
        if(baseKlines.at(-1)[0]!==scan.boundary-granularity||baseKlines.at(-2)[0]!==scan.boundary-2*granularity) throw Error("Base candles are stale or incomplete. Try another interval.");
        var previousBaseMove = candleMove(baseKlines[baseKlines.length - 2]);
        var currentBaseMove = candleMove(baseKlines[baseKlines.length - 1]);

        if (!Number.isFinite(previousBaseMove) || !Number.isFinite(currentBaseMove)) {
          throw new Error("BTC candle data was incomplete.");
        }

        elements.previousBaseMove.value = formatRawPercent(previousBaseMove);
        elements.currentBaseMove.value = formatRawPercent(currentBaseMove);

        var completed = 0;
        var total = supportedSymbols.length;

        return mapWithConcurrency(
          supportedSymbols,
          3,
          function (symbol) {
            var productId = makeProductId(symbol, quoteAsset);
            return fetchKlinesWithRetry(productId, granularity, providerKey, 4, scan)
              .then(function (klines) {
                if(klines.at(-1)[0]!==baseKlines.at(-1)[0]||klines.at(-2)[0]!==baseKlines.at(-2)[0]) throw Error("Missing aligned candles");
                return {
                  symbol: symbol,
                  previousTokenMove: candleMove(klines[klines.length - 2]),
                  currentTokenMove: candleMove(klines[klines.length - 1]),
                  trendValues: buildRelativeTrendFromCandles(klines, baseKlines),
                  source: "Coinbase",
                  sourceId: productId,
                  previousCandleTime: klines[klines.length - 2][0] * 1000,
                  currentCandleTime: klines[klines.length - 1][0] * 1000,
                  error: null
                };
              })
              .catch(function (error) {
                return {
                  symbol: symbol,
                  previousTokenMove: null,
                  currentTokenMove: null,
                  error: error.message
                };
              })
              .then(function (row) {
                scan.signal.throwIfAborted();
                completed += 1;
                setStatus(
                  "Scanning Coinbase (" +
                    completed +
                    "/" +
                    total +
                    ")"
                );
                return row;
              });
          }
        ).then(function (coinbaseRows) {
          return {
            coinbaseRows: coinbaseRows,
            fallbackSymbols: fallbackSymbols
          };
        });
      })
      .then(function (payload) {
        var rows = payload.coinbaseRows;
        var coinbaseRows = rows.filter(function (row) {
          return Number.isFinite(row.previousTokenMove) && Number.isFinite(row.currentTokenMove);
        });
        var failures = rows.filter(function (row) {
          return row.error;
        });
        var fallbackCandidates = payload.fallbackSymbols.concat(
          failures.map(function (failure) {
            return failure.symbol;
          })
        );

        setStatus(
          fallbackCandidates.length
            ? "Loading CoinGecko fallback for " + fallbackCandidates.length + " coins..."
            : "Preparing dashboard..."
        );

        return fetchCoinGeckoFallbackRows(fallbackCandidates, elements.timeframe.value, baseSymbol, scan)
          .catch(function (error) {
            return {
              rows: [],
              missing: fallbackCandidates.map(function (symbol) {
                return {
                  symbol: symbol,
                  reason: error.message
                };
              })
            };
          })
          .then(function (fallbackResult) {
            scan.signal.throwIfAborted();
            var validRows = coinbaseRows.concat(fallbackResult.rows);
            watchCount=validRows.length+filterResult.filtered.length+unmappable.length+(fallbackResult.missing||[]).length;
            var skipped = unmappable.concat(fallbackResult.missing || []);
            var coverage = {
              loaded: validRows.length,
              coinbase: coinbaseRows.length,
              coingecko: fallbackResult.rows.length,
              filtered: filterResult.filtered,
              skipped: skipped
            };

            if (validRows.length === 0) {
              renderCoverage(coverage);
              throw new Error("No token candles loaded. Check provider, quote asset, and filters.");
            }

            analyzeRowsSnapshot(
              validRows,
              "Live loaded " +
                validRows.length +
                " / " +
                watchCount +
                " watchlist tokens" +
                (coverage.filtered.length || coverage.skipped.length
                  ? " (" + coverage.filtered.length + " filtered, " + coverage.skipped.length + " skipped)"
                  : ""),
              coverage
            );
          });
      });
  }

  function updateAnalyzeButton() {
    var live = elements.dataSource.value === "live";
    elements.fetchLiveButton.hidden = !live;
    elements.analyzeButton.hidden = live;
    elements.watchlist.hidden = !live;
    elements.csvInput.hidden = !live;
    elements.snapshotInput.hidden = live;
    elements.clearButton.hidden = live;
    document.getElementById("tokenTitle").textContent = translateText(live ? "Token Index" : "CSV snapshot");
    elements.autoRefresh.disabled = !live;
    document.getElementById("tokenNote").textContent = live
      ? "Scans use two closed candles."
      : "CSV columns · symbol, previousTokenMovePct, currentTokenMovePct";
  }

  function scheduleAutoRefresh() {
    if (autoRefreshTimer) {
      window.clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }

    if (!elements.autoRefresh.checked || elements.dataSource.value !== "live") {
      return;
    }

    var seconds = Math.max(60, Number(elements.refreshSeconds.value) || 60);
    autoRefreshTimer = window.setInterval(fetchLiveMarket, seconds * 1000);
  }

  function exportAlerts() {
    if (!lastAnalysis) {
      setStatus("Run analysis first");
      return;
    }

    var payload = {
      generatedAt: new Date().toISOString(),
      baseSymbol: lastAnalysis.baseSymbol,
      timeframe: lastAnalysis.timeframe,
      alerts: lastAnalysis.alerts
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var anchor = document.createElement("a");

    anchor.href = url;
    anchor.download = "relative-performance-alerts.json";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setStatus("Exported alerts JSON");
  }

  function paintPreset() {
    elements.presetStatus.textContent = translateText(currentPresetLabel);
    document.querySelectorAll("[data-preset]").forEach(function (button) {
      var active = button.dataset.preset === currentPresetLabel.toLowerCase();
      button.classList.toggle("selected",active);
      button.setAttribute("aria-pressed",String(active));
    });
  }
  [elements.timeframe,elements.refreshSeconds,elements.minimumFlip,elements.telegramMinDeviation].forEach(function (field) {
    field.addEventListener("change",function () {currentPresetLabel="Manual";paintPreset();});
  });
  function applyPreset(name) {
    var presets = {
      scalp: {
        label: "Scalp",
        timeframe: "5m",
        refreshSeconds: 60,
        minimumFlip: 0.1,
        telegramMinDeviation: 1.5
      },
      intraday: {
        label: "Intraday",
        timeframe: "15m",
        refreshSeconds: 60,
        minimumFlip: 0.1,
        telegramMinDeviation: 3
      },
      swing: {
        label: "Swing",
        timeframe: "1h",
        refreshSeconds: 300,
        minimumFlip: 0.25,
        telegramMinDeviation: 5
      }
    };
    var preset = presets[name];

    if (!preset) {
      return;
    }

    elements.timeframe.value = preset.timeframe;
    elements.refreshSeconds.value = String(preset.refreshSeconds);
    elements.minimumFlip.value = String(preset.minimumFlip);
    elements.telegramMinDeviation.value = String(preset.telegramMinDeviation);
    elements.dataSource.value = "live";
    document.getElementById('gradeLimit').value = String(preset.telegramMinDeviation);
    currentPresetLabel = preset.label;
    if (lastAnalysis) {renderAlerts(lastAnalysis.alerts);renderSignalExplainer(lastAnalysis);}
    paintPreset();
    updateAnalyzeButton();
    scheduleAutoRefresh();
    saveTelegramSettings();
    cancelScan();
    fetchLiveMarket();
  }

  enforceCanonicalDomain();

  elements.analyzeButton.addEventListener("click", analyzeCurrentSnapshot);
  elements.exportButton.addEventListener("click", exportAlerts);
  elements.fetchLiveButton.addEventListener("click", fetchLiveMarket);
  elements.watchlist.addEventListener("change", function () {
    cancelScan();
    // Never show the saved list under the CoinGecko label. -jedcx
    elements.csvInput.value = elements.watchlist.value === "cmc" ? cmcTop100Csv : "";
    elements.csvInput.scrollTop = 0;
    fetchLiveMarket();
  });
  [elements.previousBaseMove, elements.currentBaseMove,
   elements.timeframe, elements.excludeStablecoins, elements.excludeWrapped].forEach(function (field) {
    field.addEventListener("input", cancelScan);
  });
  elements.storeSnapshot.addEventListener("change", function () {
    if (!elements.storeSnapshot.checked) sessionStorage.removeItem(previewKey);
  });
  elements.clearButton.addEventListener("click", function () {
    cancelScan();
    sessionStorage.removeItem(previewKey);
    if (elements.dataSource.value !== "csv") return;
    lastAnalysis = null;
    elements.snapshotInput.value = "";
    setLastUpdated(null);
    resetCoverage();
    renderTierOptions([]);
    renderIndexResults();
    renderSignalExplainer(null);
    elements.alertList.innerHTML = '<div class="empty-state">No data loaded.</div>';
    renderSummary({
      summary: {
        tracked: 0,
        bullish: 0,
        bearish: 0,
        strongest: null
      }
    });
    setStatus("Cleared");
  });
  elements.clearHistoryButton.addEventListener("click", function () {
    sessionStorage.removeItem(previewKey);
    localStorage.removeItem(historyStorageKey);
    lastHistory = [];
    renderHistorySummary();
    setStatus("History cleared");
  });
  document.getElementById('gradeLimit').addEventListener('input',function(){
    currentPresetLabel="Manual";paintPreset();
    if(lastAnalysis){renderAlerts(lastAnalysis.alerts);renderSignalExplainer(lastAnalysis);}
  });
  elements.autoRefresh.addEventListener("change", scheduleAutoRefresh);
  elements.dataSource.addEventListener("change", function () {
    cancelScan();
    updateAnalyzeButton();
    scheduleAutoRefresh();
    if (elements.dataSource.value === "live") fetchLiveMarket();
  });
  elements.refreshSeconds.addEventListener("change", scheduleAutoRefresh);
  elements.signalFilter.addEventListener("change", renderIndexResults);
  elements.sortBy.addEventListener("change", renderIndexResults);
  elements.statusFilter.addEventListener("change", renderIndexResults);
  elements.tierFilter.addEventListener("change", renderIndexResults);
  elements.tokenSearch.addEventListener("input", renderIndexResults);
  [
    elements.telegramEnabled,
    elements.telegramToken,
    elements.telegramChatId,
    elements.telegramMinDeviation,
    elements.telegramTopN,
    elements.telegramCooldownHours,
    elements.telegramConfirm,
    elements.telegramRemember
  ].forEach(function (element) {
    element.addEventListener("change", saveTelegramSettings);
    element.addEventListener("input", saveTelegramSettings);
  });
  elements.telegramGradeOnly.addEventListener("change", function () {
    if (lastAnalysis) {
      renderAlerts(lastAnalysis.alerts);
    }
  });
  elements.telegramTestButton.addEventListener("click", sendTelegramTest);
  document.querySelectorAll("[data-preset]").forEach(function (button) {
    button.addEventListener("click", function () {
      applyPreset(button.getAttribute("data-preset"));
    });
  });
  elements.languageSelect.addEventListener("change", function () {
    applyLanguage(elements.languageSelect.value);
  });

  elements.watchlist.value = "cmc";
  elements.csvInput.value = cmcTop100Csv;
  elements.dataSource.value = "live";
  lastHistory = getStoredHistory();
  applyLanguage(localStorage.getItem(languageStorageKey) || "en");
  configureTelegramAccess();
  loadTelegramSettings();
  updateAnalyzeButton();
  setLastUpdated(null);
  resetCoverage();
  renderHistorySummary();
  renderTierOptions([]);
  renderIndexResults();
  renderSummary({
    summary: {
      tracked: 0,
      bullish: 0,
      bearish: 0,
      strongest: null
    },
    results: []
  });
  renderMarketRegime({
    results: [],
    currentBaseMove: 0
  });
  renderSignalExplainer(null);


  // Show the last saved scan while we wait for the new prices. -jedcx
  previewDefault();
  scheduleAutoRefresh();
  fetchLiveMarket();
})();
