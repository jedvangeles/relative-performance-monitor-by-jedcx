# Live BTC/Alts/SPX Performance Dashboard

**Version 6.0** · by [jedcx](https://kasbu.bio/jedcx)

This web-app runs on Railway or on your computer, an open-source compact all-in-1 detailed dashboard w/ live cryptocurrency data monitoring, alerts, metrics, and trading bot/s using real-time data from Coinbase, CoinMarketCap, CoinGecko, TradingView, ATAS, Kingfisher, Bookmap, ExoCharts, and Hyperliquid Explorer.

✅ Works on desktop & mobile. No installation / exchange account needed. No cookies, no plugins, and latest sessions are saved & stored in your local browser cache (it will not collect any user data). 

Built for research, strategy testing, and performance monitoring. You can adjust parameters and see how different setups perform (without risking actual funds).

[Deploy on Railway](#deploy-on-railway) · [Start locally](#start-the-app) · [Main pages](#main-pages) · [Classic pages](#classic-pages) · [CSV files](#csv-files) · [Troubleshooting](#troubleshooting) · [Development history](#development-history)

## Using the GitHub copy

Extract this ZIP and open the included `relative-performance-monitor v6 (by jedcx)` folder. Open the folder where you see `README.md`, `server.js`, `public/` and `.github/`. Use that folder as the root of the repository. You can run the project from there before uploading it.

1. In GitHub Desktop, create a repository from the extracted project folder or copy its contents into an empty local checkout. Include the hidden Git files and the workflow folder.
2. Review the file list before committing. Keep personal checkpoints, credentials, downloads and `node.exe` out of the repository. The bundled history in `public/data/` is part of the project.
3. Commit your files and keep the repository private when you publish it. Check [the source notices](NOTICE.md) before making any part public.
4. Run `npm test` after editing. The [GitHub workflow](.github/workflows/check.yml) also runs the offline checks on Node 22 and 24 for pushes and pull requests when Actions is enabled.

## Deploy on Railway

1. Push the extracted files to GitHub. Check that `Dockerfile`, `railway.json`, `package.json` and `server.js` are visible at the top of the repository.
2. In [Railway](https://railway.com/new), pick **Deploy from GitHub repo** and select the repository. Leave the build and start commands blank. Railway supplies the port. The Dockerfile starts Node 24.
3. After the health check passes, open the service's **Settings → Networking → Public Networking → Generate Domain**. Anyone with the domain can open the dashboard. Check [source permissions](NOTICE.md) first.
4. Open the domain and check that the market table loads. Add `/api/health` to the address to see the server version and `ok` status. Check live prices separately because exchanges can limit or block requests from a hosting region.

If the site shows “Host or origin not allowed” after you generate a domain, redeploy so Node gets the new `RAILWAY_PUBLIC_DOMAIN`. For an additional custom domain, set `APP_DOMAIN` to its hostname without https or a trailing slash, then redeploy.

Each visitor's browser stores Historical Event Table checkpoints for that domain. Clearing site data removes them. Local runs still use `local-data/event-checkpoints.json`. No database or volume is needed. The service limits repeated data requests per IP and reuses liquidation results for up to ten seconds.

## Start the app

1. Extract the whole ZIP or open your checkout. Find the folder that contains `server.js` and `start.bat`.
2. Use [Node.js](https://nodejs.org/) 22 or newer. Node 24 works. On Windows you can also put a standalone `node.exe` beside `start.bat`.
3. Double-click **start.bat** on Windows. On any system with Node installed, you can open a terminal in that folder and run `node server.js` or `npm start`.
4. Go to [http://127.0.0.1:3000/](http://127.0.0.1:3000/). Leave the terminal open while you use the app. Press **Ctrl+C** to stop it.

You can skip npm install. The app uses Node's built-in modules. You need internet access for live prices. No login, API key or database setup is needed. Opening an HTML file directly skips the server that gets the prices.

## Try a scan

1. Open **BTC/Alts Performance**. The first scan starts on its own. Wait for the update time and token count.
2. Open **Token Index**. Keep **Saved CMC Top 100** for the bundled list or choose **CoinGecko Top 100** for a fresh ranking. The list scrolls and is read-only. The base symbol stays at BTC and the quote asset stays at USD.
3. Choose a preset or adjust the timeframe. Use the wide green **Refresh live data** button below the menu to run your settings again.
4. Check how many tokens were tracked, filtered or skipped. Open an alert to see what changed. A token can beat BTC even if both fell, as long as it fell less.
5. Open another page from the menu. Each page starts with its defaults or the settings it remembers. **Auto refresh** controls repeat scans. Turning it off still lets the first scan run.

Header times follow your browser’s time zone. The UTC offset next to each time accounts for daylight saving on that date. If your device changes time zones, reload the page to update existing timestamps. On a phone, the page title fits on one line. The profile link beside the logo opens a new tab. The background starts automatically and pauses when you hide the tab or enable reduced motion on your device. Some wide tables scroll sideways inside their panels.

## Main pages

The links below use the default local port. Start the server first.

| Page | What you can do |
| --- | --- |
| [BTC/Alts Performance](http://127.0.0.1:3000/) | Compare two completed periods against BTC. Try Scalp, Intraday or Swing. Filter the results, check flips and export alerts. |
| [Exhaustion](http://127.0.0.1:3000/Exhaustion/) | Choose a pair or the six-market view. Check price, volume and exhaustion signals together. |
| [Liquidity](http://127.0.0.1:3000/Liquidity/) | Adjust the depth range and look for large bids and asks. Refresh to see how the order book changed. |
| [Liquidation Exposure](http://127.0.0.1:3000/LiquidationExposure/) | Check discovered Hyperliquid BTC positions of at least 30 BTC with liquidation prices within 10% of the mark. Read the coverage line to see how many wallets were checked. |
| [BTC & S&P Correlation](http://127.0.0.1:3000/Correlation/) | Choose a time range and compare BTC with the S&P 500. Check the last date they both have in common. |
| [Premium Index](http://127.0.0.1:3000/PremiumIndex/) | Compare Coinbase spot with futures. Auto tries MEXC first and then BloFin. Check the venue above the chart. |
| [Beta Scalping Bot](http://127.0.0.1:3000/Bot1/) | Choose 1, 3, 7 or 30 days and refresh. Turn chart overlays on or off, inspect RSI and filter simulated trades by side. |
| [Masterizing Bot](http://127.0.0.1:3000/MasterizingBot/) | Start with three days of BTC data. Check the latest setup and past results. Larger ranges take more time and memory. |
| [Historical Event Table](http://127.0.0.1:3000/HistoricalEvents/) | Pick BTC, gold, US500, US100 or oil. Choose a study, year and reaction window. Open a release to see its chart and the available observations. |
| [Proximity Level](http://127.0.0.1:3000/ProximityLevel/) | Choose BTC or ETH. Set the history and time horizon, refresh the levels and tap a row to inspect the area on the chart. |

For a table export, expand the section first and use **Export tables CSV** in the footer. This saves the tables currently shown, including only the current page of a paged table. **Export alerts** on the home page saves a separate JSON file.

## Classic pages

Choose **Classic dashboard** in the footer. Use **Open full dashboard** to come back. These are the original six simplified tools. Each has its own **Refresh data** and **Export CSV** controls.

| Page | What to check |
| --- | --- |
| [BTC/Alts Performance](http://127.0.0.1:3000/classic/) | Set the watchlist size for the BTC comparison. Sort the leaderboard and check rotation. |
| [Exhaustion](http://127.0.0.1:3000/classic/Exhaustion/) | Compare the 48-hour price chart with exhaustion scores. |
| [Liquidity](http://127.0.0.1:3000/classic/Liquidity/) | Check the spread, order book depth and largest price levels. |
| [BTC & S&P Correlation](http://127.0.0.1:3000/classic/Correlation/) | Compare returns over matching market days and view rolling correlation. |
| [Premium Index](http://127.0.0.1:3000/classic/PremiumIndex/) | Follow the price difference and the observations saved in your browser. |
| [Proximity Level](http://127.0.0.1:3000/classic/ProximityLevel/) | Review nearby price levels and how far they are from spot. |

## CSV files

**BTC/Alts Performance** — Choose **CSV snapshot** in Data source. Fill in the previous and current moves for BTC. Paste the header and your rows in the separate CSV snapshot box, then click **Analyze flips**. Here is a small example with made-up percentages.

```csv
symbol,previousTokenMovePct,currentTokenMovePct
ETH,-0.6,1.2
SOL,0.9,-0.4
```

Enter 1 for 1%. Use the same two periods for the base and every token. Switching back to live data brings back the refresh button.

**Historical Event Table** — Choose the asset and study, then open **Study an exported price file**. Use a UTF-8 file up to 25 MB with these columns in this order.

```csv
asset,timestamp,open,high,low,close,volume
```

Use one asset per file. The codes are `BTC`, `XAUUSD`, `SPX500`, `NASDAQ` and `WTI`. Give the start time of each completed minute in UTC with a Z, or use Unix seconds or milliseconds. Include the release minute and all minutes needed for the selected window. Use positive prices and nonnegative volume. Leave missing minutes out. The imported table stays separate from the saved studies. Clear the file or reload to remove it.

## Troubleshooting

- **A scan takes a while.** A full watchlist needs several requests. Try a shorter bot history or close other scanning tabs. Look at the update time and the coverage line before using the results.
- **A feed fails.** Run `check-data.bat` or `node verify.js`. Some providers limit requests or block regions. Try Auto on Premium Index. When a scan fails, the last result may stay on screen.
- **The port is busy.** Stop the old server or run `set PORT=3001` in Windows Command Prompt, then run `start.bat` in that same window. Use the address it prints.
- **Your settings seem missing.** Use the same browser profile, address and port. Clearing site data removes saved settings and browser history for this app. A previous home scan can appear for up to 15 minutes in the same tab while fresh data loads. Look for **Previous**.
- **You are upgrading.** Keep the old folder until the new copy works. If it exists, back up `local-data/event-checkpoints.json` with the server stopped and copy it to the same location in the new folder. Never commit your local data.
- **An event is missing.** The bundled calendar ends on 23 December 2026. Some older market windows have gaps. Import prices for an existing event or see [coverage and limitations](LIMITATIONS.md).

## Project files and checks

| File or folder | What it does |
| --- | --- |
| `server.js` and `lib/market.js` | Start the local server, check requests and fetch market data. |
| `public/` and `public/assets/` | Hold the ten main pages, shared header styles, fonts, logo and footer. |
| `classic/` | Holds one shared page and the logic for the six Classic tools. |
| `public/data/` | Stores the monthly BTC archive used by the bots. |
| `tests/` | Checks the saved data, links, browser layout and startup behavior. |

Run `npm test` to check the scripts, archive and all 16 local page addresses without calling market providers. Run `node verify.js` to check live feeds separately. See [test instructions](TESTS.md) for the optional browser tests.

To extend the BTC archive, close the app and back up the data folder first. Run `node update-history.js` for newer completed minutes or `node update-history.js --check-gaps` to also try older gaps. These commands update files on disk. Run `npm test` again afterward. This step is optional.

## Development history

| Version | What changed |
| --- | --- |
| 0.1 | Started as Relative Market Monitor with six tools, one local Node server, CSV exports and a Windows launcher. |
| 2.0 | Kept those six pages under Classic and added the ten-page dashboard. Added wallet checks, the bot screens, event studies, local price history, imports and provider fallbacks. |
| 3.0 | Started scans when pages open. Moved refresh below the menu, put the logo after jedcx and cut the Token Index editor height from 308 to 154 px. |
| 4.0 | Removed the refresh arrow, centered the remaining icon and text, added the Kasbu link and resized mobile titles. Added code notes, browser checks and separate localhost and GitHub packages. |
| 5.0 | Renamed BTC vs. Alts Performance and Beta Scalping Bot, put the byline below the title, fixed BTC/USD, limited the live Token Index to two lists and switched header timestamps to PHT. |
| 6.0 | Header times now follow each visitor’s browser time zone and show the UTC offset. |

For the full list of changes, see [CHANGELOG.md](CHANGELOG.md).

## Credits and license

The [MIT license](LICENSE) covers the original work by jedcx. The main dashboard adapts parts of [BTC/Alts Performance Tool](https://relativeperformancetool.com/), credited to DisciplineIsBetter & Pheme. Third-party code, fonts, artwork and market data keep their own terms. See [NOTICE.md](NOTICE.md) before sharing a copy. Keep the repository private unless you have permission to redistribute the included material.

More on [kasbu.bio/jedcx](https://kasbu.bio/jedcx).
