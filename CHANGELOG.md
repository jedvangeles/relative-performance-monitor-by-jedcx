# Version 6.0 · 15 December 2026

- Facebook shares of the Railway homepage use a dashboard screenshot.
- The background now plays automatically on all pages. Removed the play and pause button.
- Added a white Navigation Page Selection heading between the update notice and page buttons on all 16 pages.
- Added Railway support to the GitHub copy, including a Node 24 Dockerfile, an automatic health check and browser storage for hosted event checkpoints.
- Browser tabs show only the current page name. Both packages extract into `relative-performance-monitor v6 (by jedcx)`.
- Header times for scans, verified results and candle closes follow the visitor’s browser. A UTC offset makes the time zone clear.
- Added checks for date changes, fractional offsets and daylight saving. Market calculations and economic release times are unchanged.

# Version 5.0 · 15 December 2026

- Renamed the main title to Relative Performance Alert and changed the bot title and menu links to Beta Scalping Bot.
- Placed the full byline and profile link below the title on every screen.
- Fixed the base at BTC and the quote at USD. The scrolling Token Index now accepts only Saved CMC Top 100 or CoinGecko Top 100. Manual CSV analysis has a separate input.
- Changed update, verification and last-close timestamps to Philippine Time (Asia/Manila). Market dates and event boundaries keep their original meaning.

# Version 4.0 · 15 December 2026

- Removed the right arrow from all refresh buttons. The refresh icon and text stay centered while idle and loading.
- Added **more on → [kasbu.bio/jedcx](https://kasbu.bio/jedcx)** immediately after the logo on the same line. The full link is clickable and opens a new tab.
- Reduced mobile heading sizes on the ten main and six Classic pages. The longer home title scales down a little more on narrow screens.
- Spaced out the server, market requests, page headers, Classic code, bot logic and CSV helpers. Short comments ending in `-jedcx` explain decisions in those areas.
- Added mobile header tests and offline checks for all local addresses. The reported version now comes from the package file.
- Prepared separate localhost and GitHub ZIPs. Both include the navigation guide, project history, original-work license and third-party notices. The repository copy adds ignore rules, file type settings and a GitHub Actions check.

# Version 3.0 · 15 December 2026

- All ten main pages and six Classic pages request their starting data when opened.
- One full-width action sits below the navigation on each page. It shows a spinner and loading label while the scan runs. The refresh and arrow icons, keyboard focus and pressed state mark the active button.
- The logo follows “by jedcx” on every page.
- The Token Index panel now starts at 252 px on a 1366 px desktop. Its resizable editor starts at 154 px. Live Alerts scroll independently alongside it. The watchlist selector handles both saved and current rankings. Analyze flips appears only in CSV mode.
- Editing the watchlist cancels the pending scan. An earlier response cannot overwrite the edits. An optional same-tab preview keeps the previous default results visible during a new scan.
- Added a repeatable first-load test and updated the original interaction checks.

# Version 2.0 · 15 December 2026

Updated the earlier Relative Market Monitor Local 0.1 package. The six original pages remain available as Classic. Their data requests now use the same Node server. Classic premium uses the automatic venue fallback and keeps observations separate by venue.

## Interface

- Added a ten-page navigation grid with an icon and active state per page. Added the existing jedcx scanner logo immediately before the local byline.
- Recreated the Kasbu profile effect with layered fading squares on a navy and green background. Animation runs locally, pauses when the page is hidden and supports reduced motion.
- Added custom panel corners, thin outlines, form fields, switch controls and responsive layouts. Removed thick left rails. Bundled the font and logo.
- Added visible-table CSV export and expandable explanations for the strongest relative moves.

## Data and modules

- Moved data calls behind a local server with restricted provider routes, short caches, duplicate request sharing, pacing and error messages. Added a Windows launcher and a separate live connection checker.
- Aligned the two closed Coinbase candles used for relative moves. Added a refreshed CoinGecko ranking, explicitly marked rolling fallback observations, skip reporting and a separate manual CSV mode.
- Restored individual and multi-market exhaustion charts, order-book depth, correlation ranges, premium history and interactive proximity levels. Added a futures fallback and a dated BTC and S&P snapshot.
- Added verified wallet-based Liquidation Exposure, a new Beta screen, Masterizing signal history and an eight-study Historical Event Table. Added imported price studies separate from the archived models.
- Added the BTC one-minute archive, extended it with Coinbase downloads and recalculated elapsed BTC event windows. Moved long Masterizing analysis to a browser worker. Reduced repeated time-zone formatting and repeated exit calculations.
- Added Chromium interaction and layout checks and a local archive rebuild utility. No account credentials are needed.

# Version 0.1 · First local release

- Started with a Node server, one browser interface and six tools for relative performance, exhaustion, liquidity, correlation, premium and proximity.
- Added a Windows start file, manual and timed refresh, local snapshots and CSV downloads.
- These pages later became the Classic dashboard in version 2.
