import fs from 'node:fs/promises';
import path from 'node:path';

const TROY_OZ_IN_GRAMS = 31.1034768;
const DATA_DIR = path.resolve('data');
const OUT_FILE = path.join(DATA_DIR, 'market_prices.json');
const TICKERS_FILE = path.join(DATA_DIR, 'etf_tickers.json');

function downsample(arr, targetLen = 24) {
  if (!Array.isArray(arr) || arr.length <= targetLen) return arr;
  const out = [];
  const step = (arr.length - 1) / (targetLen - 1);
  for (let i = 0; i < targetLen; i++) {
    out.push(arr[Math.round(i * step)]);
  }
  return out;
}

async function fetchYahooQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=30m&range=1d`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NetWorthBot/1.0)' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${symbol}`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  const meta = result?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== 'number' || Number.isNaN(price)) {
    throw new Error(`No regularMarketPrice for ${symbol}`);
  }

  const prevClose = meta?.chartPreviousClose ?? meta?.previousClose ?? null;
  const rawCloses = (result?.indicators?.quote?.[0]?.close || []).filter(
    (v) => typeof v === 'number' && !Number.isNaN(v)
  );
  const sparkline = downsample(rawCloses, 24).map((v) => Number(v.toFixed(4)));
  const changePct =
    typeof prevClose === 'number' && prevClose > 0
      ? Number((((price - prevClose) / prevClose) * 100).toFixed(2))
      : null;

  return {
    price,
    prevClose,
    changePct,
    sparkline,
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
  let goldChangePct = existing.goldChangePct ?? null;
  let goldSparkline = existing.goldSparkline ?? [];
  let goldPrevClose = existing.goldPrevClose ?? null;
  try {
    const gold = await fetchYahooQuote('GC=F');
    if (gold.currency === 'USD' && eurUsd) {
      goldEurPerOz = Number((gold.price / eurUsd).toFixed(2));
      goldEurPerGram = Number((goldEurPerOz / TROY_OZ_IN_GRAMS).toFixed(2));
      goldChangePct = gold.changePct;
      goldPrevClose = gold.prevClose ? Number(((gold.prevClose / eurUsd) / TROY_OZ_IN_GRAMS).toFixed(2)) : null;
      goldSparkline = gold.sparkline.map((v) => Number(((v / eurUsd) / TROY_OZ_IN_GRAMS).toFixed(2)));
    } else if (gold.currency === 'EUR') {
      goldEurPerOz = Number(gold.price.toFixed(2));
      goldEurPerGram = Number((goldEurPerOz / TROY_OZ_IN_GRAMS).toFixed(2));
      goldChangePct = gold.changePct;
      goldPrevClose = gold.prevClose ? Number((gold.prevClose / TROY_OZ_IN_GRAMS).toFixed(2)) : null;
      goldSparkline = gold.sparkline.map((v) => Number((v / TROY_OZ_IN_GRAMS).toFixed(2)));
    }
  } catch (e) {
    console.warn('Gold (GC=F) failed:', e.message);
  }

  let btcEur = existing.btcEur ?? null;
  let btcChangePct = existing.btcChangePct ?? null;
  let btcSparkline = existing.btcSparkline ?? [];
  let btcPrevClose = existing.btcPrevClose ?? null;
  try {
    const btc = await fetchYahooQuote('BTC-EUR');
    btcEur = Number(btc.price.toFixed(2));
    btcChangePct = btc.changePct;
    btcPrevClose = btc.prevClose ? Number(btc.prevClose.toFixed(2)) : null;
    btcSparkline = btc.sparkline.map((v) => Number(v.toFixed(2)));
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
      let prevEur = q.prevClose;
      let sparkEur = q.sparkline;
      if (q.currency === 'USD' && eurUsd) {
        priceEur = q.price / eurUsd;
        prevEur = q.prevClose ? q.prevClose / eurUsd : null;
        sparkEur = q.sparkline.map((v) => Number((v / eurUsd).toFixed(4)));
      }
      etfs[ticker] = {
        price: Number(priceEur.toFixed(4)),
        prevClose: prevEur ? Number(prevEur.toFixed(4)) : null,
        changePct: q.changePct,
        sparkline: sparkEur,
        currency: 'EUR',
        name: q.name,
        updatedAt: nowIso
      };
      console.log(`Updated ${ticker}: ${etfs[ticker].price} EUR (${q.changePct ?? '—'}%)`);
    } catch (e) {
      console.warn(`ETF ${ticker} failed:`, e.message);
    }
  }

  const output = {
    updatedAt: nowIso,
    goldEurPerOz,
    goldEurPerGram,
    goldChangePct,
    goldPrevClose,
    goldSparkline,
    btcEur,
    btcChangePct,
    btcPrevClose,
    btcSparkline,
    etfs
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log('Saved', OUT_FILE);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
