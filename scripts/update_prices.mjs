import fs from 'node:fs/promises';
import path from 'node:path';

const TROY_OZ_IN_GRAMS = 31.1034768;
const DATA_DIR = path.resolve('data');
const OUT_FILE = path.join(DATA_DIR, 'market_prices.json');
const TICKERS_FILE = path.join(DATA_DIR, 'etf_tickers.json');

async function fetchYahooQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=2d`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NetWorthBot/1.0)' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${symbol}`);
  const json = await res.json();
  const meta = json?.chart?.result?.[0]?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== 'number' || Number.isNaN(price)) {
    throw new Error(`No regularMarketPrice for ${symbol}`);
  }
  return {
    price,
    currency: meta.currency || 'EUR',
    name: meta.shortName || meta.symbol || symbol
  };
}

async function main() {
  let existing = {};
  try {
    existing = JSON.parse(await fs.readFile(OUT_FILE, 'utf8'));
  } catch {}

  let tickers = [];
  try {
    tickers = JSON.parse(await fs.readFile(TICKERS_FILE, 'utf8'));
  } catch {}

  let eurUsd = null;
  try {
    const fx = await fetchYahooQuote('EURUSD=X');
    eurUsd = fx.price;
  } catch (e) {
    console.warn('EURUSD=X failed:', e.message);
  }

  let goldEurPerOz = existing.goldEurPerOz ?? null;
  let goldEurPerGram = existing.goldEurPerGram ?? null;
  try {
    const gold = await fetchYahooQuote('GC=F');
    if (gold.currency === 'USD' && eurUsd) {
      goldEurPerOz = Number((gold.price / eurUsd).toFixed(2));
      goldEurPerGram = Number((goldEurPerOz / TROY_OZ_IN_GRAMS).toFixed(2));
    } else if (gold.currency === 'EUR') {
      goldEurPerOz = Number(gold.price.toFixed(2));
      goldEurPerGram = Number((goldEurPerOz / TROY_OZ_IN_GRAMS).toFixed(2));
    }
  } catch (e) {
    console.warn('Gold (GC=F) failed:', e.message);
  }

  let btcEur = existing.btcEur ?? null;
  try {
    const btc = await fetchYahooQuote('BTC-EUR');
    btcEur = Number(btc.price.toFixed(2));
  } catch (e) {
    console.warn('BTC-EUR failed:', e.message);
  }

  const etfs = { ...(existing.etfs || {}) };
  const nowIso = new Date().toISOString();

  for (const rawTicker of tickers) {
    const ticker = String(rawTicker).trim().toUpperCase();
    if (!ticker) continue;
    try {
      const q = await fetchYahooQuote(ticker);
      let priceEur = q.price;
      if (q.currency === 'USD' && eurUsd) {
        priceEur = q.price / eurUsd;
      }
      etfs[ticker] = {
        price: Number(priceEur.toFixed(4)),
        currency: 'EUR',
        name: q.name,
        updatedAt: nowIso
      };
      console.log(`Updated ${ticker}: ${etfs[ticker].price} EUR`);
    } catch (e) {
      console.warn(`ETF ${ticker} failed:`, e.message);
    }
  }

  const output = {
    updatedAt: nowIso,
    goldEurPerOz,
    goldEurPerGram,
    btcEur,
    etfs
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log('Saved', OUT_FILE);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
