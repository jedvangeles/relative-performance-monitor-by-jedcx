(function () {
  "use strict";

  var storageKey = "btc-sp-correlation-cache-v1";
  var windowDefinitions = [
    { sessions: 3, valueId: "corr3", stateId: "state3" },
    { sessions: 7, valueId: "corr7", stateId: "state7" },
    { sessions: 30, valueId: "corr30", stateId: "state30" },
    { sessions: 63, valueId: "corr63", stateId: "state63" },
    { sessions: 126, valueId: "corr126", stateId: "state126" },
    { sessions: 252, valueId: "corr252", stateId: "state252" }
  ];
  var state = {
    pairs: [],
    returns: [],
    rolling30: [],
    range: "1095",
    visibleMarket: [],
    visibleCorrelationByDate: {},
    performanceMin: -1,
    performanceMax: 1
  };
  var chartBounds = { left: 64, right: 934, top: 24, bottom: 332 };

  function byId(id) {
    return document.getElementById(id);
  }

  function finiteNumber(value) {
    var number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function formatCorrelation(value) {
    return Number.isFinite(value) ? (value >= 0 ? "+" : "") + value.toFixed(2) : "N/A";
  }

  function correlationState(value) {
    if (!Number.isFinite(value)) return "Insufficient data";
    if (value >= 0.6) return "Strong positive";
    if (value >= 0.3) return "Moderate positive";
    if (value > -0.3) return "Weak / neutral";
    if (value > -0.6) return "Moderate negative";
    return "Strong negative";
  }

  function toneClass(value) {
    if (!Number.isFinite(value) || Math.abs(value) < 0.3) return "tone-neutral";
    return value > 0 ? "tone-positive" : "tone-negative";
  }

  function setTone(element, value) {
    if (!element) return;
    element.classList.remove("tone-positive", "tone-negative", "tone-neutral");
    element.classList.add(toneClass(value));
  }

  function pearson(rows) {
    var count = rows.length;
    var sumX = 0;
    var sumY = 0;
    var sumXX = 0;
    var sumYY = 0;
    var sumXY = 0;
    var denominator;

    if (count < 3) return null;
    rows.forEach(function (row) {
      sumX += row.btc;
      sumY += row.sp;
      sumXX += row.btc * row.btc;
      sumYY += row.sp * row.sp;
      sumXY += row.btc * row.sp;
    });
    denominator = Math.sqrt(
      (count * sumXX - sumX * sumX) * (count * sumYY - sumY * sumY)
    );
    if (!Number.isFinite(denominator) || denominator === 0) return null;
    return Math.max(-1, Math.min(1, (count * sumXY - sumX * sumY) / denominator));
  }

  function cleanPairs(pairs) {
    return pairs.map(function (pair) {
      return {
        date: String(pair && pair.date || ""),
        btc: finiteNumber(pair && pair.btc),
        sp: finiteNumber(pair && pair.sp)
      };
    }).filter(function (pair) {
      return /^\d{4}-\d{2}-\d{2}$/.test(pair.date) && pair.btc > 0 && pair.sp > 0;
    }).sort(function (a, b) {
      return a.date.localeCompare(b.date);
    });
  }

  function buildReturns(pairs) {
    var rows = [];
    for (var index = 1; index < pairs.length; index += 1) {
      rows.push({
        date: pairs[index].date,
        btc: Math.log(pairs[index].btc / pairs[index - 1].btc),
        sp: Math.log(pairs[index].sp / pairs[index - 1].sp)
      });
    }
    return rows.filter(function (row) {
      return Number.isFinite(row.btc) && Number.isFinite(row.sp);
    });
  }

  function windowCorrelation(rows, sessions, offset) {
    var end = rows.length - Math.max(0, Number(offset) || 0);
    var start = end - sessions;
    return start >= 0 ? pearson(rows.slice(start, end)) : null;
  }

  function rollingCorrelation(rows, sessions) {
    var values = [];
    for (var index = sessions - 1; index < rows.length; index += 1) {
      values.push({
        date: rows[index].date,
        value: pearson(rows.slice(index - sessions + 1, index + 1))
      });
    }
    return values.filter(function (point) { return Number.isFinite(point.value); });
  }

  function formatDate(dateText) {
    var date = new Date(dateText + "T12:00:00Z");
    return Number.isFinite(date.getTime())
      ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(date)
      : dateText;
  }

  function updateStatus(message, mode) {
    var element = byId("correlationStatus");
    element.textContent = message;
    element.classList.remove("loading", "error");
    if (mode) element.classList.add(mode);
  }

  function renderOverview(dataset) {
    var current = windowCorrelation(state.returns, 30, 0);
    var previous = windowCorrelation(state.returns, 30, 30);
    var delta = Number.isFinite(current) && Number.isFinite(previous) ? current - previous : null;
    var currentCard = byId("currentCorrelationCard");

    byId("currentCorrelation").textContent = formatCorrelation(current);
    byId("currentRegime").textContent = correlationState(current);
    byId("currentSummary").textContent = Number.isFinite(current)
      ? (current >= 0.3
        ? "BTC and the S&P 500 have recently shared more directional behavior."
        : current <= -0.3
          ? "BTC and the S&P 500 have recently leaned in opposite directions."
          : "The recent relationship is weak, so the two markets are behaving more independently.")
      : "The current read uses the latest 30 shared market sessions.";
    byId("currentDelta").textContent = Number.isFinite(delta)
      ? "Change vs prior window: " + (delta >= 0 ? "+" : "") + delta.toFixed(2)
      : "Prior window N/A";
    byId("latestSession").textContent = "Latest shared session " + formatDate(dataset.latestDate);
    byId("sharedObservations").textContent = dataset.observationCount.toLocaleString("en-US") + " paired closes";
    setTone(currentCard, current);

    windowDefinitions.forEach(function (definition) {
      var value = windowCorrelation(state.returns, definition.sessions, 0);
      var valueElement = byId(definition.valueId);
      var stateElement = byId(definition.stateId);
      var card = valueElement.closest(".correlation-window");
      valueElement.textContent = formatCorrelation(value);
      stateElement.textContent = correlationState(value);
      setTone(card, value);
    });
  }

  function svgElement(name, attributes) {
    var element = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.keys(attributes || {}).forEach(function (key) {
      element.setAttribute(key, attributes[key]);
    });
    return element;
  }

  function formatAxisPercent(value) {
    var absolute = Math.abs(value);
    var digits = absolute >= 100 ? 0 : absolute >= 10 ? 1 : 2;
    return (value > 0 ? "+" : "") + value.toFixed(digits) + "%";
  }

  function renderGrid(performanceMin, performanceMax) {
    var group = byId("chartGrid");
    var left = chartBounds.left;
    var right = chartBounds.right;
    var top = chartBounds.top;
    var bottom = chartBounds.bottom;
    group.replaceChildren();
    [0, 0.25, 0.5, 0.75, 1].forEach(function (ratio) {
      var correlationValue = 1 - ratio * 2;
      var performanceValue = performanceMax - ratio * (performanceMax - performanceMin);
      var y = top + ratio * (bottom - top);
      var line = svgElement("line", {
        x1: left,
        x2: right,
        y1: y,
        y2: y,
        class: "chart-grid-line" + (correlationValue === 0 ? " chart-zero-line" : "")
      });
      var priceLabel = svgElement("text", { x: 8, y: y + 4, class: "chart-grid-label" });
      var correlationLabel = svgElement("text", { x: 944, y: y + 4, class: "chart-grid-label chart-grid-label-right" });
      priceLabel.textContent = formatAxisPercent(performanceValue);
      correlationLabel.textContent = (correlationValue > 0 ? "+" : "") + correlationValue.toFixed(1);
      group.append(line, priceLabel, correlationLabel);
    });
  }

  function correlationY(value) {
    return chartBounds.top + ((1 - value) / 2) * (chartBounds.bottom - chartBounds.top);
  }

  function performanceY(value, minimum, maximum) {
    return chartBounds.top + ((maximum - value) / Math.max(0.000001, maximum - minimum)) * (chartBounds.bottom - chartBounds.top);
  }

  function chartX(time, minTime, maxTime) {
    return chartBounds.left + ((time - minTime) / Math.max(1, maxTime - minTime)) * (chartBounds.right - chartBounds.left);
  }

  function chartPath(points, minTime, maxTime, yMapper) {
    var span = Math.max(1, maxTime - minTime);
    return points.map(function (point, index) {
      var time = Date.parse(point.date + "T00:00:00Z");
      var x = chartBounds.left + ((time - minTime) / span) * (chartBounds.right - chartBounds.left);
      var y = yMapper(point.value);
      return (index ? "L" : "M") + x.toFixed(2) + " " + y.toFixed(2);
    }).join(" ");
  }

  function filterRange(points, range) {
    if (!points.length || range === "all") return points.slice();
    var end = Date.parse(points[points.length - 1].date + "T00:00:00Z");
    var start = end - Number(range) * 86400000;
    return points.filter(function (point) {
      return Date.parse(point.date + "T00:00:00Z") >= start;
    });
  }

  function renderChart() {
    var visiblePairs = filterRange(state.pairs, state.range);
    var visibleCorrelation = filterRange(state.rolling30, state.range);
    var lineBtc = byId("chartLineBtc");
    var lineSp = byId("chartLineSp");
    var lineCorrelation = byId("chartLineCorrelation");
    var baseline;
    var marketPoints;
    var values;
    var rawMin;
    var rawMax;
    var padding;
    var minTime;
    var maxTime;

    if (visiblePairs.length < 2 || !visibleCorrelation.length) return;
    baseline = visiblePairs[0];
    marketPoints = visiblePairs.map(function (pair) {
      return {
        date: pair.date,
        btcPrice: pair.btc,
        spPrice: pair.sp,
        btc: ((pair.btc / baseline.btc) - 1) * 100,
        sp: ((pair.sp / baseline.sp) - 1) * 100
      };
    });
    values = marketPoints.reduce(function (all, point) {
      all.push(point.btc, point.sp);
      return all;
    }, [0]);
    rawMin = Math.min.apply(null, values);
    rawMax = Math.max.apply(null, values);
    padding = Math.max(1, (rawMax - rawMin) * 0.1);
    state.performanceMin = rawMin - padding;
    state.performanceMax = rawMax + padding;
    minTime = Date.parse(marketPoints[0].date + "T00:00:00Z");
    maxTime = Date.parse(marketPoints[marketPoints.length - 1].date + "T00:00:00Z");
    renderGrid(state.performanceMin, state.performanceMax);
    lineBtc.setAttribute("d", chartPath(marketPoints.map(function (point) {
      return { date: point.date, value: point.btc };
    }), minTime, maxTime, function (value) {
      return performanceY(value, state.performanceMin, state.performanceMax);
    }));
    lineSp.setAttribute("d", chartPath(marketPoints.map(function (point) {
      return { date: point.date, value: point.sp };
    }), minTime, maxTime, function (value) {
      return performanceY(value, state.performanceMin, state.performanceMax);
    }));
    lineCorrelation.setAttribute("d", chartPath(visibleCorrelation, minTime, maxTime, correlationY));
    byId("chartStartDate").textContent = formatDate(marketPoints[0].date);
    byId("chartEndDate").textContent = formatDate(marketPoints[marketPoints.length - 1].date);
    state.visibleMarket = marketPoints;
    state.visibleCorrelationByDate = {};
    visibleCorrelation.forEach(function (point) { state.visibleCorrelationByDate[point.date] = point.value; });
  }

  function renderAnnualHistory() {
    var groups = {};
    var body = byId("annualCorrelationRows");
    var years;

    state.returns.forEach(function (row) {
      var year = row.date.slice(0, 4);
      if (!groups[year]) groups[year] = [];
      groups[year].push(row);
    });
    years = Object.keys(groups).sort().reverse();
    body.replaceChildren();
    years.forEach(function (year) {
      var value = pearson(groups[year]);
      var row = document.createElement("tr");
      var yearCell = document.createElement("td");
      var valueCell = document.createElement("td");
      var regimeCell = document.createElement("td");
      var countCell = document.createElement("td");
      yearCell.textContent = year;
      valueCell.textContent = formatCorrelation(value);
      valueCell.className = "year-correlation " + toneClass(value);
      regimeCell.textContent = correlationState(value);
      countCell.textContent = groups[year].length.toLocaleString("en-US");
      row.append(yearCell, valueCell, regimeCell, countCell);
      body.appendChild(row);
    });
    byId("historyCoverage").textContent = years.length + " years";
  }

  function nearestPoint(points, targetTime) {
    var low = 0;
    var high = points.length - 1;
    while (low < high) {
      var middle = Math.floor((low + high) / 2);
      var middleTime = Date.parse(points[middle].date + "T00:00:00Z");
      if (middleTime < targetTime) low = middle + 1;
      else high = middle;
    }
    if (low > 0) {
      var currentDistance = Math.abs(Date.parse(points[low].date + "T00:00:00Z") - targetTime);
      var priorDistance = Math.abs(Date.parse(points[low - 1].date + "T00:00:00Z") - targetTime);
      if (priorDistance < currentDistance) return points[low - 1];
    }
    return points[low];
  }

  function hideChartHover() {
    byId("chartHoverLine").style.display = "none";
    byId("chartHoverDotBtc").style.display = "none";
    byId("chartHoverDotSp").style.display = "none";
    byId("chartHoverDotCorrelation").style.display = "none";
    byId("chartTooltip").style.display = "none";
  }

  function handleChartMove(event) {
    var points = state.visibleMarket;
    var wrap = byId("correlationChartWrap");
    var bounds = wrap.getBoundingClientRect();
    var fraction;
    var firstTime;
    var lastTime;
    var point;
    var time;
    var x;
    var correlation;
    var tooltip;

    if (!points.length || bounds.width <= 0) return;
    fraction = Math.max(0, Math.min(1,
      ((event.clientX - bounds.left) / bounds.width - chartBounds.left / 1000) /
      ((chartBounds.right - chartBounds.left) / 1000)
    ));
    firstTime = Date.parse(points[0].date + "T00:00:00Z");
    lastTime = Date.parse(points[points.length - 1].date + "T00:00:00Z");
    point = nearestPoint(points, firstTime + fraction * (lastTime - firstTime));
    time = Date.parse(point.date + "T00:00:00Z");
    x = chartX(time, firstTime, lastTime);
    correlation = state.visibleCorrelationByDate[point.date];
    byId("chartHoverLine").setAttribute("x1", x);
    byId("chartHoverLine").setAttribute("x2", x);
    byId("chartHoverLine").style.display = "block";
    byId("chartHoverDotBtc").setAttribute("cx", x);
    byId("chartHoverDotBtc").setAttribute("cy", performanceY(point.btc, state.performanceMin, state.performanceMax));
    byId("chartHoverDotBtc").style.display = "block";
    byId("chartHoverDotSp").setAttribute("cx", x);
    byId("chartHoverDotSp").setAttribute("cy", performanceY(point.sp, state.performanceMin, state.performanceMax));
    byId("chartHoverDotSp").style.display = "block";
    if (Number.isFinite(correlation)) {
      byId("chartHoverDotCorrelation").setAttribute("cx", x);
      byId("chartHoverDotCorrelation").setAttribute("cy", correlationY(correlation));
      byId("chartHoverDotCorrelation").style.display = "block";
    } else {
      byId("chartHoverDotCorrelation").style.display = "none";
    }
    tooltip = byId("chartTooltip");
    tooltip.replaceChildren();
    var title = document.createElement("strong");
    var lineOne = document.createElement("span");
    var lineTwo = document.createElement("span");
    var lineThree = document.createElement("span");
    title.textContent = formatDate(point.date);
    lineOne.textContent = "BTC $" + point.btcPrice.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " | " + formatAxisPercent(point.btc);
    lineTwo.textContent = "S&P " + point.spPrice.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " | " + formatAxisPercent(point.sp);
    lineThree.textContent = "30-session correlation " + formatCorrelation(correlation);
    tooltip.append(title, lineOne, lineTwo, lineThree);
    tooltip.style.display = "block";
    tooltip.style.left = Math.min(bounds.width - 170, Math.max(8, event.clientX - bounds.left + 14)) + "px";
    tooltip.style.top = Math.max(8, event.clientY - bounds.top - 72) + "px";
  }

  function renderDataset(dataset, sourceMode) {
    state.pairs = cleanPairs(dataset.pairs || []);
    state.returns = buildReturns(state.pairs);
    state.rolling30 = rollingCorrelation(state.returns, 30);
    if (state.returns.length < 252) throw new Error("Not enough paired return observations");
    renderOverview(dataset);
    renderChart();
    renderAnnualHistory();
    byId("correlationUpdated").textContent = "Last updated " + window.marketLocalTime(dataset.updatedAt);
    byId("sourceNote").textContent = dataset.sources.btc + " and " + dataset.sources.sp + ". Coverage " + dataset.earliestDate + " through " + dataset.latestDate + ".";
    if (sourceMode === "bundle") {
      updateStatus("Bundled daily data", "loading");
    } else if (sourceMode === "cache" || dataset.stale) {
      updateStatus("Cached correlation data", "loading");
    } else {
      updateStatus("Live daily data", "");
    }
  }

  async function loadDataset() {
    var response;
    var dataset;
    try {
      response = await fetch("../api/correlation/btc-sp", { cache: "no-store" });
      dataset = await response.json();
      if (!response.ok || !dataset.ok) throw new Error(dataset.message || "Correlation feed unavailable");
      localStorage.setItem(storageKey, JSON.stringify(dataset));
      renderDataset(dataset, "live");
    } catch (liveError) {
      try {
        response = await fetch("./correlation-data.json", { cache: "no-store" });
        dataset = await response.json();
        if (!response.ok || !dataset.ok) throw new Error(dataset.message || "Bundled correlation data unavailable");
        localStorage.setItem(storageKey, JSON.stringify(dataset));
        renderDataset(dataset, "bundle");
        byId("sourceNote").textContent += " Live API unavailable; using the latest bundled daily snapshot.";
        return;
      } catch (_bundleError) {
        dataset = null;
      }
      try {
        dataset = JSON.parse(localStorage.getItem(storageKey) || "null");
      } catch (_storageError) {
        dataset = null;
      }
      if (dataset && dataset.ok && Array.isArray(dataset.pairs)) {
        renderDataset(dataset, "cache");
        byId("sourceNote").textContent += " Live refresh warning: " + liveError.message + ".";
        return;
      }
      updateStatus("Correlation data unavailable", "error");
      byId("sourceNote").textContent = liveError && liveError.message ? liveError.message : "Unable to load correlation data.";
    }
  }

  function initializeControls() {
    document.querySelectorAll("[data-range]").forEach(function (button) {
      button.addEventListener("click", function () {
        state.range = button.getAttribute("data-range");
        document.querySelectorAll("[data-range]").forEach(function (candidate) {
          candidate.classList.toggle("active", candidate === button);
        });
        hideChartHover();
        renderChart();
      });
    });
    byId("chartHitArea").addEventListener("pointermove", handleChartMove);
    byId("chartHitArea").addEventListener("pointerleave", hideChartHover);
  }

  async function refreshCorrelation() {
    var button = byId("refreshCorrelation");
    if (button.disabled) return;
    button.disabled = true;
    updateStatus("Loading paired sessions", "loading");
    try {
      await loadDataset();
    } finally {
      button.disabled = false;
    }
  }

  initializeControls();
  byId("refreshCorrelation").addEventListener("click", refreshCorrelation);
  refreshCorrelation();
}());
