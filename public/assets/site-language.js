(function (global) {
  "use strict";

  var document = global.document;
  var storageKey = "market-tools-language";
  var select = document && document.getElementById("languageSelect");
  if (!document || !select) return;

  if (!document.getElementById("siteLanguageControlStyle")) {
    var style = document.createElement("style");
    style.id = "siteLanguageControlStyle";
    style.textContent = ".site-language-control{display:grid;gap:4px;min-width:132px;color:#9fb5b0;font-size:11px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.site-language-control select{width:100%;min-height:38px;padding:7px 30px 7px 10px;border:1px solid rgba(143,179,169,.24);border-radius:10px;background:#111a18;color:#f2f7f5;font-family:inherit;font-size:13px;font-weight:600;text-transform:none;letter-spacing:0;cursor:pointer}.site-language-control select:focus{outline:2px solid rgba(102,224,178,.35);outline-offset:2px}";
    document.head.appendChild(style);
  }

  var es = {
    "Language": "Idioma", "Relative Performance": "Rendimiento Relativo", "Exhaustion": "Agotamiento", "Liquidity": "Liquidez",
    "BTC & S&P Correlation": "Correlación BTC y S&P", "Liquidation Exposure": "Exposición de Liquidaciones", "Premium Index": "Índice de Prima", "Beta Scalping Bot": "Bot Beta de Scalping",
    "Historical Event Table": "Tabla Histórica de Eventos", "Cross-market return monitor": "Monitor de rendimientos entre mercados",
    "Current read": "Lectura actual", "Waiting for data": "Esperando datos", "Loading paired sessions": "Cargando sesiones emparejadas",
    "Cross-market relationship": "Relación entre mercados", "Rolling correlation windows": "Ventanas móviles de correlación",
    "Trading Floor": "Mesa de Operaciones", "Live monitor": "Monitor en vivo", "Ready": "Listo", "Signals & Diagnostics": "Señales y Diagnóstico",
    "Bot status": "Estado del bot", "Waiting": "Esperando", "Guarded signals": "Señales protegidas", "Dry-run mode": "Modo de prueba",
    "Latest signal": "Última señal", "Next refresh": "Próxima actualización", "Manual": "Manual", "Repaint policy": "Política de repintado",
    "Disabled": "Desactivado", "Entry timing": "Momento de entrada", "Closed 1m candles": "Velas de 1 min cerradas", "Trend context": "Contexto de tendencia",
    "Master Inputs": "Entradas Maestras", "Product": "Producto", "Intervals": "Intervalos", "History days": "Días de historial",
    "Coinbase spot vs futures pressure": "Presión de spot Coinbase frente a futuros", "Coinbase Premium Index": "Índice de Prima de Coinbase",
    "Market Inputs": "Entradas del Mercado", "Spot market": "Mercado spot", "Futures market": "Mercado de futuros", "Chart window": "Ventana del gráfico",
    "Refresh seconds": "Segundos de actualización", "Auto refresh": "Actualización automática", "Fetch live": "Cargar en vivo", "Last updated --": "Última actualización --"
  };
  var de = {
    "Language": "Sprache", "Relative Performance": "Relative Performance", "Exhaustion": "Erschöpfung", "Liquidity": "Liquidität",
    "BTC & S&P Correlation": "BTC- & S&P-Korrelation", "Liquidation Exposure": "Liquidationsrisiko", "Premium Index": "Premium-Index", "Beta Scalping Bot": "Beta-Scalping-Bot",
    "Historical Event Table": "Historische Ereignistabelle", "Cross-market return monitor": "Marktübergreifender Renditemonitor",
    "Current read": "Aktuelle Auswertung", "Waiting for data": "Warte auf Daten", "Loading paired sessions": "Gemeinsame Sitzungen werden geladen",
    "Cross-market relationship": "Marktübergreifende Beziehung", "Rolling correlation windows": "Rollierende Korrelationsfenster",
    "Trading Floor": "Trading Floor", "Live monitor": "Live-Monitor", "Ready": "Bereit", "Signals & Diagnostics": "Signale & Diagnose",
    "Bot status": "Bot-Status", "Waiting": "Warten", "Guarded signals": "Geschützte Signale", "Dry-run mode": "Testmodus",
    "Latest signal": "Letztes Signal", "Next refresh": "Nächste Aktualisierung", "Manual": "Manuell", "Repaint policy": "Repaint-Richtlinie",
    "Disabled": "Deaktiviert", "Entry timing": "Einstiegszeitpunkt", "Closed 1m candles": "Geschlossene 1-Min.-Kerzen", "Trend context": "Trendkontext",
    "Master Inputs": "Master-Eingaben", "Product": "Produkt", "Intervals": "Intervalle", "History days": "Historientage",
    "Coinbase spot vs futures pressure": "Coinbase-Spot gegenüber Futures-Druck", "Coinbase Premium Index": "Coinbase Premium-Index",
    "Market Inputs": "Markteingaben", "Spot market": "Spotmarkt", "Futures market": "Futures-Markt", "Chart window": "Chart-Zeitraum",
    "Refresh seconds": "Aktualisierungssekunden", "Auto refresh": "Automatische Aktualisierung", "Fetch live": "Live laden", "Last updated --": "Zuletzt aktualisiert --"
  };
  Object.assign(es, {
    "Tracks current 30+ BTC liquidation prices within 10% above or below the live Hyperliquid BTC mark.": "Supervisa precios de liquidación actuales de posiciones de 30+ BTC dentro de un 10% por encima o por debajo de la marca BTC en vivo de Hyperliquid.",
    "endpoint before it passes the 30 BTC and dynamic ±10% price-window filters.": "oficial de Hyperliquid antes de superar los filtros de 30 BTC y la ventana dinámica de precio de ±10%.",
    "Price window": "Ventana de precio", "10% scan range": "Rango de escaneo del 10%",
    "No verified 30+ BTC positions currently have a liquidation price inside the live ±10% window.": "Actualmente no hay posiciones verificadas de 30+ BTC con un precio de liquidación dentro de la ventana en vivo de ±10%.",
    "Hyperbot long + short discovery → official Hyperliquid verification → current 30 BTC / ±10% price-window filter.": "Descubrimiento de largos + cortos en Hyperbot → verificación oficial en Hyperliquid → filtro actual de 30 BTC / ventana de precio de ±10%.",
    "Tracks strict 30+ BTC liquidations within $5,000 and a separate verified watchlist extending to $7,500 from the live Hyperliquid mark.": "Supervisa liquidaciones estrictas de 30+ BTC dentro de $5,000 y una lista de vigilancia verificada separada que se extiende hasta $7,500 desde la marca en vivo de Hyperliquid.",
    "endpoint before it enters either the strict 30 BTC / ±$5,000 dashboard or the separate $5,000–$7,500 watchlist.": "oficial de Hyperliquid antes de entrar en el panel estricto de 30 BTC / ±$5,000 o en la lista de vigilancia separada de $5,000–$7,500.",
    "Strict scan window": "Ventana de escaneo estricta", "Strict scan range": "Rango de escaneo estricto", "Strict verified positions": "Posiciones estrictas verificadas",
    "Hyperbot long + short discovery → official Hyperliquid verification → strict 30 BTC / ±$5,000 dashboard + separate $5,000–$7,500 watchlist.": "Descubrimiento de largos + cortos en Hyperbot → verificación oficial en Hyperliquid → panel estricto de 30 BTC / ±$5,000 + lista separada de $5,000–$7,500.",
    "Masterizing Bot": "Bot de Masterización", "Verified Hyperliquid whale risk": "Riesgo de ballenas verificado en Hyperliquid", "By": "Por",
    "Finds current BTC positions at least 30 BTC in size with liquidation prices within $5,000 of the live Hyperliquid mark.": "Encuentra posiciones actuales de BTC de al menos 30 BTC con precios de liquidación dentro de $5,000 de la marca en vivo de Hyperliquid.",
    "Last verified --": "Última verificación --", "Loading live scan": "Cargando escaneo en vivo", "Live discovery + official verification": "Descubrimiento en vivo + verificación oficial",
    "The wallet list is rebuilt on every scan": "La lista de carteras se reconstruye en cada escaneo",
    "Hyperbot scans long and short BTC wallets separately for broader coverage. Every displayed position is then re-read from Hyperliquid’s official": "Hyperbot escanea por separado las carteras BTC largas y cortas para ampliar la cobertura. Cada posición mostrada se vuelve a consultar en el",
    "endpoint before it passes the 30 BTC and ±$5,000 filters.": "oficial de Hyperliquid antes de superar los filtros de 30 BTC y ±$5,000.",
    "Minimum position": "Posición mínima", "Live scan window": "Ventana de escaneo en vivo", "Automatic refresh": "Actualización automática",
    "Every 5 minutes": "Cada 5 minutos", "Refresh now": "Actualizar ahora", "Next refresh calculating…": "Calculando la próxima actualización…",
    "Hyperliquid BTC mark": "Marca BTC de Hyperliquid", "Official allMids": "allMids oficial", "Active scan range": "Rango de escaneo activo",
    "Moves with the official BTC mark": "Se mueve con la marca oficial de BTC", "Verified positions": "Posiciones verificadas",
    "Current discovery universe": "Universo de descubrimiento actual", "Closest liquidation": "Liquidación más cercana", "Waiting for current positions": "Esperando posiciones actuales",
    "Within $1,000": "Dentro de $1,000", "Liquidation Bias": "Sesgo de Liquidación", "Balanced": "Equilibrado",
    "Compares visible forced-buying exposure from shorts above price with forced-selling exposure from longs below price. It is pressure context, not a price prediction.": "Compara la exposición visible a compras forzadas de cortos por encima del precio con la exposición a ventas forzadas de largos por debajo. Es un contexto de presión, no una predicción de precio.",
    "Shorts vulnerable above": "Cortos vulnerables arriba", "Longs vulnerable below": "Largos vulnerables abajo", "Cumulative BTC at risk": "BTC acumulado en riesgo",
    "Exposure by distance": "Exposición por distancia", "Distance": "Distancia", "Shorts above": "Cortos arriba", "Longs below": "Largos abajo",
    "Actual verified levels": "Niveles reales verificados", "BTC liquidation ladder": "Escalera de liquidaciones BTC", "0 levels": "0 niveles",
    "Hyperliquid source of truth": "Hyperliquid como fuente oficial", "Verified whale positions": "Posiciones de ballenas verificadas", "0 positions": "0 posiciones",
    "Sorted by distance to liquidation, then position size. Wallet links open the corresponding Hyperbot trader page.": "Ordenado por distancia a la liquidación y luego por tamaño de posición. Los enlaces de las carteras abren la página correspondiente del operador en Hyperbot.",
    "Risk": "Riesgo", "Side": "Lado", "Wallet": "Cartera", "Value": "Valor", "Lev.": "Apal.", "Entry": "Entrada", "Liquidation": "Liquidación", "Verified": "Verificado",
    "No verified 30+ BTC positions currently have a liquidation price inside the live ±$5,000 window.": "Actualmente no hay posiciones verificadas de 30+ BTC con un precio de liquidación dentro de la ventana en vivo de ±$5,000.",
    "Extended verified coverage · $5,000–$7,500 away": "Cobertura verificada ampliada · entre $5,000 y $7,500 de distancia", "Nearby liquidation watchlist": "Lista de vigilancia de liquidaciones cercanas",
    "These are additional 30+ BTC positions verified from Hyperliquid. They are outside the strict ±$5,000 dashboard, so they remain separate from the core exposure totals.": "Estas son posiciones adicionales de 30+ BTC verificadas en Hyperliquid. Están fuera del panel estricto de ±$5,000, por lo que permanecen separadas de los totales principales de exposición.",
    "No additional verified 30+ BTC positions currently sit between $5,000 and $7,500 from the live mark.": "Actualmente no hay posiciones adicionales verificadas de 30+ BTC entre $5,000 y $7,500 de la marca en vivo.",
    "Data path": "Ruta de datos", "Hyperbot long + short wallet discovery → Hyperliquid official account verification → current 30 BTC / ±$5,000 filter.": "Descubrimiento de carteras largas + cortas en Hyperbot → verificación oficial de cuentas en Hyperliquid → filtro actual de 30 BTC / ±$5,000.",
    "Waiting for the first verified scan.": "Esperando el primer escaneo verificado."
  });
  Object.assign(de, {
    "Tracks current 30+ BTC liquidation prices within 10% above or below the live Hyperliquid BTC mark.": "Überwacht aktuelle Liquidationspreise von Positionen ab 30 BTC innerhalb von 10% oberhalb oder unterhalb des Live-BTC-Marktpreises auf Hyperliquid.",
    "endpoint before it passes the 30 BTC and dynamic ±10% price-window filters.": "von Hyperliquid gelesen, bevor sie die Filter von 30 BTC und des dynamischen ±10%-Preisfensters erfüllt.",
    "Price window": "Preisfenster", "10% scan range": "10%-Scan-Bereich",
    "No verified 30+ BTC positions currently have a liquidation price inside the live ±10% window.": "Derzeit liegt keine verifizierte Position ab 30 BTC mit ihrem Liquidationspreis innerhalb des Live-Fensters von ±10%.",
    "Hyperbot long + short discovery → official Hyperliquid verification → current 30 BTC / ±10% price-window filter.": "Hyperbot-Ermittlung von Longs + Shorts → offizielle Hyperliquid-Verifizierung → aktueller Filter 30 BTC / ±10%-Preisfenster.",
    "Tracks strict 30+ BTC liquidations within $5,000 and a separate verified watchlist extending to $7,500 from the live Hyperliquid mark.": "Überwacht strikte Liquidationen ab 30 BTC innerhalb von $5.000 sowie eine separate verifizierte Watchlist bis $7.500 vom Live-Marktpreis auf Hyperliquid.",
    "endpoint before it enters either the strict 30 BTC / ±$5,000 dashboard or the separate $5,000–$7,500 watchlist.": "von Hyperliquid gelesen, bevor sie entweder in das strikte 30-BTC-/±$5.000-Dashboard oder in die separate $5.000–$7.500-Watchlist aufgenommen wird.",
    "Strict scan window": "Strikter Scan-Bereich", "Strict scan range": "Strikter Scan-Bereich", "Strict verified positions": "Strikt verifizierte Positionen",
    "Hyperbot long + short discovery → official Hyperliquid verification → strict 30 BTC / ±$5,000 dashboard + separate $5,000–$7,500 watchlist.": "Hyperbot-Ermittlung von Longs + Shorts → offizielle Hyperliquid-Verifizierung → striktes 30-BTC-/±$5.000-Dashboard + separate $5.000–$7.500-Watchlist.",
    "Masterizing Bot": "Masterizing-Bot", "Verified Hyperliquid whale risk": "Verifiziertes Hyperliquid-Whale-Risiko", "By": "Von",
    "Finds current BTC positions at least 30 BTC in size with liquidation prices within $5,000 of the live Hyperliquid mark.": "Findet aktuelle BTC-Positionen ab 30 BTC, deren Liquidationspreise höchstens $5.000 vom Live-Marktpreis auf Hyperliquid entfernt sind.",
    "Last verified --": "Zuletzt verifiziert --", "Loading live scan": "Live-Scan wird geladen", "Live discovery + official verification": "Live-Ermittlung + offizielle Verifizierung",
    "The wallet list is rebuilt on every scan": "Die Wallet-Liste wird bei jedem Scan neu aufgebaut",
    "Hyperbot scans long and short BTC wallets separately for broader coverage. Every displayed position is then re-read from Hyperliquid’s official": "Hyperbot scannt Long- und Short-BTC-Wallets getrennt, um eine größere Abdeckung zu erreichen. Jede angezeigte Position wird anschließend erneut über den offiziellen",
    "endpoint before it passes the 30 BTC and ±$5,000 filters.": "von Hyperliquid gelesen, bevor sie die Filter von 30 BTC und ±$5.000 erfüllt.",
    "Minimum position": "Mindestposition", "Live scan window": "Live-Scan-Bereich", "Automatic refresh": "Automatische Aktualisierung",
    "Every 5 minutes": "Alle 5 Minuten", "Refresh now": "Jetzt aktualisieren", "Next refresh calculating…": "Nächste Aktualisierung wird berechnet…",
    "Hyperliquid BTC mark": "Hyperliquid-BTC-Marktpreis", "Official allMids": "Offizielles allMids", "Active scan range": "Aktiver Scan-Bereich",
    "Moves with the official BTC mark": "Bewegt sich mit dem offiziellen BTC-Marktpreis", "Verified positions": "Verifizierte Positionen",
    "Current discovery universe": "Aktuelles Ermittlungsuniversum", "Closest liquidation": "Nächste Liquidation", "Waiting for current positions": "Warte auf aktuelle Positionen",
    "Within $1,000": "Innerhalb von $1.000", "Liquidation Bias": "Liquidationsausrichtung", "Balanced": "Ausgeglichen",
    "Compares visible forced-buying exposure from shorts above price with forced-selling exposure from longs below price. It is pressure context, not a price prediction.": "Vergleicht das sichtbare Zwangskauf-Risiko von Shorts oberhalb des Preises mit dem Zwangsverkauf-Risiko von Longs unterhalb des Preises. Dies beschreibt den Marktdruck und ist keine Preisprognose.",
    "Shorts vulnerable above": "Gefährdete Shorts oberhalb", "Longs vulnerable below": "Gefährdete Longs unterhalb", "Cumulative BTC at risk": "Kumulierte gefährdete BTC",
    "Exposure by distance": "Risiko nach Entfernung", "Distance": "Entfernung", "Shorts above": "Shorts oberhalb", "Longs below": "Longs unterhalb",
    "Actual verified levels": "Tatsächlich verifizierte Niveaus", "BTC liquidation ladder": "BTC-Liquidationsleiter", "0 levels": "0 Stufen",
    "Hyperliquid source of truth": "Hyperliquid als maßgebliche Quelle", "Verified whale positions": "Verifizierte Whale-Positionen", "0 positions": "0 Positionen",
    "Sorted by distance to liquidation, then position size. Wallet links open the corresponding Hyperbot trader page.": "Sortiert nach Entfernung zur Liquidation und anschließend nach Positionsgröße. Wallet-Links öffnen die entsprechende Händlerseite auf Hyperbot.",
    "Risk": "Risiko", "Side": "Seite", "Wallet": "Wallet", "Value": "Wert", "Lev.": "Hebel", "Entry": "Einstieg", "Liquidation": "Liquidation", "Verified": "Verifiziert",
    "No verified 30+ BTC positions currently have a liquidation price inside the live ±$5,000 window.": "Derzeit liegt keine verifizierte Position ab 30 BTC mit ihrem Liquidationspreis innerhalb des Live-Bereichs von ±$5.000.",
    "Extended verified coverage · $5,000–$7,500 away": "Erweiterte verifizierte Abdeckung · $5.000–$7.500 entfernt", "Nearby liquidation watchlist": "Watchlist naher Liquidationen",
    "These are additional 30+ BTC positions verified from Hyperliquid. They are outside the strict ±$5,000 dashboard, so they remain separate from the core exposure totals.": "Dies sind zusätzliche, auf Hyperliquid verifizierte Positionen ab 30 BTC. Sie liegen außerhalb des strikten ±$5.000-Dashboards und bleiben deshalb von den zentralen Risikosummen getrennt.",
    "No additional verified 30+ BTC positions currently sit between $5,000 and $7,500 from the live mark.": "Derzeit liegen keine zusätzlichen verifizierten Positionen ab 30 BTC zwischen $5.000 und $7.500 vom Live-Marktpreis entfernt.",
    "Data path": "Datenpfad", "Hyperbot long + short wallet discovery → Hyperliquid official account verification → current 30 BTC / ±$5,000 filter.": "Hyperbot-Ermittlung von Long- und Short-Wallets → offizielle Kontoprüfung auf Hyperliquid → aktueller Filter 30 BTC / ±$5.000.",
    "Waiting for the first verified scan.": "Warte auf den ersten verifizierten Scan."
  });
  Object.assign(es, {
    "Refresh live data": "Actualizar datos en vivo", "Refresh correlation": "Actualizar correlación",
    "Refresh history": "Actualizar historial", "Loading data…": "Cargando datos…"
  });
  Object.assign(de, {
    "Refresh live data": "Live-Daten aktualisieren", "Refresh correlation": "Korrelation aktualisieren",
    "Refresh history": "Verlauf aktualisieren", "Loading data…": "Daten werden geladen…"
  });
  var dictionaries = { es: es, de: de };
  var originals = new WeakMap();
  var applying = false;

  function translateTextNode(node, language) {
    var raw = originals.has(node) ? originals.get(node) : node.nodeValue;
    var trimmed = raw.trim();
    var dictionary = dictionaries[language] || {};
    if (!originals.has(node)) originals.set(node, raw);
    if (!trimmed) return;
    var translated = dictionary[trimmed] || trimmed;
    node.nodeValue = raw.slice(0, raw.indexOf(trimmed)) + translated + raw.slice(raw.indexOf(trimmed) + trimmed.length);
  }

  function walk(root, language) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var parent = node.parentElement;
        if (!parent || /^(SCRIPT|STYLE|OPTION)$/.test(parent.tagName)) return NodeFilter.FILTER_REJECT;
        return node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) { translateTextNode(node, language); });
  }

  function apply(language, notify) {
    var active = dictionaries[language] ? language : "en";
    if (applying) return;
    applying = true;
    select.value = active;
    document.documentElement.lang = active;
    if (!document.querySelector("[data-i18n]")) walk(document.body, active);
    else if (document.querySelector(".jx-refresh")) walk(document.querySelector(".jx-refresh"), active);
    try { global.localStorage.setItem(storageKey, active); } catch (_) {}
    applying = false;
    if (notify) global.dispatchEvent(new CustomEvent("market-tools-language", { detail: { language: active } }));
  }

  select.addEventListener("change", function () { apply(select.value, true); });
  global.addEventListener("storage", function (event) { if (event.key === storageKey && event.newValue) apply(event.newValue, false); });
  global.addEventListener("market-tools-language", function (event) {
    if (event.detail && event.detail.language !== select.value) {
      select.value = event.detail.language;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
  });

  var observer = new MutationObserver(function (records) {
    if (applying || select.value === "en" || document.querySelector("[data-i18n]")) return;
    applying = true;
    records.forEach(function (record) {
      record.addedNodes.forEach(function (node) {
        if (node.nodeType === 3) translateTextNode(node, select.value);
        else if (node.nodeType === 1) walk(node, select.value);
      });
    });
    applying = false;
  });
  observer.observe(document.body, { childList: true, subtree: true });

  var saved = "en";
  try { saved = global.localStorage.getItem(storageKey) || "en"; } catch (_) {}
  if (select.value !== saved) {
    select.value = saved;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  } else apply(saved, false);
})(window);
