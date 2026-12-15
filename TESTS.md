# Verification · 15 December 2026, UTC+8

## Railway checks

Run `npm test` from the project root. The last test starts Node on port 3399 with Railway environment variables. It checks startup with and without a domain, the health check, public requests, blocked origins and access to the local checkpoint file. These tests run locally. After deployment, check the live domain and the feeds from your Railway region.

## Version 6 checks

Run `python tests/timezones.py` with the Chromium setup below. It compares the same timestamp in Manila, Kathmandu, New York, London and Los Angeles. It also checks daylight saving in New York. The live startup test now expects Los Angeles local time when the browser is set to that zone.

## Version 5 checks

Run the same commands below. The header test also checks the new names and the byline position. The version 5 test checked the old PHT setting. It checks that the base, quote and Token Index are read-only. The CSV interaction test uses the separate snapshot field. The offline checks now cover 39 JavaScript files.

## Version 4 checks

Run `npm test` from the project folder with Node 22 or newer. The offline checks read the bundled archive, paired closes and event files, check local links, parse 38 JavaScript files and start a temporary server on 127.0.0.1 port 3398. They check the health response, shared header and 16 page addresses. The test shuts down its server when done. You can also run `node tests/validate.js` and `node tests/routes.js` separately.

The optional Chromium checks use the Playwright setup below.

- `python tests/headers.py` checks title wrapping, the position and destination of the profile link, refresh alignment and page width. It uses local test replies for market calls and the profile destination. It checks the link opens in a separate tab without contacting the profile site. Set REPORT_DIR to an existing folder to keep local screenshots.
- `python tests/startup.py` uses the live market connections. It waits for the first result without pressing the refresh button. A provider outage can affect this run.

The version 4 browser run passed all 132 header checks. The English checks covered all 16 pages at 320, 360, 390, 430, 768 and 1366 pixels. Pages with language controls also ran at 320 and 390 pixels in Spanish and German. All 16 pages returned results on first open in the live run. Premium Index used BloFin when MEXC was unavailable. These checks used Chromium on Linux with mobile emulation. The commands above do not test the Windows shell or a physical phone.

## Version 3 checks

The live first-load check returned results for ten main pages and six Classic pages without pressing refresh. The 1366 px and 390 px layout checks found no page-wide horizontal overflow. The Token Index panel measured 252 px and 292 px respectively. Both editors measured 154 px. A separate browser run checked manual CSV analysis, exports, presets, and chart interactions.

Run `python tests/startup.py` from the extracted app folder to check automatic loading, the position of the refresh control and logo, and the Token Index dimensions. The script opens each main and Classic route in a clean Chromium context, waits for data without pressing refresh, then checks both 1366 and 390 pixel widths. It needs live provider access and the browser setup below.

## Version 2 reference and local testing

I opened the nine available reference pages with the cloud browser and inspected the publicly linked markup, CSS, scripts, images, data files and endpoint patterns. The linked Beta engine was available but its page was not. I checked individual public HTTP responses separately, then monitored the local app's request and response events in Chromium. These checks are not a complete trace of the original site's network traffic.

Reference spot checks returned 200 for Liquidation Exposure and the event archive. The event archive contained a calendar and empty studies, with scheduled backfill pending. The reference correlation route returned 502, the CPI ledger returned 503 and a gold price query returned 502. These are observations at test time. The local app does not call those services.

## Version 2 Chromium results

All ten main routes passed the browser interaction suite. Additional runs covered long history, imports, exports and all six Classic scans. Counts below describe specific runs.

| Module | Browser actions and results |
|---|---|
| Relative Performance | Applied presets, loaded a five-symbol list, searched and sorted, switched languages, refreshed top 100 and scanned. One full run tracked 82, filtered 12 and skipped 5. Imported real ETH and SOL hourly moves against BTC. Checked local alert filtering, reasons, clear/reload, auto-refresh control and JSON/CSV downloads. |
| Exhaustion | Loaded individual BTC and the six-market view and checked the rendered charts. |
| Liquidity | Switched to ETH, selected 2.5% depth, refreshed and checked ladder rows. |
| Liquidation Exposure | A live scan discovered 210 wallets. It checked 34 candidates and retained 32 positions. |
| BTC & S&P | Switched 1Y, 5Y, All and 3Y. Verified 2,603 matched dates and annual rows. |
| Premium Index | Loaded Auto and a one-year BloFin window. Checked actual ticker, paginated candles and output rows. |
| Beta Bot | Loaded BTC candles, changed the chart window, language, overlays and trade side, and checked the hover readout. A seven-day run returned 10,080 closed minutes. |
| Masterizing Bot | Loaded three days and separately ran Since Oct 1, 2025. Verified BTC spot, BloFin quotes and open interest. The long analysis finished after the worker and calculation updates. |
| Historical Event Table | Chose a release, opened chart and statistics, changed year and window, switched all five assets and all eight event types. Imported actual 14 October 2026 BTC minute prices, matched the CPI timestamp and cleared the file. |
| Proximity Level | Loaded real levels, selected a row, changed the chart window and toggled a source. |
| Classic | Refreshed each of six pages and downloaded each page's CSV. |

Layout checks used 1366 and 390 pixel viewport widths and toggled motion. API calls were blocked for the separate layout-only pass. The interaction and provider tests used real data. Performance on different hardware and networks will vary.

## Version 2 live connection checks

The included checker passed 17 of 22 checks from the test network.

- Coinbase returned the product list, 24 completed BTC hourly bars, order book and ticker. CoinGecko returned 100 rankings. FRED and Coinbase supplied matched closes.
- Automatic futures selection returned BloFin bars. BloFin tickers, open interest, mark price, funding, order book and instruments responded.
- Deribit returned 1,002 instruments, 1,002 option summaries and 361 volatility points. Hyperliquid exposure returned 32 matching positions.
- MEXC returned HTTP 403. The four Dukascopy one-minute file checks for 7 December 2026 returned HTTP 503. The remaining application checks did not depend on those responses.

## Repeat checks

For the public feed check run `node verify.js` from this folder, or open check-data.bat. The browser checks are optional developer tools. They require Python 3 with Playwright and its Chromium installation.

```text
python -m pip install playwright
python -m playwright install chromium
python tests/browser.py
python tests/interactions.py
python tests/layout.py
```

In Windows Command Prompt, set `set FULL=1` before tests/browser.py to include the top-100 scan. For a long backtest set `set HISTORY=since-2025-10-01` and run `python tests/browser.py MasterizingBot`. Run test scripts individually. An existing Chromium executable can be specified through TEST_CHROMIUM. Set REPORT_DIR to an existing directory to retain screenshots. Ports 3291, 3293, 3296 and 3298 are used by the tests. The optional `node tests/update-events.js` utility rebuilds missing BTC observations from the bundled archive and writes the BTC event seed. It is not needed for normal use.

## Archive check

A separate download checked 48 gaps in the supplied monthly history. Coinbase returned zero volume for all 831 absent minutes. The package keeps these gaps and includes 29 additional positive-volume bars through 18:06 UTC on 14 December. The extended browser backtest was run before the final 29 bars were bundled. The browser independently loaded the latest available tail at run time.
