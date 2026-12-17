'use strict';

// ============================================================
// Configuration & Constants
// ============================================================
const SUPABASE_BASE_URL = 'https://gpvttfbvbwgseztpsibb.supabase.co';
const SUPABASE_REST_URL = `${SUPABASE_BASE_URL}/rest/v1`;
const SUPABASE_AUTH_URL = `${SUPABASE_BASE_URL}/auth/v1`;
const SUPABASE_KEY = 'sb_publishable_GOIbDeTsXqcvz2tWiTv7nA_3fehgJf5';

const POKEMON_CATALOG_URL = 'https://afjb98.github.io/Pokemon1/data/catalog_compact.json';
const POKEMON_PORTFOLIO_FALLBACK_URL = 'https://afjb98.github.io/Pokemon1/data/portfolio.json';

const STORAGE_DATA_KEY = 'networth_data_v1';
const STORAGE_SESSION_KEY = 'networth_supabase_session_v1';
const STORAGE_POKEMON_CACHE_KEY = 'networth_pokemon_cache_v1';
const STORAGE_COLLAPSED_KEY = 'networth_collapsed_groups_v1';
const STORAGE_PRIVACY_KEY = 'networth_privacy_blur_v1';
const STORAGE_INCLUDE_LOANS_KEY = 'networth_include_loans_v1';

const TROY_OZ_IN_GRAMS = 31.1034768;
const SATS_PER_BTC = 100_000_000;

const CONDITION_FACTORS = {
  M: 1.10,
  NM: 1.00,
  EX: 0.80,
  GD: 0.62,
  LP: 0.48,
  PL: 0.35,
  PO: 0.22
};

const ASSET_META = {
  gold: { label: 'Edelmetalle', color: '#fbbf24', badgeClass: 'badge-gold' },
  scrap: { label: 'Bruchmetall', color: '#cbd5e1', badgeClass: 'badge-scrap' },
  etf: { label: 'ETFs', color: '#34d399', badgeClass: 'badge-etf' },
  btc: { label: 'Bitcoin', color: '#f97316', badgeClass: 'badge-btc' },
  cash: { label: 'Cash / Tagesgeld', color: '#38bdf8', badgeClass: 'badge-cash' },
  debt: { label: 'Verliehen / Schulden', color: '#fb7185', badgeClass: 'badge-debt' },
  loan: { label: 'Finanzierungen', color: '#c084fc', badgeClass: 'badge-loan' },
  pokemon: { label: 'Pokémon', color: '#a78bfa', badgeClass: 'badge-pokemon' }
};

const METAL_LABELS = {
  gold: 'Gold',
  silver: 'Silber',
  platinum: 'Platin',
  palladium: 'Palladium'
};

const ISIN_TO_TICKER = {
  'LU0908500753': { ticker: 'LYP6.DE', name: 'Amundi Core Stoxx Europe 600 (Acc)' },
  'IE00B4L5Y983': { ticker: 'EUNL.DE', name: 'iShares Core MSCI World (Acc)' },
  'IE00B4L5YC18': { ticker: 'EUNM.DE', name: 'iShares MSCI EM (Acc)' },
  'LU2903252349': { ticker: 'SCWX.DE', name: 'Scalable MSCI AC World Xtrackers' },
  'DE0006305006': { ticker: 'DEZ.DE', name: 'DEUTZ AG' },
  'US03703U1079': { ticker: 'ANT', name: 'Anthropic PBC Class A' },
  'IE00BK5BQT80': { ticker: 'VWCE.DE', name: 'Vanguard FTSE All-World (Acc)' },
  'IE00B3RBWM25': { ticker: 'VWRL.DE', name: 'Vanguard FTSE All-World (Dist)' },
  'IE00BKM4GZ66': { ticker: 'IS3N.DE', name: 'iShares Core MSCI EM IMI (Acc)' },
  'IE00B3WJKG14': { ticker: 'QDVE.DE', name: 'iShares S&P 500 Info Tech (Acc)' },
  'IE00BFMXXD54': { ticker: 'VUAA.DE', name: 'Vanguard S&P 500 (Acc)' },
  'IE00B5BMR087': { ticker: 'SXR8.DE', name: 'iShares Core S&P 500 (Acc)' },
  'DE0005933931': { ticker: 'EXS1.DE', name: 'iShares Core DAX (Acc)' },
  'DE000A0S9GB0': { ticker: '4GLD.DE', name: 'Xetra-Gold' },
  'DE000EWG2LD7': { ticker: 'EWG2.DE', name: 'EUWAX Gold II' },
  'LU1781541179': { ticker: 'LCUW.DE', name: 'Amundi MSCI World V (Acc)' },
  'IE00B53SZB19': { ticker: 'SXRV.DE', name: 'iShares Nasdaq 100 (Acc)' },
  'IE00B4X9L533': { ticker: 'HMWO.DE', name: 'HSBC MSCI World (Dist)' },
  'LU0274208692': { ticker: 'DBXD.DE', name: 'Xtrackers DAX (Acc)' },
  'DE0007164600': { ticker: 'SAP.DE', name: 'SAP SE' },
  'US0378331005': { ticker: 'AAPL', name: 'Apple Inc.' },
  'US5949181045': { ticker: 'MSFT', name: 'Microsoft Corp.' },
  'US67066G1040': { ticker: 'NVDA', name: 'NVIDIA Corp.' },
  'US0231351067': { ticker: 'AMZN', name: 'Amazon.com Inc.' }
};

// ============================================================
// Application State
// ============================================================
let state = {
  positions: [], // { id, type: 'gold'|'etf'|'btc', name, ... }
  snapshots: [], // { date: 'YYYY-MM-DD', totalEur, gold, etf, btc, pokemon }
  updatedAt: null
};

let marketRates = {
  goldEurPerGram: null,
  goldEurPerOz: null,
  goldPeriods: {},
  goldChangePct: null,
  goldPrevClose: null,
  goldSparkline: [],
  goldSource: null,
  metals: {}, // gold|silver|platinum|palladium -> { eurPerGram, eurPerOz, periods }
  btcEur: null,
  btcPeriods: {},
  btcChangePct: null,
  btcPrevClose: null,
  btcSparkline: [],
  btcSource: null,
  etfs: {}, // ticker -> { price, periods, prevClose, changePct, sparkline, name, updatedAt }
  fileUpdatedAt: null
};

let pokemonState = {
  items: [], // active single & sealed items
  totalValueEur: 0,
  activeCount: 0,
  totalQty: 0,
  singlesCount: 0,
  sealedCount: 0,
  updatedAt: null,
  source: 'none' // 'supabase' | 'import' | 'cache' | 'none'
};

let activeTab = 'all';
let activeRange = 'ALL';
let activePerfRange = '1T';
let authMode = 'login'; // 'login' | 'signup'
let netWorthVaultMissing = false;
let cloudSyncTimer = null;
let collapsedGroups = {};
try {
  collapsedGroups = JSON.parse(localStorage.getItem(STORAGE_COLLAPSED_KEY) || '{}') || {};
} catch (e) { collapsedGroups = {}; }

let allocationChartInstance = null;
let historyChartInstance = null;
let isPrivacyBlurred = false;
try {
  isPrivacyBlurred = localStorage.getItem(STORAGE_PRIVACY_KEY) === '1';
} catch (e) { isPrivacyBlurred = false; }

let includeLoansInNetWorth = false;
try {
  includeLoansInNetWorth = localStorage.getItem(STORAGE_INCLUDE_LOANS_KEY) === '1';
} catch (e) { includeLoansInNetWorth = false; }

window.toggleIncludeLoansInNetWorth = function (event) {
  if (event) event.stopPropagation();
  includeLoansInNetWorth = !includeLoansInNetWorth;
  try {
    localStorage.setItem(STORAGE_INCLUDE_LOANS_KEY, includeLoansInNetWorth ? '1' : '0');
  } catch (e) {}
  renderAll();
  showToast(includeLoansInNetWorth ? 'Finanzierungen werden vom Gesamtvermögen abgezogen' : 'Finanzierungen im Gesamtvermögen ausgeblendet');
};

const EYE_OPEN_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
const EYE_OFF_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"></path><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"></path><path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

function applyPrivacyState() {
  document.body.classList.toggle('privacy-blur', isPrivacyBlurred);
  const btn = document.getElementById('btnTogglePrivacy');
  if (btn) {
    btn.classList.toggle('active', isPrivacyBlurred);
    btn.setAttribute('aria-pressed', String(isPrivacyBlurred));
    btn.title = isPrivacyBlurred ? 'Werte einblenden' : 'Werte ausblenden';
    btn.setAttribute('aria-label', btn.title);
    btn.innerHTML = isPrivacyBlurred ? EYE_OFF_SVG : EYE_OPEN_SVG;
  }
  if (historyChartInstance) {
    historyChartInstance.update();
  }
  if (allocationChartInstance) {
    allocationChartInstance.update();
  }
}

function togglePrivacyMode() {
  isPrivacyBlurred = !isPrivacyBlurred;
  try {
    localStorage.setItem(STORAGE_PRIVACY_KEY, isPrivacyBlurred ? '1' : '0');
  } catch (e) {}
  applyPrivacyState();
}

// ============================================================
// Formatting & Helpers
// ============================================================
function fmtEuro(val) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
}

function fmtEuroSup(val) {
  const num = Number(val) || 0;
  const formatted = new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
  const [whole, cents] = formatted.split(',');
  return `${whole}<sup>${cents || '00'}</sup> €`;
}

function fmtChangePct(pct) {
  if (pct == null || Number.isNaN(Number(pct))) return { text: '—', cls: 'flat' };
  const n = Number(pct);
  const str = Math.abs(n).toFixed(2).replace('.', ',');
  if (n > 0) return { text: `+${str} %`, cls: 'up' };
  if (n < 0) return { text: `-${str} %`, cls: 'down' };
  return { text: `0,00 %`, cls: 'flat' };
}

function buildSparklineSvg(points, prevClose) {
  if (!Array.isArray(points) || points.length < 2) return '';
  const w = 68;
  const h = 26;
  const pad = 2;
  const base = typeof prevClose === 'number' && prevClose > 0 ? prevClose : points[0];
  const allVals = [...points, base];
  const min = Math.min(...allVals);
  const max = Math.max(...allVals);
  const span = max - min || 1;

  const toY = (v) => pad + ((max - v) / span) * (h - pad * 2);
  const baseY = toY(base);
  const basePct = Math.max(0, Math.min(100, (baseY / h) * 100));

  const coords = points.map((v, i) => {
    const x = (i / (points.length - 1)) * w;
    const y = toY(v);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const gradId = `sp_${Math.random().toString(36).slice(2, 9)}`;
  return `
    <svg class="sparkline-svg" viewBox="0 0 ${w} ${h}" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="100%" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#2dd4bf" />
          <stop offset="${basePct.toFixed(1)}%" stop-color="#2dd4bf" />
          <stop offset="${basePct.toFixed(1)}%" stop-color="#fb7185" />
          <stop offset="100%" stop-color="#fb7185" />
        </linearGradient>
      </defs>
      <line x1="0" y1="${baseY.toFixed(1)}" x2="${w}" y2="${baseY.toFixed(1)}" stroke="rgba(148,163,184,0.3)" stroke-width="1" />
      <polyline fill="none" stroke="url(#${gradId})" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="${coords.join(' ')}" />
    </svg>
  `;
}

function fmtNumber(val, maxDecimals = 2) {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals
  }).format(num);
}

function showToast(msg, duration = 3200) {
  const el = document.getElementById('toastBanner');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), duration);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function uid(prefix = 'pos') {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

// ============================================================
// Local Persistence
// ============================================================
function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      state.positions = Array.isArray(parsed.positions) ? parsed.positions : [];
      state.snapshots = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
      state.updatedAt = parsed.updatedAt || null;
    }
  } catch (e) {
    console.warn('Could not parse local state:', e);
  }

  try {
    const rawPoke = localStorage.getItem(STORAGE_POKEMON_CACHE_KEY);
    if (rawPoke) {
      const cached = JSON.parse(rawPoke);
      if (cached && typeof cached.totalValueEur === 'number') {
        pokemonState = { ...pokemonState, ...cached, source: 'cache' };
      }
    }
  } catch (e) {}
}

function saveLocalState(skipCloud = false) {
  state.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(state));
  } catch (e) {}
  if (!skipCloud) {
    scheduleCloudSync();
  }
}

function savePokemonCache() {
  try {
    localStorage.setItem(STORAGE_POKEMON_CACHE_KEY, JSON.stringify({
      items: pokemonState.items,
      totalValueEur: pokemonState.totalValueEur,
      activeCount: pokemonState.activeCount,
      totalQty: pokemonState.totalQty,
      singlesCount: pokemonState.singlesCount,
      sealedCount: pokemonState.sealedCount,
      updatedAt: pokemonState.updatedAt
    }));
  } catch (e) {}
}

// ============================================================
// Supabase Authentication (Shared with Pokémon App)
// ============================================================
function getSession() {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveSession(session) {
  try {
    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(session));
  } catch (e) {}
}

function clearSession() {
  try {
    localStorage.removeItem(STORAGE_SESSION_KEY);
  } catch (e) {}
}

function getUserIdFromToken(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.sub || null;
  } catch (e) {
    return null;
  }
}

async function getValidAccessToken() {
  const sess = getSession();
  if (!sess || !sess.access_token) return null;

  if (!sess.user_id) {
    sess.user_id = getUserIdFromToken(sess.access_token);
    if (sess.user_id) saveSession(sess);
  }

  if (sess.expires_at && Date.now() < sess.expires_at - 60000) {
    return sess.access_token;
  }

  if (!sess.refresh_token) {
    clearSession();
    return null;
  }

  try {
    const res = await fetch(`${SUPABASE_AUTH_URL}/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ refresh_token: sess.refresh_token })
    });
    if (!res.ok) {
      clearSession();
      return null;
    }
    const data = await res.json();
    const updated = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || sess.refresh_token,
      expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      email: data.user?.email || sess.email,
      user_id: data.user?.id || getUserIdFromToken(data.access_token) || sess.user_id
    };
    saveSession(updated);
    return updated.access_token;
  } catch (e) {
    return null;
  }
}

async function signIn(email, password) {
  const res = await fetch(`${SUPABASE_AUTH_URL}/token?grant_type=password`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || 'Anmeldung fehlgeschlagen.');
  }
  const session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    email: data.user?.email || email,
    user_id: data.user?.id || getUserIdFromToken(data.access_token)
  };
  saveSession(session);
  return session;
}

async function signUp(email, password) {
  const res = await fetch(`${SUPABASE_AUTH_URL}/signup`, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error_description || data.msg || 'Registrierung fehlgeschlagen.');
  }
  if (data.access_token) {
    const session = {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Date.now() + (Number(data.expires_in) || 3600) * 1000,
      email: data.user?.email || email,
      user_id: data.user?.id || getUserIdFromToken(data.access_token)
    };
    saveSession(session);
    return { confirmed: true, session };
  }
  return { confirmed: false };
}

function updateAuthUi() {
  const sess = getSession();
  const dot = document.getElementById('syncDot');
  const label = document.getElementById('authStatusLabel');
  const btnLogout = document.getElementById('btnLogout');
  if (sess && sess.access_token) {
    dot.classList.add('online');
    label.textContent = sess.email ? sess.email.split('@')[0] : 'Verbunden';
    btnLogout.classList.remove('hidden');
  } else {
    dot.classList.remove('online');
    label.textContent = 'Login';
    btnLogout.classList.add('hidden');
  }
}

// ============================================================
// NetWorth Cloud Sync (net_worth_vault per user_id)
// ============================================================
async function syncNetWorthFromCloud() {
  const token = await getValidAccessToken();
  const userId = getSession()?.user_id || (token ? getUserIdFromToken(token) : null);
  if (!token || !userId) return;

  try {
    const res = await fetch(`${SUPABASE_REST_URL}/net_worth_vault?id=eq.${encodeURIComponent(userId)}&select=positions,snapshots,updated_at`, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${token}`
      }
    });
    if (res.status === 404) {
      netWorthVaultMissing = true;
      return;
    }
    if (!res.ok) return;
    netWorthVaultMissing = false;
    const rows = await res.json();
    const cloud = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (!cloud) {
      if (state.positions.length > 0 || state.snapshots.length > 0) {
        await pushNetWorthToCloud();
      }
      return;
    }

    const cloudMs = cloud.updated_at ? Date.parse(cloud.updated_at) : 0;
    const localMs = state.updatedAt ? Date.parse(state.updatedAt) : 0;

    if (cloudMs > localMs || (state.positions.length === 0 && (cloud.positions || []).length > 0)) {
      state.positions = Array.isArray(cloud.positions) ? cloud.positions : [];
      state.snapshots = mergeSnapshots(state.snapshots, Array.isArray(cloud.snapshots) ? cloud.snapshots : []);
      state.updatedAt = cloud.updated_at;
      saveLocalState(true);
    } else if (localMs > cloudMs) {
      await pushNetWorthToCloud();
    }
  } catch (e) {
    console.warn('NetWorth cloud sync error:', e);
  }
}

function scheduleCloudSync() {
  if (netWorthVaultMissing) return;
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(pushNetWorthToCloud, 500);
}

async function pushNetWorthToCloud() {
  if (netWorthVaultMissing) return;
  const token = await getValidAccessToken();
  const userId = getSession()?.user_id || (token ? getUserIdFromToken(token) : null);
  if (!token || !userId) return;
  try {
    const res = await fetch(`${SUPABASE_REST_URL}/net_worth_vault?on_conflict=id`, {
      method: 'POST',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        id: userId,
        positions: state.positions,
        snapshots: state.snapshots,
        updated_at: state.updatedAt || new Date().toISOString()
      })
    });
    if (res.status === 404) {
      netWorthVaultMissing = true;
    }
  } catch (e) {}
}

// ============================================================
// Pokémon Read-Only Connector (Exact app.js Valuation Logic)
// ============================================================
function hasBuyPrice(item) {
  return Boolean(
    item &&
    item.buyPrice !== null &&
    item.buyPrice !== undefined &&
    item.buyPrice !== '' &&
    !Number.isNaN(Number(item.buyPrice))
  );
}

function applyConditionPrice(basePrice, condition = 'NM', isSealed = false) {
  if (basePrice == null || Number.isNaN(Number(basePrice))) return null;
  const factor = isSealed
    ? (CONDITION_FACTORS[condition] != null && CONDITION_FACTORS[condition] < 1 ? CONDITION_FACTORS[condition] : 1)
    : (CONDITION_FACTORS[condition] ?? 1);
  return Number((Number(basePrice) * factor).toFixed(2));
}

function getBaseDePrice(item) {
  if (item.marketPrices?.dePrice != null) return Number(item.marketPrices.dePrice);
  if (item.type === 'sealed' && item.marketPrices?.trend != null) return Number(item.marketPrices.trend);
  if (item.marketPrices?.low != null) return Number(item.marketPrices.low);
  return null;
}

function getUnitDePrice(item) {
  if (!item || item.type === 'expense' || item.type === 'sold') return 0;
  if (item.customLowPrice !== null && item.customLowPrice !== undefined && item.customLowPrice !== '') {
    return Number(item.customLowPrice);
  }
  const baseDe = getBaseDePrice(item);
  if (baseDe != null) {
    return applyConditionPrice(baseDe, item.condition || 'NM', item.type === 'sealed');
  }
  return hasBuyPrice(item) ? Number(item.buyPrice) : 0;
}

async function enrichPokemonItemsWithCatalog(items) {
  if (!Array.isArray(items) || items.length === 0) return;
  try {
    const res = await fetch(`${POKEMON_CATALOG_URL}?d=${todayIso()}`);
    if (!res.ok) return;
    const data = await res.json();
    const list = data.items || [];
    const byId = new Map();
    for (const row of list) {
      byId.set(Number(row[0]), row);
    }

    for (const item of items) {
      if (!item.idProduct || item.type === 'expense' || item.type === 'sold') continue;
      const row = byId.get(Number(item.idProduct));
      if (!row) continue;
      const [, , , , , , , stdDePrice, stdLow, stdTrend, stdAvg30, , , holoRow] = row;
      const useHolo = Boolean(item.isHolo) && Array.isArray(holoRow);
      item.marketPrices = {
        ...(item.marketPrices || {}),
        dePrice: (useHolo ? (holoRow[0] ?? stdDePrice) : stdDePrice) ?? item.marketPrices?.dePrice ?? null,
        low: (useHolo ? (holoRow[1] ?? stdLow) : stdLow) ?? item.marketPrices?.low ?? null,
        trend: (useHolo ? (holoRow[2] ?? stdTrend) : stdTrend) ?? item.marketPrices?.trend ?? null,
        avg30: (useHolo ? (holoRow[3] ?? stdAvg30) : stdAvg30) ?? item.marketPrices?.avg30 ?? null
      };
    }
  } catch (e) {
    console.warn('Could not enrich Pokémon catalog:', e);
  }
}

function computePokemonSummary(rawItems, deletedIdsArr = [], updatedAt = null, source = 'supabase') {
  const deletedIds = new Set(Array.isArray(deletedIdsArr) ? deletedIdsArr : []);
  for (const it of (rawItems || [])) {
    if (it?.type === 'expense' && it.openedAll && it.sourceSealedId) deletedIds.add(it.sourceSealedId);
    if (it?.type === 'sold' && it.soldAll && it.sourceItemId) deletedIds.add(it.sourceItemId);
  }

  let totalValueEur = 0;
  let activeCount = 0;
  let totalQty = 0;
  let singlesCount = 0;
  let sealedCount = 0;
  const activeItems = [];

  for (const item of (rawItems || [])) {
    if (!item || deletedIds.has(item.id)) continue;
    if (item.type === 'expense' || item.type === 'sold') continue;

    const qty = Number(item.quantity) || 1;
    const unitVal = getUnitDePrice(item);
    const totalVal = unitVal * qty;

    totalValueEur += totalVal;
    activeCount++;
    totalQty += qty;
    if (item.type === 'sealed') sealedCount += qty;
    else singlesCount += qty;

    activeItems.push({
      id: item.id,
      name: item.displayNameDe || item.name || 'Unbekannt',
      type: item.type || 'single',
      condition: item.condition || 'NM',
      quantity: qty,
      unitVal,
      totalVal
    });
  }

  activeItems.sort((a, b) => b.totalVal - a.totalVal);

  pokemonState = {
    items: activeItems,
    totalValueEur,
    activeCount,
    totalQty,
    singlesCount,
    sealedCount,
    updatedAt: updatedAt || new Date().toISOString(),
    source
  };
  savePokemonCache();
}

function clearPokemonState() {
  pokemonState = {
    items: [],
    totalValueEur: 0,
    activeCount: 0,
    totalQty: 0,
    singlesCount: 0,
    sealedCount: 0,
    updatedAt: null,
    source: 'none'
  };
  try {
    localStorage.removeItem(STORAGE_POKEMON_CACHE_KEY);
  } catch (e) {}
}

async function fetchPokemonPortfolioReadOnly() {
  const token = await getValidAccessToken();
  if (!token) {
    clearPokemonState();
    return false;
  }

  try {
    const res = await fetch(`${SUPABASE_REST_URL}/owner_vault?id=eq.main&select=items,deleted_ids,updated_at`, {
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${token}`
      }
    });
    if (res.status === 401 || res.status === 403) {
      clearPokemonState();
      return false;
    }
    if (!res.ok) return false;
    const rows = await res.json();
    const vault = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
    if (vault && Array.isArray(vault.items) && vault.items.length > 0) {
      const itemsCopy = vault.items.map(it => ({ ...it }));
      await enrichPokemonItemsWithCatalog(itemsCopy);
      computePokemonSummary(itemsCopy, vault.deleted_ids, vault.updated_at, 'supabase');
      return true;
    }
    clearPokemonState();
    return false;
  } catch (e) {
    console.warn('Pokémon Supabase fetch failed:', e);
    return false;
  }
}

// ============================================================
// Market Rates (Static market_prices.json + Live Browser APIs)
// ============================================================
async function fetchMarketRates() {
  // 1. Fetch automated GitHub Action JSON (ETFs & Gold Spot)
  try {
    const res = await fetch(`./data/market_prices.json?t=${Date.now()}`);
    if (res.ok) {
      const data = await res.json();
      marketRates.fileUpdatedAt = data.updatedAt || null;
      if (data.metals && typeof data.metals === 'object') {
        marketRates.metals = data.metals;
      }
      if (data.goldEurPerGram) {
        marketRates.goldEurPerGram = Number(data.goldEurPerGram);
        marketRates.goldEurPerOz = Number(data.goldEurPerOz || (data.goldEurPerGram * TROY_OZ_IN_GRAMS));
        marketRates.goldPeriods = data.goldPeriods || {};
        marketRates.goldChangePct = data.goldChangePct ?? data.goldPeriods?.['1T']?.changePct ?? null;
        marketRates.goldPrevClose = data.goldPrevClose ?? data.goldPeriods?.['1T']?.prevClose ?? null;
        marketRates.goldSparkline = Array.isArray(data.goldSparkline)
          ? data.goldSparkline
          : (data.goldPeriods?.['1T']?.sparkline || []);
        marketRates.goldSource = 'market_prices.json';
      }
      if (data.btcEur) {
        marketRates.btcEur = Number(data.btcEur);
        marketRates.btcPeriods = data.btcPeriods || {};
        marketRates.btcChangePct = data.btcChangePct ?? data.btcPeriods?.['1T']?.changePct ?? null;
        marketRates.btcPrevClose = data.btcPrevClose ?? data.btcPeriods?.['1T']?.prevClose ?? null;
        marketRates.btcSparkline = Array.isArray(data.btcSparkline)
          ? data.btcSparkline
          : (data.btcPeriods?.['1T']?.sparkline || []);
        marketRates.btcSource = 'market_prices.json';
      }
      if (data.etfs && typeof data.etfs === 'object') {
        marketRates.etfs = data.etfs;
      }
    }
  } catch (e) {}

  // 2. Live BTC (Coinbase CORS-free) + CoinGecko (BTC + Gold-Token fallback)
  try {
    const cbRes = await fetch('https://api.coinbase.com/v2/prices/BTC-EUR/spot');
    if (cbRes.ok) {
      const cb = await cbRes.json();
      const amt = Number(cb?.data?.amount);
      if (amt > 0) {
        marketRates.btcEur = amt;
        marketRates.btcSource = 'Coinbase Live';
      }
    }
  } catch (e) {}

  try {
    const cgRes = await fetch('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,pax-gold&vs_currencies=eur&include_24hr_change=true');
    if (cgRes.ok) {
      const cg = await cgRes.json();
      if (!marketRates.btcEur && cg?.bitcoin?.eur) {
        marketRates.btcEur = Number(cg.bitcoin.eur);
        marketRates.btcSource = 'CoinGecko Live';
      }
      if (marketRates.btcChangePct == null && cg?.bitcoin?.eur_24h_change != null) {
        marketRates.btcChangePct = Number(cg.bitcoin.eur_24h_change.toFixed(2));
      }
      if (!marketRates.goldEurPerOz && cg?.['pax-gold']?.eur) {
        const oz = Number(cg['pax-gold'].eur);
        marketRates.goldEurPerOz = oz;
        marketRates.goldEurPerGram = oz / TROY_OZ_IN_GRAMS;
        marketRates.goldSource = 'PAXG Spot Proxy';
      }
    }
  } catch (e) {}
}

// ============================================================
// Valuation Engine
// ============================================================
function getGoldGrams(pos) {
  const amt = Number(pos.amount) || 0;
  const purity = Number(pos.purity) || 1;
  const rawGrams = pos.unit === 'oz' ? amt * TROY_OZ_IN_GRAMS : amt;
  return rawGrams * purity;
}

function getBtcAmount(pos) {
  const amt = Number(pos.amount) || 0;
  return pos.unit === 'sats' ? amt / SATS_PER_BTC : amt;
}

function getEtfUnitPrice(pos) {
  const ticker = (pos.ticker || '').trim().toUpperCase();
  if (ticker && marketRates.etfs[ticker]?.price > 0) {
    return { price: Number(marketRates.etfs[ticker].price), source: 'Auto-Kurs' };
  }
  if (pos.manualPrice != null && pos.manualPrice !== '' && Number(pos.manualPrice) > 0) {
    return { price: Number(pos.manualPrice), source: 'Manuell' };
  }
  return { price: 0, source: 'Kein Kurs' };
}

function getMetalRate(metalKey = 'gold') {
  const key = metalKey || 'gold';
  const m = marketRates.metals?.[key];
  if (m && m.eurPerGram > 0) return m;
  if (key === 'gold' && marketRates.goldEurPerGram > 0) {
    return {
      eurPerGram: marketRates.goldEurPerGram,
      eurPerOz: marketRates.goldEurPerOz,
      periods: marketRates.goldPeriods
    };
  }
  return null;
}

function addMonthsYm(ym, delta) {
  const [y, m] = String(ym).split('-').map(Number);
  if (!y || !m) return '';
  const total = (y * 12 + (m - 1)) + delta;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

function getLoanMetrics(pos) {
  const principal = Math.abs(Number(pos.principal) || 0);
  const annualRate = Number(pos.rate) || 0;
  const monthlyRate = Number(pos.monthlyRate) || 0;
  const durationMonths = parseInt(pos.durationMonths, 10) || 0;
  const day = Math.min(28, Math.max(1, Number(pos.dayOfMonth) || 1));

  if (!(principal > 0)) {
    const remaining = Math.abs(Number(pos.amount) || 0);
    return {
      remaining,
      principal: 0,
      paidMonths: 0,
      durationMonths,
      endDate: pos.endDate || '',
      monthlyInterest: remaining * (annualRate / 100 / 12)
    };
  }

  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const curD = now.getDate();
  const startYm = pos.startDate || formatYm(curY, curM);
  const [sy, sm] = startYm.split('-').map(Number);

  let elapsed = 0;
  if (sy && sm) {
    const diff = (curY - sy) * 12 + (curM - sm);
    if (diff > 0) {
      elapsed = diff + (curD >= day ? 1 : 0);
    } else if (diff === 0 && curD >= day) {
      elapsed = 1;
    }
  }
  const paidMonths = durationMonths > 0 ? Math.min(elapsed, durationMonths) : elapsed;

  let balance = principal;
  if (monthlyRate > 0) {
    for (let i = 0; i < paidMonths && balance > 0; i++) {
      const interest = balance * (annualRate / 100 / 12);
      balance = Math.max(0, balance + interest - monthlyRate);
    }
  }

  const remaining = Number(balance.toFixed(2));
  const endDate = durationMonths > 0 ? addMonthsYm(startYm, durationMonths - 1) : (pos.endDate || '');
  return {
    remaining,
    principal,
    paidMonths,
    durationMonths,
    endDate,
    monthlyInterest: remaining * (annualRate / 100 / 12)
  };
}

function getPositionValueEur(pos) {
  if (pos.type === 'gold') {
    const g = getGoldGrams(pos);
    const rate = getMetalRate(pos.metal || 'gold');
    return g * (rate?.eurPerGram || 0);
  }
  if (pos.type === 'scrap') {
    const g = getGoldGrams(pos);
    const rate = getMetalRate(pos.metal || 'silver');
    const discount = Math.min(95, Math.max(0, Number(pos.discountPct) || 0));
    return g * (rate?.eurPerGram || 0) * (1 - discount / 100);
  }
  if (pos.type === 'etf') {
    const shares = Number(pos.shares) || 0;
    return shares * getEtfUnitPrice(pos).price;
  }
  if (pos.type === 'btc') {
    return getBtcAmount(pos) * (marketRates.btcEur || 0);
  }
  if (pos.type === 'cash') {
    return Number(pos.amount) || 0;
  }
  if (pos.type === 'debt') {
    const amt = Math.abs(Number(pos.amount) || 0);
    return pos.direction === 'owed' ? -amt : amt;
  }
  if (pos.type === 'loan') {
    return getLoanMetrics(pos).remaining;
  }
  return 0;
}

function calculateTotals() {
  let gold = 0;
  let goldGrams = 0;
  let scrap = 0;
  let scrapGrams = 0;
  let scrapCount = 0;
  let etf = 0;
  let etfCount = 0;
  let btc = 0;
  let btcAmount = 0;
  let cash = 0;
  let cashCount = 0;
  let debt = 0;
  let debtLent = 0;
  let debtOwed = 0;
  let debtCount = 0;
  let loanRemaining = 0;
  let loanMonthly = 0;
  let loanBalloon = 0;
  let loanCount = 0;

  for (const pos of state.positions) {
    const val = getPositionValueEur(pos);
    if (pos.type === 'gold') {
      gold += val;
      goldGrams += getGoldGrams(pos);
    } else if (pos.type === 'scrap') {
      scrap += val;
      scrapGrams += getGoldGrams(pos);
      scrapCount++;
    } else if (pos.type === 'etf') {
      etf += val;
      etfCount++;
    } else if (pos.type === 'btc') {
      btc += val;
      btcAmount += getBtcAmount(pos);
    } else if (pos.type === 'cash') {
      cash += val;
      cashCount++;
    } else if (pos.type === 'debt') {
      debt += val;
      if (val >= 0) debtLent += val;
      else debtOwed += Math.abs(val);
      debtCount++;
    } else if (pos.type === 'loan') {
      loanRemaining += val;
      loanMonthly += Number(pos.monthlyRate) || 0;
      loanBalloon += Number(pos.balloon) || 0;
      loanCount++;
    }
  }

  const pokemon = Number(pokemonState.totalValueEur) || 0;
  const loanImpact = includeLoansInNetWorth ? -loanRemaining : 0;
  const totalEur = gold + scrap + etf + btc + cash + debt + loanImpact + pokemon;

  return {
    gold, goldGrams, scrap, scrapGrams, scrapCount, etf, etfCount, btc, btcAmount, cash, cashCount,
    debt, debtLent, debtOwed, debtCount,
    loanRemaining, loanMonthly, loanBalloon, loanCount,
    pokemon, totalEur
  };
}

// ============================================================
// Snapshots (History)
// ============================================================
function mergeSnapshots(localArr = [], cloudArr = []) {
  const map = new Map();
  for (const s of [...localArr, ...cloudArr]) {
    if (s && s.date) map.set(s.date, s);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function recordSnapshot(forceToast = false) {
  const totals = calculateTotals();
  if (totals.totalEur <= 0 && !forceToast) return;

  const today = todayIso();
  const entry = {
    date: today,
    totalEur: Number(totals.totalEur.toFixed(2)),
    gold: Number(totals.gold.toFixed(2)),
    scrap: Number(totals.scrap.toFixed(2)),
    etf: Number(totals.etf.toFixed(2)),
    btc: Number(totals.btc.toFixed(2)),
    cash: Number(totals.cash.toFixed(2)),
    debt: Number(totals.debt.toFixed(2)),
    pokemon: Number(totals.pokemon.toFixed(2))
  };

  const idx = state.snapshots.findIndex(s => s.date === today);
  if (idx >= 0) {
    state.snapshots[idx] = entry;
  } else {
    state.snapshots.push(entry);
    state.snapshots.sort((a, b) => a.date.localeCompare(b.date));
  }

  saveLocalState();
  if (forceToast) {
    showToast(`Snapshot für ${today} gespeichert (${fmtEuro(entry.totalEur)})`);
  }
  renderHistoryChart();
}

// ============================================================
// Rendering
// ============================================================
function renderAll() {
  const totals = calculateTotals();
  renderHeroAndKpis(totals);
  renderAllocationChart(totals);
  renderHistoryChart();
  renderPositionsList();
  renderRatesDebug();
}

function renderHeroAndKpis(t) {
  document.getElementById('totalNetWorth').textContent = fmtEuro(t.totalEur);

  const share = (val) => (t.totalEur > 0 ? `${((val / t.totalEur) * 100).toFixed(1).replace('.', ',')} %` : '0 %');

  const showPokemon = pokemonState.activeCount > 0 || pokemonState.totalValueEur > 0;
  document.getElementById('kpiPokemonCard')?.classList.toggle('hidden', !showPokemon);
  document.getElementById('tabPokemonBtn')?.classList.toggle('hidden', !showPokemon);

  document.getElementById('goldTotalValue').textContent = fmtEuro(t.gold);
  document.getElementById('goldShare').textContent = share(t.gold);
  const silverRate = getMetalRate('silver')?.eurPerGram;
  const goldRate = getMetalRate('gold')?.eurPerGram;
  const metalParts = [];
  if (goldRate) metalParts.push(`Au ${fmtEuro(goldRate)}/g`);
  if (silverRate) metalParts.push(`Ag ${fmtEuro(silverRate)}/g`);
  document.getElementById('goldMeta').textContent = metalParts.length > 0 ? metalParts.join(' • ') : `${fmtNumber(t.goldGrams, 2)} g`;

  const scrapValEl = document.getElementById('scrapTotalValue');
  if (scrapValEl) scrapValEl.textContent = fmtEuro(t.scrap);
  const scrapShareEl = document.getElementById('scrapShare');
  if (scrapShareEl) scrapShareEl.textContent = share(t.scrap);
  const scrapMetaEl = document.getElementById('scrapMeta');
  if (scrapMetaEl) {
    scrapMetaEl.textContent = t.scrapCount === 0
      ? '0 Positionen'
      : `${fmtNumber(t.scrapGrams, 2)} g Fein • ${t.scrapCount} ${t.scrapCount === 1 ? 'Position' : 'Positionen'}`;
  }

  document.getElementById('etfTotalValue').textContent = fmtEuro(t.etf);
  document.getElementById('etfShare').textContent = share(t.etf);
  document.getElementById('etfMeta').textContent = `${t.etfCount} ${t.etfCount === 1 ? 'Position' : 'Positionen'}`;

  document.getElementById('btcTotalValue').textContent = fmtEuro(t.btc);
  document.getElementById('btcShare').textContent = share(t.btc);
  document.getElementById('btcMeta').textContent = `${fmtNumber(t.btcAmount, 6)} BTC • ${marketRates.btcEur ? fmtEuro(marketRates.btcEur) : '— €/BTC'}`;

  document.getElementById('cashTotalValue').textContent = fmtEuro(t.cash);
  document.getElementById('cashShare').textContent = share(t.cash);
  document.getElementById('cashMeta').textContent = `${t.cashCount} ${t.cashCount === 1 ? 'Konto' : 'Konten'}`;

  const debtValEl = document.getElementById('debtTotalValue');
  if (debtValEl) {
    debtValEl.textContent = fmtEuro(t.debt);
    debtValEl.classList.toggle('val-negative', t.debt < 0);
    debtValEl.classList.toggle('val-positive', t.debt > 0);
  }
  const debtShareEl = document.getElementById('debtShare');
  if (debtShareEl) debtShareEl.textContent = share(t.debt);
  const debtMetaEl = document.getElementById('debtMeta');
  if (debtMetaEl) {
    if (t.debtCount === 0) {
      debtMetaEl.textContent = '0 Einträge';
    } else {
      const parts = [];
      if (t.debtLent > 0) parts.push(`+${fmtEuro(t.debtLent)}`);
      if (t.debtOwed > 0) parts.push(`−${fmtEuro(t.debtOwed)}`);
      debtMetaEl.textContent = parts.length > 0 ? parts.join(' • ') : `${t.debtCount} Einträge`;
    }
  }

  const loanValEl = document.getElementById('loanTotalValue');
  if (loanValEl) {
    const shownLoan = includeLoansInNetWorth ? -t.loanRemaining : t.loanRemaining;
    loanValEl.textContent = fmtEuro(shownLoan);
    loanValEl.classList.toggle('val-negative', includeLoansInNetWorth && t.loanRemaining > 0);
  }
  const loanShareEl = document.getElementById('loanShare');
  if (loanShareEl) {
    loanShareEl.textContent = includeLoansInNetWorth ? 'Im NetWorth' : 'Ausgeblendet';
  }
  const loanMetaEl = document.getElementById('loanMeta');
  if (loanMetaEl) {
    if (t.loanCount === 0) {
      loanMetaEl.textContent = '0 Kredite';
    } else {
      const parts = [];
      if (t.loanMonthly > 0) parts.push(`${fmtEuro(t.loanMonthly)}/Monat`);
      if (t.loanBalloon > 0) parts.push(`Schlussrate ${fmtEuro(t.loanBalloon)}`);
      loanMetaEl.textContent = parts.length > 0 ? parts.join(' • ') : `${t.loanCount} ${t.loanCount === 1 ? 'Kredit' : 'Kredite'}`;
    }
  }

  document.getElementById('pokemonTotalValue').textContent = fmtEuro(t.pokemon);
  document.getElementById('pokemonShare').textContent = share(t.pokemon);
  document.getElementById('pokemonMeta').textContent = pokemonState.source === 'none'
    ? 'Login für Live-Daten'
    : `Read-only • ${pokemonState.activeCount} Pos. (${pokemonState.totalQty} Stk.)`;

  const timeStr = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('lastUpdatedText').textContent = `Stand heute ${timeStr} Uhr • BTC ${marketRates.btcSource || '—'} • Gold ${marketRates.goldSource || '—'}`;

  // Breakdown bar
  const bar = document.getElementById('heroBreakdownBar');
  bar.innerHTML = '';
  const classes = [
    { key: 'gold', val: t.gold },
    { key: 'scrap', val: t.scrap },
    { key: 'etf', val: t.etf },
    { key: 'btc', val: t.btc },
    { key: 'cash', val: t.cash },
    { key: 'debt', val: t.debt },
    { key: 'pokemon', val: t.pokemon }
  ];
  for (const c of classes) {
    if (t.totalEur <= 0 || c.val <= 0) continue;
    const seg = document.createElement('div');
    seg.className = 'breakdown-seg';
    seg.style.width = `${(c.val / t.totalEur) * 100}%`;
    seg.style.background = ASSET_META[c.key].color;
    bar.appendChild(seg);
  }
}

function renderAllocationChart(t) {
  const legendEl = document.getElementById('allocationLegend');
  const showPokemon = pokemonState.activeCount > 0 || pokemonState.totalValueEur > 0;
  const entries = [
    { key: 'gold', val: t.gold },
    ...(t.scrapCount > 0 || t.scrap > 0 ? [{ key: 'scrap', val: t.scrap }] : []),
    { key: 'etf', val: t.etf },
    { key: 'btc', val: t.btc },
    { key: 'cash', val: t.cash },
    ...(t.debtCount > 0 || t.debt !== 0 ? [{ key: 'debt', val: t.debt }] : []),
    ...(showPokemon ? [{ key: 'pokemon', val: t.pokemon }] : [])
  ];

  legendEl.innerHTML = entries.map(e => {
    const pct = t.totalEur > 0 ? ((e.val / t.totalEur) * 100).toFixed(1).replace('.', ',') : '0,0';
    return `
      <div class="legend-row">
        <div class="legend-left">
          <span class="legend-swatch" style="background:${ASSET_META[e.key].color}"></span>
          <span>${ASSET_META[e.key].label}</span>
        </div>
        <span><strong class="legend-val">${fmtEuro(e.val)}</strong> <span class="panel-sub">(${pct} %)</span></span>
      </div>
    `;
  }).join('');

  if (typeof Chart === 'undefined') return;
  const ctx = document.getElementById('allocationChart').getContext('2d');
  const positiveEntries = entries.filter(e => e.val > 0);
  const hasAny = positiveEntries.length > 0;
  const chartLabels = hasAny ? positiveEntries.map(e => ASSET_META[e.key].label) : ['Leer'];
  const dataVals = hasAny ? positiveEntries.map(e => e.val) : [1];
  const dataColors = hasAny ? positiveEntries.map(e => ASSET_META[e.key].color) : ['rgba(148,163,184,0.2)'];

  if (allocationChartInstance) {
    allocationChartInstance.data.labels = chartLabels;
    allocationChartInstance.data.datasets[0].data = dataVals;
    allocationChartInstance.data.datasets[0].backgroundColor = dataColors;
    allocationChartInstance.update();
    return;
  }

  allocationChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: chartLabels,
      datasets: [{
        data: dataVals,
        backgroundColor: dataColors,
        borderWidth: 0,
        hoverOffset: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '68%',
      plugins: {
        legend: { display: false },
        tooltip: {
          enabled: hasAny,
          callbacks: {
            label: (c) => isPrivacyBlurred ? `${c.label}: ••• €` : `${c.label}: ${fmtEuro(c.raw)}`
          }
        }
      }
    }
  });
}

function filterSnapshotsByRange(snapshots, range) {
  if (range === 'ALL' || snapshots.length === 0) return snapshots;
  const now = new Date();
  const days = range === '1M' ? 30 : range === '3M' ? 90 : 365;
  const cutoff = new Date(now.getTime() - days * 86400000).toISOString().slice(0, 10);
  return snapshots.filter(s => s.date >= cutoff);
}

function renderHistoryChart() {
  const filtered = filterSnapshotsByRange(state.snapshots, activeRange);
  const infoEl = document.getElementById('historyInfoText');
  infoEl.textContent = filtered.length > 0
    ? `${filtered.length} ${filtered.length === 1 ? 'Snapshot' : 'Snapshots'} im Zeitraum`
    : 'Noch keine Verlaufsdaten gespeichert.';

  if (typeof Chart === 'undefined') return;
  const ctx = document.getElementById('historyChart').getContext('2d');
  const labels = filtered.map(s => s.date.slice(5).split('-').reverse().join('.'));
  const vals = filtered.map(s => s.totalEur);

  if (historyChartInstance) {
    historyChartInstance.data.labels = labels;
    historyChartInstance.data.datasets[0].data = vals;
    historyChartInstance.update();
    return;
  }

  historyChartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Gesamtvermögen',
        data: vals,
        borderColor: '#60a5fa',
        backgroundColor: 'rgba(96, 165, 250, 0.14)',
        fill: true,
        tension: 0.25,
        pointRadius: 3,
        pointBackgroundColor: '#60a5fa'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (c) => isPrivacyBlurred ? '••• €' : fmtEuro(c.raw)
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#94a3b8', maxTicksLimit: 7 }
        },
        y: {
          grid: { color: 'rgba(148, 163, 184, 0.1)' },
          ticks: {
            color: '#94a3b8',
            callback: (v) => isPrivacyBlurred ? '••• €' : fmtNumber(v, 0) + ' €'
          }
        }
      }
    }
  });
}

window.toggleAssetGroup = function (groupKey) {
  collapsedGroups[groupKey] = !collapsedGroups[groupKey];
  try {
    localStorage.setItem(STORAGE_COLLAPSED_KEY, JSON.stringify(collapsedGroups));
  } catch (e) {}
  renderPositionsList();
};

function getPeriodPerf(pos, periodsObj, fallbackSpark, fallbackPrev, fallbackChg) {
  if (activePerfRange === 'APP') {
    const curVal = getPositionValueEur(pos);
    const initVal = Number(pos.initialValueEur) || 0;
    if (initVal > 0 && curVal > 0) {
      const pct = Number((((curVal - initVal) / initVal) * 100).toFixed(2));
      return {
        sparkline: [initVal, curVal],
        prevClose: initVal,
        changePct: pct,
        diffEur: curVal - initVal
      };
    }
    return { sparkline: [], prevClose: null, changePct: null, diffEur: null };
  }
  const p = periodsObj?.[activePerfRange];
  if (p) {
    return {
      sparkline: Array.isArray(p.sparkline) ? p.sparkline : [],
      prevClose: p.prevClose ?? null,
      changePct: p.changePct ?? null,
      diffEur: null
    };
  }
  if (activePerfRange === '1T') {
    return {
      sparkline: Array.isArray(fallbackSpark) ? fallbackSpark : [],
      prevClose: fallbackPrev ?? null,
      changePct: fallbackChg ?? null,
      diffEur: null
    };
  }
  return { sparkline: [], prevClose: null, changePct: null, diffEur: null };
}

function renderStandardPosRow(pos) {
  const val = getPositionValueEur(pos);
  let meta = '';
  let perf = { sparkline: [], prevClose: null, changePct: null, diffEur: null };

  if (pos.type === 'gold') {
    const g = getGoldGrams(pos);
    const metalKey = pos.metal || 'gold';
    const metalLabel = METAL_LABELS[metalKey] || 'Gold';
    meta = `${metalLabel} • ${fmtNumber(pos.amount, 3)} ${pos.unit} (${fmtNumber(g, 2)} g Fein)`;
    const rate = getMetalRate(metalKey);
    perf = getPeriodPerf(
      pos,
      rate?.periods || (metalKey === 'gold' ? marketRates.goldPeriods : {}),
      metalKey === 'gold' ? marketRates.goldSparkline : [],
      metalKey === 'gold' ? marketRates.goldPrevClose : null,
      metalKey === 'gold' ? marketRates.goldChangePct : null
    );
  } else if (pos.type === 'scrap') {
    const g = getGoldGrams(pos);
    const metalKey = pos.metal || 'silver';
    const metalLabel = METAL_LABELS[metalKey] || 'Silber';
    const purityThousand = Math.round((Number(pos.purity) || 0.925) * 1000);
    const disc = Number(pos.discountPct) || 0;
    const discText = disc > 0 ? ` • −${fmtNumber(disc, 1)} % Abschlag` : '';
    meta = `${metalLabel} ${purityThousand}er • ${fmtNumber(pos.amount, 2)} ${pos.unit} (${fmtNumber(g, 2)} g Fein)${discText}`;
    const rate = getMetalRate(metalKey);
    perf = getPeriodPerf(pos, rate?.periods || {}, [], null, null);
  } else if (pos.type === 'etf') {
    const { price, source } = getEtfUnitPrice(pos);
    const spText = pos.sparplan?.amountEur > 0
      ? ` • Sparplan: ${fmtEuro(pos.sparplan.amountEur)}/Monat (am ${pos.sparplan.dayOfMonth}.)`
      : '';
    meta = `${pos.ticker || '—'} • ${fmtNumber(pos.shares, 4)} Anteile • Kurs: ${price > 0 ? fmtEuro(price) : '—'} (${source})${spText}`;
    const ticker = (pos.ticker || '').trim().toUpperCase();
    const etfData = ticker ? marketRates.etfs[ticker] : null;
    perf = getPeriodPerf(pos, etfData?.periods, etfData?.sparkline, etfData?.prevClose, etfData?.changePct);
  } else if (pos.type === 'btc') {
    const btcAmt = getBtcAmount(pos);
    meta = `${fmtNumber(btcAmt, 6)} BTC (${fmtNumber(Math.round(btcAmt * SATS_PER_BTC), 0)} Sats)`;
    perf = getPeriodPerf(pos, marketRates.btcPeriods, marketRates.btcSparkline, marketRates.btcPrevClose, marketRates.btcChangePct);
  } else if (pos.type === 'cash') {
    meta = pos.rate > 0 ? `Tagesgeld • ${fmtNumber(pos.rate, 2)} % p.a.` : 'Cash / Tagesgeld';
  } else if (pos.type === 'debt') {
    const dirLabel = pos.direction === 'owed' ? 'Schulden (−)' : 'Verliehenes Geld (+)';
    meta = pos.note ? `${dirLabel} • ${escapeHtml(pos.note)}` : dirLabel;
  } else if (pos.type === 'loan') {
    const lm = getLoanMetrics(pos);
    const parts = [];
    if (lm.principal > 0) parts.push(`Kreditsumme: ${fmtEuro(lm.principal)}`);
    if (pos.monthlyRate > 0) parts.push(`Rate: ${fmtEuro(pos.monthlyRate)}/Monat (am ${pos.dayOfMonth || 1}.)`);
    if (pos.rate > 0) {
      parts.push(`${fmtNumber(pos.rate, 2)} % p.a. (~${fmtEuro(lm.monthlyInterest)} Zins/Monat)`);
    }
    if (lm.durationMonths > 0) {
      parts.push(`${lm.paidMonths}/${lm.durationMonths} Mon.`);
    }
    if (pos.balloon > 0) parts.push(`Schlussrate: ${fmtEuro(pos.balloon)}`);
    if (lm.endDate) {
      const [y, m] = String(lm.endDate).split('-');
      parts.push(`bis ${m && y ? `${m}/${y}` : lm.endDate}`);
    }
    if (pos.note) parts.push(escapeHtml(pos.note));
    meta = parts.length > 0 ? parts.join(' • ') : 'Finanzierung / Restschuld';
  }

  if (activePerfRange === 'APP' && perf.diffEur != null) {
    const sign = perf.diffEur >= 0 ? '+' : '';
    meta += ` • Seit ${pos.addedAt || 'Start'}: ${sign}${fmtEuro(perf.diffEur)}`;
  }

  const sparkHtml = buildSparklineSvg(perf.sparkline, perf.prevClose);
  const chg = perf.changePct != null ? fmtChangePct(perf.changePct) : { text: '', cls: 'flat' };
  const perfHtml = (sparkHtml || chg.text)
    ? `<div class="pos-perf">${sparkHtml}${chg.text ? `<span class="pos-chg ${chg.cls}">${chg.text}</span>` : ''}</div>`
    : '';

  return `
    <div class="pos-row">
      <div class="pos-main">
        <div class="pos-title-line">
          <span class="asset-badge ${ASSET_META[pos.type].badgeClass}">${ASSET_META[pos.type].label}</span>
          <span class="pos-name">${escapeHtml(pos.name)}</span>
        </div>
        <div class="pos-meta">${meta}</div>
      </div>
      <div class="pos-right">
        ${perfHtml}
        <div class="pos-val${pos.type === 'debt' ? (val < 0 ? ' val-negative' : (val > 0 ? ' val-positive' : '')) : (pos.type === 'loan' && includeLoansInNetWorth && val > 0 ? ' val-negative' : '')}">${fmtEuroSup(pos.type === 'loan' && includeLoansInNetWorth ? -val : val)}</div>
        <div class="btn-row">
          <button class="ghost-btn" type="button" onclick="openEditPosition('${pos.id}')">Bearbeiten</button>
          <button class="danger-btn" type="button" onclick="deletePosition('${pos.id}')">✕</button>
        </div>
      </div>
    </div>
  `;
}

function renderGroupWrapper(groupKey, countLabel, totalVal, innerHtml) {
  const isCollapsed = Boolean(collapsedGroups[groupKey]);
  const meta = ASSET_META[groupKey];
  const loanToggleHtml = groupKey === 'loan'
    ? `<button type="button" class="loan-toggle-btn ${includeLoansInNetWorth ? 'active' : ''}" onclick="toggleIncludeLoansInNetWorth(event)">${includeLoansInNetWorth ? 'Im NetWorth: Abgezogen' : 'Im NetWorth: Aus'}</button>`
    : '';
  return `
    <div class="asset-group ${isCollapsed ? 'collapsed' : ''}">
      <button class="asset-group-head" type="button" onclick="toggleAssetGroup('${groupKey}')">
        <div class="asset-group-left">
          <span class="asset-badge ${meta.badgeClass}">${meta.label}</span>
          <span class="asset-group-count">${countLabel}</span>
        </div>
        <div class="asset-group-right">
          ${loanToggleHtml}
          <span class="asset-group-total">${fmtEuro(totalVal)}</span>
          <span class="asset-group-chevron">▾</span>
        </div>
      </button>
      <div class="asset-group-body">
        ${innerHtml}
      </div>
    </div>
  `;
}

function renderPositionsList() {
  const container = document.getElementById('positionsContainer');
  const groups = [];

  for (const type of ['etf', 'gold', 'scrap', 'btc', 'cash', 'debt', 'loan']) {
    if (activeTab !== 'all' && activeTab !== type) continue;
    const items = state.positions
      .filter(p => p.type === type)
      .sort((a, b) => getPositionValueEur(b) - getPositionValueEur(a));

    if (items.length === 0) continue;
    const rawGroupTotal = items.reduce((sum, p) => sum + getPositionValueEur(p), 0);
    const groupTotal = (type === 'loan' && includeLoansInNetWorth) ? -rawGroupTotal : rawGroupTotal;
    const countLabel = `${items.length} ${items.length === 1 ? 'Position' : 'Positionen'}`;
    const innerHtml = items.map(renderStandardPosRow).join('');
    groups.push({ type, total: groupTotal, html: renderGroupWrapper(type, countLabel, groupTotal, innerHtml) });
  }

  if (activeTab === 'all' || activeTab === 'pokemon') {
    if (pokemonState.items.length > 0 || pokemonState.totalValueEur > 0) {
      let innerHtml = '';
      if (activeTab === 'pokemon') {
        innerHtml = pokemonState.items.slice(0, 60).map(p => `
          <div class="pos-row">
            <div class="pos-main">
              <div class="pos-title-line">
                <span class="asset-badge badge-pokemon">${p.type === 'sealed' ? 'Sealed' : 'Single'}</span>
                <span class="pos-name">${escapeHtml(p.name)}</span>
              </div>
              <div class="pos-meta">${p.quantity}× • Zustand: ${escapeHtml(p.condition)} • Stückwert: ${fmtEuro(p.unitVal)}</div>
            </div>
            <div class="pos-right">
              <div class="pos-val">${fmtEuro(p.totalVal)}</div>
            </div>
          </div>
        `).join('');
        if (pokemonState.items.length > 60) {
          innerHtml += `<div class="empty-state">… und ${pokemonState.items.length - 60} weitere Artikel in der Pokémon-App.</div>`;
        }
      } else {
        innerHtml = `
          <div class="pos-row">
            <div class="pos-main">
              <div class="pos-title-line">
                <span class="asset-badge badge-pokemon">Pokémon</span>
                <span class="pos-name">Gesamtes aktives Pokémon-Portfolio (Read-Only)</span>
              </div>
              <div class="pos-meta">${pokemonState.activeCount} Positionen (${pokemonState.totalQty} Stk.: ${pokemonState.singlesCount} Singles, ${pokemonState.sealedCount} Sealed)</div>
            </div>
            <div class="pos-right">
              <div class="pos-val">${fmtEuro(pokemonState.totalValueEur)}</div>
              <a class="ghost-btn link-btn" href="https://afjb98.github.io/Pokemon1/" target="_blank" rel="noopener">Öffnen ↗</a>
            </div>
          </div>
        `;
      }
      const countLabel = `${pokemonState.activeCount} Pos. (${pokemonState.totalQty} Stk.)`;
      groups.push({
        type: 'pokemon',
        total: pokemonState.totalValueEur,
        html: renderGroupWrapper('pokemon', countLabel, pokemonState.totalValueEur, innerHtml)
      });
    } else if (activeTab === 'pokemon') {
      groups.push({
        type: 'pokemon',
        total: 0,
        html: `<div class="empty-state">Keine aktiven Pokémon-Artikel geladen.</div>`
      });
    }
  }

  // Sort groups by total value descending
  groups.sort((a, b) => b.total - a.total);

  if (groups.length === 0) {
    container.innerHTML = `<div class="empty-state">Noch keine Positionen vorhanden. Klicke auf <strong>+ Position hinzufügen</strong>, um Gold, ETFs oder Bitcoin einzutragen.</div>`;
  } else {
    container.innerHTML = groups.map(g => g.html).join('');
  }
}

function renderRatesDebug() {
  const box = document.getElementById('ratesDebugBox');
  if (!box) return;
  const etfKeys = Object.keys(marketRates.etfs);
  const lines = [
    `BTC/EUR: ${marketRates.btcEur ? fmtEuro(marketRates.btcEur) : '—'} (${marketRates.btcSource || '—'})`,
    `Gold/g: ${marketRates.goldEurPerGram ? fmtEuro(marketRates.goldEurPerGram) : '—'} (${marketRates.goldSource || '—'})`,
    `ETFs geladen: ${etfKeys.length > 0 ? etfKeys.join(', ') : 'noch keine in market_prices.json'}`,
    `Pokémon-Quelle: ${pokemonState.source} (${pokemonState.activeCount} aktive Pos.)`,
    `Cloud-Sync (net_worth_vault): ${netWorthVaultMissing ? 'Tabelle noch nicht angelegt (lokal aktiv)' : (getSession() ? 'aktiv' : 'nicht angemeldet')}`
  ];
  box.textContent = lines.join('\n');
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================
// Position Modal (Add / Edit / Delete)
// ============================================================
function syncTypeFieldsVisibility() {
  const type = document.getElementById('posType').value;
  document.getElementById('fieldsGold').classList.toggle('hidden', type !== 'gold');
  document.getElementById('fieldsScrap').classList.toggle('hidden', type !== 'scrap');
  document.getElementById('fieldsEtf').classList.toggle('hidden', type !== 'etf');
  document.getElementById('fieldsBtc').classList.toggle('hidden', type !== 'btc');
  document.getElementById('fieldsCash').classList.toggle('hidden', type !== 'cash');
  document.getElementById('fieldsDebt').classList.toggle('hidden', type !== 'debt');
  document.getElementById('fieldsLoan').classList.toggle('hidden', type !== 'loan');
  if (type === 'loan') updateLoanPreview();
  if (type === 'scrap') updateScrapPreview();
}

function updateScrapPreview() {
  const el = document.getElementById('scrapCalcPreview');
  if (!el) return;
  const amt = Number(document.getElementById('scrapAmount').value) || 0;
  if (!(amt > 0)) {
    el.classList.add('hidden');
    return;
  }
  const metal = document.getElementById('scrapMetal').value || 'silver';
  const unit = document.getElementById('scrapUnit').value || 'g';
  const purity = Number(document.getElementById('scrapPurity').value) || 0.925;
  const discountPct = Math.min(95, Math.max(0, Number(document.getElementById('scrapDiscount').value) || 0));
  const fineGrams = getGoldGrams({ amount: amt, unit, purity });
  const val = getPositionValueEur({ type: 'scrap', metal, amount: amt, unit, purity, discountPct });
  const discNote = discountPct > 0 ? ` (nach ${fmtNumber(discountPct, 1)} % Abschlag)` : '';
  el.textContent = `Feingewicht: ${fmtNumber(fineGrams, 2)} g • Wert${discNote}: ${fmtEuro(val)}`;
  el.style.color = '#cbd5e1';
  el.classList.remove('hidden');
}

function updateLoanPreview() {
  const el = document.getElementById('loanCalcPreview');
  if (!el) return;
  const principal = Math.abs(Number(document.getElementById('loanPrincipal').value) || 0);
  if (!(principal > 0)) {
    el.classList.add('hidden');
    return;
  }
  const metrics = getLoanMetrics({
    principal,
    rate: Number(document.getElementById('loanRate').value) || 0,
    startDate: document.getElementById('loanStartDate').value || todayIso().slice(0, 7),
    durationMonths: parseInt(document.getElementById('loanDurationMonths').value, 10) || 0,
    monthlyRate: Number(document.getElementById('loanMonthlyRate').value) || 0,
    dayOfMonth: parseInt(document.getElementById('loanDayOfMonth').value, 10) || 1
  });
  const endText = metrics.endDate
    ? ` • Ende: ${metrics.endDate.split('-').reverse().join('/')}`
    : '';
  const durText = metrics.durationMonths > 0
    ? ` • ${metrics.paidMonths}/${metrics.durationMonths} Monate`
    : '';
  el.textContent = `Berechnete Restschuld heute: ${fmtEuro(metrics.remaining)}${durText}${endText}`;
  el.style.color = '#c084fc';
  el.classList.remove('hidden');
}

function handleIsinInput() {
  const raw = (document.getElementById('etfIsin').value || '').trim().toUpperCase();
  const hintEl = document.getElementById('isinHint');
  const match = ISIN_TO_TICKER[raw];
  if (match) {
    const tickerEl = document.getElementById('etfTicker');
    const nameEl = document.getElementById('posName');
    if (!tickerEl.value.trim()) tickerEl.value = match.ticker;
    if (!nameEl.value.trim()) nameEl.value = match.name;
    hintEl.textContent = `✓ Erkannt: ${match.name} (${match.ticker})`;
    hintEl.style.color = '#34d399';
    hintEl.classList.remove('hidden');
  } else if (raw.length === 12) {
    hintEl.textContent = 'ISIN nicht in Standardliste – bitte Ticker (z. B. XXX.DE) oder manuellen Kurs angeben.';
    hintEl.style.color = '#94a3b8';
    hintEl.classList.remove('hidden');
  } else {
    hintEl.classList.add('hidden');
  }
}

function openAddPosition(defaultType = null) {
  document.getElementById('positionForm').reset();
  document.getElementById('posId').value = '';
  document.getElementById('isinHint').classList.add('hidden');
  document.getElementById('positionModalTitle').textContent = 'Position hinzufügen';
  const typeEl = document.getElementById('posType');
  typeEl.disabled = false;
  if (defaultType && ['gold', 'scrap', 'etf', 'btc', 'cash', 'debt', 'loan'].includes(defaultType)) {
    typeEl.value = defaultType;
  } else if (['gold', 'scrap', 'etf', 'btc', 'cash', 'debt', 'loan'].includes(activeTab)) {
    typeEl.value = activeTab;
  }
  document.getElementById('goldPurity').value = '1';
  document.getElementById('scrapMetal').value = 'silver';
  document.getElementById('scrapAlloy').value = '0.925';
  document.getElementById('scrapPurity').value = '0.925';
  document.getElementById('scrapDiscount').value = '0';
  document.getElementById('loanStartDate').value = todayIso().slice(0, 7);
  document.getElementById('loanDayOfMonth').value = '1';
  syncTypeFieldsVisibility();
  document.getElementById('positionModal').classList.remove('hidden');
}

window.openEditPosition = function (id) {
  const pos = state.positions.find(p => p.id === id);
  if (!pos) return;
  document.getElementById('positionForm').reset();
  document.getElementById('posId').value = pos.id;
  document.getElementById('positionModalTitle').textContent = 'Position bearbeiten';
  const typeEl = document.getElementById('posType');
  typeEl.value = pos.type;
  typeEl.disabled = true;
  document.getElementById('posName').value = pos.name || '';

  if (pos.type === 'gold') {
    document.getElementById('goldMetal').value = pos.metal || 'gold';
    document.getElementById('goldAmount').value = pos.amount ?? '';
    document.getElementById('goldUnit').value = pos.unit || 'g';
    document.getElementById('goldPurity').value = pos.purity ?? 1;
  } else if (pos.type === 'scrap') {
    document.getElementById('scrapMetal').value = pos.metal || 'silver';
    const pur = Number(pos.purity) || 0.925;
    const purStr = pur.toFixed(3);
    const alloyEl = document.getElementById('scrapAlloy');
    const hasPreset = Array.from(alloyEl.options).some(o => o.value === purStr);
    alloyEl.value = hasPreset ? purStr : 'custom';
    document.getElementById('scrapPurity').value = pur;
    document.getElementById('scrapAmount').value = pos.amount ?? '';
    document.getElementById('scrapUnit').value = pos.unit || 'g';
    document.getElementById('scrapDiscount').value = pos.discountPct ?? 0;
  } else if (pos.type === 'etf') {
    document.getElementById('etfTicker').value = pos.ticker || '';
    document.getElementById('etfShares').value = pos.shares ?? '';
    document.getElementById('etfIsin').value = pos.isin || '';
    document.getElementById('etfManualPrice').value = pos.manualPrice ?? '';
    document.getElementById('etfSparplanAmount').value = pos.sparplan?.amountEur || '';
    document.getElementById('etfSparplanDay').value = pos.sparplan?.dayOfMonth || 1;
  } else if (pos.type === 'btc') {
    document.getElementById('btcAmount').value = pos.amount ?? '';
    document.getElementById('btcUnit').value = pos.unit || 'btc';
  } else if (pos.type === 'cash') {
    document.getElementById('cashAmount').value = pos.amount ?? '';
    document.getElementById('cashRate').value = pos.rate ?? '';
  } else if (pos.type === 'debt') {
    document.getElementById('debtDirection').value = pos.direction || 'lent';
    document.getElementById('debtAmount').value = pos.amount ?? '';
    document.getElementById('debtNote').value = pos.note || '';
  } else if (pos.type === 'loan') {
    document.getElementById('loanPrincipal').value = pos.principal ?? pos.amount ?? '';
    document.getElementById('loanRate').value = pos.rate ?? '';
    document.getElementById('loanStartDate').value = pos.startDate || (pos.addedAt ? pos.addedAt.slice(0, 7) : todayIso().slice(0, 7));
    document.getElementById('loanDurationMonths').value = pos.durationMonths ?? '';
    document.getElementById('loanMonthlyRate').value = pos.monthlyRate ?? '';
    document.getElementById('loanBalloon').value = pos.balloon ?? '';
    document.getElementById('loanDayOfMonth').value = pos.dayOfMonth || 1;
    document.getElementById('loanNote').value = pos.note || '';
  }

  syncTypeFieldsVisibility();
  document.getElementById('positionModal').classList.remove('hidden');
};

window.deletePosition = function (id) {
  state.positions = state.positions.filter(p => p.id !== id);
  saveLocalState();
  renderAll();
  showToast('Position gelöscht');
};

function handlePositionSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('posId').value;
  const type = document.getElementById('posType').value;
  const name = document.getElementById('posName').value.trim();
  if (!name) return;

  const payload = { id: id || uid(type), type, name };

  if (type === 'gold') {
    payload.metal = document.getElementById('goldMetal').value || 'gold';
    payload.amount = Number(document.getElementById('goldAmount').value) || 0;
    payload.unit = document.getElementById('goldUnit').value;
    payload.purity = Number(document.getElementById('goldPurity').value) || 1;
  } else if (type === 'scrap') {
    payload.metal = document.getElementById('scrapMetal').value || 'silver';
    payload.amount = Number(document.getElementById('scrapAmount').value) || 0;
    payload.unit = document.getElementById('scrapUnit').value || 'g';
    payload.purity = Math.min(1, Math.max(0.01, Number(document.getElementById('scrapPurity').value) || 0.925));
    payload.discountPct = Math.min(95, Math.max(0, Number(document.getElementById('scrapDiscount').value) || 0));
  } else if (type === 'etf') {
    payload.ticker = document.getElementById('etfTicker').value.trim().toUpperCase();
    payload.shares = Number(document.getElementById('etfShares').value) || 0;
    payload.isin = document.getElementById('etfIsin').value.trim().toUpperCase();
    const mp = document.getElementById('etfManualPrice').value;
    payload.manualPrice = mp !== '' ? Number(mp) : null;

    const spAmt = Number(document.getElementById('etfSparplanAmount').value) || 0;
    const spDay = Math.min(28, Math.max(1, parseInt(document.getElementById('etfSparplanDay').value, 10) || 1));
    if (spAmt > 0) {
      const existing = id ? state.positions.find(p => p.id === id) : null;
      const prevLastBooked = existing?.sparplan?.lastBookedYm;
      payload.sparplan = {
        amountEur: spAmt,
        dayOfMonth: spDay,
        lastBookedYm: prevLastBooked || getInitialLastBookedYm(spDay)
      };
    } else {
      payload.sparplan = null;
    }
  } else if (type === 'btc') {
    payload.amount = Number(document.getElementById('btcAmount').value) || 0;
    payload.unit = document.getElementById('btcUnit').value;
  } else if (type === 'cash') {
    payload.amount = Number(document.getElementById('cashAmount').value) || 0;
    const r = document.getElementById('cashRate').value;
    payload.rate = r !== '' ? Number(r) : null;
  } else if (type === 'debt') {
    payload.direction = document.getElementById('debtDirection').value === 'owed' ? 'owed' : 'lent';
    payload.amount = Math.abs(Number(document.getElementById('debtAmount').value) || 0);
    payload.note = document.getElementById('debtNote').value.trim();
  } else if (type === 'loan') {
    const principal = Math.abs(Number(document.getElementById('loanPrincipal').value) || 0);
    payload.principal = principal;
    const lr = document.getElementById('loanRate').value;
    payload.rate = lr !== '' ? Number(lr) : null;
    payload.startDate = document.getElementById('loanStartDate').value || todayIso().slice(0, 7);
    const ld = parseInt(document.getElementById('loanDurationMonths').value, 10);
    payload.durationMonths = ld > 0 ? ld : null;
    const lm = document.getElementById('loanMonthlyRate').value;
    payload.monthlyRate = lm !== '' ? Number(lm) : null;
    const lb = document.getElementById('loanBalloon').value;
    payload.balloon = lb !== '' ? Number(lb) : null;
    const loanDay = Math.min(28, Math.max(1, parseInt(document.getElementById('loanDayOfMonth').value, 10) || 1));
    payload.dayOfMonth = loanDay;
    payload.endDate = payload.durationMonths ? addMonthsYm(payload.startDate, payload.durationMonths - 1) : '';
    payload.amount = getLoanMetrics(payload).remaining;
    payload.note = document.getElementById('loanNote').value.trim();
  }

  if (id) {
    const idx = state.positions.findIndex(p => p.id === id);
    if (idx >= 0) {
      const prev = state.positions[idx];
      payload.initialValueEur = prev.initialValueEur;
      payload.addedAt = prev.addedAt;
      state.positions[idx] = payload;
    }
  } else {
    const curVal = getPositionValueEur(payload);
    if (curVal > 0) {
      payload.initialValueEur = Number(curVal.toFixed(2));
      payload.addedAt = todayIso();
    }
    state.positions.push(payload);
  }

  saveLocalState();
  document.getElementById('positionModal').classList.add('hidden');
  renderAll();
  showToast(id ? 'Position aktualisiert' : 'Position hinzugefügt');
}

// ============================================================
// Backup Export / Import
// ============================================================
function exportBackupJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `networth-backup-${todayIso()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importBackupJson(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (Array.isArray(data.positions)) {
        state.positions = data.positions;
        state.snapshots = Array.isArray(data.snapshots) ? data.snapshots : state.snapshots;
        saveLocalState();
        renderAll();
        showToast('Backup erfolgreich importiert');
      }
    } catch (e) {
      showToast('Ungültige JSON-Datei');
    }
  };
  reader.readAsText(file);
}

function importPokemonJson(file) {
  const reader = new FileReader();
  reader.onload = async () => {
    try {
      const data = JSON.parse(reader.result);
      const items = Array.isArray(data) ? data : (data.items || []);
      await enrichPokemonItemsWithCatalog(items);
      computePokemonSummary(items, data.deleted_ids || [], data.updated_at || new Date().toISOString(), 'import');
      renderAll();
      showToast(`Pokémon-Import: ${pokemonState.activeCount} aktive Positionen`);
    } catch (e) {
      showToast('Ungültige portfolio.json');
    }
  };
  reader.readAsText(file);
}

// ============================================================
// Automatic Sparplan Engine
// ============================================================
function formatYm(year, month1to12) {
  return `${year}-${String(month1to12).padStart(2, '0')}`;
}

function getInitialLastBookedYm(dayOfMonth) {
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth() + 1;
  if (now.getDate() < dayOfMonth) {
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return formatYm(y, m);
}

function nextYm(ym) {
  const [yStr, mStr] = ym.split('-');
  let y = Number(yStr);
  let m = Number(mStr) + 1;
  if (m > 12) {
    m = 1;
    y += 1;
  }
  return formatYm(y, m);
}

function processSparplans() {
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const curD = now.getDate();
  const maxEligibleYm = curD >= 1 ? formatYm(curY, curM) : null;
  if (!maxEligibleYm) return;

  let changed = false;
  const bookedMsgs = [];

  for (const pos of state.positions) {
    if (pos.type !== 'etf' || !pos.sparplan || !(pos.sparplan.amountEur > 0)) continue;
    const day = Math.min(28, Math.max(1, Number(pos.sparplan.dayOfMonth) || 1));
    const { price } = getEtfUnitPrice(pos);
    if (!(price > 0)) continue;

    let cursor = pos.sparplan.lastBookedYm || getInitialLastBookedYm(day);
    let safety = 0;

    while (safety < 24) {
      safety++;
      const candidate = nextYm(cursor);
      const [cy, cm] = candidate.split('-').map(Number);
      const isDue = cy < curY || (cy === curY && (cm < curM || (cm === curM && curD >= day)));
      if (!isDue) break;

      const addedShares = pos.sparplan.amountEur / price;
      pos.shares = Number(((Number(pos.shares) || 0) + addedShares).toFixed(4));
      if (pos.initialValueEur > 0) {
        pos.initialValueEur = Number((pos.initialValueEur + pos.sparplan.amountEur).toFixed(2));
      }
      pos.sparplan.lastBookedYm = candidate;
      cursor = candidate;
      changed = true;
      bookedMsgs.push(`${pos.name}: +${fmtNumber(addedShares, 4)} Ant.`);
    }
  }

  if (changed) {
    saveLocalState();
    showToast(`Sparplan gebucht (${bookedMsgs.join(', ')})`, 4800);
  }
}

function processLoans() {
  const now = new Date();
  const curY = now.getFullYear();
  const curM = now.getMonth() + 1;
  const curD = now.getDate();

  let changed = false;
  const bookedMsgs = [];

  for (const pos of state.positions) {
    if (pos.type !== 'loan' || pos.principal > 0 || !(pos.amount > 0) || !(pos.monthlyRate > 0)) continue;
    const day = Math.min(28, Math.max(1, Number(pos.dayOfMonth) || 1));
    const annualRate = Number(pos.rate) || 0;
    let cursor = pos.lastBookedYm || getInitialLastBookedYm(day);
    let safety = 0;

    while (safety < 24 && pos.amount > 0) {
      safety++;
      const candidate = nextYm(cursor);
      if (pos.endDate && candidate > pos.endDate) break;
      const [cy, cm] = candidate.split('-').map(Number);
      const isDue = cy < curY || (cy === curY && (cm < curM || (cm === curM && curD >= day)));
      if (!isDue) break;

      const interest = pos.amount * (annualRate / 100 / 12);
      const nextAmount = Math.max(0, Number((pos.amount + interest - pos.monthlyRate).toFixed(2)));
      pos.amount = nextAmount;
      pos.lastBookedYm = candidate;
      cursor = candidate;
      changed = true;
      bookedMsgs.push(`${pos.name}: Rest ${fmtEuro(nextAmount)}`);
    }
  }

  if (changed) {
    saveLocalState();
    showToast(`Kreditrate verbucht (${bookedMsgs.join(', ')})`, 4800);
  }
}

function ensureInitialBaselines() {
  let updated = false;
  for (const pos of state.positions) {
    if (pos.initialValueEur > 0) continue;
    const val = getPositionValueEur(pos);
    if (val > 0) {
      pos.initialValueEur = Number(val.toFixed(2));
      pos.addedAt = pos.addedAt || todayIso();
      updated = true;
    }
  }
  if (updated) saveLocalState();
}

// ============================================================
// Bootstrap & Event Wiring
// ============================================================
async function refreshAllData() {
  await Promise.all([
    fetchMarketRates(),
    syncNetWorthFromCloud(),
    fetchPokemonPortfolioReadOnly()
  ]);
  ensureInitialBaselines();
  processSparplans();
  processLoans();
  recordSnapshot(false);
  renderAll();
}

function wireEvents() {
  document.getElementById('btnAddPositionHero').addEventListener('click', () => openAddPosition());
  document.getElementById('btnAddPositionList').addEventListener('click', () => openAddPosition());
  document.getElementById('btnClosePositionModal').addEventListener('click', () => document.getElementById('positionModal').classList.add('hidden'));
  document.getElementById('btnCancelPosition').addEventListener('click', () => document.getElementById('positionModal').classList.add('hidden'));
  document.getElementById('posType').addEventListener('change', syncTypeFieldsVisibility);
  document.getElementById('etfIsin').addEventListener('input', handleIsinInput);
  ['loanPrincipal', 'loanRate', 'loanStartDate', 'loanDurationMonths', 'loanMonthlyRate', 'loanDayOfMonth'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateLoanPreview);
  });
  document.getElementById('scrapAlloy')?.addEventListener('change', (e) => {
    if (e.target.value !== 'custom') {
      document.getElementById('scrapPurity').value = e.target.value;
    }
    updateScrapPreview();
  });
  document.getElementById('scrapPurity')?.addEventListener('input', () => {
    const purStr = (Number(document.getElementById('scrapPurity').value) || 0).toFixed(3);
    const alloyEl = document.getElementById('scrapAlloy');
    const hasPreset = Array.from(alloyEl.options).some(o => o.value === purStr);
    alloyEl.value = hasPreset ? purStr : 'custom';
    updateScrapPreview();
  });
  ['scrapMetal', 'scrapAmount', 'scrapUnit', 'scrapDiscount'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', updateScrapPreview);
  });
  document.getElementById('positionForm').addEventListener('submit', handlePositionSubmit);

  document.getElementById('btnTogglePrivacy').addEventListener('click', togglePrivacyMode);

  document.getElementById('btnRefreshAll').addEventListener('click', async () => {
    showToast('Aktualisiere Kurse & Portfolio…');
    await refreshAllData();
    showToast('Aktualisiert');
  });

  document.getElementById('btnSaveSnapshot').addEventListener('click', () => recordSnapshot(true));

  // Tabs & KPI card click-to-filter
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderPositionsList();
    });
  });

  document.querySelectorAll('.kpi-card').forEach(card => {
    card.addEventListener('click', () => {
      const target = card.dataset.assetFilter;
      activeTab = target;
      if (collapsedGroups[target]) {
        collapsedGroups[target] = false;
        try {
          localStorage.setItem(STORAGE_COLLAPSED_KEY, JSON.stringify(collapsedGroups));
        } catch (e) {}
      }
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === target));
      renderPositionsList();
      document.getElementById('positionsContainer')?.closest('.panel')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      });
    });
  });

  document.querySelectorAll('.range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activeRange = btn.dataset.range;
      document.querySelectorAll('.range-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderHistoryChart();
    });
  });

  document.querySelectorAll('.perf-range-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      activePerfRange = btn.dataset.perfRange;
      document.querySelectorAll('.perf-range-btn').forEach(b => b.classList.toggle('active', b === btn));
      renderPositionsList();
    });
  });

  // Auth modal
  function setAuthMode(mode) {
    authMode = mode;
    document.getElementById('tabAuthLogin').classList.toggle('active', mode === 'login');
    document.getElementById('tabAuthSignup').classList.toggle('active', mode === 'signup');
    document.getElementById('btnAuthSubmit').textContent = mode === 'login' ? 'Anmelden' : 'Konto erstellen';
    document.getElementById('authModalDesc').textContent = mode === 'login'
      ? 'Melde dich an, um dein persönliches Portfolio zwischen PC & iPhone zu synchronisieren.'
      : 'Erstelle dir ein eigenes Konto, um dein persönliches Portfolio getrennt zu speichern.';
    document.getElementById('authErrorMsg').classList.add('hidden');
    document.getElementById('authSuccessMsg').classList.add('hidden');
  }

  document.getElementById('tabAuthLogin').addEventListener('click', () => setAuthMode('login'));
  document.getElementById('tabAuthSignup').addEventListener('click', () => setAuthMode('signup'));

  document.getElementById('btnAuthStatus').addEventListener('click', () => {
    setAuthMode('login');
    document.getElementById('authModal').classList.remove('hidden');
  });
  document.getElementById('btnCloseAuthModal').addEventListener('click', () => document.getElementById('authModal').classList.add('hidden'));

  document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const pw = document.getElementById('authPassword').value;
    const errEl = document.getElementById('authErrorMsg');
    const okEl = document.getElementById('authSuccessMsg');
    errEl.classList.add('hidden');
    okEl.classList.add('hidden');

    try {
      if (authMode === 'signup') {
        const res = await signUp(email, pw);
        if (res.confirmed) {
          state = { positions: [], snapshots: [], updatedAt: null };
          pokemonState = { items: [], totalValueEur: 0, activeCount: 0, totalQty: 0, singlesCount: 0, sealedCount: 0, updatedAt: null, source: 'none' };
          localStorage.removeItem(STORAGE_DATA_KEY);
          localStorage.removeItem(STORAGE_POKEMON_CACHE_KEY);
          updateAuthUi();
          document.getElementById('authModal').classList.add('hidden');
          showToast('Konto erstellt & angemeldet!');
          await refreshAllData();
        } else {
          okEl.textContent = 'Konto erstellt! Bitte bestätige kurz den Link in deiner E-Mail und melde dich danach an.';
          okEl.classList.remove('hidden');
          setAuthMode('login');
        }
      } else {
        const prevUid = getSession()?.user_id;
        const sess = await signIn(email, pw);
        if (prevUid && sess.user_id && prevUid !== sess.user_id) {
          state = { positions: [], snapshots: [], updatedAt: null };
          pokemonState = { items: [], totalValueEur: 0, activeCount: 0, totalQty: 0, singlesCount: 0, sealedCount: 0, updatedAt: null, source: 'none' };
          localStorage.removeItem(STORAGE_DATA_KEY);
          localStorage.removeItem(STORAGE_POKEMON_CACHE_KEY);
        }
        updateAuthUi();
        document.getElementById('authModal').classList.add('hidden');
        showToast('Angemeldet! Lade Cloud-Daten…');
        await refreshAllData();
      }
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    clearSession();
    state = { positions: [], snapshots: [], updatedAt: null };
    pokemonState = { items: [], totalValueEur: 0, activeCount: 0, totalQty: 0, singlesCount: 0, sealedCount: 0, updatedAt: null, source: 'none' };
    localStorage.removeItem(STORAGE_DATA_KEY);
    localStorage.removeItem(STORAGE_POKEMON_CACHE_KEY);
    updateAuthUi();
    renderAll();
    document.getElementById('authModal').classList.add('hidden');
    showToast('Abgemeldet');
  });

  // Settings modal
  document.getElementById('btnOpenSettings').addEventListener('click', () => {
    renderRatesDebug();
    document.getElementById('settingsModal').classList.remove('hidden');
  });
  document.getElementById('btnCloseSettingsModal').addEventListener('click', () => document.getElementById('settingsModal').classList.add('hidden'));
  document.getElementById('btnExportJson').addEventListener('click', exportBackupJson);
  document.getElementById('inputImportJson').addEventListener('change', (e) => {
    if (e.target.files?.[0]) importBackupJson(e.target.files[0]);
  });
  document.getElementById('inputImportPokemonJson').addEventListener('change', (e) => {
    if (e.target.files?.[0]) importPokemonJson(e.target.files[0]);
  });
}

async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  loadLocalState();
  applyPrivacyState();
  updateAuthUi();
  wireEvents();
  renderAll();
  await refreshAllData();
}

document.addEventListener('DOMContentLoaded', init);
