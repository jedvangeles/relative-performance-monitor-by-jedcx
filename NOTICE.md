# Source credits

This is a personal local adaptation for jedcx. The header identifies the local edition. The original site credits **DisciplineIsBetter & Pheme**. This edition has no affiliation with or endorsement from the original authors, exchanges, data providers or calendar publishers. Public accessibility does not establish a redistribution license. Check permissions before republishing or distributing third-party material.

- Original frontend and public research files from [BTC/Alts Performance Tool](https://relativeperformancetool.com/). The main dashboard and Exhaustion, Liquidity, LiquidationExposure, Correlation, PremiumIndex, MasterizingBot, HistoricalEvents and ProximityLevel folders use adapted public markup, styles, scripts, engines and related data files. Source paths follow the original page names. The public assets/bot1-engine.js and bot1-styles.css support the locally implemented Beta UI. The monthly BTC archive through September 2026, event data and historical seeds, and earlier correlation data came from the corresponding public files. The attached source inventory records successful public document and asset reads. It is informational only.
- The former Relative Market Monitor Local project supplied the Classic frontend, project structure and Node starting point. New work includes the local API service, data adapters, fallbacks and validation, working launchers, new screens, UI changes, worker, data updates, file imports, exports and checks.
- The user-supplied jedcx mark came from the previous DEX scanner project. The local animation was inspired by the user's [Kasbu profile](https://kasbu.bio/jedcx). No remote animation service is loaded.
- Bundled Montserrat font and LZMA decoder have their respective licenses in lib/LICENSE-Montserrat.txt and lib/LICENSE-LZMA.txt.

## License scope

The [MIT license](LICENSE) applies to original code and documentation contributed by jedcx. The adapted frontend, research engines, archived market files, provider responses and third-party artwork are excluded from that grant. Keep their source credits with the project. The [Montserrat font](lib/LICENSE-Montserrat.txt) and [LZMA decoder](lib/LICENSE-LZMA.txt) have their own notices. The GitHub package is prepared for a private repository. Verify permission before any public release.

## Provider map

| Local route family | Data provider or storage |
|---|---|
| /api/cb/products, /api/products, /api/candles, /api/book, /api/ticker | api.exchange.coinbase.com product list, candles, books and tickers |
| /api/top, /api/gecko/coins/markets | api.coingecko.com market rankings and changes |
| /api/premium, /api/mexc | contract.mexc.com or openapi.blofin.com ticker and history |
| /api/blo | openapi.blofin.com BTC-USDT public market telemetry |
| /api/liquidation-exposure | hyperbot.network public wallet discovery and api.hyperliquid.xyz/info public position and price checks |
| /api/correlation/btc-sp, /api/sp500 | fred.stlouisfed.org SP500 and Coinbase daily BTC closes |
| /api/historical-events/prices | datafeed.dukascopy.com minute bid files |
| /api/deribit | www.deribit.com public option and volatility data |
| /api/historical-events/ledger | Local JSON checkpoint storage |
| /api/health | Local Node status and version |

The event studies reference BLS, Federal Reserve, BEA, Census Bureau and ISM releases. Bundled records and provider data remain subject to their respective terms.
