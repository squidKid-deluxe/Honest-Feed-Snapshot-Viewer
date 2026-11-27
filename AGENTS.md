# AGENTS.md (honest_snapshot_viewer)

Static HTML/JS/CSS viewer for HONEST feed snapshots. Three files only: `app.js`, `index.html`, `style.css`.

## How to run

No build step, no `package.json`, no dependencies, no tests, no lint. Open `index.html` in a browser (or serve with any static server). Publishers are fetched live from GitHub, so network access is required.

## Behavior

- On load it calls the GitHub Contents API (`api.github.com/repos/squidKid-deluxe/HONEST-feeds-live`) to list `*.json` publisher files, then fetches each publisher's latest snapshot commit.
- Snapshots are served from `raw.githubusercontent.com/squidKid-deluxe/HONEST-feeds-live/main/<account>.json`.
- `STALE_SECONDS = 7200` (2 hours): a snapshot whose `prices.time.unix` is older than that is marked STALE.
- Tables render FINAL FEED, DEX, FOREX, CEX. The BTS:BTC SOURCES section below CEX is an inline SVG bar chart of each source's deviation from the published final BTS:BTC, matching the HONEST feed calculation in `honest_mpa_price_feeds`.

## Constants to keep in sync

`CURRENCIES` and `EXCHANGES` in `app.js` mirror `render_price_logs.py`'s `dex_table()` and `cex_table()` in `honest_mpa_price_feeds`. If those Python functions change, update these constants to match.

`computeBtsBtcSources()` in `app.js` mirrors the BTS:BTC median inputs in `process_data()` in `HONEST.py`: DEX quotes and crosses, CEX `BTS:USDT / median(BTC:USDT)`, and aggregator `BTS:USD / median(BTC:USD)`. `acquire_btsbtc()` in `render_price_logs.py` uses each exchange's own `BTC:USDT` for the CEX rows, so its values differ slightly. Do not copy that formula.

## Verification

Open `index.html` and confirm: publisher list loads, a snapshot renders, stale/fresh age badges appear, and the DEX/CEX/FOREX tables populate. No local test suite exists.
