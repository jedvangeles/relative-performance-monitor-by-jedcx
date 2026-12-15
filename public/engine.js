(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.RelativePerformance = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULT_TIERS = [
    { name: "0.1-1% deviation", min: 0.1, max: 1 },
    { name: "3% deviation", min: 1, max: 3 },
    { name: "8% deviation", min: 3, max: 8 },
    { name: "20%+ deviation", min: 8, max: Infinity }
  ];

  function normalizeSymbol(value) {
    return String(value || "")
      .trim()
      .replace(/[^A-Za-z0-9:_-]/g, "")
      .toUpperCase();
  }

  function parsePercent(value) {
    if (typeof value === "number") {
      return Number.isFinite(value) ? value : null;
    }

    if (value === null || value === undefined) {
      return null;
    }

    var cleaned = String(value)
      .trim()
      .replace("%", "")
      .replace(/,/g, "");

    if (!cleaned) {
      return null;
    }

    var parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }

  function percentFromPrices(start, current) {
    var startNumber = Number(start);
    var currentNumber = Number(current);

    if (!Number.isFinite(startNumber) || !Number.isFinite(currentNumber) || startNumber === 0) {
      return null;
    }

    return ((currentNumber - startNumber) / startNumber) * 100;
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) {
      return "--";
    }

    var sign = value > 0 ? "+" : "";
    return sign + value.toFixed(2) + "%";
  }

  function classifyTier(relativeStrength, tiers) {
    var absolute = Math.abs(relativeStrength);
    var activeTiers = tiers || DEFAULT_TIERS;

    for (var index = 0; index < activeTiers.length; index += 1) {
      var tier = activeTiers[index];
      if (absolute >= tier.min && absolute < tier.max) {
        return tier.name;
      }
    }

    return "Under threshold";
  }

  function detectFlip(previousRelativeStrength, currentRelativeStrength, minimumFlip) {
    var min = Number.isFinite(minimumFlip) ? Math.max(0, minimumFlip) : 0.1;

    if (!Number.isFinite(previousRelativeStrength) || !Number.isFinite(currentRelativeStrength)) {
      return "none";
    }

    if (
      previousRelativeStrength <= 0 &&
      currentRelativeStrength > 0 &&
      Math.abs(currentRelativeStrength) >= min
    ) {
      return "bullish";
    }

    if (
      previousRelativeStrength >= 0 &&
      currentRelativeStrength < 0 &&
      Math.abs(currentRelativeStrength) >= min
    ) {
      return "bearish";
    }

    return "none";
  }

  function splitCsvLine(line) {
    var cells = [];
    var current = "";
    var insideQuotes = false;

    for (var index = 0; index < line.length; index += 1) {
      var character = line[index];
      var nextCharacter = line[index + 1];

      if (character === '"' && nextCharacter === '"') {
        current += '"';
        index += 1;
      } else if (character === '"') {
        insideQuotes = !insideQuotes;
      } else if (character === "," && !insideQuotes) {
        cells.push(current.trim());
        current = "";
      } else {
        current += character;
      }
    }

    cells.push(current.trim());
    return cells;
  }

  function normalizeHeader(header) {
    return String(header || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function getHeaderValue(row, names) {
    for (var index = 0; index < names.length; index += 1) {
      var key = normalizeHeader(names[index]);
      if (Object.prototype.hasOwnProperty.call(row, key)) {
        return row[key];
      }
    }

    return undefined;
  }

  function parseCsv(csvText) {
    var lines = String(csvText || "")
      .split(/\r?\n/)
      .map(function (line) {
        return line.trim();
      })
      .filter(Boolean);

    if (lines.length === 0) {
      return [];
    }

    var headers = splitCsvLine(lines[0]).map(normalizeHeader);

    return lines.slice(1).map(function (line, lineIndex) {
      var cells = splitCsvLine(line);
      var row = {};

      headers.forEach(function (header, headerIndex) {
        row[header] = cells[headerIndex] || "";
      });

      return {
        rowNumber: lineIndex + 2,
        symbol: normalizeSymbol(getHeaderValue(row, ["symbol", "token", "asset", "ticker"])),
        previousTokenMove: parsePercent(
          getHeaderValue(row, [
            "previousTokenMovePct",
            "previousMovePct",
            "prevMovePct",
            "previousMove",
            "prevMove",
            "previous"
          ])
        ),
        currentTokenMove: parsePercent(
          getHeaderValue(row, [
            "currentTokenMovePct",
            "currentMovePct",
            "movePct",
            "tokenMovePct",
            "currentMove",
            "move",
            "current"
          ])
        ),
        previousStartPrice: parsePercent(getHeaderValue(row, ["previousStartPrice", "prevStartPrice"])),
        previousPrice: parsePercent(getHeaderValue(row, ["previousPrice", "prevPrice"])),
        startPrice: parsePercent(getHeaderValue(row, ["startPrice", "openPrice"])),
        currentPrice: parsePercent(getHeaderValue(row, ["currentPrice", "lastPrice", "price"]))
      };
    });
  }

  function hydrateMoves(row) {
    var previousMove = row.previousTokenMove;
    var currentMove = row.currentTokenMove;

    if (previousMove === null) {
      previousMove = percentFromPrices(row.previousStartPrice, row.previousPrice);
    }

    if (currentMove === null) {
      currentMove = percentFromPrices(row.startPrice, row.currentPrice);
    }

    return Object.assign({}, row, {
      previousTokenMove: previousMove,
      currentTokenMove: currentMove
    });
  }

  function analyzeRows(rows, options) {
    var settings = options || {};
    var baseSymbol = normalizeSymbol(settings.baseSymbol || "BTC");
    var previousBaseMove = parsePercent(settings.previousBaseMove);
    var currentBaseMove = parsePercent(settings.currentBaseMove);
    var minimumFlip = parsePercent(settings.minimumFlip);
    var timeframe = settings.timeframe || "1h";

    if (!Number.isFinite(previousBaseMove) || !Number.isFinite(currentBaseMove)) {
      throw new Error("Previous and current base moves are required.");
    }

    var results = rows
      .map(hydrateMoves)
      .filter(function (row) {
        return row.symbol && Number.isFinite(row.currentTokenMove);
      })
      .map(function (row) {
        var previousRelativeStrength = Number.isFinite(row.previousTokenMove)
          ? row.previousTokenMove - previousBaseMove
          : null;
        var comparisonBase = Number.isFinite(row.currentBaseOverride) ? row.currentBaseOverride : currentBaseMove;
        var currentRelativeStrength = row.currentTokenMove - comparisonBase;
        var direction = detectFlip(
          previousRelativeStrength,
          currentRelativeStrength,
          minimumFlip
        );
        var relativeTone =
          currentRelativeStrength > 0 ? "outperforming" : currentRelativeStrength < 0 ? "underperforming" : "matched";
        var tier = classifyTier(currentRelativeStrength, settings.tiers);
        var signal =
          direction === "bullish"
            ? row.symbol + " flipped above " + baseSymbol + " base"
            : direction === "bearish"
              ? row.symbol + " flipped below " + baseSymbol + " base"
              : row.symbol + " is " + relativeTone + " " + baseSymbol;

        return {
          symbol: row.symbol,
          previousTokenMove: row.previousTokenMove,
          currentTokenMove: row.currentTokenMove,
          previousRelativeStrength: previousRelativeStrength,
          currentRelativeStrength: currentRelativeStrength,
          direction: direction,
          tier: tier,
          signal: signal,
          timeframe: timeframe,
          baseSymbol: baseSymbol,
          previousBaseMove: previousBaseMove,
          currentBaseMove: comparisonBase,
          source: row.source || "Manual",
          sourceId: row.sourceId || "",
          providerNote: row.providerNote || "",
          trendValues: Array.isArray(row.trendValues)
            ? row.trendValues.filter(Number.isFinite)
            : [],
          previousCandleTime: row.previousCandleTime || null,
          currentCandleTime: row.currentCandleTime || null
        };
      });

    var alerts = results.filter(function (result) {
      return result.direction !== "none";
    });

    var strongest = results.reduce(
      function (leader, result) {
        if (!leader || Math.abs(result.currentRelativeStrength) > Math.abs(leader.currentRelativeStrength)) {
          return result;
        }

        return leader;
      },
      null
    );

    return {
      baseSymbol: baseSymbol,
      previousBaseMove: previousBaseMove,
      currentBaseMove: currentBaseMove,
      timeframe: timeframe,
      results: results,
      alerts: alerts,
      summary: {
        tracked: results.length,
        bullish: alerts.filter(function (alert) {
          return alert.direction === "bullish";
        }).length,
        bearish: alerts.filter(function (alert) {
          return alert.direction === "bearish";
        }).length,
        strongest: strongest
      }
    };
  }

  function analyzeCsv(csvText, options) {
    return analyzeRows(parseCsv(csvText), options);
  }

  return {
    DEFAULT_TIERS: DEFAULT_TIERS,
    analyzeCsv: analyzeCsv,
    analyzeRows: analyzeRows,
    classifyTier: classifyTier,
    detectFlip: detectFlip,
    formatPercent: formatPercent,
    normalizeSymbol: normalizeSymbol,
    parseCsv: parseCsv,
    parsePercent: parsePercent,
    percentFromPrices: percentFromPrices
  };
});
