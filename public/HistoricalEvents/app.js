(function (global) {
  "use strict";

  var document = global.document;
  var research = global.HISTORICAL_EVENT_RESEARCH;
  var activeAsset = 'BTC';
  var historyService = global.HistoricalRefresh && new global.HistoricalRefresh.Service(research, { shared:false, isActive: function (asset) { return asset === activeAsset; }, onUpdate: function (asset, key) {
    if (document && asset === activeAsset && key === activeStudyKey) renderHistory();
  } });
  var liveRequestVersion = 0;
  var historyRefreshRunning = false;
  var historySelectionPinned = false;
  var selectedYear = global.HistoricalFocus ? global.HistoricalFocus.year() : String(new Date().getFullYear());
  var selectedWindow = '5m';
  var selectedFamily = 'Manufacturing';
  var statisticsOpen = false;
  var macroReferenceId = 'latest';
  var useMacroReading = true;
  var currentReactionYear = selectedYear;
  var cpiChartResizeObserver = null;
  var liveRefreshTimer = null;
  var LIVE_REFRESH_MS = 5 * 60 * 1000;
  var COINBASE_CANDLES_URL = "/api/cb/products/BTC-USD/candles";
  var activeStudyKey = research && research.defaultStudy || "cpi";
  var currentLanguage = "en";
  var languageStorageKey = "historical-events-language";
  var durableLedgerRecords = [];
  var lastOptionsEventId = null;
  var researchDetailsOpen = false;
  var researchContextLoaded = false;

  var translations = {
    en: {
      researchNotSignal: "Research, not a signal", whatNormally: "What has BTC normally done around {event}?", releasesStudied: "{event} releases studied",
      progression: "{event} progression by release", projectedVsActual: "Projected path versus what BTC actually did", bubbleHelp: "Each bubble is one {event} release. Hover or select it to compare the pre-event read, reported values, projection, and actual four-hour result.",
      studyOneView: "The study in one view", reactionMap: "BTC reaction map around {event}", reactionHelp: "Each row shows direction and percentage change immediately before and after the scheduled release.",
      release: "{event} release", before5: "5 min before", after5: "First 5 min after", after4: "First 4 hours after", result: "{event} result",
      officialCalendar: "Official calendar", upcoming: "Upcoming {event} events", observedOutcomes: "Observed outcomes", probabilities: "{event} thesis probabilities",
      eventStudy: "Event study", releaseDate: "Release date", selectedCase: "Selected case", referencePeriod: "Reference period", btcRelease: "BTC at release", verdict4h: "4-hour verdict",
      values: "{event} values", priorExpectedActual: "Previous · expected · actual", priceSequence: "Price-action sequence", mechanical: "Mechanical thesis classification",
      priorContext: "Prior context", intoEvent: "Into {event}", first4h: "First 4 hours", targetTest: "POC / prior-extreme test", reactionWindows: "Coinbase BTC-USD reaction windows",
      automaticRead: "Automatic live read", nextOutlook: "Next {event} outlook from current BTC structure", noManual: "No manual inputs. Coinbase BTC-USD structure and the historical probability model refresh when the page opens and every five minutes.",
      nextEvent: "Next {event}", btcNow: "Coinbase BTC-USD now", structure60: "60-hour structure", previousDay: "Completed previous day", rangeLocation: "Current range location", expectedVolatility: "Expected {event} volatility",
      evidence: "Historical evidence", confirmation: "Release confirmation", consensus: "Next {event} consensus", completeSample: "Complete sample", eventIndex: "2024–2026 {event} event index",
      language: "Language", relativePerformance: "Relative Performance", exhaustion: "Exhaustion", liquidity: "Liquidity", correlationNav: "BTC & S&P Correlation", premiumIndex: "Premium Index", betaBot: "Beta Scalping Bot", masterizingBot: "Masterizing Bot", historicalTable: "Historical Event Table", openCase: "Open detailed {event} case", officialSchedule: "Official schedule", all: "All", loading: "Loading live BTC data…",
      sourcePrices: "BTC prices: Coinbase Exchange BTC-USD spot candles. Event values: {source}.", completeDay: "Complete {event} day", partialDay: "{event} day (partial)",
      notPublished: "NOT PUBLISHED", consensusBlank: "Expected values remain blank until a verified consensus source is available.", releaseCandleConfirm: "The first five-minute candle after {event} must confirm the provisional direction.",
      releasesShort: "{count} {event} releases", studiedStatus: "{count} {event} releases studied · {start}–{end}", nextIn: "Next: {event} in {count} {days}", day: "day", days: "days", calendarPending: "Calendar update pending",
      chartY: "BTC return in first 4 hours", chartX: "{event} release date", probabilityNote: "Every percentage shows the observed count and a 95% Wilson interval.", calendarNote: "Dates are sourced from the BLS and Federal Reserve. Consensus estimates remain blank until published by a verified supported source.",
      actualUp: "Actual BTC up", actualDown: "Actual BTC down", matchedProjection: "Matched projection", contradictedProjection: "Contradicted projection", noModelCall: "No model call", measure: "Measure", previous: "Previous", expected: "Expected", actual: "Actual", window: "Window", open: "Open", high: "High", low: "Low", close: "Close", returnValue: "Return", date: "Date", releasePrice: "Release price", dayHighLow: "Day high / low", thesisVerdict: "Thesis verdict", selectDate: "Select any date to open its detailed study above.", nyBoundaries: "America/New_York calendar boundaries", observedProbability: "observed probability",
      prepare: "Prepare", prepareDetail: "Previous day + current structure", observe: "Observe", observeDetail: "First five minutes after release", actAvoid: "Act or avoid", actAvoidDetail: "Confirmed or no clear trade", directionNote: "Directional probability and volatility are separate. A bullish or bearish lean is provisional before release; conflicting confirmation changes the result to no clear trade.", reactionMethod: "The five-minute-before value measures the final five one-minute candles before release. Post-release values measure from the {time} Coinbase BTC-USD release price."
    },
    es: {
      researchNotSignal: "Investigación, no una señal", whatNormally: "¿Qué ha hecho normalmente BTC alrededor de {event}?", releasesStudied: "Publicaciones de {event} estudiadas",
      progression: "Progresión de {event} por publicación", projectedVsActual: "Trayectoria proyectada frente al resultado real", bubbleHelp: "Cada burbuja representa una publicación de {event}. Selecciónala para comparar la lectura previa, los datos, la proyección y el resultado de cuatro horas.",
      studyOneView: "El estudio en una vista", reactionMap: "Mapa de reacción de BTC alrededor de {event}", reactionHelp: "Cada fila muestra la dirección y el cambio porcentual antes y después de la publicación programada.",
      release: "Publicación de {event}", before5: "5 min antes", after5: "Primeros 5 min después", after4: "Primeras 4 horas", result: "Resultado de {event}",
      officialCalendar: "Calendario oficial", upcoming: "Próximos eventos de {event}", observedOutcomes: "Resultados observados", probabilities: "Probabilidades de la tesis de {event}",
      eventStudy: "Estudio del evento", releaseDate: "Fecha de publicación", selectedCase: "Caso seleccionado", referencePeriod: "Período de referencia", btcRelease: "BTC en la publicación", verdict4h: "Veredicto de 4 horas",
      values: "Valores de {event}", priorExpectedActual: "Anterior · esperado · real", priceSequence: "Secuencia de acción del precio", mechanical: "Clasificación mecánica de la tesis",
      priorContext: "Contexto previo", intoEvent: "Antes de {event}", first4h: "Primeras 4 horas", targetTest: "Prueba POC / extremo previo", reactionWindows: "Ventanas de reacción Coinbase BTC-USD",
      automaticRead: "Lectura automática en vivo", nextOutlook: "Perspectiva del próximo {event} según la estructura actual de BTC", noManual: "Sin entradas manuales. La estructura de Coinbase BTC-USD y el modelo histórico se actualizan al abrir la página y cada cinco minutos.",
      nextEvent: "Próximo {event}", btcNow: "Coinbase BTC-USD ahora", structure60: "Estructura de 60 horas", previousDay: "Día anterior completado", rangeLocation: "Ubicación actual en el rango", expectedVolatility: "Volatilidad esperada de {event}",
      evidence: "Evidencia histórica", confirmation: "Confirmación de la publicación", consensus: "Consenso del próximo {event}", completeSample: "Muestra completa", eventIndex: "Índice de eventos {event} 2024–2026",
      language: "Idioma", relativePerformance: "Rendimiento Relativo", exhaustion: "Agotamiento", liquidity: "Liquidez", correlationNav: "Correlación BTC y S&P", premiumIndex: "Índice de Prima", betaBot: "Bot Beta de Scalping", masterizingBot: "Bot Masterizing", historicalTable: "Tabla Histórica de Eventos", openCase: "Abrir caso detallado de {event}", officialSchedule: "Calendario oficial", all: "Todos", loading: "Cargando datos de BTC…",
      sourcePrices: "Precios BTC: velas spot Coinbase Exchange BTC-USD. Datos del evento: {source}.", completeDay: "Día completo de {event}", partialDay: "Día de {event} (parcial)",
      notPublished: "NO PUBLICADO", consensusBlank: "Los valores esperados permanecen vacíos hasta que exista una fuente de consenso verificada.", releaseCandleConfirm: "La primera vela de cinco minutos después de {event} debe confirmar la dirección provisional.",
      releasesShort: "{count} publicaciones de {event}", studiedStatus: "{count} publicaciones de {event} estudiadas · {start}–{end}", nextIn: "Siguiente: {event} en {count} {days}", day: "día", days: "días", calendarPending: "Actualización del calendario pendiente",
      chartY: "Rendimiento de BTC en las primeras 4 horas", chartX: "Fecha de publicación de {event}", probabilityNote: "Cada porcentaje muestra el conteo observado y un intervalo Wilson del 95%.", calendarNote: "Las fechas provienen del BLS y la Reserva Federal. Las estimaciones de consenso quedan vacías hasta que una fuente verificada las publique.",
      actualUp: "BTC realmente subió", actualDown: "BTC realmente bajó", matchedProjection: "Proyección acertada", contradictedProjection: "Proyección contradicha", noModelCall: "Sin lectura del modelo", measure: "Medida", previous: "Anterior", expected: "Esperado", actual: "Real", window: "Ventana", open: "Apertura", high: "Máximo", low: "Mínimo", close: "Cierre", returnValue: "Rendimiento", date: "Fecha", releasePrice: "Precio de publicación", dayHighLow: "Máximo / mínimo del día", thesisVerdict: "Veredicto de la tesis", selectDate: "Selecciona una fecha para abrir arriba su estudio detallado.", nyBoundaries: "Límites diarios de America/New_York", observedProbability: "probabilidad observada",
      prepare: "Preparar", prepareDetail: "Día anterior + estructura actual", observe: "Observar", observeDetail: "Primeros cinco minutos tras la publicación", actAvoid: "Actuar o evitar", actAvoidDetail: "Confirmado o sin operación clara", directionNote: "La probabilidad direccional y la volatilidad son distintas. El sesgo alcista o bajista es provisional antes de la publicación; una confirmación opuesta cambia el resultado a sin operación clara.", reactionMethod: "El valor de cinco minutos antes mide las últimas cinco velas de un minuto previas a la publicación. Los valores posteriores se miden desde el precio Coinbase BTC-USD de las {time}."
    },
    de: {
      researchNotSignal: "Research, kein Signal", whatNormally: "Was hat BTC rund um {event} normalerweise getan?", releasesStudied: "Untersuchte {event}-Veröffentlichungen",
      progression: "{event}-Verlauf nach Veröffentlichung", projectedVsActual: "Prognostizierter Pfad gegenüber dem tatsächlichen Ergebnis", bubbleHelp: "Jede Blase steht für eine {event}-Veröffentlichung. Wähle sie aus, um Vorablesung, Daten, Prognose und Vier-Stunden-Ergebnis zu vergleichen.",
      studyOneView: "Die Studie auf einen Blick", reactionMap: "BTC-Reaktionskarte rund um {event}", reactionHelp: "Jede Zeile zeigt Richtung und prozentuale Veränderung unmittelbar vor und nach der geplanten Veröffentlichung.",
      release: "{event}-Veröffentlichung", before5: "5 Min. vorher", after5: "Erste 5 Min. danach", after4: "Erste 4 Stunden", result: "{event}-Ergebnis",
      officialCalendar: "Offizieller Kalender", upcoming: "Kommende {event}-Termine", observedOutcomes: "Beobachtete Ergebnisse", probabilities: "Wahrscheinlichkeiten der {event}-These",
      eventStudy: "Ereignisstudie", releaseDate: "Veröffentlichungsdatum", selectedCase: "Ausgewählter Fall", referencePeriod: "Referenzzeitraum", btcRelease: "BTC bei Veröffentlichung", verdict4h: "4-Stunden-Urteil",
      values: "{event}-Werte", priorExpectedActual: "Vorher · erwartet · tatsächlich", priceSequence: "Preisaktionssequenz", mechanical: "Mechanische Thesenklassifizierung",
      priorContext: "Vorheriger Kontext", intoEvent: "Vor {event}", first4h: "Erste 4 Stunden", targetTest: "POC-/Extremwert-Test", reactionWindows: "Coinbase BTC-USD Reaktionsfenster",
      automaticRead: "Automatische Live-Auswertung", nextOutlook: "Ausblick für das nächste {event} aus der aktuellen BTC-Struktur", noManual: "Keine manuellen Eingaben. Coinbase BTC-USD Struktur und historisches Modell aktualisieren sich beim Öffnen und alle fünf Minuten.",
      nextEvent: "Nächstes {event}", btcNow: "Coinbase BTC-USD aktuell", structure60: "60-Stunden-Struktur", previousDay: "Abgeschlossener Vortag", rangeLocation: "Aktuelle Range-Position", expectedVolatility: "Erwartete {event}-Volatilität",
      evidence: "Historische Evidenz", confirmation: "Bestätigung nach Veröffentlichung", consensus: "Konsens für das nächste {event}", completeSample: "Vollständige Stichprobe", eventIndex: "{event}-Ereignisindex 2024–2026",
      language: "Sprache", relativePerformance: "Relative Performance", exhaustion: "Erschöpfung", liquidity: "Liquidität", correlationNav: "BTC- & S&P-Korrelation", premiumIndex: "Premium-Index", betaBot: "Beta-Scalping-Bot", masterizingBot: "Masterizing Bot", historicalTable: "Historische Ereignistabelle", openCase: "Detaillierten {event}-Fall öffnen", officialSchedule: "Offizieller Kalender", all: "Alle", loading: "BTC-Livedaten werden geladen…",
      sourcePrices: "BTC-Preise: Coinbase Exchange BTC-USD Spot-Kerzen. Ereignisdaten: {source}.", completeDay: "Vollständiger {event}-Tag", partialDay: "{event}-Tag (teilweise)",
      notPublished: "NICHT VERÖFFENTLICHT", consensusBlank: "Erwartungswerte bleiben leer, bis eine verifizierte Konsensquelle verfügbar ist.", releaseCandleConfirm: "Die erste Fünf-Minuten-Kerze nach {event} muss die vorläufige Richtung bestätigen.",
      releasesShort: "{count} {event}-Veröffentlichungen", studiedStatus: "{count} {event}-Veröffentlichungen untersucht · {start}–{end}", nextIn: "Nächster Termin: {event} in {count} {days}", day: "Tag", days: "Tagen", calendarPending: "Kalenderaktualisierung ausstehend",
      chartY: "BTC-Rendite in den ersten 4 Stunden", chartX: "{event}-Veröffentlichungsdatum", probabilityNote: "Jeder Prozentsatz zeigt die beobachtete Anzahl und ein 95%-Wilson-Intervall.", calendarNote: "Die Termine stammen vom BLS und der Federal Reserve. Konsensschätzungen bleiben leer, bis sie von einer verifizierten Quelle veröffentlicht werden.",
      actualUp: "BTC tatsächlich gestiegen", actualDown: "BTC tatsächlich gefallen", matchedProjection: "Prognose bestätigt", contradictedProjection: "Prognose widerlegt", noModelCall: "Kein Modellaufruf", measure: "Kennzahl", previous: "Vorher", expected: "Erwartet", actual: "Tatsächlich", window: "Fenster", open: "Eröffnung", high: "Hoch", low: "Tief", close: "Schluss", returnValue: "Rendite", date: "Datum", releasePrice: "Preis bei Veröffentlichung", dayHighLow: "Tageshoch / -tief", thesisVerdict: "Thesenurteil", selectDate: "Wähle ein Datum, um die Detailstudie oben zu öffnen.", nyBoundaries: "Kalendergrenzen America/New_York", observedProbability: "beobachtete Wahrscheinlichkeit",
      prepare: "Vorbereiten", prepareDetail: "Vortag + aktuelle Struktur", observe: "Beobachten", observeDetail: "Erste fünf Minuten nach Veröffentlichung", actAvoid: "Handeln oder meiden", actAvoidDetail: "Bestätigt oder kein klarer Trade", directionNote: "Richtungswahrscheinlichkeit und Volatilität sind getrennt. Eine bullische oder bärische Tendenz ist vor der Veröffentlichung vorläufig; eine gegensätzliche Bestätigung ändert das Ergebnis zu keinem klaren Trade.", reactionMethod: "Der Fünf-Minuten-Vorwert umfasst die letzten fünf Ein-Minuten-Kerzen vor der Veröffentlichung. Die Nachwerte werden ab dem Coinbase BTC-USD-Veröffentlichungspreis um {time} gemessen."
    }
  };

  Object.assign(translations.en, {
    auditableForecast: "Auditable forecast history", checkpointTitle: "What the model knew at each checkpoint", checkpointHelp: "T-24h, T-1h, release, and T+5m use only information available then. T+4h is the observed result.",
    activeModel: "Event-specific model", primaryTrigger: "Primary trigger", trainedOnlyPast: "Walk-forward training", auditNote: "Historical probabilities are rebuilt from earlier releases only; later outcomes never enter an earlier checkpoint.",
    pathDiagnostics: "Path diagnostics", pathDiagnosticsHelp: "Excursion, timing, wick, volume, reversal, and retest evidence", crossToolContext: "Cross-tool context", contextTitle: "Current market state in one strip", contextHelp: "Fresh local tool reads are shown when available; stale or missing scans are labeled rather than inferred.",
    coinbaseVolume: "Coinbase volume", eventQuality: "Event quality", calendarNote: "Dates are sourced from the BLS, Federal Reserve, BEA, Census Bureau, and ISM. Consensus estimates remain blank until published by a verified supported source.",
    modelValidation: "Model validation", studyReliability: "Study reliability", validationTitle: "How much should I trust this study?", validationHelp: "The plain conclusion comes first. Technical diagnostics remain available under Show methodology.", reliabilityCurve: "Probability reliability", reliabilityHelp: "Each row compares the model's average forecast with the outcome rate that actually occurred.", validationVerdict: "Validation verdict", bottomLine: "Bottom line", technicalValidation: "Technical validation", showMethodology: "Show methodology", hideMethodology: "Hide methodology", conditionalProbability: "conditional estimate", probabilitySplit: "Bullish {bull}% · Bearish {bear}% (conditional on a directional move)", probabilityUnavailable: "No directional estimate · current evidence is inconclusive",
    prospectiveLedger: "Prospective shadow ledger", prospectiveTitle: "Predictions frozen before future event outcomes", prospectiveHelp: "Historical rows are simulations. This separate ledger records model-versioned checkpoints for future releases and never rewrites an earlier forecast.", modelVersion: "Model version", frozenSince: "Frozen since", overlapPolicy: "Overlap policy", ledgerNote: "A checkpoint is captured automatically when this page is open during its eligible time window. Checkpoints are stored locally on this computer.",
    similarCases: "Historical analogues", similarTitle: "Most similar earlier event cases", similarHelp: "Similarity uses pre-event structure, prior-day direction, range location, macro surprise, first-five-minute impulse, volume, event family, and overlap state.", tradeExpectancy: "Automatic trade-expectancy research", expectancyTitle: "Did the directional model produce a usable return?", expectancyHelp: "Read-only research with a fixed T+5m entry, target, stop, T+4h time exit, and explicit cost assumption.",
    eventSpecific: "Event-specific release anatomy", eventSpecificHelp: "The components that matter for this report family", provenance: "Data provenance and quality", optionsImplied: "BTC options-implied event movement", optionsHelp: "Deribit event-expiry pricing, skew, term structure, and positioning; Coinbase remains the spot reference.", impliedMove: "4-hour implied move", btcDvol: "BTC DVOL", optionsPositioning: "Option positioning", realizedVsImplied: "Historical realized / implied",
    decisionStack: "What can the study conclude now?", surpriseRisk: "Pre-release surprise risk", marketRegime: "Current BTC regime", releaseAnatomy: "Event-specific read", direction5m: "First 5 minutes", direction1h: "First hour", direction4h: "First 4 hours", reversalRisk: "5m → 4h reversal", priorExtremeTest: "Prior high / low test", largeMoveRisk: "At least a 1% move", eventExpiryRange: "Event-expiry range", optionSkew: "5% OTM put/call skew", termStructure: "Volatility term structure",
    chooseEvent: "Choose event study", currentRead: "Current model read", projectedConclusion: "Current projected conclusion", nextAction: "What to do with this read", reviewEvidence: "Review full evidence", preReleaseProbability: "Pre-release probability", postFiveProbability: "After first 5m"
  });
  Object.assign(translations.es, {
    auditableForecast: "Historial de pronóstico auditable", checkpointTitle: "Lo que sabía el modelo en cada punto", checkpointHelp: "T-24h, T-1h, publicación y T+5m usan solo la información disponible entonces. T+4h es el resultado observado.",
    activeModel: "Modelo específico del evento", primaryTrigger: "Disparador principal", trainedOnlyPast: "Entrenamiento progresivo", auditNote: "Las probabilidades históricas se reconstruyen solo con publicaciones anteriores; los resultados posteriores nunca entran en un punto previo.",
    pathDiagnostics: "Diagnóstico de trayectoria", pathDiagnosticsHelp: "Excursión, tiempo, mecha, volumen, reversión y pruebas de niveles", crossToolContext: "Contexto entre herramientas", contextTitle: "Estado actual del mercado en una franja", contextHelp: "Se muestran lecturas locales recientes cuando existen; los escaneos antiguos o ausentes se identifican sin inferencias.",
    coinbaseVolume: "Volumen de Coinbase", eventQuality: "Calidad del evento", calendarNote: "Las fechas provienen del BLS, la Reserva Federal, BEA, la Oficina del Censo e ISM. El consenso queda vacío hasta que una fuente verificada lo publique.",
    modelValidation: "Validación del modelo", studyReliability: "Fiabilidad del estudio", validationTitle: "¿Cuánto debería confiar en este estudio?", validationHelp: "La conclusión directa aparece primero. Los diagnósticos técnicos están en Mostrar metodología.", reliabilityCurve: "Fiabilidad de la probabilidad", reliabilityHelp: "Cada fila compara el pronóstico medio con la tasa que realmente ocurrió.", validationVerdict: "Veredicto de validación", bottomLine: "Conclusión", technicalValidation: "Validación técnica", showMethodology: "Mostrar metodología", hideMethodology: "Ocultar metodología", conditionalProbability: "estimación condicional", probabilitySplit: "Alcista {bull}% · Bajista {bear}% (condicionado a un movimiento direccional)", probabilityUnavailable: "Sin estimación direccional · la evidencia actual no es concluyente",
    prospectiveLedger: "Registro prospectivo", prospectiveTitle: "Pronósticos congelados antes del resultado", prospectiveHelp: "Las filas históricas son simulaciones. Este registro conserva puntos futuros por versión sin reescribir pronósticos anteriores.", modelVersion: "Versión del modelo", frozenSince: "Congelado desde", overlapPolicy: "Política de solapamiento", ledgerNote: "El punto se captura automáticamente cuando la página está abierta en su ventana. Se usa almacenamiento duradero cuando está disponible.",
    similarCases: "Análogos históricos", similarTitle: "Casos anteriores más similares", similarHelp: "La similitud usa estructura, día previo, ubicación, sorpresa, impulso, volumen, familia y solapamientos.", tradeExpectancy: "Investigación automática de expectativa", expectancyTitle: "¿Produjo el modelo direccional un rendimiento utilizable?", expectancyHelp: "Investigación de solo lectura con entrada T+5m, objetivo, stop, salida T+4h y costo explícito.",
    eventSpecific: "Anatomía específica del evento", eventSpecificHelp: "Los componentes importantes para esta familia", provenance: "Procedencia y calidad de datos", optionsImplied: "Movimiento implícito en opciones BTC", optionsHelp: "Precio del vencimiento del evento, sesgo, estructura temporal y posicionamiento en Deribit; Coinbase sigue siendo la referencia spot.", impliedMove: "Movimiento implícito de 4 horas", btcDvol: "DVOL de BTC", optionsPositioning: "Posicionamiento de opciones", realizedVsImplied: "Realizado / implícito histórico",
    decisionStack: "¿Qué puede concluir el estudio ahora?", surpriseRisk: "Riesgo de sorpresa previo", marketRegime: "Régimen actual de BTC", releaseAnatomy: "Lectura específica del evento", direction5m: "Primeros 5 minutos", direction1h: "Primera hora", direction4h: "Primeras 4 horas", reversalRisk: "Reversión 5m → 4h", priorExtremeTest: "Prueba del máximo / mínimo previo", largeMoveRisk: "Movimiento de al menos 1%", eventExpiryRange: "Rango al vencimiento del evento", optionSkew: "Sesgo put/call OTM 5%", termStructure: "Estructura temporal de volatilidad",
    chooseEvent: "Seleccionar estudio del evento", currentRead: "Lectura actual del modelo", projectedConclusion: "Conclusión proyectada actual", nextAction: "Qué hacer con esta lectura", reviewEvidence: "Revisar toda la evidencia", preReleaseProbability: "Probabilidad previa", postFiveProbability: "Después de los primeros 5 min"
  });
  Object.assign(translations.de, {
    auditableForecast: "Prüfbarer Prognoseverlauf", checkpointTitle: "Was das Modell an jedem Prüfpunkt wusste", checkpointHelp: "T-24h, T-1h, Veröffentlichung und T+5m verwenden nur damals verfügbare Informationen. T+4h ist das beobachtete Ergebnis.",
    activeModel: "Ereignisspezifisches Modell", primaryTrigger: "Primärer Auslöser", trainedOnlyPast: "Walk-forward-Training", auditNote: "Historische Wahrscheinlichkeiten werden nur aus früheren Veröffentlichungen berechnet; spätere Ergebnisse fließen nie rückwirkend ein.",
    pathDiagnostics: "Pfad-Diagnostik", pathDiagnosticsHelp: "Exkursion, Timing, Docht, Volumen, Umkehr und Retest-Evidenz", crossToolContext: "Werkzeugübergreifender Kontext", contextTitle: "Aktueller Marktstatus in einer Leiste", contextHelp: "Aktuelle lokale Tool-Werte werden angezeigt; alte oder fehlende Scans werden gekennzeichnet und nicht abgeleitet.",
    coinbaseVolume: "Coinbase-Volumen", eventQuality: "Ereignisqualität", calendarNote: "Die Termine stammen von BLS, Federal Reserve, BEA, Census Bureau und ISM. Konsenswerte bleiben leer, bis eine verifizierte Quelle sie veröffentlicht.",
    modelValidation: "Modellvalidierung", studyReliability: "Zuverlässigkeit der Studie", validationTitle: "Wie stark kann ich dieser Studie vertrauen?", validationHelp: "Die klare Schlussfolgerung steht zuerst. Technische Diagnosen befinden sich unter Methodik anzeigen.", reliabilityCurve: "Wahrscheinlichkeitszuverlässigkeit", reliabilityHelp: "Jede Zeile vergleicht Prognose und tatsächlich beobachtete Quote.", validationVerdict: "Validierungsurteil", bottomLine: "Fazit", technicalValidation: "Technische Validierung", showMethodology: "Methodik anzeigen", hideMethodology: "Methodik ausblenden", conditionalProbability: "bedingte Schätzung", probabilitySplit: "Bullisch {bull}% · Bärisch {bear}% (bei einer gerichteten Bewegung)", probabilityUnavailable: "Keine Richtungsschätzung · aktuelle Evidenz ist nicht eindeutig",
    prospectiveLedger: "Prospektives Schattenprotokoll", prospectiveTitle: "Vor dem Ergebnis eingefrorene Prognosen", prospectiveHelp: "Historische Zeilen sind Simulationen. Dieses Protokoll speichert künftige Prüfpunkte je Modellversion unveränderlich.", modelVersion: "Modellversion", frozenSince: "Eingefroren seit", overlapPolicy: "Überschneidungsregel", ledgerNote: "Ein Prüfpunkt wird automatisch erfasst, wenn die Seite im passenden Zeitfenster geöffnet ist. Dauerhafter Cloud-Speicher wird verwendet, wenn verfügbar.",
    similarCases: "Historische Analogien", similarTitle: "Ähnlichste frühere Ereignisse", similarHelp: "Die Ähnlichkeit nutzt Struktur, Vortag, Range-Position, Überraschung, Impuls, Volumen, Familie und Überschneidungen.", tradeExpectancy: "Automatische Erwartungswertanalyse", expectancyTitle: "Erzeugte das Richtungsmodell eine nutzbare Rendite?", expectancyHelp: "Nur-Lese-Analyse mit T+5m-Einstieg, Ziel, Stop, T+4h-Ausstieg und Kostenannahme.",
    eventSpecific: "Ereignisspezifische Anatomie", eventSpecificHelp: "Die wichtigen Komponenten dieser Berichtsfamilie", provenance: "Datenherkunft und Qualität", optionsImplied: "Optionsimplizite BTC-Bewegung", optionsHelp: "Deribit-Ereignisverfall, Skew, Laufzeitstruktur und Positionierung; Coinbase bleibt Spot-Referenz.", impliedMove: "Implizite 4-Stunden-Bewegung", btcDvol: "BTC DVOL", optionsPositioning: "Optionspositionierung", realizedVsImplied: "Historisch realisiert / impliziert",
    decisionStack: "Was kann die Studie jetzt aussagen?", surpriseRisk: "Überraschungsrisiko vorab", marketRegime: "Aktuelles BTC-Regime", releaseAnatomy: "Ereignisspezifische Auswertung", direction5m: "Erste 5 Minuten", direction1h: "Erste Stunde", direction4h: "Erste 4 Stunden", reversalRisk: "Umkehr 5m → 4h", priorExtremeTest: "Test von Vortageshoch / -tief", largeMoveRisk: "Bewegung von mindestens 1%", eventExpiryRange: "Spanne bis Ereignisverfall", optionSkew: "5% OTM Put/Call-Skew", termStructure: "Volatilitäts-Laufzeitstruktur",
    chooseEvent: "Ereignisstudie auswählen", currentRead: "Aktuelle Modellauswertung", projectedConclusion: "Aktuelle Prognose", nextAction: "Was diese Auswertung bedeutet", reviewEvidence: "Vollständige Evidenz prüfen", preReleaseProbability: "Wahrscheinlichkeit vor Veröffentlichung", postFiveProbability: "Nach den ersten 5 Min."
  });

  function currentStudy() {
    return research && research.studies && research.studies[activeStudyKey] || null;
  }

  function studyEvents() {
    var study = currentStudy();
    return study && Array.isArray(study.events) ? study.events : [];
  }

  // Display filters never change the live model's training sample or recorded forecasts.
  function viewEvents() {
    return global.HistoricalFocus.filter(studyEvents(),selectedYear,activeStudyKey==='ism'?selectedFamily:null);
  }

  function setStatisticsOpen(open) {
    statisticsOpen=open;
    byId('historyStatistics').hidden=!open;
    byId('statisticsToggle').setAttribute('aria-expanded',String(open));
    byId('statisticsToggle').textContent=open?'Hide statistics':'Show statistics';
    if(open)renderCpiOutcomeChart();
  }

  function renderFocus() {
    if(!global.HistoricalFocus || !byId('focusYear'))return;
    var currentYear=global.HistoricalFocus.year();
    var years=Array.from(new Set([currentYear,selectedYear].concat(studyEvents().map(function(e) {return e.date.slice(0,4);})).filter(function(y) {return y!=='all';}))).sort().reverse();
    var picker=byId('focusYear');picker.replaceChildren();
    years.concat(['all']).forEach(function(y) {var option=createElement('option','',y==='all'?'All years':y+(y===currentYear?' (current)':''));option.value=y;picker.appendChild(option);});
    picker.value=selectedYear;
    byId('focusFamilyLabel').hidden=activeStudyKey!=='ism';
    var events=viewEvents(), baseline=global.HistoricalFocus.summarize(events,selectedWindow),summary=baseline;
    var original=historyService && historyService.base.studies[activeStudyKey];
    var releaseMap=new Map((original?original.events.concat(original.upcomingEvents || []):[]).map(function(e) {return [e.id,e];}));
    studyEvents().forEach(function(e) {releaseMap.set(e.id,e);});
    var released=global.HistoricalFocus.filter(Array.from(releaseMap.values()),selectedYear,activeStudyKey==='ism'?selectedFamily:null).filter(function(e) {return Date.parse(e.releaseUtc)<=Date.now();}).sort(function(a,b) {return b.releaseUtc.localeCompare(a.releaseUtc);});
    var macroPicker=byId('focusMacroReference');macroPicker.replaceChildren();
    var latestOption=createElement('option','','Latest in selection');latestOption.value='latest';macroPicker.appendChild(latestOption);
    released.forEach(function(e) {var o=createElement('option','',formatEventDate(e.date));o.value=e.id;macroPicker.appendChild(o);});
    if(macroReferenceId!=='latest' && !released.some(function(e) {return e.id===macroReferenceId;}))macroReferenceId='latest';
    macroPicker.value=macroReferenceId;
    var reference=macroReferenceId==='latest'?released[0]:released.find(function(e) {return e.id===macroReferenceId;});
    var indicator=reference && global.HistoricalFocus.primary(reference),macro=global.HistoricalFocus.reading(indicator);
    var conditional=reference && global.HistoricalFocus.conditional(events,reference,indicator,selectedWindow,activeAsset);
    var conditioned=useMacroReading && macro.complete;
    if(conditioned)summary=conditional;
    var windowLabel=byId('focusWindow').selectedOptions[0].textContent;
    var scope=selectedYear==='all'?'All years':selectedYear;
    setText('focusTitle',global.HistoricalRefresh.ASSETS[activeAsset].short+' · '+(activeStudyKey==='employment'?'Nonfarm payrolls':studyName(currentStudy()))+(activeStudyKey==='ism'?' · '+selectedFamily:'')+' · '+windowLabel);
    var next=(currentStudy().upcomingEvents || []).filter(function(e) {return Date.parse(e.releaseUtc)>Date.now() && (activeStudyKey!=='ism'||e.modelFamily===selectedFamily);}).sort(function(a,b) {return a.releaseUtc.localeCompare(b.releaseUtc);})[0];
    setText('focusNext',next?formatEventDate(next.date)+' · '+(next.releaseTime || next.time || ''):'Date not available');
    setText('focusMacroTitle',reference?formatEventDate(reference.date)+' · '+(indicator?indicator.label:'Release figures unavailable'):'No released event in selection');
    setText('focusMacroDetail',macro.complete?macro.changeLabel+'; '+macro.surpriseLabel.toLowerCase()+'. '+(conditioned?'Summary uses earlier matching '+global.HistoricalRefresh.ASSETS[activeAsset].short+' reactions, excluding this release.':'Summary shows the unconditioned year sample.'):'Previous, forecast and actual are not all archived for this release. Summary remains unconditioned; no release-based direction is assigned.');
    setText('focusBias',summary.bias);
    byId('focusBias').dataset.tone=summary.bias==='Bullish lean'?'positive':summary.bias==='Bearish lean'?'negative':'neutral';
    setText('focusBasis',scope+' · '+summary.n+(conditioned?' earlier matching':' comparable')+' '+(summary.n===1?'release':'releases'));
    setText('readingBasis','Basis of this reading: '+global.HistoricalRefresh.ASSETS[activeAsset].short+' | '+scope+' | '+windowLabel+' | Reference: '+(reference?formatEventDate(reference.date):'none')+' | '+(indicator?indicator.label:'figures unavailable')+' | '+(conditioned?'Earlier matching':'Unconditioned')+' n = '+summary.n);
    setText('focusMedian',summary.n?formatPercent(summary.median,3):'--');
    setText('focusSample',summary.excluded?summary.excluded+' unavailable/incomplete windows excluded':'Completed reaction windows only');
    var pct=function(count) {return summary.n?Math.round(count/summary.n*100)+'%':'--';};
    setText('focusSplit',pct(summary.up)+' up · '+pct(summary.flat)+' near flat · '+pct(summary.down)+' down');
    setText('focusThreshold','Near flat: within '+summary.threshold.toFixed(2)+'% of the release price');
    [['Up',summary.up],['Flat',summary.flat],['Down',summary.down]].forEach(function(v) {byId('focus'+v[0]+'Bar').style.width=(summary.n?v[1]/summary.n*100:0)+'%';});
    byId('focusDistribution').setAttribute('aria-label',summary.up+' up, '+summary.flat+' near flat, '+summary.down+' down');
    setText('focusCaution',(summary.n<5?'Too few matching releases for a directional conclusion. ':summary.n<20?'Small sample. ':'')+(conditioned?'Release-conditioned historical frequencies, not a calibrated forecast.':'Historical tendency is not a live forecast.'));
    setText('focusRecentScope',scope+' · '+windowLabel);
    setText('statisticsScope',scope+' · '+events.length+' observed releases. Frozen model/backtest diagnostics retain their original sample.');
    byId('statisticsEmpty').hidden=!!events.length;
    var recent=byId('focusRecent');recent.replaceChildren();
    baseline.rows.forEach(function(e) {
      var row=createElement('button','focus-recent-row');row.type='button';
      row.appendChild(createElement('span','',formatEventDate(e.date)));
      var ret=global.HistoricalFocus.value(e,selectedWindow), label=createElement('strong','',formatPercent(ret,3));
      label.dataset.tone=ret>summary.threshold?'positive':ret < -summary.threshold?'negative':'neutral';row.appendChild(label);
      row.appendChild(createElement('span','focus-row-result',ret>summary.threshold?'Up':ret < -summary.threshold?'Down':'Near flat'));
      row.setAttribute('aria-label',formatEventDate(e.date)+', '+formatPercent(ret,3)+'. Open event details');
      row.addEventListener('click',function() {setStatisticsOpen(true);historySelectionPinned=true;selectEvent(e.id);byId('historicalSelectedTitle').scrollIntoView({behavior:'smooth',block:'center'});});
      recent.appendChild(row);
    });
    if(!baseline.n)recent.appendChild(createElement('p','focus-empty','No completed '+windowLabel.toLowerCase()+' results for '+scope+'.'));
    var due=original?global.HistoricalFocus.filter(Array.from(new Map(original.events.concat(original.upcomingEvents || []).map(function(e) {return [e.id,e];})).values()),selectedYear,activeStudyKey==='ism'?selectedFamily:null).filter(function(e) {return Date.parse(e.releaseUtc)+8*3600000+300000<=Date.now();}).length:events.length;
    var health=historyService && historyService.health;
    setText('focusDataStatus',Math.max(0,due-events.length)+' missing releases · '+(health && health.lastAttempt?'Checked '+new Date(health.lastAttempt).toLocaleTimeString():'Local archive')+(health && (health.error || health.fatalError)?' · Update warning':''));
  }

  function configureFocus() {
    var controls=byId('focusControls');
    controls.prepend(byId('historicalEventType').closest('label'));
    controls.prepend(byId('historicalAsset').closest('label'));
    byId('statisticsToggle').addEventListener('click',function() {setStatisticsOpen(!statisticsOpen);});
    byId('focusYear').addEventListener('change',function() {selectedYear=this.value;currentReactionYear=selectedYear;macroReferenceId='latest';historySelectionPinned=false;renderHistory();});
    byId('focusWindow').addEventListener('change',function() {selectedWindow=this.value;renderHistory();});
    byId('focusFamily').addEventListener('change',function() {selectedFamily=this.value;macroReferenceId='latest';historySelectionPinned=false;renderHistory();});
    byId('focusUseMacro').addEventListener('change',function() {useMacroReading=this.checked;renderFocus();});
    byId('focusMacroReference').addEventListener('change',function() {macroReferenceId=this.value;renderFocus();});
    byId('releaseChart').addEventListener('toggle',renderCpiOutcomeChart);
  }

  function languageLocale() {
    return currentLanguage === "es" ? "es-US" : currentLanguage === "de" ? "de-DE" : "en-US";
  }

  function studyName(study) {
    if (!study) return "Event";
    if (currentLanguage === "es") return ({ cpi: "IPC", ppi: "IPP", fomc: "FOMC", employment: "Empleo", pce: "PCE subyacente", retail: "Ventas minoristas", ism: "ISM", gdp: "PIB anticipado" })[study.type] || study.shortLabel;
    if (currentLanguage === "de") return ({ cpi: "VPI", ppi: "EPI", fomc: "FOMC", employment: "Arbeitsmarkt", pce: "Kern-PCE", retail: "Einzelhandel", ism: "ISM", gdp: "BIP Vorab" })[study.type] || study.shortLabel;
    return study.shortLabel;
  }

  function t(key, values) {
    var dictionary = translations[currentLanguage] || translations.en;
    var text = dictionary[key] || translations.en[key] || key;
    Object.keys(values || {}).forEach(function (name) { text = text.replaceAll("{" + name + "}", values[name]); });
    return key === 'correlationNav' ? text : assetCopy(text);
  }

  function assetCopy(value) {
    if (activeAsset === 'BTC' || !global.HistoricalRefresh) return String(value);
    var asset = global.HistoricalRefresh.ASSETS[activeAsset];
    return String(value).replace(/Coinbase Exchange BTC-USD spot candles|Coinbase BTC-USD|BTC-USD/g, asset.label).replace(/\bBTC\b/g, asset.short);
  }

  function byId(id) {
    return document ? document.getElementById(id) : null;
  }

  function setText(id, value) {
    var element = byId(id);
    if (element) element.textContent = value == null ? "—" : assetCopy(value);
  }

  function createElement(tag, className, value) {
    var element = document.createElement(tag);
    if (className) element.className = className;
    if (value != null) element.textContent = assetCopy(value);
    return element;
  }

  function formatMoney(value) {
    if (!Number.isFinite(value)) return "N/A";
    return "$" + value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function formatPercent(value, digits) {
    if (!Number.isFinite(value)) return "N/A";
    var places = Number.isFinite(digits) ? digits : 2;
    return (value > 0 ? "+" : "") + value.toFixed(places) + "%";
  }

  function formatCpi(value) {
    return Number.isFinite(value) ? value.toFixed(1) + "%" : "N/A";
  }

  function formatIndicator(value, unit) {
    if (!Number.isFinite(value)) return "N/A";
    if (unit === "K") return Math.round(value).toLocaleString(languageLocale()) + "K";
    if (unit === "bp") return (value > 0 ? "+" : "") + Math.round(value) + " bp";
    if (unit === "%") return value.toFixed(1) + "%";
    return value.toLocaleString(languageLocale());
  }

  function cpiResult(actual, expected) {
    if (!Number.isFinite(actual) || !Number.isFinite(expected)) return { label: "Unavailable", tone: "neutral" };
    if (Math.abs(actual - expected) < 0.0001) return { label: "In line", tone: "neutral" };
    return actual > expected
      ? { label: "Above estimate", tone: "hot" }
      : { label: "Below estimate", tone: "cool" };
  }

  function probability(successes, sampleSize) {
    return sampleSize ? (successes / sampleSize) * 100 : 0;
  }

  function wilsonInterval(successes, sampleSize) {
    var z = 1.96;
    var p;
    var denominator;
    var center;
    var margin;
    if (!sampleSize) return { low: 0, high: 0 };
    p = successes / sampleSize;
    denominator = 1 + (z * z) / sampleSize;
    center = (p + (z * z) / (2 * sampleSize)) / denominator;
    margin = (z / denominator) * Math.sqrt((p * (1 - p) / sampleSize) + ((z * z) / (4 * sampleSize * sampleSize)));
    return { low: Math.max(0, (center - margin) * 100), high: Math.min(100, (center + margin) * 100) };
  }

  function confidenceLabel(sampleSize) {
    if (sampleSize <= 3) return "Very low confidence";
    if (sampleSize <= 10) return "Low confidence";
    if (sampleSize <= 30) return "Moderate confidence";
    return "Higher confidence";
  }

  function outcomeTone(value) {
    var normalized = String(value || "").toLowerCase();
    if (normalized.indexOf("full support") !== -1 || normalized.indexOf("directional support") !== -1 || normalized === "continuation") return "positive";
    if (normalized.indexOf("contradiction") !== -1) return "negative";
    if (normalized.indexOf("partial") !== -1) return "caution";
    return "neutral";
  }

  function surpriseTone(event) {
    var key = String(event && event.surpriseKey || "");
    if (key.indexOf("mixed") !== -1 || key.indexOf("incomplete") !== -1) return "caution";
    if (key.indexOf("hotter") !== -1 || key.indexOf("hawkish") !== -1 || key.indexOf("stronger") !== -1) return "negative";
    if (key.indexOf("cooler") !== -1 || key.indexOf("dovish") !== -1 || key.indexOf("weaker") !== -1) return "positive";
    return "neutral";
  }

  function localizedSurprise(event) {
    var key = String(event && event.surpriseKey || "");
    var labels = {
      es: {
        all_in_line: "Todos los datos en línea", cooler: "Más frío de lo esperado", cooler_core: "Subyacente más frío", cooler_headline: "General más frío", slightly_cooler_core: "Subyacente ligeramente más frío", hotter: "Más caliente de lo esperado", hotter_headline: "General más caliente", mixed: "Publicación mixta", incomplete_cooler_yoy: "Interanual más frío · datos limitados",
        hawkish_surprise: "Sorpresa restrictiva", dovish_surprise: "Sorpresa expansiva", hold_inline: "Pausa · en línea", hike_inline: "Subida · en línea", cut_inline: "Recorte · en línea",
        stronger: "Más fuerte de lo esperado", weaker: "Más débil de lo esperado", slightly_stronger: "Ligeramente más fuerte", slightly_weaker: "Ligeramente más débil", incomplete_release: "Publicación sin consenso completo"
      },
      de: {
        all_in_line: "Alle Werte erwartungsgemäß", cooler: "Kühler als erwartet", cooler_core: "Kernrate kühler", cooler_headline: "Gesamtrate kühler", slightly_cooler_core: "Kernrate leicht kühler", hotter: "Heißer als erwartet", hotter_headline: "Gesamtrate heißer", mixed: "Gemischte Veröffentlichung", incomplete_cooler_yoy: "Jahresrate kühler · begrenzte Daten",
        hawkish_surprise: "Restriktive Überraschung", dovish_surprise: "Lockerungsüberraschung", hold_inline: "Pause · erwartungsgemäß", hike_inline: "Anhebung · erwartungsgemäß", cut_inline: "Senkung · erwartungsgemäß",
        stronger: "Stärker als erwartet", weaker: "Schwächer als erwartet", slightly_stronger: "Leicht stärker", slightly_weaker: "Leicht schwächer", incomplete_release: "Veröffentlichung ohne vollständigen Konsens"
      }
    };
    Object.assign(labels.es, { in_line: "En línea", consensus_unavailable: "Consenso no disponible" });
    Object.assign(labels.de, { in_line: "Erwartungsgemäß", consensus_unavailable: "Konsens nicht verfügbar" });
    return labels[currentLanguage] && labels[currentLanguage][key] || event.surpriseLabel;
  }

  function localizedIndicatorLabel(indicator) {
    var labels = {
      es: { headline_mom: "IPC general mensual", headline_yoy: "IPC general interanual", core_mom: "IPC subyacente mensual", core_yoy: "IPC subyacente interanual", ppi_mom: "IPP general mensual", ppi_yoy: "IPP general interanual", core_ppi_mom: "IPP subyacente mensual", core_ppi_yoy: "IPP subyacente interanual", interest_rate: "Límite superior de fondos federales", decision_change_bp: "Cambio de la decisión", interest_rate_projection_current: "Proyección de tasa de fin de año", nonfarm_payrolls: "Nóminas no agrícolas", unemployment_rate: "Tasa de desempleo", average_hourly_earnings_mom: "Ganancias por hora mensuales", average_hourly_earnings_yoy: "Ganancias por hora interanuales" },
      de: { headline_mom: "Gesamt-VPI monatlich", headline_yoy: "Gesamt-VPI jährlich", core_mom: "Kern-VPI monatlich", core_yoy: "Kern-VPI jährlich", ppi_mom: "Gesamt-EPI monatlich", ppi_yoy: "Gesamt-EPI jährlich", core_ppi_mom: "Kern-EPI monatlich", core_ppi_yoy: "Kern-EPI jährlich", interest_rate: "Obergrenze des Leitzinses", decision_change_bp: "Änderung der Entscheidung", interest_rate_projection_current: "Jahresend-Zinsprojektion", nonfarm_payrolls: "Beschäftigung außerhalb Landwirtschaft", unemployment_rate: "Arbeitslosenquote", average_hourly_earnings_mom: "Stundenlöhne monatlich", average_hourly_earnings_yoy: "Stundenlöhne jährlich" }
    };
    Object.assign(labels.es, { core_pce_mom: "PCE subyacente mensual", core_pce_yoy: "PCE subyacente interanual", pce_mom: "PCE general mensual", pce_yoy: "PCE general interanual", personal_income_mom: "Ingresos personales mensuales", personal_spending_mom: "Gastos personales mensuales", retail_sales_mom: "Ventas minoristas mensuales", retail_sales_ex_autos_mom: "Ventas sin autos mensuales", retail_control_group_mom: "Grupo de control minorista", retail_sales_yoy: "Ventas minoristas interanuales", ism_pmi: "PMI de ISM", ism_prices: "Precios de ISM", ism_employment: "Empleo de ISM", ism_new_orders: "Nuevos pedidos de ISM", gdp_qoq_advance: "PIB trimestral · anticipado", core_pce_prices_qoq_advance: "Precios PCE subyacentes · anticipado", pce_prices_qoq_advance: "Precios PCE · anticipado" });
    Object.assign(labels.de, { core_pce_mom: "Kern-PCE monatlich", core_pce_yoy: "Kern-PCE jährlich", pce_mom: "PCE monatlich", pce_yoy: "PCE jährlich", personal_income_mom: "Persönliches Einkommen monatlich", personal_spending_mom: "Persönliche Ausgaben monatlich", retail_sales_mom: "Einzelhandelsumsätze monatlich", retail_sales_ex_autos_mom: "Einzelhandel ohne Autos", retail_control_group_mom: "Einzelhandels-Kontrollgruppe", retail_sales_yoy: "Einzelhandel jährlich", ism_pmi: "ISM-PMI", ism_prices: "ISM-Preise", ism_employment: "ISM-Beschäftigung", ism_new_orders: "ISM-Auftragseingang", gdp_qoq_advance: "BIP QoQ · Vorab", core_pce_prices_qoq_advance: "Kern-PCE-Preise · Vorab", pce_prices_qoq_advance: "PCE-Preise · Vorab" });
    return labels[currentLanguage] && labels[currentLanguage][indicator.key] || indicator.label;
  }

  function reactionTone(value) {
    if (!Number.isFinite(value) || Math.abs(value) < 0.05) return "neutral";
    return value > 0 ? "positive" : "negative";
  }

  function setPill(id, label, tone) {
    var element = byId(id);
    if (!element) return;
    element.textContent = label;
    element.dataset.tone = tone || outcomeTone(label);
  }

  function priceDirection(value, threshold) {
    var minimum = Number.isFinite(threshold) ? threshold : 0.25;
    if (value > minimum) return "up";
    if (value < -minimum) return "down";
    return "flat";
  }

  function impulseDirection(value) {
    return priceDirection(value, 0.05);
  }

  function releaseRangeLocation(event) {
    var previous = event && event.price && event.price.previousDay;
    var range = previous ? previous.high - previous.low : 0;
    return range > 0 ? (event.price.release - previous.low) / range : 0.5;
  }

  function historicalPriceSetup(event) {
    var previousDirection = priceDirection(event.price.previousDay.returnPct);
    var location = releaseRangeLocation(event);
    if (previousDirection === "down") {
      return { key: "red_previous_day", direction: "up", label: "Bullish rebound lean", condition: "Previous day closed down" };
    }
    if (previousDirection === "up" && location >= 0.75) {
      return { key: "green_upper_quartile", direction: "down", label: "Bearish exhaustion lean", condition: "Previous day closed up and release was in its upper quartile" };
    }
    if (previousDirection === "up") {
      return { key: "green_other", direction: null, label: "No clear trade", condition: "Previous day closed up away from its upper quartile" };
    }
    return { key: "no_edge", direction: null, label: "No clear trade", condition: "Previous day was near flat" };
  }

  function historicalLiveSetup(event) {
    if (event && event.type === "cpi") {
      var contextDirection = priceDirection(event.checkpoints && event.checkpoints.t24 && event.checkpoints.t24.contextReturnPct);
      var previousDirection = priceDirection(event.price.previousDay.returnPct);
      if (contextDirection === "up" && previousDirection === "down") return { key: "bullish_countertrend", direction: "up" };
      if (contextDirection === "down" && previousDirection === "up") return { key: "bearish_countertrend", direction: "down" };
      return { key: "cpi_no_countertrend", direction: null };
    }
    return historicalPriceSetup(event);
  }

  function setupSubset(events, key) {
    return events.filter(function (event) { return historicalPriceSetup(event).key === key; });
  }

  function directionalSuccesses(events, direction) {
    return events.filter(function (event) { return priceDirection(event.price.first4h.returnPct) === direction; }).length;
  }

  function scoreFrozenRule(events) {
    return events.reduce(function (summary, event) {
      var setup = historicalPriceSetup(event);
      var actual = priceDirection(event.price.first4h.returnPct);
      if (!setup.direction || actual === "flat") return summary;
      summary.total += 1;
      if (actual === setup.direction) summary.correct += 1;
      return summary;
    }, { correct: 0, total: 0 });
  }

  function buildProbabilityScenarios(events) {
    var redDay = setupSubset(events, "red_previous_day");
    var greenUpper = setupSubset(events, "green_upper_quartile");
    var confirmedRed = redDay.filter(function (event) { return impulseDirection(event.price.first5m.returnPct) === "up"; });
    var validation = scoreFrozenRule(events.filter(function (event) { return event.date.indexOf("2024-") === 0; }));
    var qualifying = events.filter(function (event) { return event.structure.qualifying; });
    return [
      { title: "Red previous day → BTC up", subtitle: "Provisional pre-release rebound lean", successes: directionalSuccesses(redDay, "up"), sampleSize: redDay.length, tone: "positive" },
      { title: "Green day near high → BTC down", subtitle: "Provisional upper-quartile exhaustion lean", successes: directionalSuccesses(greenUpper, "down"), sampleSize: greenUpper.length, tone: "negative" },
      { title: "Red day + green first 5m", subtitle: "Bullish release confirmation", successes: directionalSuccesses(confirmedRed, "up"), sampleSize: confirmedRed.length, tone: "positive" },
      { title: "At least a 1% four-hour move", subtitle: "Direction-neutral event volatility", successes: events.filter(function (event) { return Math.abs(event.price.first4h.returnPct) >= 1; }).length, sampleSize: events.length, tone: "caution" },
      { title: "Frozen rule in 2024", subtitle: "Older-year directional validation", successes: validation.correct, sampleSize: validation.total, tone: "caution" },
      { title: "Structural continuation", subtitle: "60h / 12h countertrend thesis", successes: qualifying.filter(function (event) { return event.structure.continuation; }).length, sampleSize: qualifying.length, tone: "caution" }
    ];
  }

  function renderProbabilities() {
    var container = byId("historicalProbabilityGrid");
    if (!container) return;
    container.replaceChildren();
    buildProbabilityScenarios(viewEvents()).forEach(function (scenario) {
      var interval = wilsonInterval(scenario.successes, scenario.sampleSize);
      var card = createElement("article", "historical-probability-card");
      var heading = createElement("div", "historical-probability-heading");
      var titleWrap = createElement("div");
      card.dataset.tone = scenario.tone;
      titleWrap.appendChild(createElement("h4", "", scenario.title));
      titleWrap.appendChild(createElement("p", "", scenario.subtitle));
      heading.appendChild(titleWrap);
      heading.appendChild(createElement("strong", "historical-probability-value", Math.round(probability(scenario.successes, scenario.sampleSize)) + "%"));
      card.appendChild(heading);
      card.appendChild(createElement("p", "historical-probability-evidence", scenario.successes + " of " + scenario.sampleSize + " observed cases"));
      card.appendChild(createElement("p", "historical-probability-range", "95% interval " + Math.round(interval.low) + "%–" + Math.round(interval.high) + "%"));
      card.appendChild(createElement("span", "historical-probability-confidence", confidenceLabel(scenario.sampleSize)));
      container.appendChild(card);
    });
  }

  function flowContext(event) {
    var context = String(event && event.structure && event.structure.contextDirection || "").toLowerCase();
    if (context.indexOf("down") === 0) return "bearish";
    if (context.indexOf("up") === 0) return "bullish";
    return "flat";
  }

  function eventFourHourDirection(event) {
    return priceDirection(event.price.first4h.returnPct);
  }

  function flowSubset(events, category) {
    return events.filter(function (event) {
      var key = String(event.surpriseKey || "");
      if (category === "inline") return key === "all_in_line";
      if (category === "cooler") return key.indexOf("cooler") !== -1 && key.indexOf("mixed") === -1 && key.indexOf("incomplete") === -1;
      if (category === "hotter") return key.indexOf("hotter") !== -1 && key.indexOf("mixed") === -1 && key.indexOf("incomplete") === -1;
      return key.indexOf("mixed") !== -1 || key.indexOf("incomplete") !== -1;
    });
  }

  function directionCount(events, direction) {
    return events.filter(function (event) { return eventFourHourDirection(event) === direction; }).length;
  }

  function chartActualDirection(event) {
    return priceDirection(event.price.first4h.returnPct);
  }

  function buildEventProjection(event, events) {
    var checkpoint = Array.isArray(event.predictionHistory) && event.predictionHistory.find(function (item) { return item.stage === "t5"; });
    if (checkpoint) {
      return {
        direction: checkpoint.direction,
        label: checkpoint.direction ? checkpoint.quality + " · " + checkpoint.label : "No clear walk-forward call",
        quality: checkpoint.quality,
        evidence: checkpoint.sampleSize ? checkpoint.successes + " of " + checkpoint.sampleSize + " earlier comparable forecasts matched (" + checkpoint.probability + "%)." : "No earlier comparable forecasts were available at this checkpoint."
      };
    }
    var setup = historicalPriceSetup(event);
    var subset = setupSubset(events, setup.key);
    var successes = setup.direction ? directionalSuccesses(subset, setup.direction) : 0;
    var observed = subset.length ? Math.round(probability(successes, subset.length)) : 0;
    if (!setup.direction) {
      return {
        direction: null,
        label: "No clear pre-release trade",
        evidence: setup.condition + "; the expanded sample has not established a stable directional edge."
      };
    }
    return {
      direction: setup.direction,
      label: setup.label,
      evidence: successes + " of " + subset.length + " comparable cases moved " + setup.direction + " over four hours (" + observed + "%)."
    };
  }

  function buildCpiChartPoints(events) {
    return events.map(function (event) {
      var projection = buildEventProjection(event, events);
      var actualDirection = chartActualDirection(event);
      var outcome = "no-call";
      if (projection.direction) outcome = projection.direction === actualDirection ? "matched" : "contradicted";
      return {
        event: event,
        actualReturn: event.price.first4h.returnPct,
        actualDirection: actualDirection,
        projection: projection,
        outcome: outcome
      };
    });
  }

  function buildQuickRead(trend, liquidityMove) {
    if (trend === "bullish" && liquidityMove === "down") {
      return {
        tone: "bullish",
        label: "DATA IS BULLISH",
        detail: "The previous day hunted long liquidity against an accumulating bullish structure. The continuation model projects a return upward after an in-line CPI release."
      };
    }
    if (trend === "bearish" && liquidityMove === "up") {
      return {
        tone: "bearish",
        label: "DATA IS BEARISH",
        detail: "The previous day hunted short liquidity against a distributing bearish structure. The continuation model projects a return downward after an in-line CPI release."
      };
    }
    return {
      tone: "caution",
      label: "NO QUALIFYING SETUP",
      detail: "The previous-day move follows the prior structure instead of moving against it, so this CPI continuation study does not assign a directional call."
    };
  }

  function renderQuickRead() {
    var trend = byId("quickReadTrend");
    var liquidityMove = byId("quickReadLiquidityMove");
    var container = byId("quickReadResult");
    var result;
    if (!trend || !liquidityMove || !container) return;
    result = buildQuickRead(trend.value, liquidityMove.value);
    container.dataset.tone = result.tone;
    setText("quickReadResultLabel", result.label);
    setText("quickReadResultDetail", result.detail);
  }

  function bindQuickRead() {
    [byId("quickReadTrend"), byId("quickReadLiquidityMove")].forEach(function (element) {
      if (element) element.addEventListener("change", renderQuickRead);
    });
    renderQuickRead();
  }

  function newYorkDateKey(value) {
    var parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(value);
    var values = {};
    parts.forEach(function (part) { values[part.type] = part.value; });
    return values.year + "-" + values.month + "-" + values.day;
  }

  function newYorkLocalTime(dateKey, hour, minute) {
    var fields = dateKey.split("-").map(Number);
    var desired = Date.UTC(fields[0], fields[1] - 1, fields[2], hour, minute || 0, 0);
    var guess = desired;
    var formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    });
    for (var pass = 0; pass < 3; pass += 1) {
      var values = {};
      formatter.formatToParts(new Date(guess)).forEach(function (part) { values[part.type] = part.value; });
      var observed = Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day), Number(values.hour), Number(values.minute), Number(values.second));
      guess += desired - observed;
    }
    return guess;
  }

  function eventSchedule() {
    var schedule = [];
    var byDate = {};
    var study = currentStudy();
    studyEvents().forEach(function (event) {
      byDate[event.date] = {
        id: event.id,
        type: study.type,
        label: study.shortLabel,
        date: event.date,
        dateLabel: event.dateLabel,
        time: event.releaseTime,
        releaseUtc: event.releaseUtc,
        historical: true
      };
    });
    (study.upcomingEvents || []).forEach(function (event) { byDate[event.date] = event; });
    Object.keys(byDate).forEach(function (date) { schedule.push(byDate[date]); });
    return schedule.sort(function (left, right) { return Date.parse(left.releaseUtc) - Date.parse(right.releaseUtc); });
  }

  function activeOrNextEvent(now) {
    var nowTime = now.getTime();
    var schedule = eventSchedule();
    var active = schedule.find(function (event) {
      var release = Date.parse(event.releaseUtc);
      var activeWindow = event.historical ? (4 * 60 * 60 * 1000) + (5 * 60 * 1000) : 16 * 60 * 60 * 1000;
      return release <= nowTime && nowTime < release + activeWindow;
    });
    return active || schedule.find(function (event) { return Date.parse(event.releaseUtc) > nowTime; }) || null;
  }

  function summarizeLiveCandles(candles, start, end) {
    var rows = candles.filter(function (candle) { return candle.openTime >= start && candle.openTime < end; });
    if (!rows.length) return null;
    return {
      open: rows[0].open,
      high: Math.max.apply(null, rows.map(function (row) { return row.high; })),
      low: Math.min.apply(null, rows.map(function (row) { return row.low; })),
      close: rows[rows.length - 1].close,
      returnPct: ((rows[rows.length - 1].close / rows[0].open) - 1) * 100,
      count: rows.length
    };
  }

  function priorNewYorkDate(dateKey) {
    return newYorkDateKey(new Date(newYorkLocalTime(dateKey, 0, 0) - 60 * 1000));
  }

  function fetchLiveBtcSnapshot(now, cpiEvent) {
    var end = now.getTime();
    var start = end - (78 * 60 * 60 * 1000);
    var granularitySeconds = 300;
    var intervalMs = granularitySeconds * 1000;
    var chunkMs = 24 * 60 * 60 * 1000;
    var requests = [];
    var cursor;
    for (cursor = start; cursor < end; cursor += chunkMs) {
      (function (chunkStart, chunkEnd) {
        var query = new URLSearchParams({
          granularity: String(granularitySeconds),
          start: new Date(chunkStart).toISOString(),
          end: new Date(chunkEnd).toISOString()
        });
        requests.push(global.fetch(COINBASE_CANDLES_URL + "?" + query.toString(), { cache: "no-store" })
          .then(function (response) {
            if (!response.ok) throw new Error("Coinbase market data returned " + response.status);
            return response.json();
          }));
      }(cursor, Math.min(end, cursor + chunkMs)));
    }
    return Promise.all(requests)
      .then(function (payloads) {
        var unique = new Map();
        payloads.forEach(function (rows) {
          rows.forEach(function (row) {
            var openTime = Number(row[0]) * 1000;
            unique.set(openTime, {
              openTime: openTime,
              open: Number(row[3]),
              high: Number(row[2]),
              low: Number(row[1]),
              close: Number(row[4]),
              volume: Number(row[5]),
              closeTime: openTime + intervalMs - 1
            });
          });
        });
        var candles = Array.from(unique.values())
          .filter(function (candle) { return candle.openTime >= start && candle.closeTime < end; })
          .sort(function (left, right) { return left.openTime - right.openTime; });
        var latest = candles[candles.length - 1];
        var nowKey = newYorkDateKey(now);
        var cpiKey = cpiEvent.date;
        var cpiPriorKey = priorNewYorkDate(cpiKey);
        var analysisDateKey;
        var analysisEnd;
        var partialDay = false;
        if (nowKey === cpiPriorKey) {
          analysisDateKey = cpiPriorKey;
          analysisEnd = end;
          partialDay = true;
        } else if (nowKey === cpiKey) {
          analysisDateKey = cpiPriorKey;
          analysisEnd = newYorkLocalTime(cpiKey, 0, 0);
        } else {
          analysisDateKey = priorNewYorkDate(nowKey);
          analysisEnd = newYorkLocalTime(nowKey, 0, 0);
        }
        var analysisStart = newYorkLocalTime(analysisDateKey, 0, 0);
        var previousDay = summarizeLiveCandles(candles, analysisStart, analysisEnd);
        var context60h = summarizeLiveCandles(candles, end - (72 * 60 * 60 * 1000), end - (12 * 60 * 60 * 1000));
        var recent12h = summarizeLiveCandles(candles, end - (12 * 60 * 60 * 1000), end);
        if (!latest || !previousDay || !context60h || !recent12h) throw new Error("Not enough live candles to calculate the setup");
        return {
          candles: candles,
          latestPrice: latest.close,
          latestCloseTime: latest.closeTime,
          previousDay: previousDay,
          previousDayDate: analysisDateKey,
          previousDayPartial: partialDay,
          context60h: context60h,
          recent12h: recent12h
        };
      });
  }

  function liveSetup(snapshot) {
    var study = currentStudy();
    var eventLabel = study ? study.shortLabel : "event";
    var previousDirection = priceDirection(snapshot.previousDay.returnPct);
    var contextDirection = priceDirection(snapshot.context60h.returnPct);
    var range = snapshot.previousDay.high - snapshot.previousDay.low;
    var location = range > 0 ? (snapshot.latestPrice - snapshot.previousDay.low) / range : 0.5;
    if (study && study.type === "cpi") {
      if (contextDirection === "up" && previousDirection === "down") {
        return { key: "bullish_countertrend", direction: "up", tone: "bullish", label: "PROVISIONAL BULLISH", condition: "BTC has a bullish 60-hour structure while the analyzed day moved down against it, matching the CPI countertrend-liquidity setup.", location: location };
      }
      if (contextDirection === "down" && previousDirection === "up") {
        return { key: "bearish_countertrend", direction: "down", tone: "bearish", label: "PROVISIONAL BEARISH", condition: "BTC has a bearish 60-hour structure while the analyzed day moved up against it, matching the CPI countertrend-liquidity setup.", location: location };
      }
      return { key: "cpi_no_countertrend", direction: null, tone: "neutral", label: "NO CLEAR TRADE", condition: "The 60-hour structure and analyzed-day move do not form the opposite-direction CPI setup found in the strongest CPI subset.", location: location };
    }
    var priceBaseline = study && study.validation && study.validation.baselines && study.validation.baselines.priceOnly;
    if (!priceBaseline || priceBaseline.sampleSize < 12 || priceBaseline.accuracyPct < 60) {
      return { key: "no_validated_pre_event_rule", direction: null, tone: "neutral", label: "NO CLEAR TRADE", condition: "This event family has not shown a reliable pre-release price-only rule. The tool waits for the reported data and first completed five-minute candle.", location: location };
    }
    if (previousDirection === "down") {
      return { key: "red_previous_day", direction: "up", tone: "bullish", label: "BULLISH LEAN", condition: "The analyzed day is red, which historically favors a four-hour rebound after " + eventLabel + ".", location: location };
    }
    if (previousDirection === "up" && location >= 0.75) {
      return { key: "green_upper_quartile", direction: "down", tone: "bearish", label: "BEARISH LEAN", condition: "The analyzed day is green and BTC is in or above its upper quartile, matching the exhaustion branch.", location: location };
    }
    return { key: previousDirection === "up" ? "green_other" : "no_edge", direction: null, tone: "neutral", label: "NO CLEAR TRADE", condition: previousDirection === "up" ? "The day is green, but BTC is not in the upper-quartile exhaustion zone. The older validation sample did not confirm a stable edge here." : "The analyzed day is near flat, so the price-only model has no directional edge.", location: location };
  }

  function liveHistoricalEvidence(setup, firstFiveDirection, upcomingEvent) {
    var subset = studyEvents().filter(function (event) { return historicalLiveSetup(event).key === setup.key; });
    if (upcomingEvent && upcomingEvent.modelFamily) {
      subset = subset.filter(function (event) { return !event.modelFamily || event.modelFamily === upcomingEvent.modelFamily; });
    }
    if (upcomingEvent) {
      var overlapState = Boolean(upcomingEvent.overlaps && upcomingEvent.overlaps.length);
      subset = subset.filter(function (event) { return Boolean(event.overlaps && event.overlaps.length) === overlapState; });
    }
    if (!setup.direction) return { subset: subset, successes: 0, sampleSize: subset.length, rate: null, interval: null };
    subset = subset.filter(function (event) { return priceDirection(event.price.first4h.returnPct) !== "flat"; });
    if (firstFiveDirection === setup.direction) {
      subset = subset.filter(function (event) { return impulseDirection(event.price.first5m.returnPct) === setup.direction; });
    }
    var successes = directionalSuccesses(subset, setup.direction);
    return {
      subset: subset,
      successes: successes,
      sampleSize: subset.length,
      rate: subset.length ? probability(successes, subset.length) : null,
      interval: subset.length ? wilsonInterval(successes, subset.length) : null
    };
  }

  function liveFirstFiveEvidence(direction, upcomingEvent) {
    var subset = studyEvents().filter(function (event) {
      if (impulseDirection(event.price.first5m.returnPct) !== direction) return false;
      if (priceDirection(event.price.first4h.returnPct) === "flat") return false;
      if (upcomingEvent && upcomingEvent.modelFamily && event.modelFamily && event.modelFamily !== upcomingEvent.modelFamily) return false;
      return Boolean(event.overlaps && event.overlaps.length) === Boolean(upcomingEvent && upcomingEvent.overlaps && upcomingEvent.overlaps.length);
    });
    var successes = directionalSuccesses(subset, direction);
    return {
      subset: subset,
      successes: successes,
      sampleSize: subset.length,
      rate: subset.length ? probability(successes, subset.length) : null,
      interval: subset.length ? wilsonInterval(successes, subset.length) : null
    };
  }

  function probabilityProjection(direction, evidence, basis) {
    if (!direction || !evidence || !evidence.sampleSize) {
      return { available: false, direction: null, probability: null, bullish: null, bearish: null, evidence: evidence || { successes: 0, sampleSize: 0, interval: null }, basis: basis };
    }
    var continuationProbability = betaProbability(evidence.successes, evidence.sampleSize);
    var bullish = direction === "up" ? continuationProbability : 100 - continuationProbability;
    var bearish = 100 - bullish;
    var projectedDirection = bullish === bearish ? null : bullish > bearish ? "up" : "down";
    var projectedProbability = Math.max(bullish, bearish);
    var rawInterval = evidence.interval;
    var interval = rawInterval;
    var projectedSuccesses = evidence.successes;
    if (projectedDirection && projectedDirection !== direction) {
      projectedSuccesses = evidence.sampleSize - evidence.successes;
      interval = rawInterval ? { low: 100 - rawInterval.high, high: 100 - rawInterval.low } : null;
    }
    return {
      available: true,
      direction: projectedDirection,
      probability: projectedProbability,
      bullish: bullish,
      bearish: bearish,
      evidence: {
        subset: evidence.subset || [],
        successes: projectedSuccesses,
        sampleSize: evidence.sampleSize,
        rate: projectedProbability,
        interval: interval
      },
      basis: basis
    };
  }

  function directionalRowsProjection(rows, basis) {
    var eligible = (rows || []).filter(function (event) { return priceDirection(event.price.first4h.returnPct) !== "flat"; });
    var bullish = eligible.filter(function (event) { return priceDirection(event.price.first4h.returnPct) === "up"; }).length;
    return probabilityProjection("up", {
      subset: eligible,
      successes: bullish,
      sampleSize: eligible.length,
      rate: eligible.length ? probability(bullish, eligible.length) : null,
      interval: eligible.length ? wilsonInterval(bullish, eligible.length) : null
    }, basis);
  }

  function preReleaseProbabilityProjection(snapshot, upcomingEvent, setup) {
    if (setup.direction) {
      return probabilityProjection(setup.direction, liveHistoricalEvidence(setup, null, upcomingEvent), "pre-release setup + historical overlap cases");
    }
    var comparison = comparableOutcomeRows(liveMarketRegime(snapshot), upcomingEvent);
    return directionalRowsProjection(comparison.rows, "pre-release market regime + " + comparison.label);
  }

  function postFiveProbabilityProjection(firstFiveDirection, upcomingEvent) {
    if (firstFiveDirection === "up" || firstFiveDirection === "down") {
      return probabilityProjection(firstFiveDirection, liveFirstFiveEvidence(firstFiveDirection, upcomingEvent), "first completed five-minute candle + historical overlap cases");
    }
    var rows = studyEvents().filter(function (event) {
      if (impulseDirection(event.price.first5m.returnPct) !== "flat") return false;
      if (upcomingEvent && upcomingEvent.modelFamily && event.modelFamily && event.modelFamily !== upcomingEvent.modelFamily) return false;
      return Boolean(event.overlaps && event.overlaps.length) === Boolean(upcomingEvent && upcomingEvent.overlaps && upcomingEvent.overlaps.length);
    });
    return directionalRowsProjection(rows, "flat first five-minute candle + historical overlap cases");
  }

  function median(values) {
    var sorted = values.slice().sort(function (left, right) { return left - right; });
    var midpoint = Math.floor(sorted.length / 2);
    if (!sorted.length) return 0;
    return sorted.length % 2 ? sorted[midpoint] : (sorted[midpoint - 1] + sorted[midpoint]) / 2;
  }

  function betaProbability(successes, sampleSize) {
    return sampleSize ? Math.round(((successes + 2) / (sampleSize + 4)) * 100) : null;
  }

  function liveMarketRegime(snapshot) {
    var rows = studyEvents();
    var historicalRanges = rows.map(function (event) { return event.marketRegime && event.marketRegime.previousDayRangePct; }).filter(Number.isFinite);
    var benchmark = median(historicalRanges);
    var rangePct = snapshot.previousDay.open > 0 ? ((snapshot.previousDay.high - snapshot.previousDay.low) / snapshot.previousDay.open) * 100 : null;
    var contextReturn = snapshot.context60h.returnPct;
    var trend = contextReturn > 0.75 ? "uptrend" : contextReturn < -0.75 ? "downtrend" : "range";
    var volatility = Number.isFinite(rangePct) && Number.isFinite(benchmark) && rangePct >= benchmark ? "high-vol" : "low-vol";
    var range = snapshot.previousDay.high - snapshot.previousDay.low;
    var location = range > 0 ? (snapshot.latestPrice - snapshot.previousDay.low) / range : 0.5;
    var locationBucket = location >= 0.67 ? "upper" : location <= 0.33 ? "lower" : "middle";
    return { trend: trend, volatility: volatility, location: locationBucket, rangePct: rangePct, benchmark: benchmark, label: trend + " · " + volatility + " · " + locationBucket + " range" };
  }

  function comparableOutcomeRows(regime, upcomingEvent) {
    var familyRows = studyEvents().filter(function (event) {
      if (upcomingEvent && upcomingEvent.modelFamily && event.modelFamily && event.modelFamily !== upcomingEvent.modelFamily) return false;
      return Boolean(event.overlaps && event.overlaps.length) === Boolean(upcomingEvent && upcomingEvent.overlaps && upcomingEvent.overlaps.length);
    });
    var exact = familyRows.filter(function (event) { return event.marketRegime && event.marketRegime.trend === regime.trend && event.marketRegime.volatility === regime.volatility; });
    if (exact.length >= 6) return { rows: exact, label: regime.trend + " + " + regime.volatility + " regime" };
    var trend = familyRows.filter(function (event) { return event.marketRegime && event.marketRegime.trend === regime.trend; });
    if (trend.length >= 6) return { rows: trend, label: regime.trend + " regime; volatility fallback" };
    return { rows: familyRows, label: "same event family and overlap state" };
  }

  function directionalSplit(rows, extractor, threshold) {
    var eligible = rows.map(extractor).filter(Number.isFinite).filter(function (value) { return Math.abs(value) > threshold; });
    var up = eligible.filter(function (value) { return value > 0; }).length;
    var upPct = betaProbability(up, eligible.length);
    return { up: up, sampleSize: eligible.length, upPct: upPct, downPct: Number.isFinite(upPct) ? 100 - upPct : null };
  }

  function renderDirectionalOutcome(id, split, extra) {
    setText(id, split.sampleSize ? "↑ " + split.upPct + "% · ↓ " + split.downPct + "%" : "INSUFFICIENT");
    setText(id + "Detail", split.sampleSize ? split.sampleSize + " directional cases" + (extra ? " · " + extra : "") : "No comparable directional cases");
  }

  function consensusDrift(consensus) {
    if (!Array.isArray(consensus)) return null;
    var components = consensus.map(function (item) {
      if (!Number.isFinite(item.expected) || !Number.isFinite(item.previous)) return null;
      var orientation = item.strongerWhenHigher === false ? -1 : 1;
      var delta = (item.expected - item.previous) * orientation;
      return delta > 0 ? 1 : delta < 0 ? -1 : 0;
    }).filter(Number.isFinite);
    if (!components.length) return null;
    var score = components.reduce(function (total, value) { return total + value; }, 0) / components.length;
    return score > 0.2 ? "stronger" : score < -0.2 ? "weaker" : "inline";
  }

  function renderSurpriseRisk(upcomingEvent) {
    var familyRows = studyEvents().filter(function (event) { return !upcomingEvent.modelFamily || !event.modelFamily || event.modelFamily === upcomingEvent.modelFamily; });
    var drift = consensusDrift(upcomingEvent.consensus);
    var matched = drift ? familyRows.filter(function (event) { return consensusDrift(event.indicators) === drift; }) : [];
    var rows = matched.length >= 6 ? matched : familyRows;
    var positive = rows.filter(function (event) { return event.macroDiagnostics && event.macroDiagnostics.direction === "up"; }).length;
    var negative = rows.filter(function (event) { return event.macroDiagnostics && event.macroDiagnostics.direction === "down"; }).length;
    var directional = positive + negative;
    var positivePct = betaProbability(positive, directional);
    var state = directional < 6 || Math.abs(positive - negative) <= Math.max(1, Math.round(directional * 0.1)) ? "BALANCED BASE RATE" : positive > negative ? "BTC-POSITIVE SURPRISES LEAD" : "BTC-NEGATIVE SURPRISES LEAD";
    var sourceGap = upcomingEvent.type === "fomc" ? "FedWatch/decision probability not yet captured" : ["cpi", "pce"].includes(upcomingEvent.type) ? "Verified consensus/nowcast not yet captured" : "Verified consensus not yet captured";
    setText("liveSurpriseRisk", state);
    setText("liveSurpriseRiskDetail", (Number.isFinite(positivePct) ? positivePct + "% BTC-positive vs " + (100 - positivePct) + "% BTC-negative · " : "") + directional + " directional historical surprises" + (matched.length >= 6 ? " with a similar consensus drift" : " in the same event family") + " · " + sourceGap + ".");
  }

  function renderLiveEventAnatomy(upcomingEvent, rows, snapshot) {
    var study = currentStudy();
    if (upcomingEvent.type === "fomc") {
      var releaseTime = Date.parse(upcomingEvent.releaseUtc);
      var statementWindow = Date.now() >= releaseTime + 30 * 60000 ? summarizeLiveCandles(snapshot.candles, releaseTime, releaseTime + 30 * 60000) : null;
      var pressWindow = Date.now() >= releaseTime + 60 * 60000 ? summarizeLiveCandles(snapshot.candles, releaseTime + 30 * 60000, releaseTime + 60 * 60000) : null;
      var directional = rows.filter(function (event) { return impulseDirection(event.phaseReturns.firstFiveMinutes) !== "flat" && impulseDirection(event.phaseReturns.firstHour) !== "flat"; });
      var oneHourReversals = directional.filter(function (event) { return impulseDirection(event.phaseReturns.firstFiveMinutes) !== impulseDirection(event.phaseReturns.firstHour); }).length;
      var fourHourReversals = rows.filter(function (event) { return event.path && event.path.firstImpulseReversedBy4h; }).length;
      setText("liveEventAnatomy", "TWO-STAGE FOMC · " + String(upcomingEvent.modelFamily || "MEETING").toUpperCase());
      setText("liveEventAnatomyDetail", "2:00 p.m. decision/statement → 2:30 p.m. press conference" + (statementWindow ? " · live statement phase " + formatPercent(statementWindow.returnPct, 3) : "") + (pressWindow ? " · live press phase " + formatPercent(pressWindow.returnPct, 3) : "") + " · " + (directional.length ? Math.round((oneHourReversals / directional.length) * 100) + "% historically changed first-5m direction by 1h" : "1h reversal sample unavailable") + " · " + (rows.length ? Math.round((fourHourReversals / rows.length) * 100) + "% reversed by 4h" : "4h sample unavailable") + ".");
      return;
    }
    if (upcomingEvent.type === "employment") {
      var latest = studyEvents().slice().reverse().find(function (event) { return event.employmentDiagnostics; });
      var labor = latest && latest.employmentDiagnostics;
      var conflicts = rows.filter(function (event) { return event.employmentDiagnostics && event.employmentDiagnostics.componentConflict; }).length;
      setText("liveEventAnatomy", "LABOR COMPOSITE · 5 INPUTS");
      setText("liveEventAnatomyDetail", "Payrolls + unemployment + wages + revisions + three-report trend" + (labor && Number.isFinite(labor.priorRevisionK) ? " · latest prior revision " + (labor.priorRevisionK > 0 ? "+" : "") + labor.priorRevisionK.toFixed(0) + "K" : "") + (labor && Number.isFinite(labor.threeReportAverageK) ? " · 3-report average " + labor.threeReportAverageK.toFixed(0) + "K" : "") + " · " + conflicts + "/" + rows.length + " comparable releases had conflicting components.");
      return;
    }
    setText("liveEventAnatomy", String((study && study.modelProfile && study.modelProfile.name) || upcomingEvent.label || upcomingEvent.type).toUpperCase());
    setText("liveEventAnatomyDetail", study && study.modelProfile ? study.modelProfile.primaryTrigger + "." : "Event-family inputs are evaluated together before price confirmation.");
  }

  function renderDecisionStack(snapshot, upcomingEvent) {
    var regime = liveMarketRegime(snapshot);
    var comparison = comparableOutcomeRows(regime, upcomingEvent);
    var rows = comparison.rows;
    var first5 = directionalSplit(rows, function (event) { return event.phaseReturns.firstFiveMinutes; }, 0.05);
    var firstHour = directionalSplit(rows, function (event) { return event.phaseReturns.firstHour; }, 0.05);
    var first4h = directionalSplit(rows, function (event) { return event.phaseReturns.firstFourHours; }, 0.25);
    var reversals = rows.filter(function (event) { return impulseDirection(event.phaseReturns.firstFiveMinutes) !== "flat" && priceDirection(event.phaseReturns.firstFourHours) !== "flat"; });
    var reversalCount = reversals.filter(function (event) { return event.path && event.path.firstImpulseReversedBy4h; }).length;
    var extremeRows = rows.filter(function (event) { return event.path; });
    var priorHigh = extremeRows.filter(function (event) { return event.path.priorHighRetested; }).length;
    var priorLow = extremeRows.filter(function (event) { return event.path.priorLowRetested; }).length;
    var anyExtreme = extremeRows.filter(function (event) { return event.path.priorHighRetested || event.path.priorLowRetested; }).length;
    var largeMoves = rows.filter(function (event) { return Math.abs(event.phaseReturns.firstFourHours) >= 1; }).length;
    var medianMfe = median(rows.map(function (event) { return event.path && event.path.mfe4hPct; }).filter(Number.isFinite));
    var medianMae = median(rows.map(function (event) { return event.path && event.path.mae4hPct; }).filter(Number.isFinite));
    setText("liveMarketRegime", regime.label.toUpperCase());
    setText("liveMarketRegimeDetail", "60h " + formatPercent(snapshot.context60h.returnPct, 2) + " · prior-day range " + (Number.isFinite(regime.rangePct) ? regime.rangePct.toFixed(2) + "%" : "N/A") + " vs " + (Number.isFinite(regime.benchmark) ? regime.benchmark.toFixed(2) + "% historical median" : "no benchmark") + ".");
    setText("decisionStackScope", "Conditioned on " + comparison.label + "; Beta(2,2) shrinkage is applied to directional percentages.");
    setText("decisionStackSample", rows.length + " comparable releases");
    renderDirectionalOutcome("outcome5m", first5);
    renderDirectionalOutcome("outcome1h", firstHour);
    renderDirectionalOutcome("outcome4h", first4h, "median MFE " + formatPercent(medianMfe, 2) + " / MAE " + formatPercent(medianMae, 2));
    setText("outcomeReversal", reversals.length ? betaProbability(reversalCount, reversals.length) + "%" : "INSUFFICIENT");
    setText("outcomeReversalDetail", reversals.length ? reversalCount + "/" + reversals.length + " first impulses reversed by 4h" : "No directional first-impulse sample");
    setText("outcomeExtreme", extremeRows.length ? betaProbability(anyExtreme, extremeRows.length) + "%" : "INSUFFICIENT");
    setText("outcomeExtremeDetail", extremeRows.length ? "Prior high " + priorHigh + "/" + extremeRows.length + " · prior low " + priorLow + "/" + extremeRows.length : "No comparable path sample");
    setText("outcomeLargeMove", rows.length ? betaProbability(largeMoves, rows.length) + "%" : "INSUFFICIENT");
    setText("outcomeLargeMoveDetail", rows.length ? largeMoves + "/" + rows.length + " moved at least 1% within 4h" : "No comparable movement sample");
    renderSurpriseRisk(upcomingEvent);
    renderLiveEventAnatomy(upcomingEvent, rows, snapshot);
  }

  function storedJson(key) {
    try { return global.localStorage ? JSON.parse(global.localStorage.getItem(key) || "null") : null; } catch (_) { return null; }
  }

  function ageDescription(timestamp) {
    var ageMinutes = Number.isFinite(Number(timestamp)) ? Math.max(0, Math.round((Date.now() - Number(timestamp)) / 60000)) : null;
    if (ageMinutes === null) return "Local timestamp unavailable";
    if (ageMinutes < 2) return "Updated now";
    if (ageMinutes < 60) return "Updated " + ageMinutes + " min ago";
    return "Updated " + Math.round(ageMinutes / 60) + "h ago";
  }

  function renderStoredToolContext() {
    var liquidity = storedJson("market-tools-context-liquidity-v1");
    var exhaustion = storedJson("market-tools-context-exhaustion-v1");
    var relative = storedJson("relative-performance-alert-tool-snapshot");
    if (liquidity && Number.isFinite(liquidity.imbalance)) {
      var liquidityStale = Date.now() - Number(liquidity.updatedAt || 0) > 30 * 60 * 1000;
      setText("contextLiquidity", (liquidityStale ? "STALE · " : "") + (liquidity.imbalance >= 0 ? "BID " : "ASK ") + "IMBALANCE " + Math.abs(liquidity.imbalance).toFixed(1) + "%");
      setText("contextLiquidityDetail", ageDescription(liquidity.updatedAt) + " · Coinbase book");
    }
    if (exhaustion && exhaustion.label) {
      var exhaustionStale = Date.now() - Number(exhaustion.updatedAt || 0) > 6 * 60 * 60 * 1000;
      setText("contextExhaustion", (exhaustionStale ? "STALE · " : "") + String(exhaustion.label).toUpperCase() + " · " + Math.round(exhaustion.score || 0));
      setText("contextExhaustionDetail", ageDescription(exhaustion.updatedAt) + (Number.isFinite(exhaustion.rvol) ? " · RVOL " + exhaustion.rvol.toFixed(2) + "×" : ""));
    }
    if (relative && typeof relative === "object") {
      var rows = Object.keys(relative).map(function (symbol) { return relative[symbol]; }).filter(function (row) { return Number.isFinite(row && row.currentRelativeStrength); });
      var positive = rows.filter(function (row) { return row.currentRelativeStrength > 0; }).length;
      var negative = rows.filter(function (row) { return row.currentRelativeStrength < 0; }).length;
      if (rows.length) {
        setText("contextRelative", positive > negative ? "BROAD OUTPERFORMANCE" : negative > positive ? "BROAD UNDERPERFORMANCE" : "BALANCED");
        setText("contextRelativeDetail", positive + " positive · " + negative + " negative local snapshots");
      }
    }
  }

  function pearson(rows) {
    var count = rows.length;
    var sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
    if (count < 3) return null;
    rows.forEach(function (row) { sx += row.x; sy += row.y; sxx += row.x * row.x; syy += row.y * row.y; sxy += row.x * row.y; });
    var denominator = Math.sqrt((count * sxx - sx * sx) * (count * syy - sy * sy));
    return denominator ? (count * sxy - sx * sy) / denominator : null;
  }

  function renderCorrelationContext() {
    if (!global.fetch) return;
    global.fetch("/api/correlation/btc-sp", { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("Correlation bundle unavailable");
      return response.json();
    }).then(function (dataset) {
      var pairs = (dataset.pairs || []).slice(-31);
      var returns = [];
      for (var index = 1; index < pairs.length; index += 1) {
        returns.push({ x: Math.log(pairs[index].btc / pairs[index - 1].btc), y: Math.log(pairs[index].sp / pairs[index - 1].sp) });
      }
      var value = pearson(returns);
      setText("contextCorrelation", Number.isFinite(value) ? (value >= 0 ? "+" : "") + value.toFixed(2) : "UNAVAILABLE");
      setText("contextCorrelationDetail", Number.isFinite(value) ? (Math.abs(value) < 0.3 ? "Weak / neutral 30-session relationship" : value > 0 ? "Positive 30-session relationship" : "Negative 30-session relationship") : "30-session relationship unavailable");
    }).catch(function () {
      setText("contextCorrelation", "UNAVAILABLE");
      setText("contextCorrelationDetail", "Open Correlation to refresh its data bundle");
    });
  }

  function renderVolumeContext(snapshot) {
    var candles = snapshot && snapshot.candles || [];
    var latest = candles[candles.length - 1];
    var baseline = median(candles.slice(-49, -1).map(function (candle) { return candle.volume; }).filter(Number.isFinite));
    var multiple = latest && baseline > 0 ? latest.volume / baseline : null;
    setText("contextVolume", Number.isFinite(multiple) ? multiple.toFixed(2) + "× RECENT MEDIAN" : "UNAVAILABLE");
    setText("contextVolumeDetail", Number.isFinite(multiple) ? formatMoney(latest.close) + " · latest completed 5m candle" : "Coinbase volume could not be calculated");
    setText("marketContextUpdated", "Live Coinbase + local tool snapshots");
  }

  function rangeLocationLabel(location) {
    if (location > 1) return "Above prior-day high";
    if (location >= 0.75) return "Upper quartile";
    if (location > 0.25) return "Middle half";
    if (location >= 0) return "Lower quartile";
    return "Below prior-day low";
  }

  function overlapAnalysisState(event, sinceRelease) {
    var count = event && event.overlaps && event.overlaps.length || 0;
    return {
      hasOverlap: count > 0,
      count: count,
      phase: count === 0 ? "clean" : sinceRelease < 0 ? "pre-release" : sinceRelease < 5 * 60000 ? "waiting-for-5m" : "combined-reaction",
      blocksProjection: count > 0 && sinceRelease >= 0 && sinceRelease < 5 * 60000
    };
  }

  function formatCountdown(milliseconds) {
    if (milliseconds <= 0) {
      var elapsedMinutes = Math.max(0, Math.floor(Math.abs(milliseconds) / 60000));
      if (elapsedMinutes < 1) return "Release in progress";
      if (elapsedMinutes < 60) return elapsedMinutes + "m since release";
      var elapsedHours = Math.floor(elapsedMinutes / 60);
      var remainingMinutes = elapsedMinutes % 60;
      return elapsedHours + "h" + (remainingMinutes ? " " + remainingMinutes + "m" : "") + " since release";
    }
    var totalHours = Math.ceil(milliseconds / 3600000);
    var days = Math.floor(totalHours / 24);
    var hours = totalHours % 24;
    if (days) return days + "d " + hours + "h remaining";
    return totalHours + "h remaining";
  }

  function setLiveProcess(activeStep) {
    var process = document.querySelector(".live-process");
    if (!process) return;
    Array.prototype.slice.call(process.querySelectorAll("[data-step]")).forEach(function (element) {
      element.dataset.active = String(element.dataset.step === activeStep);
    });
  }

  function renderConsensus(event) {
    var consensus = event && event.consensus;
    if (!consensus) {
      setText("liveConsensusState", t("notPublished"));
      setText("liveConsensusDetail", t("consensusBlank"));
      return;
    }
    var reported = Array.isArray(consensus) && consensus.some(function (item) { return Number.isFinite(item.actual); });
    setText("liveConsensusState", reported ? "REPORTED VALUES" : "CONSENSUS AVAILABLE");
    setText("liveConsensusDetail", Array.isArray(consensus) ? consensus.map(function (item) {
      return item.label + " " + (Number.isFinite(item.actual) ? formatIndicator(item.actual, item.unit) + " vs " : "") + formatIndicator(item.expected, item.unit) + " expected";
    }).join(" · ") : String(consensus));
  }

  function fetchDeribitOptionsDirect(event, spot) {
    var now = Date.now();
    var base = "/api/deribit/";
    var dvolUrl = base + "get_volatility_index_data?currency=BTC&start_timestamp=" + (now - 21600000) + "&end_timestamp=" + now + "&resolution=60";
    return Promise.all([
      global.fetch(base + "get_instruments?currency=BTC&kind=option&expired=false").then(function (response) { return response.json(); }),
      global.fetch(base + "get_book_summary_by_currency?currency=BTC&kind=option").then(function (response) { return response.json(); }),
      global.fetch(dvolUrl).then(function (response) { return response.json(); })
    ]).then(function (payloads) {
      var instruments = payloads[0].result || [];
      var summaries = payloads[1].result || [];
      var releaseTime = Date.parse(event.releaseUtc);
      var future = instruments.filter(function (item) { return item.expiration_timestamp > releaseTime; });
      var futureExpiries = future.map(function (item) { return item.expiration_timestamp; }).filter(function (value, index, values) { return values.indexOf(value) === index; }).sort(function (left, right) { return left - right; });
      var expiry = futureExpiries[0] || null;
      var nextExpiry = futureExpiries[1] || null;
      var expiryRows = future.filter(function (item) { return item.expiration_timestamp === expiry; });
      var strikes = expiryRows.map(function (item) { return item.strike; }).filter(Number.isFinite);
      var strike = strikes.length ? strikes.reduce(function (best, value) { return Math.abs(value - spot) < Math.abs(best - spot) ? value : best; }, strikes[0]) : null;
      var callInstrument = expiryRows.find(function (item) { return item.strike === strike && item.option_type === "call"; });
      var putInstrument = expiryRows.find(function (item) { return item.strike === strike && item.option_type === "put"; });
      var byName = {};
      summaries.forEach(function (item) { byName[item.instrument_name] = item; });
      var call = callInstrument && byName[callInstrument.instrument_name];
      var put = putInstrument && byName[putInstrument.instrument_name];
      function nearestSummary(expiryValue, optionType, targetStrike) {
        var candidates = future.filter(function (item) { return item.expiration_timestamp === expiryValue && item.option_type === optionType; });
        if (!candidates.length) return null;
        var instrument = candidates.reduce(function (best, item) { return Math.abs(item.strike - targetStrike) < Math.abs(best.strike - targetStrike) ? item : best; }, candidates[0]);
        return byName[instrument.instrument_name] || null;
      }
      var nextCall = nextExpiry ? nearestSummary(nextExpiry, "call", spot) : null;
      var nextPut = nextExpiry ? nearestSummary(nextExpiry, "put", spot) : null;
      var otmCall = expiry ? nearestSummary(expiry, "call", spot * 1.05) : null;
      var otmPut = expiry ? nearestSummary(expiry, "put", spot * 0.95) : null;
      var frontAtmIv = call && put && Number.isFinite(call.mark_iv) && Number.isFinite(put.mark_iv) ? (call.mark_iv + put.mark_iv) / 2 : null;
      var nextAtmIv = nextCall && nextPut && Number.isFinite(nextCall.mark_iv) && Number.isFinite(nextPut.mark_iv) ? (nextCall.mark_iv + nextPut.mark_iv) / 2 : null;
      var putCallSkewVols = otmPut && otmCall && Number.isFinite(otmPut.mark_iv) && Number.isFinite(otmCall.mark_iv) ? otmPut.mark_iv - otmCall.mark_iv : null;
      var expiryStraddle = call && put && Number.isFinite(call.mark_price) && Number.isFinite(put.mark_price) ? (call.mark_price + put.mark_price) * 100 : null;
      var dvolRows = payloads[2].result && payloads[2].result.data || [];
      var dvol = dvolRows.length ? Number(dvolRows[dvolRows.length - 1][4]) : null;
      var impliedMove = Number.isFinite(dvol) ? dvol * Math.sqrt(4 / (365 * 24)) : null;
      if (!Number.isFinite(impliedMove) && !Number.isFinite(dvol)) throw new Error("Deribit option context unavailable");
      return { ok: true, impliedMovePct: impliedMove, expiryStraddlePct: expiryStraddle, dvol: dvol, expiryUtc: expiry ? new Date(expiry).toISOString() : null, nextExpiryUtc: nextExpiry ? new Date(nextExpiry).toISOString() : null, eventExpiryHours: expiry ? (expiry - releaseTime) / 3600000 : null, strike: strike, callOpenInterest: call && call.open_interest, putOpenInterest: put && put.open_interest, putCallOpenInterestRatio: call && put && Number(call.open_interest) > 0 ? Number(put.open_interest) / Number(call.open_interest) : null, frontAtmIv: frontAtmIv, nextAtmIv: nextAtmIv, termStructureIvPoints: Number.isFinite(frontAtmIv) && Number.isFinite(nextAtmIv) ? frontAtmIv - nextAtmIv : null, putCallSkewVols: putCallSkewVols, source: "Deribit public market data" };
    });
  }

  function renderOptionsContext(payload, event) {
    var study = currentStudy();
    var medianRealized = study && study.pathSummary && study.pathSummary.medianAbsoluteFourHourMovePct;
    var studyRows = study && study.events || [];
    var eventLabel = studyName(study);
    var historicalLargeMoves = studyRows.filter(function (row) { return Math.abs(row.price.first4h.returnPct) >= 1; }).length;
    var historicalLargeMoveRate = studyRows.length ? Math.round(probability(historicalLargeMoves, studyRows.length)) : null;
    var implied = Number(payload && payload.impliedMovePct);
    var dvol = Number(payload && payload.dvol);
    var openInterest = Number(payload && payload.callOpenInterest || 0) + Number(payload && payload.putOpenInterest || 0);
    var expiryMove = Number(payload && payload.expiryStraddlePct);
    var oiRatio = Number(payload && payload.putCallOpenInterestRatio);
    var skew = Number(payload && payload.putCallSkewVols);
    var term = Number(payload && payload.termStructureIvPoints);
    setText("optionsImpliedMove", Number.isFinite(implied) ? implied.toFixed(2) + "%" : "UNAVAILABLE");
    setText("optionsImpliedMoveDetail", Number.isFinite(payload && payload.strike) && payload.expiryUtc ? "4h DVOL estimate · $" + Number(payload.strike).toLocaleString("en-US") + " straddle " + (Number.isFinite(payload.expiryStraddlePct) ? payload.expiryStraddlePct.toFixed(2) + "%" : "N/A") + " to " + new Intl.DateTimeFormat(languageLocale(), { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(payload.expiryUtc)) : "Four-hour square-root-of-time estimate");
    setText("optionsDvol", Number.isFinite(dvol) ? dvol.toFixed(1) : "UNAVAILABLE");
    setText("optionsDvolDetail", "Deribit BTC volatility index");
    setText("optionsEventRange", Number.isFinite(expiryMove) ? "±" + expiryMove.toFixed(2) + "%" : "UNAVAILABLE");
    setText("optionsEventRangeDetail", payload && payload.expiryUtc ? "ATM straddle to " + new Intl.DateTimeFormat(languageLocale(), { month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(payload.expiryUtc)) + (Number.isFinite(payload.eventExpiryHours) ? " · expires " + Math.round(payload.eventExpiryHours) + "h after release" : "") : "Nearest expiry after the event");
    setText("optionsSkew", Number.isFinite(skew) ? (skew > 0 ? "+" : "") + skew.toFixed(1) + " vol" : "UNAVAILABLE");
    setText("optionsSkewDetail", Number.isFinite(skew) ? (skew > 0 ? "5% OTM puts carry more implied volatility" : skew < 0 ? "5% OTM calls carry more implied volatility" : "Balanced 5% OTM put/call volatility") : "5% OTM put IV minus call IV");
    setText("optionsOpenInterest", Number.isFinite(oiRatio) && oiRatio > 0 ? oiRatio.toFixed(2) + " P/C" : openInterest > 0 ? openInterest.toLocaleString("en-US", { maximumFractionDigits: 1 }) + " BTC" : "UNAVAILABLE");
    setText("optionsOpenInterestDetail", Number.isFinite(oiRatio) ? "Nearest-expiry ATM put/call open-interest ratio" : "Nearest-expiry ATM call + put");
    setText("optionsTermStructure", Number.isFinite(term) ? (term > 0 ? "+" : "") + term.toFixed(1) + " vol" : "UNAVAILABLE");
    setText("optionsTermStructureDetail", Number.isFinite(term) ? (term > 0 ? "Front expiry volatility is above the next expiry" : "Front expiry volatility is below the next expiry") : "Front ATM IV minus next-expiry ATM IV");
    setText("optionsRealizedComparison", Number.isFinite(implied) && Number.isFinite(medianRealized) ? (medianRealized / implied).toFixed(2) + "× implied" : "—");
    setText("optionsRealizedDetail", "Historical median |4h move| " + (Number.isFinite(medianRealized) ? medianRealized.toFixed(2) + "%" : "unavailable"));
    setText("optionsDataStatus", payload && payload.source ? "Live · " + payload.source : "Live Deribit context");
    if (Number.isFinite(implied) && Number.isFinite(medianRealized)) {
      setText("liveVolatility", implied.toFixed(2) + "% IMPLIED · " + medianRealized.toFixed(2) + "% HIST.");
      setText("liveVolatilityDetail", "Options-implied four-hour movement versus the historical " + eventLabel + " median; " + historicalLargeMoveRate + "% of releases moved at least 1%.");
    }
  }

  function refreshOptionsContext(event, spot) {
    if (!event || !global.fetch) return Promise.resolve();
    var requestKey = event.id + ":" + Math.floor(Date.now() / 900000);
    if (lastOptionsEventId === requestKey) return Promise.resolve();
    lastOptionsEventId = requestKey;
    setText("optionsDataStatus", "Loading options context…");
    return fetchDeribitOptionsDirect(event, spot).then(function (payload) { renderOptionsContext(payload, event); }).catch(function () {
      lastOptionsEventId = null;
      setText("optionsDataStatus", "Options feed unavailable · BTC research continues");
      setText("optionsImpliedMove", "UNAVAILABLE");
      setText("optionsDvol", "UNAVAILABLE");
      setText("optionsEventRange", "UNAVAILABLE");
      setText("optionsSkew", "UNAVAILABLE");
      setText("optionsOpenInterest", "UNAVAILABLE");
      setText("optionsTermStructure", "UNAVAILABLE");
      setText("optionsRealizedComparison", "—");
    });
  }

  function prospectiveCheckpoint(now, releaseTime) {
    if (now >= releaseTime + 4 * 3600000) return "t4";
    if (now >= releaseTime + 5 * 60000) return "t5";
    if (now >= releaseTime) return "release";
    if (now >= releaseTime - 3600000) return "t1";
    if (now >= releaseTime - 24 * 3600000) return "t24";
    return null;
  }

  // Each visitor keeps a separate event history on Railway. -jedcx
  var checkpointPrefix = "rpm.v6.checkpoint.";
  function browserLedger() {
    return global.location.protocol === "https:" || !["localhost", "127.0.0.1"].includes(global.location.hostname);
  }

  function recordProspectiveCheckpoint(event, snapshot, outlook, now) {
    if (!global.fetch || !global.location || !/^https?:$/.test(global.location.protocol)) return Promise.resolve();
    var stage = prospectiveCheckpoint(now.getTime(), Date.parse(event.releaseUtc));
    if (!stage) return Promise.resolve();
    var body = {
      eventId: event.id, type: event.type, releaseUtc: event.releaseUtc, checkpoint: stage, capturedAt: now.toISOString(),
      modelVersion: research.modelGovernance && research.modelGovernance.modelVersion,
      direction: outlook.direction, label: outlook.label, probability: outlook.probability, quality: outlook.quality,
      payload: { direction: outlook.direction, label: outlook.label, probability: outlook.probability, quality: outlook.quality, latestPrice: snapshot.latestPrice, contextReturnPct: snapshot.context60h.returnPct, previousDayReturnPct: snapshot.previousDay.returnPct, overlapCount: event.overlaps && event.overlaps.length || 0 }
    };
    if (browserLedger()) {
      try {
        var key = checkpointPrefix + JSON.stringify([body.eventId, stage, body.modelVersion]);
        if (global.localStorage.getItem(key) === null) global.localStorage.setItem(key, JSON.stringify(body));
      } catch (error) {
        setText("ledgerStorageStatus", "Browser storage unavailable");
        return Promise.resolve();
      }
      return loadProspectiveLedger();
    }
    return global.fetch("/api/historical-events/ledger", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(function (response) {
      if (!response.ok) throw new Error("Durable ledger not configured");
      return response.json();
    }).then(function () { return loadProspectiveLedger(); }).catch(function () { return null; });
  }

  function projectionSplitText(projection) {
    if (!projection || !projection.available) return t("probabilityUnavailable");
    return t("probabilitySplit", { bull: projection.bullish, bear: projection.bearish }) + " · n=" + projection.evidence.sampleSize;
  }

  function renderQuickOutlook(event, now, setup, decisionDirection, label, tone, evidence, confirmationState, confirmationDetail, quality, preMarketProjection, postFiveProjection) {
    var eventLabel = studyName(currentStudy());
    var releaseTime = Date.parse(event.releaseUtc);
    var untilRelease = releaseTime - now.getTime();
    var hoursToRelease = untilRelease / 3600000;
    var sinceRelease = -untilRelease;
    var tooEarly = hoursToRelease > 24;
    var overlapState = overlapAnalysisState(event, sinceRelease);
    var overlap = overlapState.hasOverlap;
    var probabilityValue = preMarketProjection && preMarketProjection.available ? preMarketProjection.probability : null;
    var displayLabel = label;
    var displayTone = tone;
    var detail;
    var action;
    var actionDetail;
    var status;

    if (tooEarly) {
      displayLabel = "TOO EARLY · CHECK AGAIN AT T−24H";
      displayTone = "neutral";
      status = "EARLY READ";
      detail = "The next " + eventLabel + " release is more than 24 hours away. Current BTC structure can still change, so a release-day probability is intentionally withheld. Provisional structure: " + setup.label + ".";
      action = "RETURN DURING THE FINAL 24 HOURS";
      actionDetail = "The page will then use the completed previous day, verified expectations, and the latest BTC structure.";
    } else if (sinceRelease < 0) {
      status = "FINAL PRE-RELEASE READ";
      if (!decisionDirection && preMarketProjection && preMarketProjection.available) {
        displayLabel = "RESEARCH-ONLY " + (preMarketProjection.direction === "up" ? "BULLISH" : preMarketProjection.direction === "down" ? "BEARISH" : "BALANCED");
        displayTone = preMarketProjection.direction === "up" ? "bullish" : preMarketProjection.direction === "down" ? "bearish" : "neutral";
        detail = "No validated price-only setup is present, but comparable " + (overlap ? "overlap-window " : "") + "cases provide a conditional " + probabilityValue + "% " + (preMarketProjection.direction === "up" ? "bullish" : preMarketProjection.direction === "down" ? "bearish" : "balanced") + " estimate. This remains research context until the first five-minute candle closes.";
      } else if (!decisionDirection || !Number.isFinite(probabilityValue)) {
        displayLabel = "NO CLEAR TRADE";
        displayTone = "neutral";
        detail = "The event is inside the final 24-hour window, but the current setup does not support a reliable direction.";
      } else {
        detail = "Current structure produces a conditional " + (decisionDirection === "up" ? "bullish" : "bearish") + " estimate from " + evidence.sampleSize + " comparable cases. The reported data and first five-minute candle still have to confirm it.";
      }
      action = "PREPARE · DO NOT ENTER ON THE PRE-RELEASE BIAS ALONE";
      actionDetail = "Wait for the actual release and the first completed Coinbase five-minute candle.";
    } else if (sinceRelease < 5 * 60000) {
      displayLabel = "DATA RELEASED · WAITING FOR 5M";
      displayTone = "neutral";
      status = "REACTION IN PROGRESS";
      detail = "The data is out, but the model deliberately waits for the first completed five-minute candle before publishing confirmation.";
      action = "WAIT FOR THE FIRST FIVE-MINUTE CLOSE";
      actionDetail = "The initial seconds can reverse; no confirmed direction is displayed yet.";
    } else {
      status = confirmationState;
      detail = confirmationDetail + (evidence.sampleSize ? " Historical comparison: " + evidence.successes + "/" + evidence.sampleSize + " matched." : " Comparable evidence remains limited.");
      if (!decisionDirection || confirmationState === "INVALIDATED") {
        displayLabel = "NO CLEAR TRADE";
        displayTone = "neutral";
        action = "AVOID · THE SETUP WAS NOT CONFIRMED";
        actionDetail = "Use the detailed reaction map below for context rather than forcing a directional trade.";
      } else {
        action = "CONFIRMED RESEARCH READ · MANAGE RISK";
        actionDetail = "This remains a conditional historical estimate, not certainty or trade authorization.";
      }
    }

    if (overlap) {
      var overlapDescription = overlapState.count + " concurrent major release" + (overlapState.count === 1 ? "" : "s");
      if (sinceRelease < 0) {
        status += " · MULTI-RELEASE";
        detail += " This window also contains " + overlapDescription + "; the estimate uses historical overlap cases and represents the combined event risk, not " + eventLabel + " alone.";
        actionDetail += " Treat the projection as a multi-release setup and still require the first completed five-minute BTC candle.";
      } else if (overlapState.blocksProjection) {
        status = "MULTI-RELEASE REACTION IN PROGRESS";
        detail += " The model is measuring the combined BTC reaction to " + eventLabel + " and " + overlapDescription + ".";
        actionDetail += " The completed candle will be analyzed as one combined event window.";
      } else {
        status += " · MULTI-RELEASE";
        displayLabel += " · COMBINED REACTION";
        detail = "Combined release-window analysis: " + detail + " The direction reflects BTC's response to " + eventLabel + " plus " + overlapDescription + ", rather than assigning the move to one report.";
        actionDetail += " Use this as combined event-reaction guidance, not as a claim that " + eventLabel + " alone caused the move.";
      }
    }

    var hero = byId("quickOutlookHero");
    if (hero) hero.dataset.tone = displayTone;
    setText("quickEventName", (sinceRelease >= 0 ? "LIVE " : "NEXT ") + eventLabel.toUpperCase() + (overlap ? " + CONCURRENT RELEASES" : ""));
    setText("quickNextEvent", formatEventDate(event.date));
    setText("quickEventTime", event.time || currentStudy().releaseTime);
    setText("quickCountdown", formatCountdown(untilRelease));
    setText("quickDataStatus", status || quality);
    setText("quickOutlookBias", displayLabel.replace('NO CLEAR TRADE','NO CLEAR DIRECTION').replace('TOO EARLY · CHECK AGAIN AT T−24H','OUTSIDE THE FINAL 24-HOUR WINDOW'));
    setText("quickOutlookDetail", detail.replace(/NO CLEAR TRADE/g,'NO CLEAR DIRECTION'));
    setText("quickPreProbability", !tooEarly && preMarketProjection && preMarketProjection.available ? preMarketProjection.probability + "%" : "—");
    setText("quickPreProbabilitySplit", tooEarly?'Withheld outside the final 24-hour window':projectionSplitText(preMarketProjection));
    setText("quickProbability", sinceRelease >= 5 * 60000 && postFiveProjection && postFiveProjection.available ? postFiveProjection.probability + "%" : sinceRelease >= 0 ? "WAITING" : "PENDING");
    setText("quickPostProbabilitySplit", sinceRelease >= 5 * 60000 ? projectionSplitText(postFiveProjection) : "Available after the first completed five-minute candle");
    setText("quickAction", action);
    setText("quickActionDetail", actionDetail);
  }

  function renderLiveOutlook(snapshot, cpiEvent, now) {
    var study = currentStudy();
    var eventLabel = studyName(study);
    var releaseTime = Date.parse(cpiEvent.releaseUtc);
    var sinceRelease = now.getTime() - releaseTime;
    var overlapState = overlapAnalysisState(cpiEvent, sinceRelease);
    var setup = liveSetup(snapshot);
    var preMarketProjection = preReleaseProbabilityProjection(snapshot, cpiEvent, setup);
    var postFiveProjection = null;
    var decisionDirection = setup.direction;
    var firstFiveBaseline = study.validation && study.validation.baselines && study.validation.baselines.firstFive || {};
    var firstFiveEligible = firstFiveBaseline.sampleSize >= 12 && firstFiveBaseline.accuracyPct >= 60;
    var firstFiveDirection = null;
    var phase = "current";
    var label = setup.label;
    var tone = setup.tone;
    var confirmationState = "WAITING FOR RELEASE";
    var confirmationDetail = t("releaseCandleConfirm", { event: eventLabel });
    var evidence = preMarketProjection.evidence;
    var releaseCandle;
    if (sinceRelease >= 5 * 60 * 1000 && sinceRelease < 16 * 60 * 60 * 1000) {
      releaseCandle = snapshot.candles.find(function (candle) { return candle.openTime === releaseTime; });
      if (releaseCandle) firstFiveDirection = impulseDirection(((releaseCandle.close / releaseCandle.open) - 1) * 100);
      phase = "decision";
      if (setup.direction && firstFiveDirection === setup.direction) {
        evidence = liveHistoricalEvidence(setup, firstFiveDirection, cpiEvent);
        label = "CONFIRMED " + (setup.direction === "up" ? "BULLISH" : "BEARISH");
        confirmationState = "CONFIRMED";
        confirmationDetail = "The first five-minute " + eventLabel + " candle moved " + setup.direction + " and agreed with the provisional setup.";
      } else if (!setup.direction && firstFiveDirection && firstFiveDirection !== "flat" && firstFiveEligible) {
        decisionDirection = firstFiveDirection;
        evidence = liveFirstFiveEvidence(decisionDirection, cpiEvent);
        label = "CONFIRMED " + (decisionDirection === "up" ? "BULLISH" : "BEARISH");
        tone = decisionDirection === "up" ? "bullish" : "bearish";
        confirmationState = "FIRST-5M SIGNAL";
        confirmationDetail = "No reliable pre-release setup was present, but the first completed five-minute candle supplied the event family's validated directional baseline.";
      } else {
        decisionDirection = null;
        tone = "neutral";
        label = "NO CLEAR TRADE";
        confirmationState = "INVALIDATED";
        confirmationDetail = setup.direction ? "The first five-minute " + eventLabel + " candle did not confirm the provisional " + setup.direction + " direction." : "There was no qualifying pre-release direction to confirm.";
      }
    } else if (sinceRelease >= 0) {
      phase = "waiting";
      label = "WAITING FOR 5-MINUTE CLOSE";
      tone = "neutral";
      confirmationState = "OBSERVING";
      confirmationDetail = eventLabel + " has been released. The model waits for the first complete five-minute candle before assigning confirmation.";
    }

    if (sinceRelease >= 5 * 60 * 1000) {
      postFiveProjection = releaseCandle
        ? postFiveProbabilityProjection(firstFiveDirection, cpiEvent)
        : { available: false, direction: null, probability: null, bullish: null, bearish: null, evidence: { successes: 0, sampleSize: 0, interval: null }, basis: "release candle unavailable" };
    }

    if (overlapState.hasOverlap) {
      if (phase === "decision") {
        confirmationDetail += " Because " + overlapState.count + " other major releases occurred at the same time, this confirms the combined BTC event-window reaction rather than isolating " + eventLabel + ".";
      } else if (phase === "waiting") {
        confirmationDetail += " The completed candle will measure the combined response to all simultaneous releases.";
      } else {
        confirmationDetail += " The calendar overlap is included as a separate historical context and does not suppress the provisional estimate.";
      }
    }

    var activeProjection = postFiveProjection && postFiveProjection.available ? postFiveProjection : preMarketProjection;
    var interval = activeProjection && activeProjection.evidence && activeProjection.evidence.interval;
    var probabilityValue = activeProjection && activeProjection.available ? activeProjection.probability : null;
    var validation = study.validation || {};
    var cleanExpectancy = study.expectancy && study.expectancy.cleanCalls || {};
    var validatedEdge = validation.status === "FORWARD VALIDATION"
      && Number(validation.liftVsFirstFivePct) > 0
      && cleanExpectancy.trades >= 12
      && cleanExpectancy.averageNetReturnPct > 0
      && cleanExpectancy.profitFactor > 1;
    var quality = "WAIT FOR CONFIRMATION";
    if (!decisionDirection || label.indexOf("NO CLEAR") !== -1) quality = "NO CLEAR EDGE";
    else if (phase === "decision" && (confirmationState === "CONFIRMED" || confirmationState === "FIRST-5M SIGNAL")) {
      if (evidence.sampleSize < 12) quality = "INSUFFICIENT SAMPLE";
      else if (validatedEdge && probabilityValue >= 60 && interval && interval.low >= 50) quality = "RESEARCH EDGE";
      else quality = "RESEARCH ONLY";
    }
    var events = studyEvents();
    var volatilityMoves = events.filter(function (event) { return Math.abs(event.price.first4h.returnPct) >= 1; }).length;
    var volatilityRate = Math.round(probability(volatilityMoves, events.length));
    var medianMove = median(events.map(function (event) { return Math.abs(event.price.first4h.returnPct); }));
    var contextDirection = priceDirection(snapshot.context60h.returnPct, 0.25);
    var previousDirection = priceDirection(snapshot.previousDay.returnPct);
    var hoursToRelease = (releaseTime - now.getTime()) / 3600000;
    var phaseLabel = sinceRelease >= 0 ? (overlapState.hasOverlap ? "Combined release-window confirmation" : eventLabel + " release confirmation") : hoursToRelease <= 24 ? "Final pre-" + eventLabel + (overlapState.hasOverlap ? " multi-release setup" : " setup") : snapshot.previousDayPartial ? eventLabel + " prior day in progress" : "Early read · can still change";
    var detail = setup.condition + " The rolling 12-hour move is " + formatPercent(snapshot.recent12h.returnPct, 2) + ".";
    if (cpiEvent.detail) detail += " Active case note: " + cpiEvent.detail;
    if (overlapState.hasOverlap) detail += " Same-time releases: " + cpiEvent.overlaps.join(", ") + ". They are analyzed as one combined BTC reaction window; the first completed five-minute candle can confirm or invalidate the provisional direction.";
    if (!validatedEdge) detail += " The study remains research-only because the combined model has not yet proved both added accuracy and positive after-cost expectancy.";
    if (sinceRelease >= 4 * 60 * 60 * 1000) {
      var fourHourWindow = summarizeLiveCandles(snapshot.candles, releaseTime, releaseTime + (4 * 60 * 60 * 1000));
      if (fourHourWindow) {
        detail += " Four-hour window complete: BTC " + formatPercent(fourHourWindow.returnPct, 3) + " from " + formatMoney(fourHourWindow.open) + " to " + formatMoney(fourHourWindow.close) + ".";
        confirmationState += " · 4H COMPLETE";
      }
    }
    if (hoursToRelease > 24) detail += " The release is more than one day away, so treat this as an early status rather than a finished setup.";

    var hero = byId("liveOutlookHero");
    var gauge = byId("liveConfidenceGauge");
    if (hero) hero.dataset.tone = tone;
    if (gauge) gauge.style.setProperty("--confidence", (probabilityValue || 0) + "%");
    setText("liveOutlookPhase", phaseLabel);
    setText("liveOutlookBias", label + (probabilityValue !== null ? " · " + (activeProjection.direction === "up" ? "BULLISH " : activeProjection.direction === "down" ? "BEARISH " : "") + probabilityValue + "%" : ""));
    setText("liveOutlookDetail", detail);
    setText("liveConfidenceValue", probabilityValue === null ? "—" : probabilityValue + "%");
    setText("liveProbabilityStage", postFiveProjection && postFiveProjection.available ? "Post-5m combined-reaction probability" : "Pre-release probability");
    if (activeProjection && activeProjection.available) {
      setText("liveProbabilitySplit", projectionSplitText(activeProjection));
    } else {
      setText("liveProbabilitySplit", t("probabilityUnavailable"));
    }
    setText("liveNextCpi", formatEventDate(cpiEvent.date));
    setText("liveCpiCountdown", formatCountdown(releaseTime - now.getTime()));
    setText("liveBtcPrice", formatMoney(snapshot.latestPrice));
    setText("livePriceTimestamp", "Market candle through " + new Intl.DateTimeFormat(languageLocale(), { timeZone: "America/New_York", hour: "numeric", minute: "2-digit", timeZoneName: "short" }).format(new Date(snapshot.latestCloseTime)));
    setText("liveStructure", contextDirection === "up" ? "Accumulation / bullish" : contextDirection === "down" ? "Distribution / bearish" : "Range / neutral");
    setText("liveStructureReturn", formatPercent(snapshot.context60h.returnPct, 2) + " over the rolling 60h context");
    setText("livePreviousDay", previousDirection === "up" ? "Up / hunting shorts" : previousDirection === "down" ? "Down / hunting longs" : "Near flat");
    setText("livePreviousDayDetail", (snapshot.previousDayPartial ? "In progress " : "Completed ") + snapshot.previousDayDate + " · " + formatPercent(snapshot.previousDay.returnPct, 2));
    setText("liveRangeLocation", rangeLocationLabel(setup.location));
    setText("liveRangeLocationDetail", Math.round(setup.location * 100) + "% of the analyzed day range");
    setText("liveVolatility", "ELEVATED · " + volatilityRate + "%");
    setText("liveVolatilityDetail", volatilityMoves + " of " + events.length + " " + eventLabel + " releases moved at least 1% in four hours · median |move| " + medianMove.toFixed(2) + "%");
    setText("liveEvidenceCount", activeProjection && activeProjection.evidence.sampleSize ? activeProjection.evidence.successes + " of " + activeProjection.evidence.sampleSize + " comparable cases · " + activeProjection.basis : "Insufficient comparable cases");
    setText("liveEvidenceInterval", interval ? "Projected " + (activeProjection.direction === "up" ? "bullish" : activeProjection.direction === "down" ? "bearish" : "balanced") + " probability " + probabilityValue + "% · 95% interval " + Math.round(interval.low) + "%–" + Math.round(interval.high) + "% · " + confidenceLabel(activeProjection.evidence.sampleSize) : "No directional probability is assigned to this setup.");
    setText("liveConfirmationState", confirmationState + (overlapState.hasOverlap ? " · MULTI-RELEASE" : ""));
    setText("liveConfirmationDetail", confirmationDetail);
    setQualityBadge("liveQualityBadge", quality);
    renderQuickOutlook(cpiEvent, now, setup, decisionDirection, label, tone, evidence, confirmationState, confirmationDetail, quality, preMarketProjection, postFiveProjection);
    renderVolumeContext(snapshot);
    renderConsensus(cpiEvent);
    renderDecisionStack(snapshot, cpiEvent);
    setLiveProcess(phase);
    return { direction: decisionDirection, label: label, probability: probabilityValue, quality: quality, phase: phase };
  }

  function renderLiveError(cpiEvent, error) {
    var status = byId("liveDataStatus");
    var hero = byId("liveOutlookHero");
    if (status) {
      status.dataset.tone = "error";
      status.textContent = "Live feed temporarily unavailable";
    }
    if (hero) hero.dataset.tone = "neutral";
    setText("liveOutlookPhase", "Live market data unavailable");
    setText("liveOutlookBias", "NO CLEAR TRADE");
    setText("liveOutlookDetail", "The historical database is still available, but the page will not issue a current projection without fresh BTC candles. Refresh to try again.");
    setText("quickDataStatus", "LIVE DATA UNAVAILABLE");
    setText("quickEventName", cpiEvent ? "NEXT " + studyName(currentStudy()).toUpperCase() : "NEXT EVENT");
    setText("quickNextEvent", cpiEvent ? formatEventDate(cpiEvent.date) : "Calendar update required");
    setText("quickEventTime", cpiEvent ? cpiEvent.time : "—");
    setText("quickCountdown", cpiEvent ? formatCountdown(Date.parse(cpiEvent.releaseUtc) - Date.now()) : "—");
    setText("quickOutlookBias", "LIVE DATA UNAVAILABLE");
    setText("quickOutlookDetail", "The historical study remains available, but no current probability is shown without fresh Coinbase BTC-USD candles.");
    setText("quickProbability", "—");
    setText("quickPreProbability", "—");
    setText("quickPreProbabilitySplit", "Fresh market data unavailable");
    setText("quickPostProbabilitySplit", "Fresh market data unavailable");
    setText("quickAction", "REFRESH BEFORE USING THE CURRENT READ");
    setText("quickActionDetail", "The tool will restore the event conclusion automatically when the live market feed is available.");
    setText("liveProbabilitySplit", t("probabilityUnavailable"));
    setText("liveSurpriseRisk", "UNAVAILABLE");
    setText("liveSurpriseRiskDetail", "Fresh event inputs could not be evaluated.");
    setText("liveMarketRegime", "UNAVAILABLE");
    setText("liveMarketRegimeDetail", "Fresh Coinbase candles are required for regime classification.");
    setText("liveEventAnatomy", "HISTORICAL STUDY ONLY");
    setText("liveEventAnatomyDetail", "The historical event-family research remains available below.");
    ["outcome5m", "outcome1h", "outcome4h", "outcomeReversal", "outcomeExtreme", "outcomeLargeMove"].forEach(function (id) { setText(id, "—"); setText(id + "Detail", "Live comparison unavailable"); });
    setText("liveNextCpi", cpiEvent ? formatEventDate(cpiEvent.date) : "Calendar update required");
    setText("liveDataStatus", "Live feed temporarily unavailable");
    setQualityBadge("liveQualityBadge", "NO CLEAR EDGE");
    setLiveProcess("current");
    if (global.console && console.warn) console.warn("Live event outlook:", error);
  }

  function refreshLiveOutlook() {
    if (activeAsset !== 'BTC') return Promise.resolve();
    var version = ++liveRequestVersion;
    var now = new Date();
    var cpiEvent = activeOrNextEvent(now);
    var status = byId("liveDataStatus");
    if (!cpiEvent || !global.fetch) {
      renderLiveError(cpiEvent, new Error("No upcoming event calendar entry or fetch support"));
      return Promise.resolve();
    }
    if (status) {
      status.dataset.tone = "loading";
      status.textContent = "Refreshing live BTC data…";
    }
    setText("quickDataStatus", "REFRESHING");
    return fetchLiveBtcSnapshot(now, cpiEvent)
      .then(function (snapshot) {
        if (version !== liveRequestVersion || activeAsset !== 'BTC') return;
        var outlook = renderLiveOutlook(snapshot, cpiEvent, now);
        refreshOptionsContext(cpiEvent, snapshot.latestPrice);
        recordProspectiveCheckpoint(cpiEvent, snapshot, outlook, now);
        if (status) {
          status.dataset.tone = "live";
          status.textContent = "Live · refreshes every 5 min";
        }
      })
      .catch(function (error) { if (version === liveRequestVersion && activeAsset === 'BTC') renderLiveError(cpiEvent, error); });
  }

  function startLiveOutlook() {
    if (!byId("quickOutlookHero")) return;
    refreshLiveOutlook();
    if (liveRefreshTimer) global.clearInterval(liveRefreshTimer);
    liveRefreshTimer = global.setInterval(refreshLiveOutlook, LIVE_REFRESH_MS);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) refreshLiveOutlook();
    });
  }

  function createSvgElement(tag, attributes, value) {
    var element = document.createElementNS("http://www.w3.org/2000/svg", tag);
    Object.keys(attributes || {}).forEach(function (name) { element.setAttribute(name, attributes[name]); });
    if (value != null) element.textContent = String(value);
    return element;
  }

  function chartDateLabel(date, compact) {
    var value = new Date(date + "T12:00:00Z");
    return new Intl.DateTimeFormat(languageLocale(), compact
      ? { month: "short", year: "2-digit", timeZone: "UTC" }
      : { month: "short", day: "numeric", year: "2-digit", timeZone: "UTC" }
    ).format(value).replace(",", "");
  }

  function formatEventDate(date) {
    return new Intl.DateTimeFormat(languageLocale(), { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
  }

  function formatMonthYear(date) {
    return new Intl.DateTimeFormat(languageLocale(), { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(date + "T12:00:00Z"));
  }

  function eventActualExpectedSummary(event) {
    return (event.indicators || []).map(function (item) {
      return localizedIndicatorLabel(item) + " " + formatIndicator(item.actual, item.unit) + " / " + formatIndicator(item.expected, item.unit);
    }).join(" · ");
  }

  function preCpiRead(event) {
    var history = event.predictionHistory || [];
    var t24 = history.find(function (item) { return item.stage === "t24"; });
    var t1 = history.find(function (item) { return item.stage === "t1"; });
    if (t24 && t1) return "T-24h " + t24.label + " · T-1h " + t1.label;
    var setup = historicalPriceSetup(event);
    return setup.condition + " · " + setup.label;
  }

  function addTooltipRow(tooltip, label, value) {
    var row = createElement("div", "cpi-tooltip-row");
    row.appendChild(createElement("span", "", label));
    row.appendChild(createElement("strong", "", value));
    tooltip.appendChild(row);
  }

  function showCpiOutcomeTooltip(point, x, y) {
    var eventLabel = studyName(currentStudy());
    var wrap = byId("cpiOutcomeChartWrap");
    var tooltip = byId("cpiOutcomeTooltip");
    var statusLabel = point.outcome === "matched" ? "Matched walk-forward projection" : point.outcome === "contradicted" ? "Contradicted walk-forward projection" : "No model call";
    var tooltipWidth;
    var tooltipHeight;
    var left;
    var top;
    if (!wrap || !tooltip) return;
    tooltip.replaceChildren();
    tooltip.appendChild(createElement("strong", "cpi-tooltip-date", formatEventDate(point.event.date)));
    tooltip.appendChild(createElement("span", "cpi-tooltip-classification", localizedSurprise(point.event)));
    addTooltipRow(tooltip, "Asset", global.HistoricalRefresh.ASSETS[activeAsset].short);
    addTooltipRow(tooltip, "Observed return", formatPercent(point.actualReturn, 3));
    addTooltipRow(tooltip, "Reaction window", byId('focusWindow').selectedOptions[0].textContent);
    tooltip.hidden = false;
    tooltipWidth = tooltip.offsetWidth;
    tooltipHeight = tooltip.offsetHeight;
    left = x + 14;
    if (left + tooltipWidth > wrap.clientWidth - 8) left = x - tooltipWidth - 14;
    left = Math.max(8, Math.min(left, wrap.clientWidth - tooltipWidth - 8));
    top = y - tooltipHeight - 14;
    if (top < 8) top = y + 18 + tooltipHeight <= wrap.clientHeight - 8 ? y + 18 : 8;
    tooltip.style.left = left + "px";
    tooltip.style.top = Math.max(8, Math.min(top, wrap.clientHeight - tooltipHeight - 8)) + "px";
  }

  function hideCpiOutcomeTooltip() {
    var tooltip = byId("cpiOutcomeTooltip");
    if (tooltip) tooltip.hidden = true;
  }

  function renderCpiOutcomeChart() {
    var wrap = byId("cpiOutcomeChartWrap");
    var svg = byId("cpiOutcomeChart");
    var sample = global.HistoricalFocus.summarize(viewEvents(),selectedWindow);
    var points = sample.rows.slice().reverse().map(function(e) {
      var value=global.HistoricalFocus.value(e,selectedWindow);
      return {event:e,actualReturn:value,actualDirection:value>sample.threshold?'up':value < -sample.threshold?'down':'neutral'};
    });
    var eventLabel = studyName(currentStudy());
    var width;
    var height;
    var margin;
    var plotWidth;
    var plotHeight;
    var maxAbs;
    var domain;
    var yTicks;
    var x;
    var y;
    var labelIndexes;
    var path;
    if (!wrap || !svg) return;
    setText('chartSampleWarning',points.length+' completed releases · '+selectedWindow+' · '+selectedYear);
    if (!points.length) {svg.replaceChildren();return;}
    if (!byId('releaseChart').open) return;
    width = Math.max(280, wrap.clientWidth);
    height = width < 520 ? 390 : 430;
    margin = { top: 34, right: 18, bottom: 58, left: width < 520 ? 43 : 54 };
    plotWidth = width - margin.left - margin.right;
    plotHeight = height - margin.top - margin.bottom;
    maxAbs = points.reduce(function (maximum, point) { return Math.max(maximum, Math.abs(point.actualReturn)); }, 0);
    domain = Math.max(4, Math.ceil(maxAbs));
    yTicks = [-domain, -domain / 2, 0, domain / 2, domain];
    x = function (index) { return margin.left + (points.length === 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth); };
    y = function (value) { return margin.top + ((domain - value) / (domain * 2)) * plotHeight; };
    labelIndexes = width < 520 ? [0, 6, 12, points.length - 1] : width < 820 ? [0, 3, 6, 9, 12, 15, points.length - 1] : points.map(function (_, index) { return index; }).filter(function (index) { return index % 2 === 0 || index === points.length - 1; });
    labelIndexes = Array.from(new Set(labelIndexes)).filter(function(index) {return index>=0 && index<points.length;});
    svg.replaceChildren();
    svg.setAttribute("viewBox", "0 0 " + width + " " + height);
    svg.setAttribute("aria-labelledby", "cpiOutcomeChartTitle cpiOutcomeChartDescription");
    svg.style.height = height + "px";
    svg.appendChild(createSvgElement("desc", { id: "cpiOutcomeChartDescription" }, "Observed returns for the same asset, year and reaction window as the release list."));
    svg.appendChild(createSvgElement("rect", { class: "cpi-chart-frame", x: margin.left, y: margin.top, width: plotWidth, height: plotHeight }));
    yTicks.forEach(function (tick) {
      var tickY = y(tick);
      svg.appendChild(createSvgElement("line", { class: tick === 0 ? "cpi-chart-zero" : "cpi-chart-grid", x1: margin.left, y1: tickY, x2: width - margin.right, y2: tickY }));
      svg.appendChild(createSvgElement("text", { class: "cpi-chart-axis-label", x: margin.left - 8, y: tickY + 4, "text-anchor": "end" }, (tick > 0 ? "+" : "") + tick.toFixed(tick % 1 ? 1 : 0) + "%"));
    });
    svg.appendChild(createSvgElement("text", { class: "cpi-chart-axis-title", x: margin.left, y: 18 }, byId('focusWindow').selectedOptions[0].textContent+' return (%)'));
    svg.appendChild(createSvgElement("text", { class: "cpi-chart-axis-title", x: margin.left + plotWidth / 2, y: height - 8, "text-anchor": "middle" }, t("chartX", { event: eventLabel })));
    path = points.map(function (point, index) { return (index ? "L" : "M") + x(index).toFixed(2) + " " + y(point.actualReturn).toFixed(2); }).join(" ");
    svg.appendChild(createSvgElement("path", { class: "cpi-actual-path", d: path }));
    labelIndexes.forEach(function (index) {
      var pointX = x(index);
      svg.appendChild(createSvgElement("line", { class: "cpi-chart-date-tick", x1: pointX, y1: height - margin.bottom, x2: pointX, y2: height - margin.bottom + 6 }));
      svg.appendChild(createSvgElement("text", { class: "cpi-chart-date-label", x: pointX, y: height - margin.bottom + 21, "text-anchor": "middle" }, chartDateLabel(points[index].event.date, width < 520)));
    });
    points.forEach(function (point, index) {
      var pointX = x(index);
      var pointY = y(point.actualReturn);
      var anchor = createSvgElement("a", { class: "cpi-chart-point", href: "#historicalSelectedTitle", "aria-label": formatEventDate(point.event.date) + ", observed " + formatPercent(point.actualReturn, 3) });
      var title = createSvgElement("title", {}, formatEventDate(point.event.date) + " observed " + formatPercent(point.actualReturn, 3));
      var bubble = createSvgElement("circle", { class: "cpi-chart-point-bubble", cx: pointX, cy: pointY, r: 6.5, "data-direction": point.actualDirection });
      var hit = createSvgElement("circle", { class: "cpi-chart-point-hit", cx: pointX, cy: pointY, r: 16 });
      anchor.appendChild(title);
      anchor.appendChild(bubble);
      anchor.appendChild(hit);
      anchor.addEventListener("mouseenter", function () { showCpiOutcomeTooltip(point, pointX, pointY); });
      anchor.addEventListener("mousemove", function (event) {
        var rect = wrap.getBoundingClientRect();
        showCpiOutcomeTooltip(point, event.clientX - rect.left, event.clientY - rect.top);
      });
      anchor.addEventListener("mouseleave", hideCpiOutcomeTooltip);
      anchor.addEventListener("focus", function () { showCpiOutcomeTooltip(point, pointX, pointY); });
      anchor.addEventListener("blur", hideCpiOutcomeTooltip);
      anchor.addEventListener("click", function () { setStatisticsOpen(true);historySelectionPinned=true;selectEvent(point.event.id); });
      svg.appendChild(anchor);
    });
  }

  function bindCpiOutcomeChart() {
    var wrap = byId("cpiOutcomeChartWrap");
    renderCpiOutcomeChart();
    if (!wrap || !global.ResizeObserver) return;
    if (cpiChartResizeObserver) cpiChartResizeObserver.disconnect();
    cpiChartResizeObserver = new global.ResizeObserver(function () { renderCpiOutcomeChart(); });
    cpiChartResizeObserver.observe(wrap);
  }

  function countDirections(events, valueGetter) {
    return events.reduce(function (counts, event) {
      var tone = reactionTone(valueGetter(event));
      if (tone === "positive") counts.up += 1;
      else if (tone === "negative") counts.down += 1;
      else counts.flat += 1;
      return counts;
    }, { up: 0, down: 0, flat: 0 });
  }

  function renderReactionStats(events) {
    var container = byId("reactionQuickStats");
    var after5;
    var after4h;
    var comparable = 0;
    var reversals = 0;
    if (!container) return;
    after5 = countDirections(events, function (event) { return event.price.first5m.returnPct; });
    after4h = countDirections(events, function (event) { return event.price.first4h.returnPct; });
    events.forEach(function (event) {
      var beforeTone = reactionTone(event.price.pre5m.returnPct);
      var afterTone = reactionTone(event.price.first4h.returnPct);
      if (beforeTone === "neutral" || afterTone === "neutral") return;
      comparable += 1;
      if (beforeTone !== afterTone) reversals += 1;
    });
    container.replaceChildren();
    [
      { label: "First 5 minutes", value: after5.up + " up · " + after5.down + " down" },
      { label: "First 4 hours", value: after4h.up + " up · " + after4h.down + " down" },
      { label: "Reversed the pre-5m direction by 4h", value: reversals + " of " + comparable }
    ].forEach(function (item) {
      var stat = createElement("div", "reaction-stat");
      stat.appendChild(createElement("span", "", item.label));
      stat.appendChild(createElement("strong", "", item.value));
      container.appendChild(stat);
    });
  }

  function reactionScale(events, valueGetter) {
    var maximum = events.reduce(function (current, event) {
      var value = Math.abs(valueGetter(event));
      return Number.isFinite(value) ? Math.max(current, value) : current;
    }, 0);
    return Math.max(maximum, 0.1);
  }

  function createReactionCell(windowLabel, value, scale) {
    var cell = createElement("div", "reaction-cell");
    var track = createElement("div", "reaction-bar-track");
    var bar = createElement("span", "reaction-bar");
    var tone = reactionTone(value);
    var width = Number.isFinite(value) ? Math.max(2, (Math.abs(value) / scale) * 48) : 2;
    cell.setAttribute("role", "cell");
    cell.dataset.windowLabel = windowLabel;
    cell.setAttribute("aria-label", windowLabel + " " + formatPercent(value, 3));
    bar.dataset.tone = tone;
    bar.style.width = Math.min(48, width).toFixed(2) + "%";
    track.appendChild(bar);
    cell.appendChild(track);
    var label = createElement("span", "reaction-value", (tone === "positive" ? "↑ " : tone === "negative" ? "↓ " : "• ") + formatPercent(value, 3));
    label.dataset.tone = tone;
    cell.appendChild(label);
    return cell;
  }

  function renderReactionOverview(year) {
    var body = byId("reactionBoardBody");
    var events;
    var preScale;
    var first5Scale;
    var fourHourScale;
    if (!body) return;
    currentReactionYear = year || selectedYear;
    events = viewEvents().filter(function (event) {
      return currentReactionYear === "all" || event.date.slice(0, 4) === currentReactionYear;
    });
    preScale = reactionScale(events, function (event) { return event.price.pre5m.returnPct; });
    first5Scale = reactionScale(events, function (event) { return event.price.first5m.returnPct; });
    fourHourScale = reactionScale(events, function (event) { return event.price.first4h.returnPct; });
    body.replaceChildren();
    events.slice().reverse().forEach(function (event) {
      var row = createElement("div", "reaction-row");
      var eventButton = createElement("button", "reaction-event-button");
      var resultCell = createElement("span", "reaction-surprise", localizedSurprise(event));
      eventButton.type = "button";
      eventButton.appendChild(createElement("strong", "", formatEventDate(event.date)));
      eventButton.appendChild(createElement("span", "", t("openCase", { event: studyName(currentStudy()) })));
      eventButton.addEventListener("click", function () {
        selectEvent(event.id);
        var heading = byId("historicalSelectedTitle");
        if (heading) heading.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      row.setAttribute("role", "row");
      row.dataset.eventId = event.id;
      row.appendChild(eventButton);
      row.appendChild(createReactionCell("5 min before", event.price.pre5m.returnPct, preScale));
      row.appendChild(createReactionCell("First 5 min after", event.price.first5m.returnPct, first5Scale));
      row.appendChild(createReactionCell("First 4 hours after", event.price.first4h.returnPct, fourHourScale));
      resultCell.setAttribute("role", "cell");
      resultCell.dataset.tone = surpriseTone(event);
      row.appendChild(resultCell);
      body.appendChild(row);
    });
    renderReactionStats(events);
    Array.prototype.slice.call(document.querySelectorAll("[data-reaction-year]")).forEach(function (button) {
      var active = button.dataset.reactionYear === currentReactionYear;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function bindReactionFilters() {
    Array.prototype.slice.call(document.querySelectorAll("[data-reaction-year]")).forEach(function (button) {
      button.addEventListener("click", function () { selectedYear=button.dataset.reactionYear;currentReactionYear=selectedYear;renderHistory(); });
    });
  }

  function markReactionSelection(eventId) {
    Array.prototype.slice.call(document.querySelectorAll(".reaction-row[data-event-id]")).forEach(function (row) {
      row.dataset.selected = row.dataset.eventId === eventId ? "true" : "false";
    });
  }

  function appendCell(row, value, className) {
    var cell = createElement("td", className, value);
    row.appendChild(cell);
    return cell;
  }

  function renderIndicatorTable(event) {
    var body = byId("historicalCpiBody");
    if (!body) return;
    body.replaceChildren();
    (event.indicators || []).forEach(function (measure) {
      var row = createElement("tr");
      var result = cpiResult(measure.actual, measure.expected);
      appendCell(row, localizedIndicatorLabel(measure), "historical-primary-cell");
      appendCell(row, formatIndicator(measure.previous, measure.unit));
      appendCell(row, formatIndicator(measure.expected, measure.unit));
      appendCell(row, formatIndicator(measure.actual, measure.unit), "historical-actual-cell");
      appendCell(row, result.label, "historical-result-cell " + result.tone);
      body.appendChild(row);
    });
  }

  function renderMacroImpact(event) {
    var body=byId('macroImpactBody');if(!body)return;body.replaceChildren();
    var asset=global.HistoricalRefresh.ASSETS[activeAsset].short;
    var windowLabel=byId('focusWindow').selectedOptions[0].textContent;
    setText('macroImpactScope',asset+' · '+windowLabel+' · '+(selectedYear==='all'?'All years':selectedYear)+' · Earlier releases only; this event and later outcomes are excluded.');
    var measures=event.indicators || [];
    if(!measures.length) {
      var empty=createElement('tr');var cell=createElement('td','','Previous, forecast and actual figures have not been archived for this release. Its price outcome does not establish the economic surprise.');cell.colSpan=6;empty.appendChild(cell);body.appendChild(empty);
    }
    measures.forEach(function(i) {
      var row=createElement('tr'),reading=global.HistoricalFocus.reading(i);
      var evidence=global.HistoricalFocus.conditional(viewEvents(),event,i,selectedWindow,activeAsset);
      appendCell(row,localizedIndicatorLabel(i));
      [i.previous,i.expected,i.actual].forEach(function(v) {appendCell(row,Number.isFinite(v)?formatIndicator(v,i.unit):'Unavailable');});
      appendCell(row,reading.changeLabel+'; '+reading.surpriseLabel.toLowerCase()+'.');
      var effect;
      if(!reading.complete)effect='No conditional reading: all three figures are required.';
      else if(!evidence.n)effect='No earlier matching '+asset+' outcomes in the selected years.';
      else {
        effect=asset+': '+evidence.bias+' · '+evidence.n+' earlier matches. Up '+Math.round(evidence.up/evidence.n*100)+'%, near flat '+Math.round(evidence.flat/evidence.n*100)+'%, down '+Math.round(evidence.down/evidence.n*100)+'%.';
        var interval=wilsonInterval(evidence.up,evidence.n);
        effect+=' Up-frequency 95% interval: '+Math.round(interval.low)+'–'+Math.round(interval.high)+'%.';
      }
      appendCell(row,effect);
      body.appendChild(row);
    });
    var primary=global.HistoricalFocus.primary(event);
    setText('macroImpactNote','Summary matching uses '+(primary?primary.label:'the primary indicator, when available')+' and the signs of actual minus forecast AND actual minus previous. Other components are evaluated separately, not combined into a bullish/bearish vote. Archived figures may include revisions; these are retrospective associations, not a validated forecast. '+(event.previousNote || ''));
  }

  function renderPriceTable(event) {
    var body = byId("historicalPriceBody");
    var windows = [
      { label: "Previous calendar day", value: event.price.previousDay },
      { label: "Five minutes before release", value: event.price.pre5m },
      { label: "First 5 minutes", value: event.price.first5m },
      { label: "First 4 hours", value: event.price.first4h },
      { label: event.price.eventDay.complete ? t("completeDay", { event: studyName(currentStudy()) }) : t("partialDay", { event: studyName(currentStudy()) }), value: event.price.eventDay }
    ];
    if (!body) return;
    body.replaceChildren();
    windows.forEach(function (windowData) {
      var row = createElement("tr");
      var tone = windowData.value.returnPct > 0 ? "positive" : windowData.value.returnPct < 0 ? "negative" : "neutral";
      appendCell(row, windowData.label, "historical-primary-cell");
      appendCell(row, formatMoney(windowData.value.open));
      appendCell(row, formatMoney(windowData.value.high));
      appendCell(row, formatMoney(windowData.value.low));
      appendCell(row, formatMoney(windowData.value.close));
      appendCell(row, formatPercent(windowData.value.returnPct), "historical-return-cell " + tone);
      body.appendChild(row);
    });
  }

  function qualityKey(value) {
    if (value === "RESEARCH EDGE") return "research-edge";
    if (value === "WAIT - EVENT OVERLAP") return "overlap";
    if (value === "INSUFFICIENT SAMPLE") return "insufficient";
    if (value === "CALIBRATING" || value === "RESEARCH ONLY" || value === "PROSPECTIVE SHADOW MODE") return "calibrating";
    if (value === "TRADEABLE") return "tradeable";
    if (value === "WAIT FOR CONFIRMATION") return "wait";
    return "no-edge";
  }

  function setQualityBadge(id, value) {
    var badge = byId(id);
    if (!badge) return;
    badge.textContent = value || "NO CLEAR EDGE";
    badge.dataset.quality = qualityKey(value);
  }

  function accuracyText(summary) {
    return summary && summary.sampleSize ? summary.correct + "/" + summary.sampleSize + " · " + summary.accuracyPct.toFixed(1) + "%" : "INSUFFICIENT";
  }

  function addMetricCard(container, className, label, value, detail, tone) {
    var card = createElement("article", className);
    if (tone) card.dataset.tone = tone;
    card.appendChild(createElement("span", "", label));
    card.appendChild(createElement("strong", "", value));
    if (detail) card.appendChild(createElement("small", "", detail));
    container.appendChild(card);
  }

  function renderModelValidation() {
    var study = currentStudy();
    var validation = study && study.validation;
    var expectancy = study && study.expectancy;
    var summary = byId("modelValidationSummary");
    var grid = byId("modelValidationGrid");
    var rows = byId("calibrationRows");
    if (!validation || !expectancy || !summary || !grid || !rows) return;
    var modelAccuracy = validation.model && validation.model.accuracyPct;
    var baselineAccuracy = validation.baselines && validation.baselines.firstFive && validation.baselines.firstFive.accuracyPct;
    var cleanExpectancy = expectancy.cleanCalls || {};
    var lift = Number(validation.liftVsFirstFivePct || 0);
    var expectancyPositive = cleanExpectancy.trades >= 12 && cleanExpectancy.averageNetReturnPct > 0 && cleanExpectancy.profitFactor > 1;
    var validated = validation.status === "FORWARD VALIDATION" && lift > 0 && expectancyPositive;
    var weakDirectionalEvidence = !Number.isFinite(modelAccuracy) || modelAccuracy < 55 || (validation.cleanCalls && validation.cleanCalls.sampleSize < 6);
    summary.replaceChildren();
    addMetricCard(summary, "study-trust-card", "Historical direction", accuracyText(validation.model), "Correct directional calls in eligible walk-forward cases", Number.isFinite(modelAccuracy) && modelAccuracy >= 60 ? "positive" : "caution");
    addMetricCard(summary, "study-trust-card", "Added value", lift > 0 ? "+" + lift.toFixed(1) + " points" : "NOT PROVEN", Number.isFinite(baselineAccuracy) ? "Simple first-5m rule: " + baselineAccuracy.toFixed(1) + "%" : "Baseline unavailable", lift > 0 ? "positive" : "caution");
    addMetricCard(summary, "study-trust-card", "After-cost test", cleanExpectancy.trades ? (cleanExpectancy.averageNetReturnPct > 0 ? "POSITIVE" : "NEGATIVE") : "NO CLEAN SAMPLE", cleanExpectancy.trades ? cleanExpectancy.trades + " clean calls · average " + formatPercent(cleanExpectancy.averageNetReturnPct, 3) + " · profit factor " + (Number.isFinite(cleanExpectancy.profitFactor) ? cleanExpectancy.profitFactor.toFixed(2) : "N/A") : "No eligible clean historical trades", cleanExpectancy.averageNetReturnPct > 0 ? "positive" : "negative");
    grid.replaceChildren();
    addMetricCard(grid, "model-validation-card", "T+5m event model", accuracyText(validation.model), "Directional calls · 4h threshold " + validation.directionThresholdPct.toFixed(2) + "%");
    addMetricCard(grid, "model-validation-card", "First-5m baseline", accuracyText(validation.baselines.firstFive), "Simple continuation benchmark");
    addMetricCard(grid, "model-validation-card", "Lift vs baseline", Number.isFinite(validation.liftVsFirstFivePct) ? formatPercent(validation.liftVsFirstFivePct, 1) : "—", "Positive means the combined model added value", validation.liftVsFirstFivePct > 0 ? "positive" : "negative");
    addMetricCard(grid, "model-validation-card", "Calibration error", Number.isFinite(validation.calibrationErrorPct) ? validation.calibrationErrorPct.toFixed(1) + "%" : "—", "Lower is better; below 10% is the research target");
    addMetricCard(grid, "model-validation-card", "Clean event calls", accuracyText(validation.cleanCalls), "No major same-time calendar overlap");
    addMetricCard(grid, "model-validation-card", "Overlap-window calls", accuracyText(validation.overlapCalls), "Tracked separately; live guidance uses the combined BTC reaction after the first completed five-minute candle");
    rows.replaceChildren();
    validation.calibrationBins.forEach(function (bin) {
      var row = createElement("div", "calibration-row");
      var track = createElement("div", "calibration-track");
      var forecast = createElement("i");
      var observed = createElement("i");
      forecast.style.setProperty("--bar", (bin.forecastPct || 0) + "%");
      observed.style.setProperty("--bar", (bin.observedPct || 0) + "%");
      track.appendChild(forecast);
      track.appendChild(observed);
      row.appendChild(createElement("strong", "", bin.label));
      row.appendChild(track);
      row.appendChild(createElement("span", "calibration-values", bin.sampleSize ? "forecast " + bin.forecastPct.toFixed(1) + "% · actual " + bin.observedPct.toFixed(1) + "% · n=" + bin.sampleSize : "no scored cases"));
      rows.appendChild(row);
    });
    setQualityBadge("modelValidationStatus", validated ? "RESEARCH EDGE" : "RESEARCH ONLY");
    setText("validationVerdictTitle", validated ? "LIMITED RESEARCH EDGE" : weakDirectionalEvidence ? "NO RELIABLE DIRECTIONAL EDGE" : "WAIT FOR FIRST 5-MINUTE CONFIRMATION");
    var comparison = Number.isFinite(baselineAccuracy)
      ? (lift > 0 ? "It is " + lift.toFixed(1) + " percentage points above the simple first-five-minute rule." : "It has not improved on the simple first-five-minute rule (" + baselineAccuracy.toFixed(1) + "%).")
      : "The simple first-five-minute comparison is unavailable.";
    var tradeResult = cleanExpectancy.trades
      ? " The fixed after-cost test averaged " + formatPercent(cleanExpectancy.averageNetReturnPct, 3) + " across " + cleanExpectancy.trades + " clean calls."
      : " There is no clean after-cost trade sample yet.";
    setText("validationVerdictDetail", "The walk-forward model was correct " + accuracyText(validation.model) + ". " + comparison + tradeResult + (validated ? " Use only when the live setup and release confirmation agree." : " Use the estimated probability as context only; avoid a pre-release entry and require the first completed five-minute candle to agree."));
  }

  function renderExpectancy() {
    var study = currentStudy();
    var expectancy = study && study.expectancy;
    var grid = byId("expectancyGrid");
    if (!expectancy || !grid) return;
    grid.replaceChildren();
    [["All T+5m calls", expectancy.allCalls], ["Clean events only", expectancy.cleanCalls], ["Research-edge badges", expectancy.researchEdges]].forEach(function (entry) {
      var summary = entry[1];
      var value = summary.trades ? formatPercent(summary.averageNetReturnPct, 3) + " average" : "INSUFFICIENT";
      var detail = summary.trades ? summary.wins + "/" + summary.trades + " profitable · PF " + (Number.isFinite(summary.profitFactor) ? summary.profitFactor.toFixed(2) : "—") + " · max DD " + formatPercent(-summary.maxDrawdownPct, 2) : "No eligible historical trades";
      addMetricCard(grid, "expectancy-card", entry[0], value, detail, summary.averageNetReturnPct > 0 ? "positive" : "negative");
    });
    var proven = expectancy.cleanCalls.trades >= 12 && expectancy.cleanCalls.averageNetReturnPct > 0 && expectancy.cleanCalls.profitFactor > 1;
    setQualityBadge("expectancyVerdict", proven ? "RESEARCH EDGE" : "RESEARCH ONLY");
    setText("expectancyAssumptions", "Fixed assumptions · entry: " + expectancy.assumptions.entry + " · target " + expectancy.assumptions.targetPct.toFixed(2) + "% · stop " + expectancy.assumptions.stopPct.toFixed(2) + "% · round-trip cost " + expectancy.assumptions.roundTripCostPct.toFixed(2) + "% · " + expectancy.assumptions.note);
  }

  function releaseRangeLocationValue(event) {
    var previous = event.price.previousDay;
    var range = previous.high - previous.low;
    return range > 0 ? (event.price.release - previous.low) / range : 0.5;
  }

  function similarityDistance(event, candidate) {
    if (event.modelFamily && candidate.modelFamily && event.modelFamily !== candidate.modelFamily) return Infinity;
    var leftVolume = event.path.releaseVsNormalClockMultiple || event.path.releaseVolumeMultiple || 1;
    var rightVolume = candidate.path.releaseVsNormalClockMultiple || candidate.path.releaseVolumeMultiple || 1;
    var distance = 0;
    distance += Math.abs(event.price.previousDay.returnPct - candidate.price.previousDay.returnPct) / 2;
    distance += Math.abs(releaseRangeLocationValue(event) - releaseRangeLocationValue(candidate)) * 1.4;
    distance += Math.abs((event.checkpoints.release.returnPct || 0) - (candidate.checkpoints.release.returnPct || 0)) / 2;
    distance += Math.abs(event.price.first5m.returnPct - candidate.price.first5m.returnPct) / 0.5;
    distance += Math.abs(((event.macroDiagnostics || {}).surpriseZ || 0) - ((candidate.macroDiagnostics || {}).surpriseZ || 0)) / 2;
    distance += Math.abs(Math.log(Math.max(0.1, leftVolume)) - Math.log(Math.max(0.1, rightVolume))) / 2;
    if (event.marketRegime && candidate.marketRegime) {
      if (event.marketRegime.trend !== candidate.marketRegime.trend) distance += 1.1;
      if (event.marketRegime.volatility !== candidate.marketRegime.volatility) distance += 0.75;
      if (event.marketRegime.location !== candidate.marketRegime.location) distance += 0.45;
    }
    if (Boolean(event.overlaps && event.overlaps.length) !== Boolean(candidate.overlaps && candidate.overlaps.length)) distance += 1.5;
    return distance;
  }

  function findSimilarCases(event, limit) {
    var candidates = viewEvents();
    return candidates.filter(function (candidate) { return candidate.id !== event.id && candidate.date < event.date; }).map(function (candidate) {
      var distance = similarityDistance(event, candidate);
      return { event: candidate, distance: distance, score: Number.isFinite(distance) ? Math.max(0, Math.round(100 - (distance * 16))) : 0 };
    }).filter(function (row) { return Number.isFinite(row.distance); }).sort(function (left, right) { return left.distance - right.distance; }).slice(0, limit || 5);
  }

  function renderSimilarCases(event) {
    var container = byId("similarCasesGrid");
    if (!container) return;
    container.replaceChildren();
    var matches = findSimilarCases(event, 5);
    if (!matches.length) {
      container.appendChild(createElement("p", "table-note", "No earlier same-family case is available for this first sample row."));
      return;
    }
    matches.forEach(function (match) {
      var candidate = match.event;
      var card = createElement("article", "similar-case-card");
      var button = createElement("button", "", formatEventDate(candidate.date));
      button.type = "button";
      button.addEventListener("click", function () { selectEvent(candidate.id); });
      card.appendChild(button);
      card.appendChild(createElement("div", "similar-case-score", match.score + "% similar"));
      card.appendChild(createElement("p", "", candidate.modelFamily + " · macro z " + (((candidate.macroDiagnostics || {}).surpriseZ || 0) >= 0 ? "+" : "") + ((candidate.macroDiagnostics || {}).surpriseZ || 0).toFixed(2) + " · first 5m " + formatPercent(candidate.price.first5m.returnPct, 2)));
      card.appendChild(createElement("small", "", "Actual 4h " + formatPercent(candidate.price.first4h.returnPct, 2) + " · " + (candidate.overlaps.length ? "overlap" : "clean")));
      container.appendChild(card);
    });
  }

  function renderEventSpecific(event) {
    var container = byId("eventSpecificGrid");
    var diagnostics = event.macroDiagnostics || {};
    var phases = event.phaseReturns || {};
    if (!container) return;
    container.replaceChildren();
    addMetricCard(container, "event-specific-metric", "Model family", event.modelFamily || event.type, event.type === "ism" ? "Manufacturing and Services use separate comparison pools" : "Same-family historical comparisons only");
    addMetricCard(container, "event-specific-metric", "Standardized surprise", Number.isFinite(diagnostics.surpriseZ) ? (diagnostics.surpriseZ >= 0 ? "+" : "") + diagnostics.surpriseZ.toFixed(2) + " z" : "N/A", diagnostics.conflict ? "Conflicting release components · macro weight reduced" : "Components broadly aligned");
    if (event.type === "fomc") {
      var firstFiveDirection = impulseDirection(phases.firstFiveMinutes);
      var firstHourDirection = impulseDirection(phases.firstHour);
      addMetricCard(container, "event-specific-metric", "Meeting format", event.modelFamily || (event.projections ? "SEP meeting" : "Non-SEP meeting"), event.projections ? "Decision, statement, projections, and 2:30 p.m. press conference" : "Decision, statement, and 2:30 p.m. press conference");
      addMetricCard(container, "event-specific-metric", "Statement impulse · 5m", formatPercent(phases.firstFiveMinutes, 3), "Decision and statement released at 2:00 p.m. ET");
      addMetricCard(container, "event-specific-metric", "Statement + press conference · 1h", formatPercent(phases.firstHour, 3), "Includes the 2:30 p.m. press-conference phase");
      addMetricCard(container, "event-specific-metric", "Phase-direction check", firstFiveDirection !== "flat" && firstHourDirection !== "flat" && firstFiveDirection !== firstHourDirection ? "CHANGED BY 1H" : "HELD / UNCLEAR", "First-5m statement impulse compared with the full first hour; exact 2:30–3:00 isolation is not available in the static extract", firstFiveDirection !== firstHourDirection ? "caution" : "");
      addMetricCard(container, "event-specific-metric", "Four-hour resolution", formatPercent(phases.firstFourHours, 3), event.path.firstImpulseReversedBy4h ? "Initial statement impulse reversed by four hours" : "Initial direction held or remained near flat", event.path.firstImpulseReversedBy4h ? "caution" : "");
    } else if (event.type === "employment") {
      var labor = event.employmentDiagnostics || {};
      addMetricCard(container, "event-specific-metric", "Payroll surprise", Number.isFinite(labor.payrollSurpriseK) ? (labor.payrollSurpriseK > 0 ? "+" : "") + labor.payrollSurpriseK.toFixed(0) + "K" : "N/A", "Current nonfarm payroll actual minus consensus");
      addMetricCard(container, "event-specific-metric", "Prior payroll revision", Number.isFinite(labor.priorRevisionK) ? (labor.priorRevisionK > 0 ? "+" : "") + labor.priorRevisionK.toFixed(0) + "K" : "N/A", "Latest prior-month revision modeled separately");
      addMetricCard(container, "event-specific-metric", "Two-revision net", Number.isFinite(labor.twoRevisionNetK) ? (labor.twoRevisionNetK > 0 ? "+" : "") + labor.twoRevisionNetK.toFixed(0) + "K" : "N/A", "Current and preceding reported revisions combined");
      addMetricCard(container, "event-specific-metric", "Three-report payroll average", Number.isFinite(labor.threeReportAverageK) ? labor.threeReportAverageK.toFixed(0) + "K" : "N/A", "Current payroll plus the two latest revised prior readings");
      addMetricCard(container, "event-specific-metric", "Unemployment / wage surprise", (Number.isFinite(labor.unemploymentSurprisePp) ? (labor.unemploymentSurprisePp > 0 ? "+" : "") + labor.unemploymentSurprisePp.toFixed(2) + " pp" : "N/A") + " · " + (Number.isFinite(labor.wageSurpriseAveragePp) ? (labor.wageSurpriseAveragePp > 0 ? "+" : "") + labor.wageSurpriseAveragePp.toFixed(2) + " pp" : "N/A"), "Unemployment actual-minus-consensus · average wage surprise");
      addMetricCard(container, "event-specific-metric", "Component agreement", Number.isFinite(labor.componentAgreement) ? labor.componentAgreement.toFixed(0) + "%" : "N/A", labor.componentConflict ? "Payrolls, unemployment, wages, or revisions conflict" : "Labor components broadly aligned", labor.componentConflict ? "caution" : "positive");
      addMetricCard(container, "event-specific-metric", "Release impulse · 1h", formatPercent(phases.firstHour, 3), "Complete labor composite followed by Coinbase BTC-USD reaction");
    } else {
      addMetricCard(container, "event-specific-metric", "First-hour reaction", formatPercent(phases.firstHour, 3), "Coinbase BTC-USD from the release price");
      addMetricCard(container, "event-specific-metric", "First-eight-hour reaction", formatPercent(phases.firstEightHours, 3), "Extended event-day follow-through");
    }
  }

  function renderProvenance(event) {
    var container = byId("provenanceGrid");
    var quality = event.dataQuality || {};
    var provenance = event.provenance || {};
    var badge = byId("dataQualityBadge");
    if (!container) return;
    container.replaceChildren();
    addMetricCard(container, "provenance-metric", "BTC price source", provenance.priceSource || "Coinbase Exchange BTC-USD", "Spot-price authority for every study");
    addMetricCard(container, "provenance-metric", "Event actual source", provenance.eventActualSource || currentStudy().sourceName, provenance.officialCrossCheck ? "Official archive/calendar cross-check: " + provenance.officialCrossCheck : "Official event publisher");
    addMetricCard(container, "provenance-metric", "Consensus source", provenance.consensusSource || "Research archive", "Expected values are not produced by the government agency");
    addMetricCard(container, "provenance-metric", "Completeness", quality.actualValues + "/" + quality.indicatorCount + " actual · " + quality.expectedValues + "/" + quality.indicatorCount + " expected", "Same-clock volume baseline " + quality.sameClockBaselineDays + " days");
    if (badge) {
      badge.textContent = quality.score + "/100 · " + quality.status;
      badge.dataset.quality = quality.score >= 90 ? "research-edge" : quality.score >= 75 ? "calibrating" : "overlap";
    }
    setText("provenanceWarning", provenance.consensusCapture + ". " + quality.intervalContinuity + ". Model v" + provenance.modelVersion + "; later model versions must not rewrite this row.");
  }

  function checkpointValue(record, stage) {
    var checkpoint = record && record.checkpoints && record.checkpoints[stage];
    if (!checkpoint) return null;
    return checkpoint.label || checkpoint.direction || checkpoint.quality || "RECORDED";
  }

  function renderProspectiveLedger() {
    var governance = research.modelGovernance || {};
    var staticRows = (research.prospectiveLedger || []).filter(function (row) { return row.type === activeStudyKey; });
    var serverById = {};
    durableLedgerRecords.filter(function (row) { return row.type === activeStudyKey; }).forEach(function (row) {
      if (!serverById[row.eventId]) serverById[row.eventId] = { checkpoints: {} };
      serverById[row.eventId].checkpoints[row.checkpoint] = row.payload || row;
    });
    setText("ledgerModelVersion", governance.modelVersion || "—");
    setText("ledgerFrozenAt", governance.frozenAt ? new Intl.DateTimeFormat(languageLocale(), { dateStyle: "medium", timeZone: "America/New_York" }).format(new Date(governance.frozenAt)) : "—");
    setText("ledgerOverlapPolicy", governance.overlapPolicy || "—");
    var container = byId("prospectiveLedgerRows");
    if (!container) return;
    container.replaceChildren();
    staticRows.slice(0, 4).forEach(function (row) {
      var merged = serverById[row.eventId] || row;
      var element = createElement("article", "ledger-row");
      element.appendChild(createElement("strong", "", formatEventDate(row.releaseUtc.slice(0, 10)) + " · " + eventTypeLabel(row.type)));
      ["t24", "t1", "release", "t5", "t4"].forEach(function (stage) {
        var value = checkpointValue(merged, stage);
        var box = createElement("div", "ledger-checkpoint");
        box.dataset.recorded = String(Boolean(value));
        box.appendChild(createElement("span", "", stage === "release" ? "RELEASE" : stage.toUpperCase()));
        box.appendChild(createElement("strong", "", value || "PENDING"));
        element.appendChild(box);
      });
      element.appendChild(createElement("span", "quality-badge", Object.keys(merged.checkpoints || {}).some(function (stage) { return merged.checkpoints[stage]; }) ? "RECORDING" : "SCHEDULED"));
      container.appendChild(element);
    });
  }

  function loadProspectiveLedger() {
    if (!global.fetch || !global.location || global.location.protocol === "file:") {
      setText("ledgerStorageStatus", "Static schedule · cloud ledger unavailable locally");
      renderProspectiveLedger();
      return Promise.resolve();
    }
    if (browserLedger()) {
      try {
        durableLedgerRecords = Object.keys(global.localStorage).filter(function (key) {
          return key.startsWith(checkpointPrefix);
        }).map(function (key) {
          try { return JSON.parse(global.localStorage.getItem(key)); } catch (error) { return null; }
        }).filter(function (record) { return record && record.type === activeStudyKey; });
        setText("ledgerStorageStatus", "This browser · " + durableLedgerRecords.length + " checkpoints");
      } catch (error) {
        durableLedgerRecords = [];
        setText("ledgerStorageStatus", "Browser storage unavailable");
      }
      renderProspectiveLedger();
      return Promise.resolve();
    }
    return global.fetch("/api/historical-events/ledger?type=" + encodeURIComponent(activeStudyKey), { cache: "no-store" }).then(function (response) {
      if (!response.ok) throw new Error("Ledger binding unavailable");
      return response.json();
    }).then(function (payload) {
      durableLedgerRecords = Array.isArray(payload.records) ? payload.records : [];
      setText("ledgerStorageStatus", "Local ledger · " + durableLedgerRecords.length + " checkpoints");
      renderProspectiveLedger();
    }).catch(function () {
      setText("ledgerStorageStatus", "Static schedule · durable binding pending");
      renderProspectiveLedger();
    });
  }

  function renderPredictionHistory(event) {
    var study = currentStudy();
    var container = byId("predictionStageGrid");
    var history = event.predictionHistory || [];
    var stageLabels = { t24: "T-24H", t1: "T-1H", release: "RELEASE", t5: "T+5M", t4: "T+4H" };
    if (!container) return;
    container.replaceChildren();
    setText("selectedModelName", study.modelProfile && study.modelProfile.name || "Event model");
    setText("selectedModelTrigger", study.modelProfile && study.modelProfile.primaryTrigger || "Price and release confirmation");
    setText("selectedTrainingCount", history.length ? history[Math.min(3, history.length - 1)].trainedOn + " earlier releases only" : "Not available");
    setQualityBadge("selectedQualityPill", event.eventQuality);
    history.forEach(function (snapshot) {
      var card = createElement("article", "prediction-stage-card");
      var direction = snapshot.direction || "flat";
      var heading = snapshot.stage === "t4" ? (direction === "up" ? "BTC UP" : direction === "down" ? "BTC DOWN" : "NEAR FLAT") : snapshot.label;
      var snapshotInterval = snapshot.sampleSize ? wilsonInterval(snapshot.successes, snapshot.sampleSize) : null;
      var probabilityText = Number.isFinite(snapshot.probability) ? snapshot.probability + "% · " + snapshot.successes + "/" + snapshot.sampleSize + " prior matches · 95% " + Math.round(snapshotInterval.low) + "%–" + Math.round(snapshotInterval.high) + "%" : snapshot.stage === "t4" ? formatPercent(event.price.first4h.returnPct, 3) + " observed" : "Insufficient earlier comparisons";
      card.dataset.stage = snapshot.stage;
      card.dataset.direction = direction;
      card.appendChild(createElement("span", "", stageLabels[snapshot.stage] || snapshot.stage));
      var title = createElement("h4", "", heading);
      title.dataset.direction = direction;
      card.appendChild(title);
      card.appendChild(createElement("p", "", probabilityText));
      if (snapshot.stage !== "t4") card.appendChild(createElement("small", "", snapshot.quality + " · agreement " + snapshot.agreement + "%"));
      else card.appendChild(createElement("small", "", snapshot.matchedT5 ? "Matched T+5m forecast" : "Did not match / no T+5m call"));
      container.appendChild(card);
    });
  }

  function renderPathMetrics(event) {
    var container = byId("pathMetricsGrid");
    var warning = byId("eventOverlapWarning");
    var path = event.path || {};
    var reliability = event.firstFiveReliability || {};
    var metrics = [
      { label: "MFE · first 4h", value: formatPercent(path.mfe4hPct, 3), tone: "positive" },
      { label: "MAE · first 4h", value: formatPercent(path.mae4hPct, 3), tone: "negative" },
      { label: "Time to 4h high", value: Number.isFinite(path.timeToHighMinutes) ? path.timeToHighMinutes + " min" : "Legacy extract · N/A" },
      { label: "Time to 4h low", value: Number.isFinite(path.timeToLowMinutes) ? path.timeToLowMinutes + " min" : "Legacy extract · N/A" },
      { label: "First-minute body", value: formatPercent(path.firstMinuteBodyPct, 3) },
      { label: "First-minute wick", value: Number.isFinite(path.firstMinuteUpperWickPct) ? "↑ " + formatPercent(path.firstMinuteUpperWickPct, 3) + " / ↓ " + formatPercent(path.firstMinuteLowerWickPct, 3) : "Legacy extract · N/A" },
      { label: "Release 5m volume", value: Number.isFinite(path.releaseVsNormalClockMultiple) ? path.releaseVsNormalClockMultiple.toFixed(2) + "× normal release-clock volume" + (Number.isFinite(path.normalClockSampleSize) ? " · " + path.normalClockSampleSize + " prior days" : "") : Number.isFinite(path.releaseVolumeMultiple) ? path.releaseVolumeMultiple.toFixed(2) + "× recent median" : "Legacy extract · N/A", tone: Number.isFinite(path.releaseVsNormalClockMultiple || path.releaseVolumeMultiple) && (path.releaseVsNormalClockMultiple || path.releaseVolumeMultiple) >= 2 ? "caution" : "" },
      { label: "First impulse", value: path.firstImpulseReversedBy4h ? "Reversed by 4h" : "Held / near flat", tone: path.firstImpulseReversedBy4h ? "caution" : "" },
      { label: "First-5m reliability", value: Number.isFinite(reliability.score) ? reliability.score + "% · " + reliability.successes + "/" + reliability.sampleSize + " prior" : "Insufficient prior cases" },
      { label: "Reference retests", value: [path.priorHighRetested ? "prior high" : "", path.priorLowRetested ? "prior low" : "", path.contextPocRetested ? "POC" : "", path.contextExtremeRetested ? "context extreme" : ""].filter(Boolean).join(" · ") || "No tracked retest" }
    ];
    if (container) {
      container.replaceChildren();
      metrics.forEach(function (metric) {
        var card = createElement("article", "path-metric");
        card.dataset.tone = metric.tone || "neutral";
        card.appendChild(createElement("span", "", metric.label));
        card.appendChild(createElement("strong", "", metric.value));
        container.appendChild(card);
      });
    }
    if (warning) {
      warning.dataset.tone = event.overlaps && event.overlaps.length ? "warning" : "clear";
      warning.textContent = event.overlaps && event.overlaps.length ? "MULTI-RELEASE WINDOW · Concurrent U.S. releases: " + event.overlaps.join(" · ") + " · Live guidance treats them as one combined BTC reaction after the first completed five-minute candle." : "NO MAJOR SAME-TIME OVERLAP FOUND IN THE CALENDAR SNAPSHOT";
    }
  }

  function renderEventIndex(selectedId) {
    var body = byId("historicalEventsBody");
    if (!body) return;
    body.replaceChildren();
    viewEvents().slice().reverse().forEach(function (event) {
      var row = createElement("tr");
      var dateCell = createElement("td", "historical-date-cell");
      var button = createElement("button", "historical-row-select", formatEventDate(event.date));
      button.type = "button";
      button.dataset.eventId = event.id;
      button.setAttribute("aria-label", t("openCase", { event: studyName(currentStudy()) }) + " " + formatEventDate(event.date));
      button.addEventListener("click", function () {
        selectEvent(event.id);
        var heading = byId("historicalSelectedTitle");
        if (heading) heading.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      dateCell.appendChild(button);
      row.dataset.selected = event.id === selectedId ? "true" : "false";
      row.appendChild(dateCell);
      appendCell(row, localizedSurprise(event));
      appendCell(row, formatMoney(event.price.release));
      appendCell(row, formatPercent(event.price.first5m.returnPct));
      appendCell(row, formatPercent(event.price.first4h.returnPct));
      appendCell(row, event.eventQuality || "NO CLEAR EDGE");
      appendCell(row, formatMoney(event.price.eventDay.high) + " / " + formatMoney(event.price.eventDay.low));
      appendCell(row, event.structure.fourHourVerdict, "historical-verdict-cell " + outcomeTone(event.structure.fourHourVerdict));
      body.appendChild(row);
    });
  }

  function renderSelectedEvent(event) {
    var eventLabel = studyName(currentStudy());
    setText("historicalSelectedTitle", formatEventDate(event.date) + " " + eventLabel);
    setPill("historicalSelectedClassification", event.structure.classification, outcomeTone(event.structure.classification));
    setText("historicalReferenceMonth", event.referenceMonth);
    setText("historicalReleasePrice", formatMoney(event.price.release));
    setText("historicalFourHourVerdict", event.structure.fourHourVerdict);
    setText("historicalCaseConclusion", event.conclusion);
    setText("historicalContextDirection", event.structure.contextDirection);
    setText("historicalPreReleaseDirection", event.structure.preReleaseDirection);
    setText("historicalPostReleaseDirection", event.structure.postReleaseDirection);
    setText("historicalTargetResult", event.structure.targetResult);
    setPill("historicalSurpriseBadge", localizedSurprise(event), surpriseTone(event));
    setText("historicalPreviousNote", event.previousNote);
    setText("historicalPartialDayNote", event.price.eventDay.complete
      ? eventLabel + "-day range is complete through midnight ET."
      : eventLabel + "-day range is incomplete and reflects data through " + event.price.eventDay.asOf + ". The first-five-minute and first-four-hour windows are complete.");
    renderIndicatorTable(event);
    renderMacroImpact(event);
    renderPriceTable(event);
    renderPredictionHistory(event);
    renderPathMetrics(event);
    renderEventSpecific(event);
    renderProvenance(event);
    renderSimilarCases(event);
    renderEventIndex(event.id);
  }

  function selectEvent(eventId) {
    var event = studyEvents().find(function (candidate) { return candidate.id === eventId; });
    var select = byId("historicalEventDate");
    if (!event) return;
    if (select) select.value = event.id;
    renderSelectedEvent(event);
    markReactionSelection(event.id);
  }

  function populateDateSelect() {
    var select = byId("historicalEventDate");
    if (!select) return;
    select.replaceChildren();
    viewEvents().slice().reverse().forEach(function (event) {
      var option = createElement("option", "", formatEventDate(event.date) + " — " + localizedSurprise(event));
      option.value = event.id;
      select.appendChild(option);
    });
    select.onchange = function () { historySelectionPinned = true; selectEvent(select.value); };
  }

  function monthName(dateValue) {
    return new Intl.DateTimeFormat(languageLocale(), { month: "short", timeZone: "America/New_York" }).format(dateValue).toUpperCase();
  }

  function upcomingInstant(event) {
    if (event.releaseUtc) return new Date(event.releaseUtc);
    var clock = event.type === "fomc" ? "14:00:00" : "08:30:00";
    return new Date(event.date + "T" + clock + "-04:00");
  }

  function renderUpcomingEvents(now) {
    var container = byId("upcomingEventsGrid");
    var study = currentStudy();
    var combined = (study && study.upcomingEvents || []);
    var byEventId = {};
    var events;
    var futureEvents;
    if (!container) return;
    container.replaceChildren();
    combined.forEach(function (event) { byEventId[event.id] = event; });
    events = Object.keys(byEventId).map(function (id) { return byEventId[id]; }).sort(function (left, right) { return upcomingInstant(left) - upcomingInstant(right); });
    futureEvents = events.filter(function (event) { return upcomingInstant(event).getTime() > now.getTime(); });
    futureEvents.slice(0, 6).forEach(function (event) {
      var instant = upcomingInstant(event);
      var card = createElement("article", "upcoming-event-card");
      var dateBox = createElement("div", "event-date-box");
      var content = createElement("div");
      var source = createElement("a", "", t("officialSchedule"));
      dateBox.appendChild(createElement("span", "", monthName(instant)));
      dateBox.appendChild(createElement("strong", "", String(instant.getDate())));
      content.appendChild(createElement("h3", "", studyName(study)));
      content.appendChild(createElement("p", "", formatEventDate(event.date) + " · " + event.time));
      if (event.detail) content.appendChild(createElement("small", "", event.detail));
      content.appendChild(createElement("small", "", currentLanguage === "es" ? "Perspectiva en vivo disponible" : currentLanguage === "de" ? "Live-Ausblick verfügbar" : event.researchStatus));
      source.href = event.source;
      source.target = "_blank";
      source.rel = "noreferrer";
      content.appendChild(source);
      card.dataset.active = "true";
      card.appendChild(dateBox);
      card.appendChild(content);
      container.appendChild(card);
    });
    if (futureEvents.length) {
      var next = futureEvents[0];
      var days = Math.ceil((upcomingInstant(next).getTime() - now.getTime()) / 86400000);
      setText("nextEventCountdown", t("nextIn", { event: studyName(study), count: days, days: t(days === 1 ? "day" : "days") }));
    } else {
      setText("nextEventCountdown", t("calendarPending"));
    }
  }

  function localizedConclusion(study) {
    if (study.priceOnly) return study.events.length + ' completed releases with verified ' + global.HistoricalRefresh.ASSETS[activeAsset].label + ' price windows. These are observed reactions, not a calibrated forecast or a trading recommendation. Missing event windows are excluded, not counted as zero.';
    var validation = study.validation || {};
    var model = validation.model || {};
    var baseline = validation.baselines && validation.baselines.firstFive || {};
    var cleanExpectancy = study.expectancy && study.expectancy.cleanCalls || {};
    var label = studyName(study);
    var modelRecord = model.sampleSize ? model.correct + "/" + model.sampleSize + " (" + model.accuracyPct.toFixed(1) + "%)" : null;
    var baselineValue = Number.isFinite(baseline.accuracyPct) ? baseline.accuracyPct.toFixed(1) + "%" : "unavailable";
    var expectancyReturn = cleanExpectancy.trades ? formatPercent(cleanExpectancy.averageNetReturnPct, 3) : null;
    if (currentLanguage === "es") {
      return "Se estudiaron " + study.events.length + " eventos de " + label + " desde enero de 2024. El modelo progresivo acertó " + (modelRecord || "una muestra insuficiente") + "; la regla simple de los primeros cinco minutos obtuvo " + baselineValue + ", y el resultado medio después de costos fue " + (expectancyReturn ? expectancyReturn + " en " + cleanExpectancy.trades + " casos limpios" : "no disponible para eventos limpios") + ". Conclusión: no existe una ventaja comprobada antes del dato; la estimación del próximo evento es condicional y requiere confirmación de cinco minutos.";
    }
    if (currentLanguage === "de") {
      return study.events.length + " " + label + "-Ereignisse seit Januar 2024 wurden untersucht. Das Walk-forward-Modell traf " + (modelRecord || "auf eine unzureichende Stichprobe") + "; die einfache Fünf-Minuten-Regel erreichte " + baselineValue + ", und das durchschnittliche Ergebnis nach Kosten war " + (expectancyReturn ? expectancyReturn + " bei " + cleanExpectancy.trades + " sauberen Fällen" : "für saubere Ereignisse nicht verfügbar") + ". Fazit: Vor der Veröffentlichung ist kein Vorteil belegt; die Schätzung für das nächste Ereignis ist bedingt und benötigt eine Fünf-Minuten-Bestätigung.";
    }
    return study.events.length + " " + label + " events have been studied since January 2024. The walk-forward model was correct " + (modelRecord || "on an insufficient sample") + "; the simple first-five-minute rule scored " + baselineValue + ", and average after-cost performance was " + (expectancyReturn ? expectancyReturn + " across " + cleanExpectancy.trades + " clean calls" : "not available for clean events") + ". Bottom line: there is no proven pre-release trade edge; the next-event estimate is conditional and requires five-minute confirmation.";
  }

  function eventTypeLabel(type) {
    var labels = {
      en: { cpi: "CPI", ppi: "PPI", fomc: "FOMC decision", employment: "Nonfarm payrolls", pce: "Core PCE", retail: "Retail sales", ism: "ISM PMI", gdp: "GDP (advance)" },
      es: { cpi: "IPC — Índice de Precios al Consumidor", ppi: "IPP — Índice de Precios al Productor", fomc: "FOMC — decisión de la Reserva Federal", employment: "Empleo — nóminas no agrícolas", pce: "PCE subyacente — Ingresos y Gastos Personales", retail: "Ventas minoristas — informe anticipado", ism: "ISM — PMI manufacturero y de servicios", gdp: "PIB — estimación anticipada" },
      de: { cpi: "VPI — Verbraucherpreisindex", ppi: "EPI — Erzeugerpreisindex", fomc: "FOMC — Zinsentscheidung der Federal Reserve", employment: "Arbeitsmarkt — Beschäftigungsbericht", pce: "Kern-PCE — Einkommen und Ausgaben", retail: "Einzelhandelsumsätze — Vorabbericht", ism: "ISM — Industrie- und Dienstleistungs-PMI", gdp: "BIP — Vorabschätzung" }
    };
    return labels[currentLanguage] && labels[currentLanguage][type] || labels.en[type] || type;
  }

  function applyStudyCopy() {
    var study = currentStudy();
    var eventLabel = studyName(study);
    if (!study || !document) return;
    document.documentElement.lang = currentLanguage;
    Array.prototype.slice.call(document.querySelectorAll("[data-i18n]")).forEach(function (element) {
      var key = element.dataset.i18n;
      element.textContent = t(key, { event: eventLabel, source: study.sourceName, time: study.releaseTime });
      if (key === 'eventIndex' && study.events.length) {
        var years = study.events.map(function(e) {return e.date.slice(0,4);}).sort();
        element.textContent = element.textContent.replace('2024–2026',years[0]+'–'+years[years.length-1]);
      }
    });
    setText("studyStatusPill", (selectedYear==='all'?'All years':selectedYear)+' · '+viewEvents().length+' observed releases');
    setText("historySampleCount", viewEvents().length);
    setText("historySampleRange", selectedYear==='all'?'All years':selectedYear);
    setText("chartSampleWarning", t("releasesShort", { count: viewEvents().length, event: eventLabel }));
    setText("historicalResearchConclusion", localizedConclusion(study));
    if (activeAsset === 'BTC') setText('historicalResearchConclusion', localizedConclusion(study) + ' Forecast validation and after-cost figures remain the frozen August 15, 2026 sample; refreshed rows update observed-price statistics only.');
    if (historyService) setText('historySourceLine', global.HistoricalRefresh.ASSETS[activeAsset].source + '. Event calendar: ' + study.sourceName + '. Official-calendar availability is shown in Data health; unavailable dates are not inferred.');
    var eventType = byId("historicalEventType");
    if (eventType) {
      Array.prototype.slice.call(eventType.options).forEach(function (option) { option.textContent = eventTypeLabel(option.value); });
      eventType.value = activeStudyKey;
    }
    var languageSelect = byId("languageSelect");
    if (languageSelect) languageSelect.value = currentLanguage;
    updateResearchDetailToggle();
    setText('liveOutlookTitle','BTC model outlook · 4-hour horizon');
    setText('probabilityTitle','Historical outcome frequencies · full research sample');
  }

  function switchStudy(studyKey) {
    var study = research.studies && research.studies[studyKey];
    if (!study || !study.events) return;
    activeStudyKey = studyKey;
    macroReferenceId = 'latest';
    historySelectionPinned = false;
    liveRequestVersion++;
    currentReactionYear = selectedYear;
    setText('quickOutlookBias','REFRESHING');
    setText('quickOutlookDetail','Waiting for the selected event model.');
    renderHistory();
    if (activeAsset === 'BTC') { loadProspectiveLedger(); refreshLiveOutlook(); }
    refreshHistory();
  }

  function renderHistory() {
    var study = currentStudy();
    if (!study || !document) return;
    var shell = byId('historicalEventsApp');
    if (shell) { shell.dataset.asset = activeAsset; shell.dataset.empty = String(!study.events.length); shell.dataset.viewEmpty=String(!viewEvents().length); }
    renderFocus();
    if (historyService) {
      var health = historyService.health;
      if (health) {
        var stamp = function(v) {return v ? new Date(v).toLocaleString() : 'Not yet recorded';};
        var stale = !health.lastRun || Date.now()-Date.parse(health.lastRun)>30*60000;
        var calendarWarnings=Object.values(health.sources || {}).filter(function(s) {return s.error;}).length;
        var backlog=Object.values(health.coverage || {}).reduce(function(n,c) {return n+(Number.isFinite(c.pending)?c.pending:Math.max(0,c.expected-c.complete));},0);
        setText('historyHealthStatus', (stale || health.fatalError ? 'Background updates need attention. ' : 'Background updates active. ') + 'Last attempt: '+stamp(health.lastAttempt)+'. Last successful batch: '+stamp(health.lastSuccess)+'. '+backlog+' asset/event windows pending. '+calendarWarnings+' calendar-source warnings.');
        var fillRows = function(id, rows) {
          var target=byId(id); if(!target)return; target.replaceChildren();
          rows.forEach(function(values) {var row=document.createElement('tr');values.forEach(function(value) {var cell=document.createElement('td');cell.textContent=String(value);row.appendChild(cell);});target.appendChild(row);});
        };
        fillRows('historyHealthAssets',Object.keys(health.coverage || {}).map(function(a) {var c=health.coverage[a];return [a,c.complete+' / '+c.expected,c.partial,c.missing,c.deferred];}));
        fillRows('historyHealthSources',Object.keys(health.sources || {}).map(function(s) {var c=health.sources[s];return [s,stamp(c.lastSuccess),c.through || 'Unknown',c.error || (Date.now()-Date.parse(c.checkedAt)>2*86400000?'Check overdue':'Current')];}));
        setText('historyHealthErrors', [health.error && 'Price provider: '+health.error,health.fatalError && 'Background job: '+health.fatalError,health.calendarError && 'Calendar storage: '+health.calendarError].filter(Boolean).join(' | ') || 'No price-download error reported by the latest batch. Calendar-source status is listed separately.');
        var changes=byId('historyCalendarChanges'); if(changes) {changes.replaceChildren();(health.calendarChanges || []).forEach(function(change) {var item=document.createElement('li');item.textContent=change;changes.appendChild(item);});}
      }
      if(!health){
        setText('historyHealthStatus','Local archive · previously recorded outcomes and public market data. Checks run while this tab is open.');
        setText('historyHealthErrors','Select a study and asset to check individual release windows. Missing windows stay excluded.');
      }
      var calendar = historyService.base.studies[activeStudyKey];
      var due = Array.from(new Map(calendar.events.concat(calendar.upcomingEvents || []).map(function (e) { return [e.id, e]; })).values()).filter(function (e) { return Date.parse(e.releaseUtc) + 8 * 3600000 + 300000 <= Date.now(); });
      var missing = due.filter(function (e) { return !study.events.some(function (row) { return row.id === e.id; }); });
      var partial = study.events.filter(function (e) { return !e.price.eventDay.complete; });
      if(!health){
        const list=byId('historyHealthAssets'),sources=byId('historyHealthSources');
        if(list)list.innerHTML='<tr><td>'+activeAsset+'</td><td>'+(study.events.length-partial.length)+' / '+due.length+'</td><td>'+partial.length+'</td><td>'+missing.length+'</td><td>—</td></tr>';
        if(sources)sources.innerHTML='<tr><td>Bundled release calendar</td><td>Local</td><td>'+calendar.events.concat(calendar.upcomingEvents||[]).map(e=>e.date).sort().at(-1)+'</td><td>Static schedule</td></tr>';
      }
      setText('historyCoverageSummary', study.events.length + ' verified event rows / ' + due.length + ' elapsed releases · ' + missing.length + ' unavailable · ' + partial.length + ' partial day ranges');
      setText('historyCoverageDetail', (missing.length ? 'Unavailable dates: ' + missing.map(function (e) { return e.date; }).sort().join(', ') + '. Missing/holiday windows are excluded from statistics. ' : 'All elapsed releases in this calendar have price outcomes. ') + (partial.length ? 'Day range still partial: ' + partial.map(function (e) { return e.date; }).join(', ') + '. ' : '') + 'Scheduled releases enter history after their eight-hour window closes; daily ranges finalize after midnight New York time.');
    }
    if (!viewEvents().length) {
      setText('studyStatusPill', 'No verified rows loaded for this asset yet');
      setText('historySampleCount', '0');
      populateDateSelect();renderEventIndex('');renderReactionOverview(selectedYear);renderCpiOutcomeChart();
      return;
    }
    var selected = byId('historicalEventDate') && byId('historicalEventDate').value;
    applyStudyCopy();
    populateDateSelect();
    bindCpiOutcomeChart();
    renderReactionOverview(selectedYear);
    renderProbabilities();
    renderModelValidation();
    renderExpectancy();
    renderProspectiveLedger();
    renderUpcomingEvents(new Date());
    var visibleEvents=viewEvents();
    selectEvent(historySelectionPinned && visibleEvents.some(function (e) { return e.id === selected; }) ? selected : visibleEvents[visibleEvents.length - 1].id);
  }

  async function refreshHistory() {
    if (!historyService || historyRefreshRunning) return;
    historyRefreshRunning = true;
    byId('historyRefreshButton').disabled = true;
    var asset = activeAsset, key = activeStudyKey;
    var keys = [key];
    var failures = [], pending = 0;
    try {
      for (var i = 0; i < keys.length; i++) {
        if (asset !== activeAsset || key !== activeStudyKey) break;
        var result = await historyService.update(asset, keys[i], function (progress) {
          if (asset === activeAsset && key === activeStudyKey) setText('historySyncStatus', 'Updating ' + progress.study.toUpperCase() + ' · ' + progress.date + ' · ' + progress.index + '/' + progress.total);
        });
        pending += result.pending;
        failures = failures.concat(result.failures);
      }
      if (asset === activeAsset && key === activeStudyKey) {
        setText('historySyncStatus', failures.length ? pending + ' event windows pending. ' + failures[0].date + ': ' + failures[0].message + '. Progress is saved; temporary failures retry on a later check.' : pending ? pending + ' event windows queued, deferred, or finalizing; verified results remain available.' : 'History checked ' + new Date().toLocaleTimeString() + ' · completed release results are up to date.');
        if (historyService.archiveStatus) byId('historySyncStatus').textContent += ' · ' + historyService.archiveStatus;
        setText('historyAssetNote', asset === 'BTC' ? 'Coinbase spot · observed results refresh every 5 minutes while open and catch up on return.' : global.HistoricalRefresh.ASSETS[asset].source + ' · bid prices; session closures are not filled. No BTC forecasts or options are reused.');
      }
    } catch (error) {
      if (asset === activeAsset) setText('historySyncStatus', 'History update unavailable: ' + error.message + '. Existing verified results are retained.');
    } finally {
      historyRefreshRunning = false;
      byId('historyRefreshButton').disabled = false;
      if (asset !== activeAsset || key !== activeStudyKey) refreshHistory();
    }
  }

  function switchAsset(asset) {
    if (!historyService || !global.HistoricalRefresh.ASSETS[asset]) return;
    activeAsset = asset; liveRequestVersion++;
    research = historyService.dataset(asset);
    historyService.loadSeed(asset).then(function () { if (activeAsset === asset) renderHistory(); });
    durableLedgerRecords = [];
    setText('historyAssetNote', global.HistoricalRefresh.ASSETS[asset].source);
    setText('historySyncStatus', 'Loading asset-specific event history...');
    switchStudy(activeStudyKey);
  }

  function applyLanguage(language) {
    currentLanguage = translations[language] ? language : "en";
    if (global.localStorage) global.localStorage.setItem(languageStorageKey, currentLanguage);
    if (!studyEvents().length) { renderHistory(); return; }
    applyStudyCopy();
    populateDateSelect();
    renderCpiOutcomeChart();
    renderReactionOverview(currentReactionYear);
    renderProbabilities();
    renderModelValidation();
    renderExpectancy();
    renderProspectiveLedger();
    renderUpcomingEvents(new Date());
    var dateSelect = byId("historicalEventDate");
    if (dateSelect && dateSelect.value) selectEvent(dateSelect.value);
    refreshLiveOutlook();
  }

  function revealLocalNavigation() {
    if (!document || !global.location) return;
    if (global.location.protocol === "file:" || global.location.hostname === "localhost" || global.location.hostname === "127.0.0.1") {
      Array.prototype.slice.call(document.querySelectorAll("[data-local-only]")).forEach(function (element) { element.hidden = false; });
    }
  }

  function updateResearchDetailToggle() {
    var shell = byId("historicalEventsApp");
    var button = byId("researchDetailToggle");
    if (shell) shell.dataset.details = String(researchDetailsOpen);
    if (button) {
      button.setAttribute("aria-expanded", String(researchDetailsOpen));
      button.textContent = t(researchDetailsOpen ? "hideMethodology" : "showMethodology");
    }
  }

  function configureResearchView() {
    var button = byId("advancedResearch");
    if (button) button.addEventListener("toggle", function () {
      researchDetailsOpen = button.open;
      updateResearchDetailToggle();
      if (researchDetailsOpen && !researchContextLoaded) {
        renderStoredToolContext();
        renderCorrelationContext();
        researchContextLoaded = true;
      }
    });
    updateResearchDetailToggle();
  }

  function init() {
    var eventType;
    var languageSelect;
    if (!document || !research || !research.studies || !currentStudy()) return;
    revealLocalNavigation();
    try { currentLanguage = global.localStorage && global.localStorage.getItem(languageStorageKey) || "en"; } catch (_) { currentLanguage = "en"; }
    if (!translations[currentLanguage]) currentLanguage = "en";
    configureResearchView();
    configureFocus();
    eventType = byId("historicalEventType");
    languageSelect = byId("languageSelect");
    if (eventType) eventType.addEventListener("change", function () { switchStudy(eventType.value); });
    if (languageSelect) languageSelect.addEventListener("change", function () { applyLanguage(languageSelect.value); });
    bindReactionFilters();
    var assetSelect = byId('historicalAsset');
    if (assetSelect) assetSelect.addEventListener('change', function () { switchAsset(assetSelect.value); });
    var retry = byId('historyRefreshButton');
    if (retry) retry.addEventListener('click', refreshHistory);
    switchStudy(activeStudyKey);
    startLiveOutlook();
    global.setInterval(function () { if (!document.hidden) refreshHistory(); }, LIVE_REFRESH_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshHistory(); });
  }

  global.HistoricalEventTable = {
    buildCpiChartPoints: buildCpiChartPoints,
    buildEventProjection: buildEventProjection,
    buildProbabilityScenarios: buildProbabilityScenarios,
    buildQuickRead: buildQuickRead,
    historicalPriceSetup: historicalPriceSetup,
    historicalLiveSetup: historicalLiveSetup,
    liveSetup: liveSetup,
    refreshLiveOutlook: refreshLiveOutlook,
    countDirections: countDirections,
    cpiResult: cpiResult,
    impulseDirection: impulseDirection,
    findSimilarCases: findSimilarCases,
    formatCountdown: formatCountdown,
    overlapAnalysisState: overlapAnalysisState,
    probabilityProjection: probabilityProjection,
    probability: probability,
    reactionTone: reactionTone,
    wilsonInterval: wilsonInterval,
    switchStudy: switchStudy,
    studyEvents: studyEvents,
    translations: translations
  };

  if (document) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
