# Earnings Compass

Earnings Compass is a lightweight local MVP for tracking operating performance from earnings reports. It focuses on the kinds of metrics investors usually care about when reading quarterly results:

- DAU or other user / usage signals
- Requests per second or infrastructure load indicators
- Revenue growth
- Free cash flow and free cash flow margin
- Management guidance and forecast tone
- A configurable decision score that balances growth, profitability, and predictability

## What this MVP does

- Compares a handful of sample companies from different sectors
- Shows quarterly metric trends in a simple chart
- Summarizes management guidance and operating forecast
- Produces a decision stance: `Accumulate`, `Watch`, or `High Caution`
- Lets you rebalance the score toward growth, profitability, or predictability
- Saves a browser-based watchlist with `localStorage`
- Supports ticker and company-name search for quick watchlist adds

## Run locally

From the project root:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

Use the search box in the sidebar to find a company by ticker or name and add it to the watchlist. You can also use `Add to watchlist` in the top panel, then toggle `Watchlist only` in the sidebar to focus on your saved list.

## Project structure

- `index.html`: app shell and dashboard layout
- `styles.css`: visual design, responsive layout, and chart styling
- `src/data.js`: sample earnings dataset
- `src/app.js`: rendering, scoring model, and interactions

## How to extend this into a real investing workflow

1. Replace the sample dataset with a normalized earnings pipeline.
2. Ingest company filings, shareholder letters, and earnings transcripts.
3. Add extraction logic for company-specific KPIs like DAU, MAU, bookings, net retention, gross margin, ad impressions, or AI token volume.
4. Store quarter-level metrics in a small database such as SQLite or Postgres.
5. Add valuation context like EV / sales, P / FCF, or forward earnings multiples.
6. Add watchlists, saved notes, and alerting for guidance changes.

## Suggested next build step

The cleanest next step is turning `src/data.js` into generated data from a parser that reads structured earnings inputs, because that unlocks both scale and better decision quality.
