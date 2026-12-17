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

function buildPeriod(series, currentPrice, factor = 1, decimals = 4) {
  if (!Array.isArray(series) || series.length === 0) return null;
  const scaled = series.map((v) => Number((v * factor).toFixed(decimals)));
  const prevClose = scaled[0];
  const cur = Number((currentPrice * factor).toFixed(decimals));
  const changePct =
    prevClose > 0 ? Number((((cur - prevClose) / prevClose) * 100).toFixed(2)) : null;
  return {
    changePct,
    prevClose,
    sparkline: downsample(scaled, 24)
  };
}

async function fetchYahooChart(symbol, range, interval) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NetWorthBot/1.0)' }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${symbol} (${range})`);
  const json = await res.json();
  const result = json?.chart?.result?.[0];
  const meta = result?.meta;
  const price = meta?.regularMarketPrice;
  if (typeof price !== 'number' || Number.isNaN(price)) {
    throw new Error(`No regularMarketPrice for ${symbol}`);
  }
  const timestamps = result?.timestamp || [];
  const closes = result?.indicators?.quote?.[0]?.close || [];
  const points = [];
  for (let i = 0; i < closes.length; i++) {
    if (typeof closes[i] === 'number' && !Number.isNaN(closes[i])) {
      points.push({ ts: timestamps[i] || 0, close: closes[i] });
    }
  }
  return {
    price,
    prevClose: meta?.chartPreviousClose ?? meta?.previousClose ?? null,
    currency: meta.currency || 'EUR',
    name: meta.shortName || meta.symbol || symbol,
    points
  };
}

async function fetchAssetWithPeriods(symbol) {
  const intraday = await fetchYahooChart(symbol, '1d', '30m');
  let daily = null;
  try {
    daily = await fetchYahooChart(symbol, '1y', '1d');
  } catch (e) {
    console.warn(`1y daily fetch failed for ${symbol}:`, e.message);
  }
  return { intraday, daily };
}

function buildPeriodsMap(intraday, daily, factor = 1, decimals = 4) {
  const periods = {};

  // 1T (Intraday)
  const raw1T = intraday.points.map((p) => p.close);
  const prev1T = intraday.prevClose ?? raw1T[0];
  if (raw1T.length >= 2 || prev1T) {
    const scaled = raw1T.map((v) => Number((v * factor).toFixed(decimals)));
    const pClose = prev1T ? Number((prev1T * factor).toFixed(decimals)) : scaled[0];
    const cur = Number((intraday.price * factor).toFixed(decimals));
    periods['1T'] = {
      changePct: pClose > 0 ? Number((((cur - pClose) / pClose) * 100).toFixed(2)) : null,
      prevClose: pClose,
      sparkline: downsample(scaled, 24)
    };
  }

  if (daily && daily.points.length >= 2) {
    const nowSec = Math.floor(Date.now() / 1000);
    const jan1Sec = Math.floor(new Date(new Date().getFullYear(), 0, 1).getTime() / 1000);

    const pts1W = daily.points.filter((p) => p.ts >= nowSec - 8 * 86400).map((p) => p.close);
    const pts1M = daily.points.filter((p) => p.ts >= nowSec - 32 * 86400).map((p) => p.close);
    const ptsYtd = daily.points.filter((p) => p.ts >= jan1Sec).map((p) => p.close);
    const pts1J = daily.points.map((p) => p.close);

    if (pts1W.length >= 2) periods['1W'] = buildPeriod(pts1W, intraday.price, factor, decimals);
    if (pts1M.length >= 2) periods['1M'] = buildPeriod(pts1M, intraday.price, factor, decimals);
    if (ptsYtd.length >= 2) periods['YTD'] = buildPeriod(ptsYtd, intraday.price, factor, decimals);
    if (pts1J.length >= 2) periods['1J'] = buildPeriod(pts1J, intraday.price, factor, decimals);
  }

  return periods;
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
    const fx = await fetchYahooChart('EURUSD=X', '1d', '1d');
    eurUsd = fx.price;
  } catch (e) {
    console.warn('EURUSD=X failed:', e.message);
  }

  const METAL_SYMBOLS = {
    gold: 'GC=F',
    silver: 'SI=F',
    platinum: 'PL=F',
    palladium: 'PA=F'
  };

  const metals = { ...(existing.metals || {}) };
  for (const [metalKey, sym] of Object.entries(METAL_SYMBOLS)) {
    try {
      const { intraday, daily } = await fetchAssetWithPeriods(sym);
      const factor = intraday.currency === 'USD' && eurUsd ? 1 / (eurUsd * TROY_OZ_IN_GRAMS) : 1 / TROY_OZ_IN_GRAMS;
      if (intraday.currency !== 'USD' || eurUsd) {
        const eurPerGram = Number((intraday.price * factor).toFixed(4));
        const eurPerOz = Number((eurPerGram * TROY_OZ_IN_GRAMS).toFixed(2));
        const periods = buildPeriodsMap(intraday, daily, factor, metalKey === 'silver' ? 4 : 2);
        metals[metalKey] = { eurPerGram, eurPerOz, periods };
        console.log(`Updated metal ${metalKey} (${sym}): ${eurPerGram} EUR/g`);
      }
    } catch (e) {
      console.warn(`Metal ${metalKey} (${sym}) failed:`, e.message);
    }
  }

  const goldEurPerOz = metals.gold?.eurPerOz ?? existing.goldEurPerOz ?? null;
  const goldEurPerGram = metals.gold?.eurPerGram ?? existing.goldEurPerGram ?? null;
  const goldPeriods = metals.gold?.periods ?? existing.goldPeriods ?? {};

  let btcEur = existing.btcEur ?? null;
  let btcPeriods = existing.btcPeriods ?? {};
  try {
    const { intraday, daily } = await fetchAssetWithPeriods('BTC-EUR');
    btcEur = Number(intraday.price.toFixed(2));
    btcPeriods = buildPeriodsMap(intraday, daily, 1, 2);
  } catch (e) {
    console.warn('BTC-EUR failed:', e.message);
  }

  const etfs = { ...(existing.etfs || {}) };
  const nowIso = new Date().toISOString();

  for (const rawTicker of tickers) {
    const ticker = String(rawTicker).trim().toUpperCase();
    if (!ticker) continue;
    try {
      const { intraday, daily } = await fetchAssetWithPeriods(ticker);
      const factor = intraday.currency === 'USD' && eurUsd ? 1 / eurUsd : 1;
      const priceEur = Number((intraday.price * factor).toFixed(4));
      const periods = buildPeriodsMap(intraday, daily, factor, 4);
      etfs[ticker] = {
        price: priceEur,
        periods,
        currency: 'EUR',
        name: intraday.name,
        updatedAt: nowIso
      };
      console.log(`Updated ${ticker}: ${priceEur} EUR (1T: ${periods['1T']?.changePct ?? '—'}%, 1J: ${periods['1J']?.changePct ?? '—'}%)`);
    } catch (e) {
      console.warn(`ETF ${ticker} failed:`, e.message);
    }
  }

  const output = {
    updatedAt: nowIso,
    goldEurPerOz,
    goldEurPerGram,
    goldPeriods,
    metals,
    btcEur,
    btcPeriods,
    etfs
  };

  await fs.writeFile(OUT_FILE, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log('Saved', OUT_FILE);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
