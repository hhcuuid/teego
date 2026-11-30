# TeeGo Stock Screener

Explore US common stocks with a fast, clean screener built for everyday research.

**[Open TeeGo](https://teego.dev)**

## What you can do

- Search stocks by ticker, company, or industry; sort key market metrics.
- Open a ticker to explore annual and quarterly financial charts.
- Install TeeGo as a PWA and access the app shell and previously viewed data offline. Cached data refreshes when the published update date changes.

## Run locally

Serve `docs/` from a local web server (service workers require HTTPS or localhost), then open the local address in your browser. For example:

```sh
cd docs
python3 -m http.server 8000
```

The Go updater uses Finnhub to refresh the published `docs/data/` dataset. Run it with `make run` or run tests with `make test`. The updater requires `FINNHUB_API_KEY` and `GH_TOKEN` in `.env`.
