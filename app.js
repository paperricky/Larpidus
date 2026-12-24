'use strict';

/* ---------------------------------------------------------------------------
   Exodus-style desktop portfolio interface.
   Local-first: there are no wallet connections, keys or addresses. Public
   market prices arrive through the desktop bridge (or a direct CoinGecko
   fetch when the page runs in a browser tab).
   --------------------------------------------------------------------------- */

const STORAGE_KEY = 'exodus-ui-v1';
const LEGACY_STORAGE_KEY = 'exodus-larp-sim-v1';
const MARKET_CACHE_KEY = 'exodus-live-prices-v1';
const MARKET_REFRESH_MS = 60000;

/* CoinGecko ids used by the browser fallback (the desktop shell has its own map). */
const CRYPTO_MARKET_IDS = {
  btc: 'bitcoin', eth: 'ethereum', sol: 'solana', xrp: 'ripple',
  ada: 'cardano', link: 'chainlink', avax: 'avalanche-2', doge: 'dogecoin',
  zec: 'zcash', dot: 'polkadot', atom: 'cosmos', usdc: 'usd-coin',
  ltc: 'litecoin', bnb: 'binancecoin', trx: 'tron', uni: 'uniswap',
  arb: 'arbitrum', op: 'optimism', sui: 'sui', pol: 'polygon-ecosystem-token',
  aave: 'aave', shib: 'shiba-inu', pepe: 'pepe', near: 'near', usdt: 'tether'
};

const RANGE_META = {
  '1D': { days: 1, points: 48, vol: 0.007, changeKey: 'h24', label: '1D' },
  '1W': { days: 7, points: 56, vol: 0.014, changeKey: 'd7', label: '1W' },
  '1M': { days: 30, points: 62, vol: 0.024, changeKey: 'd30', label: '1M' },
  '3M': { days: 90, points: 74, vol: 0.036, changeKey: 'd90', label: '3M' },
  '6M': { days: 180, points: 86, vol: 0.048, changeKey: 'd180', label: '6M' },
  '1Y': { days: 365, points: 98, vol: 0.064, changeKey: 'y1', label: '1Y' }
};

const PORTFOLIO_RANGES = {
  NOW: { label: 'NOW', sub: 'Assets', changeKey: null },
  '1M': { label: '1M', sub: '1 Month Ago', changeKey: 'd30' },
  '6M': { label: '6M', sub: '6 Months Ago', changeKey: 'd180' },
  '1Y': { label: '1Y', sub: '1 Year Ago', changeKey: 'y1' },
  ALL: { label: 'ALL', sub: 'All Time', changeKey: 'y1', factor: 1.85 }
};

const NAV_ITEMS = [
  { tab: 'portfolio', label: 'Portfolio', iconSrc: 'assets/exodus26/nav/portfolio.svg' },
  { tab: 'wallet', label: 'Wallet', iconSrc: 'assets/exodus26/nav/wallet.svg' },
  { tab: 'swap', label: 'Swap', iconSrc: 'assets/exodus26/nav/exchange.svg' },
  { tab: 'buy', label: 'Buy', iconSrc: 'assets/exodus26/nav/fiat-onramp.svg' },
  { tab: 'rewards', label: 'Rewards', iconSrc: 'assets/exodus26/nav/earn-rewards.svg' }
];

/* Exodus 26 network hex icons (40x40 SVG) for the main crypto assets. */
const EX26_HEX_LOGOS = {
  btc: 'btc', eth: 'eth', sol: 'sol', xrp: 'xrp', ada: 'ada', link: 'link', avax: 'avax',
  doge: 'doge', zec: 'zec', dot: 'dot', atom: 'atom', usdc: 'usdc', ltc: 'ltc', bnb: 'bnb',
  trx: 'trx', uni: 'uni', arb: 'arb', op: 'op', sui: 'sui', pol: 'pol', aave: 'aave',
  shib: 'shib', usdt: 'usdt'
};
ASSET_LIBRARY.forEach((asset) => {
  const slug = EX26_HEX_LOGOS[asset.id];
  if (!slug) return;
  asset.icon = `assets/exodus26/coins/${slug}.svg`;
  asset.hexLogo = true;
});

/* Small Ethereum network badge shown on Ethereum and Polygon icons in Exodus 26. */
const CHAIN_BADGED_ASSETS = new Set(['eth', 'pol']);
const ETH_DIAMOND_BADGE = `<span class="chain-badge" aria-hidden="true"><svg viewBox="0 0 12 18" width="9" height="14"><path fill="#f4f5f6" d="M6 0 0 9l6 3.5L12 9 6 0Z"></path><path fill="#b9bcc2" d="M6 13.2 0 10.4 6 18l6-7.6-6 2.8Z"></path></svg></span>`;

function assetChainBadge(asset) {
  return asset && CHAIN_BADGED_ASSETS.has(asset.id) ? ETH_DIAMOND_BADGE : '';
}

const EX26_ICONS = {
  history: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.3 12a7.8 7.8 0 1 0 2.3-5.5"></path><path d="M4 4.5v3.9h3.9"></path><path d="M12 7.7V12l3 1.8"></path></svg>`,
  support: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.3"></circle><circle cx="12" cy="12" r="3.5"></circle><path d="M6.2 6.2 8.6 8.6M17.8 6.2l-2.4 2.4M6.2 17.8l2.4-2.4M17.8 17.8l-2.4-2.4"></path></svg>`,
  settings: `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.1"></circle><path d="M19.3 13.2a7.6 7.6 0 0 0 0-2.4l2-1.4-2-3.4-2.3 1a7.7 7.7 0 0 0-2.1-1.2L14.5 3h-4l-.4 2.4a7.7 7.7 0 0 0-2.1 1.2l-2.3-1-2 3.4 2 1.4a7.6 7.6 0 0 0 0 2.4l-2 1.4 2 3.4 2.3-1a7.7 7.7 0 0 0 2.1 1.2l.4 2.4h4l.4-2.4a7.7 7.7 0 0 0 2.1-1.2l2.3 1 2-3.4-2-1.4Z"></path></svg>`,
  filter: `<img src="assets/exodus26/icons/filter.svg" alt="">`,
  search: `<img src="assets/exodus26/icons/search.svg" alt="">`,
  arrow: `<img src="assets/exodus26/icons/arrow-disclosure.svg" alt="">`
};

const UI = {
  navPortfolio: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="9" fill="none" stroke="#292c34" stroke-width="3.4"/>
    <g transform="rotate(-90 16 16)">
      <circle cx="16" cy="16" r="9" fill="none" stroke="#FFB33E" stroke-width="3.4" stroke-dasharray="11 45.55" stroke-linecap="butt"/>
      <circle cx="16" cy="16" r="9" fill="none" stroke="#3AC8F5" stroke-width="3.4" stroke-dasharray="11 45.55" stroke-dashoffset="-14.14" stroke-linecap="butt"/>
      <circle cx="16" cy="16" r="9" fill="none" stroke="#8B5CF6" stroke-width="3.4" stroke-dasharray="11 45.55" stroke-dashoffset="-28.28" stroke-linecap="butt"/>
      <circle cx="16" cy="16" r="9" fill="none" stroke="#33D98B" stroke-width="3.4" stroke-dasharray="11 45.55" stroke-dashoffset="-42.42" stroke-linecap="butt"/>
    </g>
  </svg>`,
  navWallet: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <defs><linearGradient id="walletGrad" x1="4" y1="8" x2="28" y2="25" gradientUnits="userSpaceOnUse"><stop stop-color="#A855F7"/><stop offset="1" stop-color="#4F46E5"/></linearGradient></defs>
    <rect x="5" y="8" width="22" height="17" rx="4.2" fill="url(#walletGrad)"/>
    <path d="M7 9.2c3.6-2 14-2.4 17.4-.2" stroke="#C4B5FD" stroke-width="1.2" stroke-linecap="round" opacity=".55"/>
    <rect x="19.5" y="13" width="8.5" height="7" rx="2.2" fill="#FBBF24"/>
    <circle cx="23.3" cy="16.5" r="1" fill="#1E1B4B"/>
  </svg>`,
  navSwap: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M7.5 11.5h16" stroke="#F8B23C" stroke-width="2.5" stroke-linecap="round"/>
    <path d="m20.2 7.8 3.8 3.7-3.8 3.8" fill="none" stroke="#F8B23C" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M24.5 21H8.5" stroke="#4C8DFF" stroke-width="2.5" stroke-linecap="round"/>
    <path d="m11.8 24.7-3.8-3.7 3.8-3.8" fill="none" stroke="#4C8DFF" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  navBuy: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <defs><linearGradient id="buyGrad" x1="5" y1="4" x2="27" y2="28" gradientUnits="userSpaceOnUse"><stop stop-color="#7C9CFF"/><stop offset=".5" stop-color="#6C63FF"/><stop offset="1" stop-color="#B44BFF"/></linearGradient></defs>
    <path d="M16 3.6 27 9.8v12.4L16 28.4 5 22.2V9.8Z" fill="url(#buyGrad)"/>
    <path d="M16 7.1 23.7 11.4v9.2L16 24.9l-7.7-4.3v-9.2Z" fill="#171920"/>
    <path d="M16 11.1v9.8M11.1 16h9.8" stroke="#F4F5F7" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`,
  navRewards: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <defs><linearGradient id="rewardGrad" x1="5" y1="24" x2="27" y2="8" gradientUnits="userSpaceOnUse"><stop stop-color="#2DD4BF"/><stop offset=".5" stop-color="#60A5FA"/><stop offset="1" stop-color="#F0ABFC"/></linearGradient></defs>
    <path d="M5 23.2 11.7 17l4.5 3.3L26.7 9.8" fill="none" stroke="url(#rewardGrad)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M21.3 9.2h5.8v5.7" fill="none" stroke="#F0ABFC" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M5 27h22" stroke="#3B3E48" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  navMarkets: `<svg viewBox="0 0 32 32" aria-hidden="true">
    <defs><linearGradient id="marketGrad" x1="6" y1="26" x2="26" y2="6" gradientUnits="userSpaceOnUse"><stop stop-color="#34D399"/><stop offset=".5" stop-color="#38BDF8"/><stop offset="1" stop-color="#A78BFA"/></linearGradient></defs>
    <rect x="4.5" y="4.5" width="23" height="23" rx="6.4" fill="rgba(56,189,248,.1)" stroke="rgba(125,211,252,.3)" stroke-width="1.2"/>
    <path d="M9 21.4 13.6 16.6l3.5 2.7 5.6-7.5" fill="none" stroke="url(#marketGrad)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M18.4 11.6h4.5V16" fill="none" stroke="#A78BFA" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M9.2 24.2h11.6" stroke="#3B3E48" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  bell: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15.2 8.2a5.2 5.2 0 0 0-10.4 0c0 4.8-2 5.8-2 5.8h14.4s-2-1-2-5.8Z"/><path d="M8.3 16.6a1.9 1.9 0 0 0 3.4 0"/></svg>`,
  star: `<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 2.2l2.25 4.56 5.03.73-3.64 3.55.86 5.01L10 13.69l-4.5 2.36.86-5.01L2.72 7.49l5.03-.73L10 2.2Z"/></svg>`,
  starOutline: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M10 2.7l2.12 4.3 4.74.69-3.43 3.34.81 4.72L10 13.52l-4.24 2.23.81-4.72L3.14 7.69l4.74-.69L10 2.7Z"/></svg>`,
  pencil: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.8 3.5l3.7 3.7M4 16l.9-4.2L13.6 3a1.6 1.6 0 0 1 2.3 0l1.1 1.1a1.6 1.6 0 0 1 0 2.3l-8.7 8.7L4 16Z"/></svg>`,
  check: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m4 10.5 3.5 3.5L16 5.5"/></svg>`,
  close: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>`,
  chevron: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 8 4.5 4.5L14.5 8"/></svg>`,
  chevronUp: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 12 4.5-4.5 4.5 4.5"/></svg>`,
  sort: `<svg class="sort-icon" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4.4 6 1.4l3 3M3 7.6l3 3 3-3"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.2 4.2"/></svg>`,
  filter: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg>`,
  info: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7.2"/><path d="M10 9v4.5M10 6.3v.2"/></svg>`,
  send: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 14.5 14.5 5.5M7.5 5.5h7v7"/></svg>`,
  receive: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 5.5 14.5M12.5 14.5h-7v-7"/></svg>`,
  swap: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7h12M12.5 4l3 3-3 3M16.5 13h-12M7.5 16l-3-3 3-3"/></svg>`,
  swapVertical: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5v13M3.5 13.5l3 3 3-3M13.5 16.5v-13M10.5 6.5l3-3 3 3"/></svg>`,
  plus: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M10 4v12M4 10h12"/></svg>`,
  dots: `<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><circle cx="4.5" cy="10" r="1.35"/><circle cx="10" cy="10" r="1.35"/><circle cx="15.5" cy="10" r="1.35"/></svg>`,
  card: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2.5" y="5" width="15" height="10" rx="2"/><path d="M2.5 8.2h15"/></svg>`,
  reset: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.3 7.2A6.5 6.5 0 1 1 3.5 11"/><path d="M3.4 3.4v4.4h4.4"/></svg>`,
  sparkles: `<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M8 2.2l1.1 3.3L12.4 6.6l-3.3 1.1L8 11l-1.1-3.3-3.3-1.1 3.3-1.1L8 2.2Zm6.1 8.1.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/></svg>`,
  walletSmall: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2.8" y="5" width="14.4" height="10.4" rx="2.2"/><path d="M13 9.2h4.2v3H13a1.5 1.5 0 0 1 0-3Z"/></svg>`,
  reward: `<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 2.4l1.9 3.85 4.25.62-3.08 3 .73 4.23L10 12.1l-3.8 2 .73-4.23-3.08-3 4.25-.62L10 2.4Z"/></svg>`
};

let state = loadState();
let editorDraft = null;
let chartCtx = null;
/* Top-bar balance style. Always starts as fiat money on load; click toggles to BTC. */
let headerDisplayMode = 'fiat';
let paletteItems = [];
let paletteIndex = 0;
let toastTimer = null;
const liveMarket = new Map();
let liveMarketTimer = null;
let liveMarketStarted = false;
let nextLiveTickAt = 0;
let liveGaussianSpare = null;
let chartHovering = false;
const indexLive = new Map();
let alertsPopoverAnchor = null;
let rewardsMenuOpen = false;
let buyCurrencyMenuOpen = false;
const marketLive = {
  status: 'idle',
  fetchedAt: 0,
  lastAttemptAt: 0,
  failCount: 0,
  inFlight: null,
  timer: null,
  hasStocks: false,
  cryptoCount: 0,
  partial: false,
  offlineNotified: false,
  source: ''
};

/* --------------------------------------------------------------------------
   State
   -------------------------------------------------------------------------- */

function buildSeedActivity() {
  const now = Date.now();
  return SEED_ACTIVITY.map((item) => ({
    ...item,
    id: item.key,
    at: new Date(now - item.hoursAgo * 3600000).toISOString()
  }));
}

function defaultHoldings() {
  return DEFAULT_HOLDINGS.map((holding) => {
    const asset = ASSET_MAP[holding.id];
    return {
      id: holding.id,
      qty: holding.qty,
      price: asset.price,
      change: asset.chg.h24
    };
  });
}

function defaultState() {
  return {
    version: 1,
    tab: 'wallet',
    currency: 'USD',
    hidden: false,
    clean: false,
    theme: 'obsidian',
    holdings: defaultHoldings(),
    favorites: ['btc', 'eth', 'sol'],
    sort: { key: 'value', dir: 'desc' },
    withBalance: true,
    favoritesOnly: false,
    subtab: 'overview',
    portfolioRange: 'NOW',
    walletAsset: 'btc',
    walletFavoritesOnly: false,
    chartRange: '1Y',
    chartCollapsed: true,
    swapFrom: 'btc',
    swapTo: 'eth',
    swapAmount: '',
    swapSegment: null,
    buyAsset: 'btc',
    buyAmount: '100.00',
    rewardsView: 'grid',
    rewardsSort: 'estimate',
    displayBtc: false,
    marketFilter: 'all',
    marketSort: { key: 'marketCap', dir: 'desc' },
    alerts: [],
    picker: null,
    activity: buildSeedActivity(),
    activityFilter: 'all',
    createdAt: '2024-04-12T09:00:00.000Z'
  };
}

function loadState() {
  let saved = null;
  try {
    // The desktop window saves to its own profile through a small bridge.
    // A normal browser tab falls back to localStorage.
    const hasBridge = window.desktopApp && typeof window.desktopApp.loadStateSync === 'function';
    let raw = hasBridge ? window.desktopApp.loadStateSync() : localStorage.getItem(STORAGE_KEY);
    if (!raw && !hasBridge) raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (error) {
    saved = null;
  }

  const base = defaultState();
  if (!saved || typeof saved !== 'object' || saved.version !== 1) return base;

  const next = { ...base, ...saved };
  // Like Exodus 26, the price chart starts closed on every load.
  next.chartCollapsed = true;

  if (Array.isArray(saved.holdings)) {
    const seen = new Set();
    next.holdings = saved.holdings
      .filter((holding) => holding && ASSET_MAP[holding.id] && !seen.has(holding.id) && seen.add(holding.id))
      .map((holding) => {
        const asset = ASSET_MAP[holding.id];
        const qty = Number(holding.qty);
        const price = Number(holding.price);
        const change = Number(holding.change);
        return {
          id: holding.id,
          qty: Number.isFinite(qty) && qty > 0 ? qty : 0,
          price: Number.isFinite(price) && price > 0 ? price : asset.price,
          change: Number.isFinite(change) ? change : asset.chg.h24
        };
      });
  } else {
    next.holdings = base.holdings;
  }

  if (!Array.isArray(saved.favorites)) next.favorites = base.favorites;
  else next.favorites = saved.favorites.filter((id) => ASSET_MAP[id]);

  if (!Array.isArray(saved.activity)) next.activity = base.activity;
  else {
    next.activity = saved.activity.filter((tx) => tx && ASSET_MAP[tx.asset] && typeof tx.type === 'string');
  }

  if (!FIAT[next.currency]) next.currency = 'USD';
  if (!THEMES.some((theme) => theme.id === next.theme)) next.theme = 'obsidian';
  if (!['portfolio', 'wallet', 'swap', 'buy', 'rewards', 'markets'].includes(next.tab)) next.tab = 'wallet';
  if (!['overview', 'price', 'portfolio'].includes(next.subtab)) next.subtab = 'overview';
  if (!['all', 'stocks', 'crypto', 'etf', 'favorites'].includes(next.marketFilter)) next.marketFilter = 'all';
  const marketSort = saved.marketSort && typeof saved.marketSort === 'object' ? saved.marketSort : {};
  next.marketSort = {
    key: ['name', 'price', 'change', 'volume', 'd30', 'marketCap'].includes(marketSort.key) ? marketSort.key : 'marketCap',
    dir: marketSort.dir === 'asc' ? 'asc' : 'desc'
  };
  next.alerts = Array.isArray(saved.alerts) ? saved.alerts.filter((alert) =>
    alert && typeof alert.id === 'string' && ASSET_MAP[alert.asset] &&
    (alert.direction === 'above' || alert.direction === 'below') &&
    Number.isFinite(Number(alert.target)) && Number(alert.target) > 0
  ).map((alert) => ({ id: alert.id, asset: alert.asset, direction: alert.direction, target: Number(alert.target), createdAt: alert.createdAt || new Date().toISOString() })) : [];
  if (!PORTFOLIO_RANGES[next.portfolioRange]) next.portfolioRange = 'NOW';
  if (!RANGE_META[next.chartRange]) next.chartRange = '1Y';
  if (!ASSET_MAP[next.walletAsset]) next.walletAsset = 'btc';
  if (!ASSET_MAP[next.swapFrom]) next.swapFrom = 'eth';
  if (!ASSET_MAP[next.swapTo]) next.swapTo = 'sol';
  if (!ASSET_MAP[next.buyAsset]) next.buyAsset = 'btc';
  if (next.swapFrom === next.swapTo) next.swapTo = next.swapFrom === 'eth' ? 'sol' : 'eth';
  if (!['all', 'received', 'sent', 'swaps', 'buy', 'rewards'].includes(next.activityFilter)) next.activityFilter = 'all';
  next.sort = { key: 'value', dir: 'desc', ...(saved.sort || {}) };

  return next;
}

function saveState() {
  let raw = null;
  try {
    raw = JSON.stringify(state);
  } catch (error) {
    return;
  }
  if (window.desktopApp && typeof window.desktopApp.saveStateSync === 'function') {
    try {
      window.desktopApp.saveStateSync(raw);
    } catch (error) {
      /* Fall through to localStorage if the desktop bridge is busy. */
    }
  }
  try {
    localStorage.setItem(STORAGE_KEY, raw);
  } catch (error) {
    /* Private mode and file:// can refuse storage. The demo still works. */
  }
}

/* --------------------------------------------------------------------------
   Formatting and data helpers
   -------------------------------------------------------------------------- */

function convertFiat(value) {
  return Number(value) * FIAT[state.currency].rate;
}

function fmtMoney(value, options = {}) {
  const force = options.force === true;
  if (state.hidden && !force) return '••••••';
  const amount = Number(value);
  const safe = Number.isFinite(amount) ? amount : 0;
  const converted = convertFiat(safe);
  const abs = Math.abs(converted);
  let decimals = options.decimals;
  if (decimals == null) decimals = abs > 0 && abs < 0.01 ? 4 : 2;
  const number = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals
  });
  const sign = converted < 0 ? '-' : options.sign && converted > 0 ? '+' : '';
  return `${sign}${FIAT[state.currency].symbol}${number}`;
}

/* Top-bar balance: fiat money by default, total portfolio in BTC after a click. */
function fmtBtcTotal(value) {
  const btc = Number(value);
  if (!Number.isFinite(btc) || btc <= 0) return '0.00BTC';
  const digits = btc >= 1 ? 4 : 8;
  const rounded = Number(btc.toFixed(digits));
  if (rounded <= 0) return '0.00BTC';
  return `${rounded.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits })}BTC`;
}

function headerBalanceText(total) {
  if (state.hidden) return '••••••';
  if (headerDisplayMode === 'btc') {
    const btcPrice = priceFor('btc') || (ASSET_MAP.btc ? ASSET_MAP.btc.price : 0) || 1;
    return fmtBtcTotal(total / btcPrice);
  }
  return fmtMoney(total);
}

function headerBalanceLabel() {
  if (state.hidden) return 'Balances hidden. Press H to show them.';
  return headerDisplayMode === 'fiat'
    ? 'Click to show your balance in BTC'
    : `Click to show your balance in ${state.currency}`;
}

function updateHeaderBalanceDisplay(total = totalValue()) {
  const balance = document.getElementById('headerBalance');
  if (balance) {
    const text = headerBalanceText(total);
    const symbol = FIAT[state.currency].symbol;
    if (headerDisplayMode === 'fiat' && !state.hidden && text.startsWith(symbol)) {
      // Like Exodus 26, the money sign is a bit smaller and darker than the digits.
      balance.innerHTML = `<span class="money-symbol">${symbol}</span>${text.slice(symbol.length)}`;
    } else {
      balance.textContent = text;
    }
  }
  const button = document.getElementById('headerBalanceBtn');
  if (button) {
    button.title = headerBalanceLabel();
    button.setAttribute('aria-label', headerBalanceLabel());
    button.dataset.mode = headerDisplayMode;
  }
}

function toggleHeaderCurrency() {
  // Hidden balances stay hidden and keep the current money/BTC mode.
  if (state.hidden) return;
  headerDisplayMode = headerDisplayMode === 'fiat' ? 'btc' : 'fiat';
  updateHeaderBalanceDisplay();
}

function walletFiatMarkup(value) {
  if (state.hidden) return '••••••';
  const fiatTotal = fmtMoney(value);
  const fiatSymbol = FIAT[state.currency].symbol;
  return fiatTotal.startsWith(fiatSymbol)
    ? `<span class="wf-symbol">${fiatSymbol}</span>${fiatTotal.slice(fiatSymbol.length)}`
    : fiatTotal;
}

function fmtPrice(value, options = {}) {
  const force = options.force === true;
  if (state.hidden && !force) return '••••';
  const converted = convertFiat(Number(value) || 0);
  const abs = Math.abs(converted);
  let decimals;
  if (abs >= 1) decimals = 2;
  else if (abs >= 0.01) decimals = 5;
  else if (abs >= 0.0001) decimals = 7;
  else decimals = 9;
  const number = abs.toLocaleString('en-US', {
    minimumFractionDigits: abs >= 1 ? 2 : 2,
    maximumFractionDigits: decimals
  });
  return `${converted < 0 ? '-' : ''}${FIAT[state.currency].symbol}${number}`;
}

function fmtQty(value, asset) {
  if (state.hidden) return '••••';
  const qty = Number(value);
  if (!Number.isFinite(qty)) return '0';
  if (asset && asset.stable) {
    return qty.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  if (Math.abs(qty) >= 1000) {
    return qty.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  if (Math.abs(qty) >= 1) {
    return qty.toLocaleString('en-US', { maximumFractionDigits: 5 });
  }
  if (Math.abs(qty) >= 0.0001) {
    return qty.toLocaleString('en-US', { maximumFractionDigits: 6 });
  }
  return qty.toLocaleString('en-US', { maximumFractionDigits: 9 });
}

function inputQty(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return '0';
  const floored = Math.floor(number * 1e8) / 1e8;
  if (floored <= 0) return '0';
  return floored
    .toFixed(8)
    .replace(/0+$/, '')
    .replace(/\.$/, '');
}

function fmtChange(value, options = {}) {
  if (state.hidden) return '••••';
  const number = Number(value) || 0;
  const plus = options.sign === false ? '' : number > 0 ? '+' : '';
  return `${plus}${number.toFixed(2)}%`;
}

function fmtPercent(value) {
  const number = Number(value) || 0;
  if (number > 0 && number < 0.1) return '<0.1%';
  return `${number.toFixed(1)}%`;
}

function fmtCompactMoney(value) {
  if (state.hidden) return '••••';
  const converted = convertFiat(Number(value) || 0);
  const abs = Math.abs(converted);
  const symbol = FIAT[state.currency].symbol;
  const sign = converted < 0 ? '-' : '';
  if (abs >= 1e12) return `${sign}${symbol}${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}${symbol}${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}${symbol}${(abs / 1e6).toFixed(2)}M`;
  return fmtMoney(value, { force: true });
}

function currencyCode() {
  return FIAT[state.currency].code;
}

function isStockAsset(asset) {
  return !!asset && (asset.assetClass === 'stock' || asset.assetClass === 'etf');
}

function assetClassLabel(asset) {
  if (!asset) return '';
  if (asset.assetClass === 'etf') return 'ETF';
  if (asset.assetClass === 'stock') return 'Stock';
  return 'Crypto';
}

function changeClass(value) {
  if (Number(value) > 0) return 'pos';
  if (Number(value) < 0) return 'neg';
  return '';
}

function hexA(hex, alpha) {
  const clean = String(hex || '#ffffff').replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function holdingFor(id) {
  return state.holdings.find((holding) => holding.id === id) || null;
}

/* Prices start from local fallback values and are replaced by public market
   quotes when they load. The current anchor (holding.price for held assets,
   asset.price otherwise) is what the calm live timer moves around. */
function basePriceFor(id) {
  const asset = ASSET_MAP[id];
  if (!asset) return 0;
  const holding = holdingFor(id);
  return holding && Number(holding.price) > 0 ? Number(holding.price) : asset.price;
}

function baseChangeFor(id) {
  const asset = ASSET_MAP[id];
  if (!asset) return 0;
  const holding = holdingFor(id);
  if (holding && Number.isFinite(Number(holding.change))) return Number(holding.change);
  return Number(asset.chg && asset.chg.h24) || 0;
}

function liveEntry(id) {
  const asset = ASSET_MAP[id];
  if (!asset) return null;
  const anchorPrice = basePriceFor(id);
  const anchorChange = baseChangeFor(id);
  const safeChange = Math.max(-90, Math.min(4000, anchorChange));
  let entry = liveMarket.get(id);
  if (!entry || entry.anchorPrice !== anchorPrice || entry.anchorChange !== anchorChange) {
    const session = marketSession();
    entry = {
      anchorPrice,
      anchorChange,
      price: anchorPrice,
      change: anchorChange,
      dayOpen: anchorPrice / (1 + safeChange / 100),
      dir: 0,
      volume: initialVolumeFor(asset, session.dateKey, session),
      volumeDateKey: session.dateKey
    };
    liveMarket.set(id, entry);
  }
  return entry;
}

function priceFor(id) {
  const entry = liveEntry(id);
  return entry ? entry.price : 0;
}

function changeFor(id, range) {
  const meta = ASSET_MAP[id];
  if (!meta) return 0;
  if (range === '1D') return liveEntry(id) ? liveEntry(id).change : 0;
  const key = RANGE_META[range] ? RANGE_META[range].changeKey : 'h24';
  return Number(meta.chg[key]) || 0;
}

/* --------------------------------------------------------------------------
   Market session, day range and volume
   The session clock uses New York time. Day ranges and volumes use quote
   data when it is available, with local fallback values otherwise.
   -------------------------------------------------------------------------- */

let sessionMemo = { at: 0, value: null };
const holidayCache = new Map();
const earlyCloseCache = new Map();

function nyTimeParts(date) {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23'
    });
    const parts = {};
    formatter.formatToParts(date).forEach((part) => { parts[part.type] = part.value; });
    const weekdays = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const hour = Number(parts.hour);
    return {
      weekday: weekdays[parts.weekday] != null ? weekdays[parts.weekday] : date.getDay(),
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      hour: hour === 24 ? 0 : hour,
      minute: Number(parts.minute)
    };
  } catch (error) {
    return { weekday: date.getDay(), year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), hour: date.getHours(), minute: date.getMinutes() };
  }
}

function observedDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  const weekday = date.getUTCDay();
  if (weekday === 6) date.setUTCDate(date.getUTCDate() - 1);
  else if (weekday === 0) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}

function nthWeekdayDate(year, month, weekday, nth) {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const offset = (weekday - first.getUTCDay() + 7) % 7;
  return 1 + offset + (nth - 1) * 7;
}

function lastWeekdayDate(year, month, weekday) {
  const last = new Date(Date.UTC(year, month, 0));
  const offset = (last.getUTCDay() - weekday + 7) % 7;
  return last.getUTCDate() - offset;
}

function easterSunday(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return { month, day };
}

function holidayKey(date) {
  return `${date.getUTCFullYear()}-${date.getUTCMonth() + 1}-${date.getUTCDate()}`;
}

function marketHolidaySet(year) {
  if (holidayCache.has(year)) return holidayCache.get(year);
  const set = new Set();
  const add = (date) => set.add(holidayKey(date));
  add(observedDate(year, 1, 1));
  add(new Date(Date.UTC(year, 0, nthWeekdayDate(year, 1, 1, 3))));
  add(new Date(Date.UTC(year, 1, nthWeekdayDate(year, 2, 1, 3))));
  const easter = easterSunday(year);
  add(new Date(Date.UTC(year, easter.month - 1, easter.day - 2)));
  add(new Date(Date.UTC(year, 4, lastWeekdayDate(year, 5, 1))));
  add(observedDate(year, 6, 19));
  add(observedDate(year, 7, 4));
  add(new Date(Date.UTC(year, 8, nthWeekdayDate(year, 9, 1, 1))));
  add(new Date(Date.UTC(year, 10, nthWeekdayDate(year, 11, 4, 4))));
  add(observedDate(year, 12, 25));
  const nextNewYear = observedDate(year + 1, 1, 1);
  if (nextNewYear.getUTCFullYear() === year) add(nextNewYear);
  holidayCache.set(year, set);
  return set;
}

function earlyCloseSet(year) {
  if (earlyCloseCache.has(year)) return earlyCloseCache.get(year);
  const set = new Set();
  const holidays = marketHolidaySet(year);
  const add = (date) => {
    const weekday = date.getUTCDay();
    const key = holidayKey(date);
    if (weekday !== 0 && weekday !== 6 && !holidays.has(key)) set.add(key);
  };
  add(new Date(Date.UTC(year, 10, nthWeekdayDate(year, 11, 4, 4) + 1)));
  add(new Date(Date.UTC(year, 11, 24)));
  const july4 = new Date(Date.UTC(year, 6, 4));
  if (july4.getUTCDay() !== 0) add(new Date(Date.UTC(year, 6, 3)));
  earlyCloseCache.set(year, set);
  return set;
}

function marketSession(date) {
  const explicit = date instanceof Date;
  const nowMs = Date.now();
  if (!explicit && sessionMemo.value && nowMs - sessionMemo.at < 1000) return sessionMemo.value;
  const when = explicit ? date : new Date();
  const parts = nyTimeParts(when);
  const minutes = parts.hour * 60 + parts.minute;
  const dateKey = `${parts.year}-${parts.month}-${parts.day}`;
  const holidays = marketHolidaySet(parts.year);
  const holiday = holidays.has(dateKey);
  const weekend = parts.weekday === 0 || parts.weekday === 6;
  const early = !weekend && !holiday && earlyCloseSet(parts.year).has(dateKey);
  const closeMinutes = early ? 780 : 960;
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  let stateKey = 'closed';
  let label = 'US market closed';
  let detail = '';
  let isOpen = false;
  let isExtended = false;

  if (!weekend && !holiday) {
    if (minutes >= 240 && minutes < 570) {
      stateKey = 'pre';
      label = 'Pre-market';
      detail = 'Regular open at 9:30 AM ET';
      isExtended = true;
    } else if (minutes >= 570 && minutes < closeMinutes) {
      stateKey = 'open';
      label = 'US market open';
      detail = early ? 'Closes early at 1:00 PM ET' : 'Closes at 4:00 PM ET';
      isOpen = true;
    } else if (minutes >= closeMinutes && minutes < 1200) {
      stateKey = 'after';
      label = 'After-hours';
      detail = 'After-hours ends at 8:00 PM ET';
      isExtended = true;
    }
  }

  if (stateKey === 'closed') {
    if (!weekend && !holiday && minutes < 240) {
      detail = 'Pre-market opens at 4:00 AM ET';
    } else {
      const cursor = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
      let nextText = 'Opens at 9:30 AM ET';
      for (let offset = 1; offset <= 9; offset += 1) {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        const weekday = cursor.getUTCDay();
        if (weekday === 0 || weekday === 6) continue;
        if (marketHolidaySet(cursor.getUTCFullYear()).has(holidayKey(cursor))) continue;
        nextText = `Opens ${offset === 1 ? 'tomorrow' : dayNames[weekday]} at 9:30 AM ET`;
        break;
      }
      detail = holiday ? `Holiday · ${nextText}` : nextText;
    }
  }

  let etTime = '';
  try {
    etTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).format(when);
  } catch (error) {
    etTime = '';
  }
  const result = {
    stateKey,
    label,
    detail,
    isOpen,
    isExtended,
    clockText: etTime ? `New York · ${etTime} ET` : 'New York',
    dateKey,
    weekday: parts.weekday,
    minutes,
    holiday,
    early
  };
  if (!explicit) sessionMemo = { at: nowMs, value: result };
  return result;
}

function updateMarketSessionNodes() {
  const session = marketSession();
  document.querySelectorAll('[data-session-pill]').forEach((node) => {
    node.classList.remove('is-open', 'is-pre', 'is-after', 'is-closed');
    node.classList.add(`is-${session.stateKey}`);
  });
  document.querySelectorAll('[data-session-label]').forEach((node) => { node.textContent = session.label; });
  document.querySelectorAll('[data-session-detail]').forEach((node) => { node.textContent = session.detail; });
  document.querySelectorAll('[data-session-clock]').forEach((node) => { node.textContent = session.clockText; });
}

function initialVolumeFor(asset, dateKey, session = marketSession()) {
  if (!asset || !asset.volume) return 0;
  if (asset.realVolume) return asset.volume;
  const random = mulberry32(hashString(`${asset.id}-volume-${dateKey}-exodus`));
  const factor = 0.78 + random() * 0.52;
  if (!isStockAsset(asset)) return asset.volume * factor;
  let progress = 1;
  if (session.stateKey === 'open') {
    const total = session.early ? 210 : 390;
    progress = Math.max(0.04, Math.min(1, (session.minutes - 570) / total));
  } else if (session.stateKey === 'pre') {
    progress = 0.015;
  }
  return asset.volume * factor * progress;
}

function volumeFor(row) {
  const entry = liveEntry(row.id);
  if (!entry) return 0;
  if (entry.volume == null) {
    const session = marketSession();
    entry.volume = initialVolumeFor(ASSET_MAP[row.id], session.dateKey, session);
    entry.volumeDateKey = session.dateKey;
  }
  return entry.volume;
}

function volumeUsdFor(row) {
  const asset = ASSET_MAP[row.id];
  const volume = volumeFor(row);
  if (!asset) return 0;
  return isStockAsset(asset) ? volume * row.price : volume;
}

function formatVolume(row) {
  if (state.hidden) return '••••';
  const asset = ASSET_MAP[row.id];
  const volume = volumeFor(row);
  if (!asset || !(volume > 0)) return '—';
  if (isStockAsset(asset)) {
    if (volume >= 1e9) return `${(volume / 1e9).toFixed(2)}B`;
    if (volume >= 1e6) return `${(volume / 1e6).toFixed(2)}M`;
    if (volume >= 1e3) return `${(volume / 1e3).toFixed(1)}K`;
    return Math.round(volume).toLocaleString('en-US');
  }
  return fmtCompactMoney(volume);
}

function dayRangeFor(row) {
  const entry = liveEntry(row.id);
  const asset = ASSET_MAP[row.id];
  const price = entry ? entry.price : row.price;
  if (!entry || !asset) return { prev: price, low: price * 0.995, high: price * 1.005, price };
  const session = marketSession();
  const random = mulberry32(hashString(`${row.id}-range-${session.dateKey}-exodus`));
  const wickLow = random();
  const wickHigh = random();
  const prev = entry.dayOpen;
  const realHigh = Number(asset.realHigh24h);
  const realLow = Number(asset.realLow24h);
  if (realHigh > 0 && realLow > 0 && realHigh >= realLow) {
    const low = Math.min(realLow, price);
    const high = Math.max(realHigh, price);
    if (high > low) return { prev, low, high, price };
  }
  if (asset.stable) {
    return { prev, low: Math.min(prev, price) * 0.9996, high: Math.max(prev, price) * 1.0004, price };
  }
  const beta = Number(asset.beta) || 1;
  const base = (0.32 + beta * 0.62) / 100;
  const low = Math.min(prev, price) * (1 - base * (0.35 + wickLow * 0.85));
  const high = Math.max(prev, price) * (1 + base * (0.35 + wickHigh * 0.85));
  return { prev, low, high, price };
}

function rangePercent(range) {
  const span = range.high - range.low;
  if (!(span > 0)) return 50;
  return Math.max(2, Math.min(98, ((range.price - range.low) / span) * 100));
}

function rangeBarHtml(range, extraClass = '') {
  const pos = rangePercent(range);
  return `<div class="range-bar${extraClass ? ` ${extraClass}` : ''}" aria-hidden="true"><span class="range-fill" style="width:${pos.toFixed(1)}%"></span><span class="range-knob" style="left:${pos.toFixed(1)}%"></span></div>`;
}

function decorate(asset, holding) {
  const qty = holding && Number.isFinite(holding.qty) ? holding.qty : 0;
  const price = priceFor(asset.id);
  const change = liveEntry(asset.id) ? liveEntry(asset.id).change : 0;
  return {
    ...asset,
    qty,
    price,
    change,
    value: qty * price,
    pct: 0
  };
}

function allRows() {
  return ASSET_LIBRARY.map((asset) => decorate(asset, holdingFor(asset.id)));
}

function heldRows() {
  return allRows().filter((row) => row.qty > 0);
}

function totalValue() {
  return state.holdings.reduce((sum, holding) => {
    return sum + Math.max(0, holding.qty) * priceFor(holding.id);
  }, 0);
}

function totalChangeValue() {
  return heldRows().reduce((sum, row) => {
    const previous = row.change === -100 ? 0 : row.value / (1 + row.change / 100);
    return sum + (row.value - previous);
  }, 0);
}

function bestWorst() {
  const rows = heldRows();
  if (!rows.length) return { best: null, worst: null };
  const sorted = [...rows].sort((a, b) => b.change - a.change);
  return { best: sorted[0], worst: sorted[sorted.length - 1] };
}

/* --------------------------------------------------------------------------
   Live market tick and public price refresh
   A calm timer moves each price by a few basis points around its anchor,
   gently pulled back. The anchor is refreshed from public quotes through the
   desktop bridge, with local fallback prices when the network is unavailable.
   -------------------------------------------------------------------------- */

function liveGaussian() {
  if (liveGaussianSpare != null) {
    const value = liveGaussianSpare;
    liveGaussianSpare = null;
    return value;
  }
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  const mag = Math.sqrt(-2 * Math.log(u));
  liveGaussianSpare = mag * Math.sin(2 * Math.PI * v);
  return mag * Math.cos(2 * Math.PI * v);
}

function indexEntry(id) {
  const def = MARKET_INDEX_MAP[id];
  if (!def || def.assetId) return null;
  let entry = indexLive.get(id);
  if (!entry || entry.anchor !== def.value || entry.anchorChange !== def.change) {
    const safeChange = Math.max(-90, Math.min(400, Number(def.change) || 0));
    entry = {
      anchor: def.value,
      anchorChange: Number(def.change) || 0,
      value: def.value,
      change: Number(def.change) || 0,
      dayOpen: def.value / (1 + safeChange / 100),
      dir: 0
    };
    indexLive.set(id, entry);
  }
  return entry;
}

function indexValueFor(id) {
  const def = MARKET_INDEX_MAP[id];
  if (!def) return 0;
  if (def.assetId) return priceFor(def.assetId);
  const entry = indexEntry(id);
  return entry ? entry.value : def.value;
}

function indexChangeFor(id) {
  const def = MARKET_INDEX_MAP[id];
  if (!def) return 0;
  if (def.assetId) return changeFor(def.assetId, '1D');
  const entry = indexEntry(id);
  return entry ? entry.change : def.change;
}

function tickLiveMarket() {
  const burst = Math.random() < 0.04 ? 1.6 : 1;
  const marketMove = liveGaussian() * 0.00013 * burst;
  const session = marketSession();
  ASSET_LIBRARY.forEach((asset) => {
    const entry = liveEntry(asset.id);
    if (!entry) return;
    if (entry.volumeDateKey !== session.dateKey) {
      entry.volume = initialVolumeFor(asset, session.dateKey, session);
      entry.volumeDateKey = session.dateKey;
    } else if (asset.volume && !asset.stable) {
      if (isStockAsset(asset)) {
        if (session.stateKey === 'open') entry.volume += asset.volume * (0.000025 + Math.random() * 0.00007);
      } else {
        entry.volume *= 1 + (Math.random() * 2 - 1) * 0.00045;
      }
    }
    const stable = !!asset.stable;
    const beta = Number(asset.beta) || 1;
    const gap = (entry.anchorPrice - entry.price) / entry.anchorPrice;
    const reversion = stable ? 0.12 : 0.02;
    const noise = (Math.random() * 2 - 1) * (stable ? 0.000025 : 0.00009) * beta;
    const cap = stable ? 0.00012 : 0.0011;
    let move = marketMove * beta * 0.62 + noise + gap * reversion;
    move = Math.max(-cap, Math.min(cap, move));
    const next = entry.price * (1 + move);
    if (!(next > 0) || !Number.isFinite(next)) return;
    const clamped = Math.max(entry.anchorPrice * 0.5, Math.min(entry.anchorPrice * 1.75, next));
    if (clamped === entry.price) return;
    entry.dir = clamped > entry.price ? 1 : -1;
    entry.price = clamped;
    entry.change = entry.dayOpen > 0 ? (entry.price / entry.dayOpen - 1) * 100 : entry.anchorChange;
  });

  MARKET_INDICES.forEach((def) => {
    if (def.assetId) return;
    const entry = indexEntry(def.id);
    if (!entry) return;
    const beta = Number(def.beta) || 1;
    const gap = (entry.anchor - entry.value) / entry.anchor;
    const noise = (Math.random() * 2 - 1) * 0.000035;
    let move = (def.inverse ? -1 : 1) * marketMove * beta * 0.55 + noise + gap * 0.04;
    const cap = def.inverse ? 0.0012 : 0.0007;
    move = Math.max(-cap, Math.min(cap, move));
    const next = entry.value * (1 + move);
    if (!(next > 0) || !Number.isFinite(next)) return;
    const clamped = Math.max(entry.anchor * 0.82, Math.min(entry.anchor * 1.18, next));
    if (clamped === entry.value) return;
    entry.dir = clamped > entry.value ? 1 : -1;
    entry.value = clamped;
    entry.change = entry.dayOpen > 0 ? (entry.value / entry.dayOpen - 1) * 100 : entry.anchorChange;
  });
}

function performLiveTick() {
  tickLiveMarket();
  const triggered = checkPriceAlerts();
  applyLiveMarket();
  notifyTriggeredAlerts(triggered);
}

function scheduleLiveMarket() {
  window.clearTimeout(liveMarketTimer);
  // Exodus 26 feels calm: quotes refresh slowly, not every couple of seconds.
  const delay = 10000 + Math.floor(Math.random() * 9000);
  nextLiveTickAt = Date.now() + delay;
  liveMarketTimer = window.setTimeout(() => {
    performLiveTick();
    scheduleLiveMarket();
  }, delay);
}

function startLiveMarket() {
  if (liveMarketStarted) return;
  liveMarketStarted = true;
  scheduleLiveMarket();
}

/* --------------------------------------------------------------------------
   Public market prices
   The desktop shell fetches CoinGecko + Yahoo Finance in the main process.
   A browser tab falls back to a direct CoinGecko request for crypto.
   -------------------------------------------------------------------------- */

function roundQuoteChange(value) {
  const number = Number(value);
  if (value == null || value === '' || !Number.isFinite(number)) return null;
  return Math.round(number * 100) / 100;
}

function readMarketCache() {
  try {
    const raw = localStorage.getItem(MARKET_CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (!cached || typeof cached !== 'object' || !cached.crypto) return null;
    return {
      fetchedAt: Number(cached.fetchedAt) || 0,
      crypto: cached.crypto && typeof cached.crypto === 'object' ? cached.crypto : {},
      stocks: cached.stocks && typeof cached.stocks === 'object' ? cached.stocks : {},
      indices: cached.indices && typeof cached.indices === 'object' ? cached.indices : {}
    };
  } catch (error) {
    return null;
  }
}

function writeMarketCache(snapshot) {
  try {
    localStorage.setItem(MARKET_CACHE_KEY, JSON.stringify({
      fetchedAt: Number(snapshot.fetchedAt) || Date.now(),
      crypto: snapshot.crypto || {},
      stocks: snapshot.stocks || {},
      indices: snapshot.indices || {}
    }));
  } catch (error) {
    /* Storage can be blocked in private mode; live prices still work in memory. */
  }
}

function applyMarketSnapshot(snapshot, options = {}) {
  if (!snapshot || typeof snapshot !== 'object') return false;
  let applied = false;

  const updateHolding = (id, price, change24h) => {
    const holding = holdingFor(id);
    if (!holding) return;
    holding.price = price;
    if (change24h != null) holding.change = change24h;
  };
  const applyPeriods = (asset, quote) => {
    [['change7d', 'd7'], ['change30d', 'd30'], ['change90d', 'd90'], ['change180d', 'd180'], ['change1y', 'y1']].forEach(([source, target]) => {
      const value = roundQuoteChange(quote[source]);
      if (value != null) asset.chg[target] = value;
    });
  };

  Object.entries(snapshot.crypto || {}).forEach(([id, quote]) => {
    const asset = ASSET_MAP[id];
    if (!asset || !quote || !(Number(quote.price) > 0)) return;
    const price = Number(quote.price);
    const change24h = roundQuoteChange(quote.change24h);
    asset.price = price;
    if (change24h != null) asset.chg.h24 = change24h;
    applyPeriods(asset, quote);
    if (Number(quote.marketCap) > 0) asset.marketCap = Number(quote.marketCap);
    if (Number(quote.volume) > 0) {
      asset.volume = Number(quote.volume);
      asset.realVolume = true;
    }
    const high = Number(quote.high24h);
    const low = Number(quote.low24h);
    if (high > 0 && low > 0) {
      asset.realHigh24h = Math.max(high, low);
      asset.realLow24h = Math.min(high, low);
    }
    updateHolding(id, price, change24h);
    liveMarket.delete(id);
    applied = true;
  });

  Object.entries(snapshot.stocks || {}).forEach(([id, quote]) => {
    const asset = ASSET_MAP[id];
    if (!asset || !quote || !(Number(quote.price) > 0)) return;
    const price = Number(quote.price);
    const change24h = roundQuoteChange(quote.change24h);
    asset.price = price;
    // The public stock feed gives no market cap. Show "—" instead of a made-up number.
    asset.marketCap = 0;
    if (change24h != null) asset.chg.h24 = change24h;
    applyPeriods(asset, quote);
    if (Number(quote.volume) > 0) {
      asset.volume = Number(quote.volume);
      asset.realVolume = true;
    }
    const high = Number(quote.high);
    const low = Number(quote.low);
    if (high > 0 && low > 0) {
      asset.realHigh24h = Math.max(high, low);
      asset.realLow24h = Math.min(high, low);
    }
    updateHolding(id, price, change24h);
    liveMarket.delete(id);
    applied = true;
  });

  const indexEntries = Object.entries(snapshot.indices || {});
  if (indexEntries.length) marketLive.hasStocks = true;
  indexEntries.forEach(([id, quote]) => {
    const def = MARKET_INDEX_MAP[id];
    const value = Number(quote && quote.value);
    if (!def || def.assetId || !(value > 0)) return;
    def.value = value;
    const change24h = roundQuoteChange(quote.change24h);
    if (change24h != null) def.change = change24h;
    indexLive.delete(id);
    applied = true;
  });
  if (Object.keys(snapshot.stocks || {}).length) marketLive.hasStocks = true;

  if (applied && options.persist !== false) saveState();
  return applied;
}

function parseBrowserCoinGecko(list) {
  const crypto = {};
  const localByRemote = Object.fromEntries(Object.entries(CRYPTO_MARKET_IDS).map(([local, remote]) => [remote, local]));
  if (!Array.isArray(list)) return crypto;
  const finite = (value) => {
    if (value == null || value === '') return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };
  list.forEach((item) => {
    const local = item && localByRemote[item.id];
    const price = item ? Number(item.current_price) : 0;
    if (!local || !(price > 0)) return;
    crypto[local] = {
      price,
      change24h: finite(item.price_change_percentage_24h),
      change7d: finite(item.price_change_percentage_7d_in_currency),
      change30d: finite(item.price_change_percentage_30d_in_currency),
      change1y: finite(item.price_change_percentage_1y_in_currency),
      marketCap: finite(item.market_cap),
      volume: finite(item.total_volume),
      high24h: finite(item.high_24h),
      low24h: finite(item.low_24h)
    };
  });
  return crypto;
}

async function fetchBrowserMarketSnapshot() {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const ids = Object.values(CRYPTO_MARKET_IDS).join(',');
    const url = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${ids}&price_change_percentage=24h,7d,30d,1y&sparkline=false&per_page=250&page=1&order=market_cap_desc`;
    const response = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const list = await response.json();
    const crypto = parseBrowserCoinGecko(list);
    return { ok: Object.keys(crypto).length > 0, fetchedAt: Date.now(), crypto, stocks: {}, indices: {}, source: 'browser' };
  } finally {
    window.clearTimeout(timer);
  }
}

async function fetchMarketSnapshot() {
  const bridge = window.desktopApp;
  if (bridge && typeof bridge.fetchMarketData === 'function') return bridge.fetchMarketData();
  return fetchBrowserMarketSnapshot();
}

function marketStatusModel() {
  if (marketLive.status === 'live') {
    const stamp = marketLive.fetchedAt ? timeAgo(new Date(marketLive.fetchedAt).toISOString()) : 'Just now';
    if (marketLive.source === 'browser') {
      return {
        key: 'live',
        label: 'Live crypto prices',
        foot: `Updated ${stamp} · refreshes every 60s`,
        title: 'Real crypto prices from CoinGecko'
      };
    }
    const hasAll = !marketLive.partial && marketLive.hasStocks && (marketLive.cryptoCount || 0) >= 20;
    if (hasAll) {
      return {
        key: 'live',
        label: 'Live prices',
        foot: `Updated ${stamp} · refreshes every 60s`,
        title: 'Real prices: CoinGecko (crypto) and Yahoo Finance (stocks, ETFs and indices)'
      };
    }
    return {
      key: 'partial',
      label: 'Partial prices',
      foot: `Some quotes saved · updated ${stamp}`,
      title: 'Some public price feeds did not respond. Showing available prices and saved values.'
    };
  }
  if (marketLive.status === 'loading' || marketLive.status === 'idle') {
    return {
      key: 'loading',
      label: 'Syncing prices…',
      foot: marketLive.fetchedAt ? `Saved prices · updated ${timeAgo(new Date(marketLive.fetchedAt).toISOString())}` : 'Fetching live market prices…',
      title: 'Loading public market prices'
    };
  }
  return {
    key: 'offline',
    label: 'Offline prices',
    foot: marketLive.fetchedAt ? `Saved prices · updated ${timeAgo(new Date(marketLive.fetchedAt).toISOString())}` : 'Local fallback prices · retrying',
    title: 'No price feed right now. Using saved or local prices. The app retries automatically.'
  };
}

function marketStatusFootClass(model = marketStatusModel()) {
  return model.key === 'offline' || model.key === 'partial' ? ' is-warn' : '';
}

function updateMarketStatusNodes() {
  const model = marketStatusModel();
  const pill = document.getElementById('marketsLivePill');
  if (pill) {
    pill.className = `markets-live-pill is-${model.key}`;
    pill.title = model.title;
    const label = document.getElementById('marketsLiveLabel');
    if (label) label.textContent = model.label;
  }
  const foot = document.getElementById('marketsUpdateLabel');
  if (foot) foot.textContent = model.foot;
  const footClass = `foot-right${marketStatusFootClass(model)}`;
  const marketsFoot = document.getElementById('marketsFoot');
  if (marketsFoot) marketsFoot.className = footClass;
  const portfolioFoot = document.getElementById('portfolioUpdateLabel');
  if (portfolioFoot) portfolioFoot.textContent = model.foot;
  const portfolioWrap = document.getElementById('portfolioFoot');
  if (portfolioWrap) portfolioWrap.className = footClass;
}

function setMarketStatus(status) {
  marketLive.status = status;
  updateMarketStatusNodes();
}

async function refreshLiveMarket(force = false) {
  if (marketLive.inFlight) return marketLive.inFlight;
  if (!force && Date.now() - marketLive.lastAttemptAt < 10000) return null;
  marketLive.lastAttemptAt = Date.now();
  if (marketLive.status === 'idle') setMarketStatus('loading');

  const run = (async () => {
    try {
      const snapshot = await fetchMarketSnapshot();
      if (!snapshot || snapshot.ok === false) throw new Error('No price data');
      const applied = applyMarketSnapshot(snapshot, { persist: true });
      if (!applied) throw new Error('No usable price data');
      marketLive.fetchedAt = Number(snapshot.fetchedAt) || Date.now();
      marketLive.failCount = 0;
      marketLive.offlineNotified = false;
      marketLive.cryptoCount = Object.keys(snapshot.crypto || {}).length;
      marketLive.partial = Object.keys(snapshot.errors || {}).length > 0;
      marketLive.source = snapshot.source === 'browser' ? 'browser' : 'desktop';
      marketLive.hasStocks = marketLive.source !== 'browser' && (Object.keys(snapshot.stocks || {}).length > 0 || Object.keys(snapshot.indices || {}).length > 0);
      writeMarketCache({ fetchedAt: marketLive.fetchedAt, crypto: snapshot.crypto, stocks: snapshot.stocks, indices: snapshot.indices });
      setMarketStatus('live');
      if (!document.hidden) {
        applyLiveMarket();
        updateMarketStatusNodes();
      }
    } catch (error) {
      marketLive.failCount += 1;
      setMarketStatus('offline');
      if (!marketLive.offlineNotified) {
        marketLive.offlineNotified = true;
        showToast(marketLive.fetchedAt ? 'Price feed offline — showing saved prices' : 'Price feed offline — showing local fallback prices', 'info');
      }
      if (!document.hidden) applyLiveMarket();
    } finally {
      marketLive.inFlight = null;
    }
  })();
  marketLive.inFlight = run;
  return run;
}

function scheduleMarketRefresh() {
  window.clearTimeout(marketLive.timer);
  const delay = marketLive.failCount ? Math.min(120000, 15000 * marketLive.failCount) : MARKET_REFRESH_MS;
  marketLive.timer = window.setTimeout(() => {
    refreshLiveMarket(true).catch(() => null).finally(() => scheduleMarketRefresh());
  }, delay);
}

function startMarketRefresh() {
  const cached = readMarketCache();
  if (cached && cached.fetchedAt) {
    if (applyMarketSnapshot(cached, { persist: false })) {
      marketLive.fetchedAt = cached.fetchedAt;
      marketLive.hasStocks = Object.keys(cached.stocks || {}).length > 0 || Object.keys(cached.indices || {}).length > 0;
      marketLive.cryptoCount = Object.keys(cached.crypto || {}).length;
    }
  }
  marketLive.status = 'loading';
  refreshLiveMarket(true).catch(() => null).finally(() => scheduleMarketRefresh());
  window.addEventListener('online', () => {
    refreshLiveMarket(true).catch(() => null).finally(() => scheduleMarketRefresh());
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || marketLive.inFlight) return;
    if (Date.now() - marketLive.lastAttemptAt > MARKET_REFRESH_MS) {
      refreshLiveMarket(true).catch(() => null).finally(() => scheduleMarketRefresh());
    }
  });
}

function updateLiveHeader() {
  // Exodus 26 updates values in place. It does not flash prices red or green.
  updateHeaderBalanceDisplay(totalValue());
}

function updateLivePortfolio() {
  if (state.tab !== 'portfolio') return;
  const total = totalValue();
  const count = heldRows().length;

  const center = document.querySelector('.donut-center');
  if (center) {
    const selectedRange = state.portfolioRange;
    const snapshot = historicalValue(selectedRange);
    const rangeSub = selectedRange === 'NOW'
      ? `${count} ${count === 1 ? 'Asset' : 'Assets'}`
      : PORTFOLIO_RANGES[selectedRange].sub;
    center.innerHTML = `${renderDonutValue(snapshot)}<span class="donut-sub">${rangeSub}</span>`;
  }

  const stats = document.querySelector('.stats-row');
  if (stats) stats.outerHTML = renderStats();

  const rows = new Map(allRows().map((row) => [row.id, row]));
  document.querySelectorAll('.asset-row[data-asset]').forEach((rowNode) => {
    const row = rows.get(rowNode.dataset.asset);
    if (!row) return;
    const pct = total > 0 ? (row.value / total) * 100 : 0;

    const priceNode = rowNode.querySelector('.c-price');
    if (priceNode) {
      const nextPrice = String(row.price);
      if (priceNode.dataset.lastPrice !== nextPrice) {
        priceNode.dataset.lastPrice = nextPrice;
      }
      priceNode.innerHTML = `${fmtPrice(row.price)}<span class="price-code">${currencyCode()}</span>`;
    }

    const changeNode = rowNode.querySelector('.c-change');
    if (changeNode) {
      changeNode.className = `cell c-change cell-change ${changeClass(row.change)}`;
      changeNode.textContent = fmtChange(row.change);
    }

    const trendNode = rowNode.querySelector('.c-trend');
    if (trendNode) trendNode.innerHTML = sparklineSvg(row);

    const valueNode = rowNode.querySelector('.c-value');
    if (valueNode) valueNode.textContent = fmtMoney(row.value);

    const pctNode = rowNode.querySelector('.c-pct');
    if (pctNode) pctNode.textContent = fmtPercent(pct);

    const allocValue = rowNode.querySelector('.alloc-value');
    if (allocValue) allocValue.textContent = fmtPercent(pct);
    const allocFill = rowNode.querySelector('.alloc-fill');
    if (allocFill) allocFill.style.width = `${Math.max(1.5, pct)}%`;
  });
}

function updateLiveWallet() {
  if (state.tab !== 'wallet') return;
  const asset = ASSET_MAP[state.walletAsset];
  if (!asset) return;
  const row = decorate(asset, holdingFor(asset.id));
  const fiatNode = document.querySelector('.wallet-fiat');
  if (fiatNode) fiatNode.innerHTML = walletFiatMarkup(row.value);
  const priceNode = document.querySelector('.chart-price');
  if (priceNode) priceNode.innerHTML = `${fmtPrice(row.price)}<small>1 ${asset.symbol}</small>`;
  const changeNode = document.querySelector('.chart-change');
  if (changeNode) {
    changeNode.className = `chart-change ${changeClass(row.change)}`;
    changeNode.innerHTML = `${fmtChange(row.change)}<small>24h change</small>`;
  }
  if (chartCtx) {
    chartCtx.price = row.price;
    chartCtx.change = row.change;
  }
  if (!state.chartCollapsed && !chartHovering) initChart();
}

function applyLiveMarket() {
  if (document.hidden) return;
  updateLiveHeader();
  updateMarketSessionNodes();
  if (state.tab === 'portfolio') updateLivePortfolio();
  else if (state.tab === 'wallet') updateLiveWallet();
  else if (state.tab === 'swap') updateSwapDynamic();
  else if (state.tab === 'buy') updateBuyDynamic();
  else if (state.tab === 'markets') updateLiveMarkets();
  updateAlertPopoverPrices();
}

function historicalValue(range) {
  const meta = PORTFOLIO_RANGES[range];
  if (!meta || !meta.changeKey) return totalValue();
  return state.holdings.reduce((sum, holding) => {
    const asset = ASSET_MAP[holding.id];
    const value = Math.max(0, holding.qty) * priceFor(holding.id);
    let change = Number(asset.chg[meta.changeKey]) || 0;
    if (meta.factor) change *= meta.factor;
    return sum + value / (1 + change / 100);
  }, 0);
}

function portfolioAge(createdAt) {
  const start = new Date(createdAt);
  const now = new Date();
  if (Number.isNaN(start.getTime())) return '—';
  let months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth());
  if (now.getDate() < start.getDate()) months -= 1;
  if (months < 0) months = 0;
  const years = Math.floor(months / 12);
  const restMonths = months % 12;
  const anchor = new Date(start);
  anchor.setMonth(start.getMonth() + months);
  let days = Math.floor((now.getTime() - anchor.getTime()) / 86400000);
  if (days < 0) days = 0;
  const parts = [];
  if (years) parts.push(`${years} ${years === 1 ? 'Year' : 'Years'}`);
  if (restMonths) parts.push(`${restMonths} ${restMonths === 1 ? 'Month' : 'Months'}`);
  parts.push(`${days} ${days === 1 ? 'Day' : 'Days'}`);
  return parts.join(', ');
}

function timeAgo(iso) {
  const then = new Date(iso).getTime();
  const seconds = Math.max(0, Math.floor((Date.now() - then) / 1000));
  if (seconds < 45) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 86400 * 7) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function shortDate(iso) {
  const date = new Date(iso);
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' })
  });
}

function sortRows(rows, total) {
  const enriched = rows.map((row) => ({ ...row, pct: total > 0 ? (row.value / total) * 100 : 0 }));
  const key = state.sort.key;
  const direction = state.sort.dir === 'asc' ? 1 : -1;
  return enriched.sort((a, b) => {
    if (key === 'name') return a.name.localeCompare(b.name) * direction;
    if (key === 'apy') return ((a.apy || 0) - (b.apy || 0)) * direction;
    if (key === 'balance') return (a.qty - b.qty) * direction;
    if (key === 'change') return (a.change - b.change) * direction;
    if (key === 'd7') return ((a.chg.d7 || 0) - (b.chg.d7 || 0)) * direction;
    if (key === 'd30') return ((a.chg.d30 || 0) - (b.chg.d30 || 0)) * direction;
    if (key === 'pct') return (a.pct - b.pct) * direction;
    return (a[key] - b[key]) * direction;
  });
}

function visibleRows() {
  const total = totalValue();
  let rows;
  if (state.withBalance) {
    rows = heldRows();
  } else {
    rows = allRows();
  }
  if (state.favoritesOnly) rows = rows.filter((row) => state.favorites.includes(row.id));
  return sortRows(rows, total);
}

/* --------------------------------------------------------------------------
   Chart data
   -------------------------------------------------------------------------- */

function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed) {
  let value = seed;
  return function random() {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generateSeries(assetId, range, count, endPrice, changePct) {
  const config = RANGE_META[range] || RANGE_META['1M'];
  const asset = ASSET_MAP[assetId];
  const pointsCount = Math.max(8, count || config.points);
  const random = mulberry32(hashString(`${assetId}-${range}-exodus`));
  const beta = asset ? asset.beta : 1;
  const volatility = config.vol * beta;
  const total = Math.max(-0.9, Number(changePct) / 100);
  const safeEnd = Number(endPrice) > 0 ? Number(endPrice) : 1;
  const start = safeEnd / (1 + total);

  const walk = [0];
  let value = 0;
  for (let i = 1; i < pointsCount; i += 1) {
    value += (random() * 2 - 1) * volatility;
    walk.push(value);
  }
  const endWalk = walk[walk.length - 1];
  const waveCount = 1.2 + (hashString(assetId) % 17) / 10;

  return walk.map((walkValue, index) => {
    const t = index / (pointsCount - 1);
    const bridge = walkValue - endWalk * t;
    const wave = Math.sin(t * Math.PI * waveCount) * Math.sin(t * Math.PI) * volatility * 0.9;
    const logPrice = Math.log(start) + t * Math.log(safeEnd / start) + bridge + wave;
    const price = Math.exp(logPrice);
    return index === pointsCount - 1 ? safeEnd : price;
  });
}

function seriesDates(range, count) {
  const config = RANGE_META[range] || RANGE_META['1M'];
  const now = Date.now();
  return Array.from({ length: count }, (_, index) => {
    const t = index / (count - 1);
    return new Date(now - config.days * 86400000 * (1 - t));
  });
}

function buildLinePath(values, width, height, pad = 4) {
  if (!values.length) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || max * 0.01 || 1;
  const usable = Math.max(1, height - pad * 2);
  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * width;
      const y = pad + ((max - value) / span) * usable;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

function sparklineSvg(row) {
  const values = generateSeries(row.id, '1M', 32, row.price, row.chg.d30);
  const path = buildLinePath(values, 128, 31, 3);
  return `<svg class="sparkline" viewBox="0 0 128 31" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="${row.color}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

/* --------------------------------------------------------------------------
   Header
   -------------------------------------------------------------------------- */

function renderHeader() {
  document.documentElement.dataset.theme = state.theme;
  document.body.classList.toggle('clean', state.clean);

  updateHeaderBalanceDisplay(totalValue());

  const lockBtn = document.getElementById('lockBtn');
  if (lockBtn) {
    lockBtn.classList.toggle('is-hidden', state.hidden);
    lockBtn.title = state.hidden ? 'Show balances' : 'Hide balances';
    lockBtn.setAttribute('aria-label', state.hidden ? 'Show balances' : 'Hide balances');
  }

  const currencyBtn = document.getElementById('currencyBtn');
  if (currencyBtn) currencyBtn.title = `Currency: ${state.currency} — click to change`;

  const topbar = document.getElementById('topbar');
  const isAppView = state.tab === 'buy' || state.tab === 'rewards';
  if (topbar) topbar.classList.toggle('is-app', isAppView);

  const appTile = document.getElementById('appTileBtn');
  const appTileIcon = document.getElementById('appTileIcon');
  if (appTile && appTileIcon) {
    const appLabel = state.tab === 'rewards' ? 'Rewards' : 'Buy Crypto';
    appTileIcon.src = state.tab === 'rewards' ? 'assets/exodus26/nav/earn-rewards.svg' : 'assets/exodus26/nav/fiat-onramp.svg';
    appTile.title = appLabel;
    appTile.setAttribute('aria-label', appLabel);
  }

  const mainNav = document.getElementById('mainNav');
  if (mainNav) {
    mainNav.classList.toggle('app-subnav', state.tab === 'buy');
    mainNav.classList.toggle('app-empty', state.tab === 'rewards');
    if (state.tab === 'buy') {
      mainNav.innerHTML = `
        <button class="buy-subnav-tab active" type="button" data-action="tab" data-tab="buy" aria-current="page">Buy Crypto</button>
        <button class="buy-subnav-tab" type="button" data-action="buy-sell-tab">Sell Crypto</button>
        <button class="buy-subnav-tab" type="button" data-action="buy-history">History</button>`;
    } else if (state.tab === 'rewards') {
      mainNav.innerHTML = '';
    } else {
      const navHtml = [];
      NAV_ITEMS.forEach((item) => {
        const isActive = state.tab === item.tab || (item.tab === 'portfolio' && state.tab === 'markets');
        const active = isActive ? ' active' : '';
        navHtml.push(`<button class="nav-item${active}" type="button" data-action="tab" data-tab="${item.tab}" aria-label="${item.label}" title="${item.label}" aria-current="${isActive ? 'page' : 'false'}">
          <img class="global-nav-icon" src="${item.iconSrc}" alt="" draggable="false">
          <span class="nav-label">${item.label}</span>
        </button>`);
        // Exodus 26 puts a short vertical line between Wallet and Swap.
        if (item.tab === 'wallet') navHtml.push('<span class="nav-separator" aria-hidden="true"></span>');
      });
      mainNav.innerHTML = navHtml.join('');
    }
  }
  updateAlertsBadge();
}

function render(options = {}) {
  if (!options.keepBuyMenu) buyCurrencyMenuOpen = false;
  renderHeader();
  const previousScroll = window.scrollY;
  const main = document.getElementById('appMain');
  if (!main) return;

  if (state.tab === 'wallet') main.innerHTML = renderWallet();
  else if (state.tab === 'swap') main.innerHTML = renderSwap();
  else if (state.tab === 'buy') main.innerHTML = renderBuy();
  else if (state.tab === 'rewards') main.innerHTML = renderRewards();
  else if (state.tab === 'markets') main.innerHTML = renderMarkets();
  else main.innerHTML = renderPortfolio();

  if (options.scrollTop) window.scrollTo(0, 0);
  else window.scrollTo(0, previousScroll);

  afterRender();
}

function setTab(tab) {
  if (!NAV_ITEMS.some((item) => item.tab === tab) && tab !== 'markets') return;
  state.tab = tab;
  rewardsMenuOpen = false;
  buyCurrencyMenuOpen = false;
  if (tab === 'wallet') ensureWalletAsset();
  if (tab === 'swap') ensureSwapAssets();
  saveState();
  render({ scrollTop: true });
}

function ensureWalletAsset() {
  if (ASSET_MAP[state.walletAsset]) return;
  const held = heldRows();
  state.walletAsset = held.length ? held[0].id : 'btc';
}

function ensureSwapAssets() {
  if (!ASSET_MAP[state.swapFrom]) {
    const held = heldRows();
    state.swapFrom = held.length ? held[0].id : 'btc';
  }
  if (!ASSET_MAP[state.swapTo] || state.swapTo === state.swapFrom) {
    const alternate = ASSET_LIBRARY.find((asset) => asset.id !== state.swapFrom);
    state.swapTo = alternate ? alternate.id : 'eth';
  }
}

/* --------------------------------------------------------------------------
   Portfolio view
   -------------------------------------------------------------------------- */

function sortHeader(label, key, align = '') {
  const active = state.sort.key === key ? ' is-active' : '';
  const direction = active && state.sort.dir === 'desc' ? ' sort-desc' : '';
  return `<button class="th ${align}${active}${direction}" type="button" data-action="sort" data-key="${key}">${label}${UI.sort}</button>`;
}

function donutSegments(rows, total) {
  if (!rows.length || total <= 0) {
    return `<circle class="donut-track" cx="130" cy="130" r="105"/>`;
  }
  const circumference = 2 * Math.PI * 105;
  let offset = 0;
  const segments = rows
    .filter((row) => row.value > 0)
    .map((row) => {
      const fraction = row.value / total;
      const gap = Math.min(5, fraction * circumference * 0.25);
      const length = Math.max(0.5, fraction * circumference - gap);
      const dashOffset = -(offset + gap / 2);
      offset += fraction * circumference;
      return `<circle class="donut-seg" cx="130" cy="130" r="105" stroke="${row.color}" stroke-dasharray="${length.toFixed(3)} ${(circumference - length).toFixed(3)}" stroke-dashoffset="${dashOffset.toFixed(3)}" transform="rotate(-90 130 130)" data-action="open-asset" data-asset="${row.id}" tabindex="-1"></circle>`;
    })
    .join('');
  return `<circle class="donut-track" cx="130" cy="130" r="105"/>${segments}`;
}

function renderDonutValue(value) {
  if (state.hidden) return `<span class="donut-value">••••••</span>`;
  if (state.displayBtc) {
    const btc = priceFor('btc');
    const amount = btc > 0 ? value / btc : 0;
    const btcText = `₿ ${amount.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
    return `<span class="donut-value${btcText.length > 11 ? ' is-long' : ''}">${btcText}</span>`;
  }
  const text = fmtMoney(value, { force: true });
  const longClass = text.length > 11 ? ' is-long' : '';
  const dot = text.lastIndexOf('.');
  if (dot === -1) return `<span class="donut-value${longClass}">${text}</span>`;
  return `<span class="donut-value${longClass}">${text.slice(0, dot)}<span class="donut-cents">${text.slice(dot)}</span></span>`;
}

function renderStats() {
  const change = totalChangeValue();
  const total = totalValue();
  const changePercent = total > 0 ? (change / (total - change)) * 100 : 0;
  const { best, worst } = bestWorst();
  const highest = total * 1.1846;
  return `<div class="stats-row">
    <div class="stat">
      <div class="stat-label">24h Change</div>
      <div class="stat-value ${changeClass(change)}" title="${fmtChange(changePercent)}">${fmtMoney(change, { sign: true })}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Highest Balance</div>
      <div class="stat-value">${fmtMoney(highest)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Portfolio Age</div>
      <div class="stat-value">${portfolioAge(state.createdAt)}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Best 24H Asset</div>
      <div class="stat-value">${best ? `${best.name} <span class="pos">${fmtChange(best.change)}</span>` : '—'}</div>
    </div>
    <div class="stat">
      <div class="stat-label">Worst 24H Asset</div>
      <div class="stat-value">${worst ? `${worst.name} <span class="${changeClass(worst.change)}">${fmtChange(worst.change)}</span>` : '—'}</div>
    </div>
  </div>`;
}

function renderNameCell(row) {
  const favorite = state.favorites.includes(row.id);
  return `<div class="cell c-name cell-name">
    <img class="asset-icon" src="${row.icon}" alt="" loading="lazy">
    <div class="asset-name-wrap">
      <div class="asset-name-line">
        <span class="asset-name">${row.name}</span>
        <button class="fav-star${favorite ? ' is-fav' : ''}" type="button" data-action="toggle-fav" data-asset="${row.id}" aria-label="${favorite ? 'Remove from' : 'Add to'} favorites" title="${favorite ? 'Remove from favorites' : 'Add to favorites'}">${favorite ? UI.star : UI.starOutline}</button>
      </div>
      <div class="asset-ticker">${row.symbol}</div>
    </div>
  </div>`;
}

function renderOverviewRow(row, index) {
  return `<div class="asset-row" role="button" tabindex="0" data-action="open-asset" data-asset="${row.id}" style="--bal-color:${row.color}; animation-delay:${Math.min(index * 16, 160)}ms">
    ${renderNameCell(row)}
    <div class="cell c-apy cell-apy">${row.apy ? `<span class="apy-pill">${row.apy.toFixed(2)}% APY</span>` : ''}</div>
    <div class="cell c-price cell-price">${fmtPrice(row.price)}<span class="price-code">${currencyCode()}</span></div>
    <div class="cell c-change cell-change ${changeClass(row.change)}">${fmtChange(row.change)}</div>
    <div class="cell c-trend cell-trend">${sparklineSvg(row)}</div>
    <div class="cell c-balance cell-balance">${fmtQty(row.qty, row)}<span class="bal-ticker">${row.symbol}</span></div>
    <div class="cell c-value cell-value">${fmtMoney(row.value)}</div>
    <div class="cell c-pct cell-pct">${fmtPercent(row.pct)}</div>
  </div>`;
}

function renderPriceRow(row, index) {
  return `<div class="asset-row" role="button" tabindex="0" data-action="open-asset" data-asset="${row.id}" style="animation-delay:${Math.min(index * 16, 160)}ms">
    ${renderNameCell(row)}
    <div class="cell c-price cell-price">${fmtPrice(row.price)}<span class="price-code">${currencyCode()}</span></div>
    <div class="cell c-change cell-change ${changeClass(row.change)}">${fmtChange(row.change)}</div>
    <div class="cell c-d7 cell-d7 ${changeClass(row.chg.d7)}">${fmtChange(row.chg.d7)}</div>
    <div class="cell c-d30 cell-d30 ${changeClass(row.chg.d30)}">${fmtChange(row.chg.d30)}</div>
    <div class="cell c-trend cell-trend">${sparklineSvg(row)}</div>
  </div>`;
}

function renderPortfolioRow(row, index) {
  return `<div class="asset-row" role="button" tabindex="0" data-action="open-asset" data-asset="${row.id}" style="--bal-color:${row.color}; animation-delay:${Math.min(index * 16, 160)}ms">
    ${renderNameCell(row)}
    <div class="cell c-price cell-price">${fmtPrice(row.price)}<span class="price-code">${currencyCode()}</span></div>
    <div class="cell c-balance cell-balance">${fmtQty(row.qty, row)}<span class="bal-ticker">${row.symbol}</span></div>
    <div class="cell c-value cell-value">${fmtMoney(row.value)}</div>
    <div class="cell c-alloc cell-alloc">
      <div class="alloc-bar">
        <div class="alloc-track"><div class="alloc-fill" style="width:${Math.max(1.5, row.pct)}%; --bar-color:${row.color}; --bar-glow:${hexA(row.color, 0.35)}"></div></div>
        <span class="alloc-value">${fmtPercent(row.pct)}</span>
      </div>
    </div>
  </div>`;
}

function renderTableHead() {
  if (state.subtab === 'price') {
    return `<div class="table-head">
      ${sortHeader('Asset Name', 'name')}
      ${sortHeader('Price', 'price', 'align-right')}
      ${sortHeader('24H Change', 'change', 'align-right')}
      ${sortHeader('7D Change', 'd7', 'align-right')}
      ${sortHeader('30D Change', 'd30', 'align-right')}
      <span class="th">30 Day Trend</span>
    </div>`;
  }
  if (state.subtab === 'portfolio') {
    return `<div class="table-head">
      ${sortHeader('Asset Name', 'name')}
      ${sortHeader('Price', 'price', 'align-right')}
      ${sortHeader('Balance', 'balance', 'align-right')}
      ${sortHeader('Value', 'value', 'align-right')}
      ${sortHeader('Allocation', 'pct', 'align-right')}
    </div>`;
  }
  return `<div class="table-head">
    ${sortHeader('Asset Name', 'name')}
    ${sortHeader('APY Rewards', 'apy', 'align-center')}
    ${sortHeader('Price', 'price', 'align-right')}
    ${sortHeader('24H Change', 'change', 'align-right')}
    <span class="th">30 Day Trend</span>
    ${sortHeader('Balance', 'balance', 'align-right')}
    ${sortHeader('Value', 'value', 'align-right')}
    ${sortHeader('Portfolio %', 'pct', 'align-right')}
  </div>`;
}

function renderEmptyState() {
  let title = 'No assets to show';
  let text = 'Change the filters or add a balance in Edit balances.';
  let action = `<button class="btn btn-outline" type="button" data-action="edit-portfolio">Edit balances</button>`;
  if (state.favoritesOnly) {
    title = 'No favorites yet';
    text = 'Tap the star next to an asset to pin it here.';
    action = `<button class="btn btn-outline" type="button" data-action="clear-filters">Show all assets</button>`;
  } else if (!state.withBalance && !ASSET_LIBRARY.length) {
    title = 'No supported assets';
    text = 'Add assets from the portfolio editor.';
  } else if (totalValue() <= 0) {
    title = 'Your portfolio is empty';
    text = 'Use Edit balances to add holdings to this portfolio.';
  }
  return `<div class="empty-state">
    <div class="empty-icon">${UI.walletSmall}</div>
    <h3 class="empty-title">${title}</h3>
    <p class="empty-text">${text}</p>
    ${action}
  </div>`;
}

function renderStartJourney() {
  return `<div class="journey-wrap">
    <h1 class="journey-title">Start Your Journey</h1>
    <p class="journey-lead">Add balances, buy crypto or explore the markets.</p>
    <div class="journey-cards">
      <article class="journey-card">
        <span class="journey-icon">${UI.receive}</span>
        <h3>Make Your First Deposit</h3>
        <p>Add balances for 39 crypto, stock and ETF tokens.</p>
        <button class="journey-link" type="button" data-action="edit-portfolio">Edit balances</button>
      </article>
      <article class="journey-card">
        <span class="journey-icon">${UI.card}</span>
        <h3>Buy Crypto</h3>
        <p>Buy crypto instantly with your cash balance at live market prices.</p>
        <button class="journey-link" type="button" data-action="go-tab" data-tab="buy">Buy Crypto</button>
      </article>
      <article class="journey-card">
        <span class="journey-icon">${UI.navMarkets}</span>
        <h3>Explore the Markets</h3>
        <p>Track crypto, stocks and ETFs with live charts, day ranges and market news.</p>
        <button class="journey-link" type="button" data-action="go-tab" data-tab="markets">View Markets</button>
      </article>
    </div>
  </div>`;
}

function renderPortfolio() {
  const total = totalValue();
  if (total <= 0) return `<section class="page portfolio-page view-enter">${renderStartJourney()}</section>`;
  const rows = visibleRows();
  const assetCount = heldRows().length;
  const selectedRange = state.portfolioRange;
  const snapshot = historicalValue(selectedRange);
  const rangeSub = selectedRange === 'NOW'
    ? `${assetCount} ${assetCount === 1 ? 'Asset' : 'Assets'}`
    : PORTFOLIO_RANGES[selectedRange].sub;

  const bodyRows = rows.length
    ? rows.map((row, index) => {
        if (state.subtab === 'price') return renderPriceRow(row, index);
        if (state.subtab === 'portfolio') return renderPortfolioRow(row, index);
        return renderOverviewRow(row, index);
      }).join('')
    : renderEmptyState();

  const tableClass = state.subtab === 'price' ? 'table-price' : state.subtab === 'portfolio' ? 'table-portfolio' : 'table-overview';

  return `<section class="page portfolio-page view-enter">
    <div class="portfolio-hero">
      <div class="donut-wrap">
        <svg class="donut-svg" viewBox="0 0 260 260" role="img" aria-label="Portfolio allocation">
          ${donutSegments(heldRows(), total)}
        </svg>
        <button class="donut-center" type="button" data-action="toggle-btc" title="Click to switch between fiat and BTC">
          ${renderDonutValue(snapshot)}
          <span class="donut-sub">${rangeSub}</span>
        </button>
      </div>

      <div class="range-strip" role="group" aria-label="Portfolio history">
        ${Object.entries(PORTFOLIO_RANGES).map(([key, range]) => `<button class="range-btn${selectedRange === key ? ' active' : ''}" type="button" data-action="portfolio-range" data-range="${key}">${range.label}</button>`).join('')}
      </div>

      ${renderStats()}
    </div>

    <div class="holdings ${tableClass}">
      <div class="holdings-toolbar">
        <div class="subtabs" role="tablist" aria-label="Holdings view">
          <button class="subtab${state.subtab === 'overview' ? ' active' : ''}" type="button" role="tab" aria-selected="${state.subtab === 'overview'}" data-action="subtab" data-subtab="overview">Overview</button>
          <button class="subtab${state.subtab === 'price' ? ' active' : ''}" type="button" role="tab" aria-selected="${state.subtab === 'price'}" data-action="subtab" data-subtab="price">Price Action</button>
          <button class="subtab${state.subtab === 'portfolio' ? ' active' : ''}" type="button" role="tab" aria-selected="${state.subtab === 'portfolio'}" data-action="subtab" data-subtab="portfolio">Portfolio</button>
        </div>
        <div class="table-filters">
          <label class="check">
            <input type="checkbox" id="withBalance" data-setting="withBalance" ${state.withBalance ? 'checked' : ''}>
            <span class="check-box"></span>
            With balance
          </label>
          <label class="check">
            <input type="checkbox" id="favoritesOnly" data-setting="favoritesOnly" ${state.favoritesOnly ? 'checked' : ''}>
            <span class="check-box"></span>
            Favorite
          </label>
          <button class="edit-btn" type="button" data-action="go-tab" data-tab="markets" title="Open markets"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19V5M4 19h16M7 15l4-5 3 3 5-7"/></svg> Markets</button>
          <button class="edit-btn" type="button" data-action="edit-portfolio" title="Edit balances and prices">${UI.pencil} Edit balances</button>
        </div>
      </div>

      ${renderTableHead()}
      ${bodyRows}
      <div class="table-foot">
        <span class="foot-right${marketStatusFootClass()}" id="portfolioFoot"><span class="live-dot" aria-hidden="true"></span><span id="portfolioUpdateLabel">${escapeHtml(marketStatusModel().foot)}</span></span>
      </div>
    </div>
  </section>`;
}

/* --------------------------------------------------------------------------
   Markets view
   Stocks, ETFs, crypto and indices. Quotes, day ranges and volumes use public
   market data when loaded; crypto market caps come from CoinGecko and stock
   market caps are left blank. Local fallback values are used when offline.
   -------------------------------------------------------------------------- */

function sortMarketHeader(label, key, align = '') {
  const active = state.marketSort.key === key ? ' is-active' : '';
  const direction = active && state.marketSort.dir === 'desc' ? ' sort-desc' : '';
  return `<button class="th ${align}${active}${direction}" type="button" data-action="market-sort" data-key="${key}">${label}${UI.sort}</button>`;
}

function marketCapFor(row) {
  const asset = ASSET_MAP[row.id];
  if (!asset || !asset.marketCap) return 0;
  const base = basePriceFor(row.id);
  return asset.marketCap * (base > 0 ? row.price / base : 1);
}

function marketFilteredRows() {
  let rows = allRows();
  if (state.marketFilter === 'stocks') rows = rows.filter((row) => row.assetClass === 'stock');
  else if (state.marketFilter === 'crypto') rows = rows.filter((row) => row.assetClass === 'crypto');
  else if (state.marketFilter === 'etf') rows = rows.filter((row) => row.assetClass === 'etf');
  else if (state.marketFilter === 'favorites') rows = rows.filter((row) => state.favorites.includes(row.id));

  const key = state.marketSort.key;
  const direction = state.marketSort.dir === 'asc' ? 1 : -1;
  return rows.sort((a, b) => {
    if (key === 'name') return a.name.localeCompare(b.name) * direction;
    if (key === 'change') return (a.change - b.change) * direction;
    if (key === 'd7') return ((a.chg.d7 || 0) - (b.chg.d7 || 0)) * direction;
    if (key === 'd30') return ((a.chg.d30 || 0) - (b.chg.d30 || 0)) * direction;
    if (key === 'marketCap') return (marketCapFor(a) - marketCapFor(b)) * direction;
    if (key === 'volume') return (volumeUsdFor(a) - volumeUsdFor(b)) * direction;
    return ((a[key] || 0) - (b[key] || 0)) * direction;
  });
}

function renderMarketRow(row, index) {
  const favorite = state.favorites.includes(row.id);
  const mcap = marketCapFor(row);
  const range = dayRangeFor(row);
  const sub = row.assetClass === 'crypto' ? `Crypto · ${row.network}` : `${assetClassLabel(row)} · ${row.sector || row.network}`;
  return `<div class="asset-row market-row" role="button" tabindex="0" data-action="open-asset" data-asset="${row.id}" style="animation-delay:${Math.min(index * 14, 140)}ms">
    <div class="cell cell-name">
      <img class="asset-icon" src="${row.icon}" alt="" loading="lazy">
      <div class="asset-name-wrap">
        <div class="asset-name-line">
          <span class="asset-name">${row.name}</span>
          <button class="fav-star${favorite ? ' is-fav' : ''}" type="button" data-action="toggle-fav" data-asset="${row.id}" aria-label="${favorite ? 'Remove from' : 'Add to'} favorites" title="${favorite ? 'Remove from favorites' : 'Add to favorites'}">${favorite ? UI.star : UI.starOutline}</button>
        </div>
        <div class="asset-ticker">${row.symbol} · ${sub}</div>
      </div>
    </div>
    <div class="cell c-price">${fmtPrice(row.price)}<span class="price-code">${currencyCode()}</span></div>
    <div class="cell c-change ${changeClass(row.change)}">${fmtChange(row.change)}</div>
    <div class="cell c-range" title="Session range">
      ${rangeBarHtml(range)}
      <div class="range-prices"><span>${fmtPrice(range.low)}</span><span>${fmtPrice(range.high)}</span></div>
    </div>
    <div class="cell c-volume" title="${isStockAsset(row) ? 'Share volume' : '24h notional volume'}">${formatVolume(row)}</div>
    <div class="cell c-trend" title="30-day change"><span class="trend-spark">${sparklineSvg(row)}</span><span class="trend-pct ${changeClass(row.chg.d30)}">${fmtChange(row.chg.d30)}</span></div>
    <div class="cell c-mcap">${mcap > 0 ? fmtCompactMoney(mcap) : '—'}</div>
  </div>`;
}

function renderMarketHead() {
  return `<div class="table-head market-head">
    ${sortMarketHeader('Asset Name', 'name')}
    ${sortMarketHeader('Price', 'price', 'align-right')}
    ${sortMarketHeader('24H', 'change', 'align-right')}
    <span class="th">Day Range</span>
    ${sortMarketHeader('Volume', 'volume', 'align-right')}
    ${sortMarketHeader('30D Trend', 'd30', 'align-right')}
    ${sortMarketHeader('Market Cap', 'marketCap', 'align-right')}
  </div>`;
}

function formatIndexValue(def, value) {
  if (state.hidden) return '••••';
  if (def.unit === 'usd') return fmtMoney(value, { force: true });
  if (def.id === 'vix') return (Number(value) || 0).toFixed(2);
  return (Number(value) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function indexSparkSvg(def, value, change) {
  const values = generateSeries(`idx-${def.id}`, '1D', 26, value, change);
  const path = buildLinePath(values, 96, 28, 3);
  return `<svg class="mi-spark" viewBox="0 0 96 28" preserveAspectRatio="none" aria-hidden="true"><path d="${path}" fill="none" stroke="${def.color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
}

function renderIndexCard(def) {
  const value = indexValueFor(def.id);
  const change = indexChangeFor(def.id);
  const unitLabel = def.unit === 'usd' ? (def.assetId ? currencyCode() : `${currencyCode()} / oz`) : 'POINTS';
  return `<div class="market-index" data-index="${def.id}">
    <div class="mi-top">
      <span class="mi-name">${def.name}</span>
      <span class="mi-symbol">${def.symbol}</span>
    </div>
    <div class="mi-value">${formatIndexValue(def, value)}</div>
    <div class="mi-bottom">
      <span class="mi-change-wrap"><span class="mi-change ${changeClass(change)}">${fmtChange(change)}</span><span class="mi-unit">${unitLabel}</span></span>
      <span class="mi-spark-wrap">${indexSparkSvg(def, value, change)}</span>
    </div>
  </div>`;
}

function marketMood() {
  const rows = allRows().filter((row) => !row.stable && row.marketCap > 0);
  const avg = rows.length ? rows.reduce((sum, row) => sum + row.change, 0) / rows.length : 0;
  const btcChange = changeFor('btc', '1D');
  const score = Math.round(Math.max(4, Math.min(96, 52 + avg * 6.2 + btcChange * 2.2)));
  let label = 'Neutral';
  if (score < 25) label = 'Extreme fear';
  else if (score < 45) label = 'Fear';
  else if (score > 75) label = 'Extreme greed';
  else if (score > 55) label = 'Greed';
  return { score, label };
}

function renderMoodBody() {
  const mood = marketMood();
  return `<div class="mood-top">
      <div class="mood-score">${mood.score}<small>/100</small></div>
      <span class="mood-label mood-${mood.score > 55 ? 'greed' : mood.score < 45 ? 'fear' : 'neutral'}">${mood.label}</span>
    </div>
    <div class="mood-track"><span class="mood-marker" style="left:${mood.score}%"></span></div>
    <div class="mood-scale"><span>Fear</span><span>Neutral</span><span>Greed</span></div>`;
}

function renderMoversInner() {
  const rows = allRows().filter((row) => !row.stable);
  const sorted = [...rows].sort((a, b) => b.change - a.change);
  const gainers = sorted.slice(0, 3);
  const losers = [...sorted].reverse().slice(0, 3);
  const item = (row) => `<button class="mover-row" type="button" data-action="open-asset" data-asset="${row.id}">
      <img src="${row.icon}" alt="">
      <span class="mover-text"><span class="mover-sym">${row.symbol}</span><small>${row.name}</small></span>
      <span class="mover-chg ${changeClass(row.change)}">${fmtChange(row.change)}</span>
    </button>`;
  return `<div class="movers-col">
      <div class="movers-col-title pos">Top gainers</div>
      ${gainers.map(item).join('')}
    </div>
    <div class="movers-col">
      <div class="movers-col-title neg">Top losers</div>
      ${losers.map(item).join('')}
    </div>`;
}

function newsTimeAgo(hoursAgo) {
  return timeAgo(new Date(Date.now() - Number(hoursAgo) * 3600000).toISOString());
}

function renderNewsList() {
  return MARKET_NEWS.map((item) => `<article class="news-item">
      <div class="news-meta"><span class="news-tag">${escapeHtml(item.tag)}</span><span class="news-time" data-news-hours="${item.hoursAgo}">${newsTimeAgo(item.hoursAgo)}</span></div>
      <div class="news-title">${escapeHtml(item.title)}</div>
      <div class="news-summary">${escapeHtml(item.summary)}</div>
    </article>`).join('');
}

function renderMarkets() {
  const rows = marketFilteredRows();
  const session = marketSession();
  const priceStatus = marketStatusModel();
  const filters = [
    ['all', 'All'],
    ['stocks', 'Stocks'],
    ['crypto', 'Crypto'],
    ['etf', 'ETFs'],
    ['favorites', 'Favorites']
  ];
  const bodyRows = rows.length
    ? rows.map((row, index) => renderMarketRow(row, index)).join('')
    : `<div class="empty-state markets-empty">
        <div class="empty-icon">${UI.filter}</div>
        <h3 class="empty-title">No assets in this view</h3>
        <p class="empty-text">Try another market filter, or star an asset to add it to favorites.</p>
        <button class="btn btn-outline" type="button" data-action="market-show-all">Show all markets</button>
      </div>`;

  return `<section class="page markets-page view-enter">
    <div class="markets-head">
      <div>
        <h1 class="page-heading">Markets</h1>
        <p class="page-sub">Stocks, ETFs, crypto and indices with live-moving prices, ranges and volume.</p>
      </div>
      <div class="markets-head-side">
        <div class="markets-status-row">
          <span class="market-session-pill is-${session.stateKey}" data-session-pill><span class="session-dot" aria-hidden="true"></span><span data-session-label>${session.label}</span></span>
          <span class="markets-live-pill is-${priceStatus.key}" id="marketsLivePill" title="${escapeHtml(priceStatus.title)}"><span class="live-dot" aria-hidden="true"></span><span id="marketsLiveLabel">${escapeHtml(priceStatus.label)}</span></span>
        </div>
        <span class="markets-clock" id="marketClock"><span data-session-clock>${session.clockText}</span> · <span data-session-detail>${session.detail}</span></span>
      </div>
    </div>

    <div class="market-indices" aria-label="Market overview">
      ${MARKET_INDICES.map(renderIndexCard).join('')}
    </div>

    <div class="markets-layout">
      <div class="markets-main">
        <div class="markets-card">
          <div class="markets-toolbar">
            <div class="market-filters" role="tablist" aria-label="Market filter">
              ${filters.map(([key, label]) => `<button class="filter-pill${state.marketFilter === key ? ' active' : ''}" type="button" role="tab" aria-selected="${state.marketFilter === key}" data-action="market-filter" data-filter="${key}">${label}</button>`).join('')}
            </div>
            <button class="edit-btn" type="button" data-action="edit-portfolio" title="Edit balances and prices">${UI.pencil} Edit balances</button>
          </div>
          <div class="market-table">
            ${renderMarketHead()}
            ${bodyRows}
          </div>
          <div class="table-foot markets-foot">
            <span class="foot-right${marketStatusFootClass(priceStatus)}" id="marketsFoot"><span class="live-dot" aria-hidden="true"></span><span id="marketsUpdateLabel">${escapeHtml(priceStatus.foot)}</span></span>
          </div>
        </div>
      </div>

      <aside class="markets-side" aria-label="Market pulse">
        <section class="markets-card side-card mood-card">
          <div class="side-card-head"><span class="side-title">Market mood</span><span class="side-note">Sentiment gauge</span></div>
          <div class="mood-body" id="moodBody">${renderMoodBody()}</div>
        </section>
        <section class="markets-card side-card movers-card">
          <div class="side-card-head"><span class="side-title">Top movers</span><span class="side-note">24h movers</span></div>
          <div class="movers-grid" id="moversGrid">${renderMoversInner()}</div>
        </section>
        <section class="markets-card side-card news-card">
          <div class="side-card-head"><span class="side-title">Market pulse</span><span class="side-note">Market wire</span></div>
          <div class="news-list">${renderNewsList()}</div>
        </section>
      </aside>
    </div>
  </section>`;
}

function updateLiveMarkets() {
  if (state.tab !== 'markets') return;
  const rows = new Map(allRows().map((row) => [row.id, row]));

  document.querySelectorAll('.market-index[data-index]').forEach((card) => {
    const def = MARKET_INDEX_MAP[card.dataset.index];
    if (!def) return;
    const value = indexValueFor(def.id);
    const change = indexChangeFor(def.id);
    const valueNode = card.querySelector('.mi-value');
    if (valueNode) valueNode.textContent = formatIndexValue(def, value);
    const changeNode = card.querySelector('.mi-change');
    if (changeNode) {
      changeNode.className = `mi-change ${changeClass(change)}`;
      changeNode.textContent = fmtChange(change);
    }
    const spark = card.querySelector('.mi-spark-wrap');
    if (spark) spark.innerHTML = indexSparkSvg(def, value, change);
  });

  document.querySelectorAll('.market-table .asset-row[data-asset]').forEach((rowNode) => {
    const row = rows.get(rowNode.dataset.asset);
    if (!row) return;
    const priceNode = rowNode.querySelector('.c-price');
    if (priceNode) {
      const nextPrice = String(row.price);
      if (priceNode.dataset.lastPrice !== nextPrice) {
        priceNode.dataset.lastPrice = nextPrice;
      }
      priceNode.innerHTML = `${fmtPrice(row.price)}<span class="price-code">${currencyCode()}</span>`;
    }
    const changeNode = rowNode.querySelector('.c-change');
    if (changeNode) {
      changeNode.className = `cell c-change ${changeClass(row.change)}`;
      changeNode.textContent = fmtChange(row.change);
    }
    const rangeNode = rowNode.querySelector('.c-range');
    if (rangeNode) {
      const range = dayRangeFor(row);
      rangeNode.innerHTML = `${rangeBarHtml(range)}<div class="range-prices"><span>${fmtPrice(range.low)}</span><span>${fmtPrice(range.high)}</span></div>`;
    }
    const volumeNode = rowNode.querySelector('.c-volume');
    if (volumeNode) volumeNode.textContent = formatVolume(row);
    const trendNode = rowNode.querySelector('.c-trend');
    if (trendNode) trendNode.innerHTML = `<span class="trend-spark">${sparklineSvg(row)}</span><span class="trend-pct ${changeClass(row.chg.d30)}">${fmtChange(row.chg.d30)}</span>`;
    const mcapNode = rowNode.querySelector('.c-mcap');
    if (mcapNode) {
      const mcap = marketCapFor(row);
      mcapNode.textContent = mcap > 0 ? fmtCompactMoney(mcap) : '—';
    }
  });

  const table = document.querySelector('.market-table');
  if (table && !table.contains(document.activeElement)) {
    const nodes = Array.from(table.querySelectorAll('.market-row[data-asset]'));
    const byId = new Map(nodes.map((node) => [node.dataset.asset, node]));
    const desired = marketFilteredRows().map((row) => row.id).filter((id) => byId.has(id));
    const current = nodes.map((node) => node.dataset.asset);
    if (desired.length === nodes.length && desired.some((id, index) => id !== current[index])) {
      desired.forEach((id) => table.appendChild(byId.get(id)));
    }
  }

  const moodBody = document.getElementById('moodBody');
  if (moodBody) {
    const mood = marketMood();
    const score = moodBody.querySelector('.mood-score');
    const label = moodBody.querySelector('.mood-label');
    const marker = moodBody.querySelector('.mood-marker');
    if (score) score.innerHTML = `${mood.score}<small>/100</small>`;
    if (label) {
      label.className = `mood-label mood-${mood.score > 55 ? 'greed' : mood.score < 45 ? 'fear' : 'neutral'}`;
      label.textContent = mood.label;
    }
    if (marker) marker.style.left = `${mood.score}%`;
  }
  const movers = document.getElementById('moversGrid');
  if (movers && !movers.contains(document.activeElement)) movers.innerHTML = renderMoversInner();
  updateMarketSessionNodes();
  updateMarketStatusNodes();
  document.querySelectorAll('.news-time[data-news-hours]').forEach((node) => {
    node.textContent = newsTimeAgo(node.dataset.newsHours);
  });
}

/* --------------------------------------------------------------------------
   Activity helpers
   -------------------------------------------------------------------------- */

function txTypeMeta(type) {
  if (type === 'received') return { label: 'Received', icon: UI.receive };
  if (type === 'sent') return { label: 'Sent', icon: UI.send };
  if (type === 'swap') return { label: 'Swapped', icon: UI.swap };
  if (type === 'buy') return { label: 'Bought', icon: UI.plus };
  if (type === 'reward') return { label: 'Reward', icon: UI.reward };
  return { label: 'Activity', icon: UI.info };
}

function txTitle(tx) {
  const asset = ASSET_MAP[tx.asset];
  const target = tx.toAsset ? ASSET_MAP[tx.toAsset] : null;
  if (tx.type === 'received') return `Received ${asset.name}`;
  if (tx.type === 'sent') return `Sent ${asset.name}`;
  if (tx.type === 'buy') return `Bought ${asset.name}`;
  if (tx.type === 'reward') return `${asset.name} staking reward`;
  if (tx.type === 'swap') return target ? `Swapped ${asset.symbol} to ${target.symbol}` : `Swapped ${asset.symbol}`;
  return asset.name;
}

function txAmountText(tx, assetId) {
  if (tx.type === 'swap' && tx.toAsset) {
    const target = ASSET_MAP[tx.toAsset];
    if (assetId === tx.toAsset) {
      return { main: `+${fmtQty(tx.toQty, target)} ${target.symbol}`, sub: `From ${fmtQty(tx.qty, ASSET_MAP[tx.asset])} ${ASSET_MAP[tx.asset].symbol}`, cls: 't-received' };
    }
    return { main: `-${fmtQty(tx.qty, ASSET_MAP[tx.asset])} ${ASSET_MAP[tx.asset].symbol}`, sub: `To ${fmtQty(tx.toQty, target)} ${target.symbol}`, cls: 't-sent' };
  }
  const asset = ASSET_MAP[tx.asset];
  const positive = tx.type === 'received' || tx.type === 'buy' || tx.type === 'reward';
  return {
    main: `${positive ? '+' : '-'}${fmtQty(tx.qty, asset)} ${asset.symbol}`,
    sub: fmtMoney(tx.qty * priceFor(tx.asset)),
    cls: positive ? 't-received' : 't-sent'
  };
}

function renderTxRow(tx, options = {}) {
  const meta = txTypeMeta(tx.type);
  const amount = txAmountText(tx, options.assetId);
  const asset = ASSET_MAP[tx.asset];
  const value = tx.qty * priceFor(tx.asset);
  return `<div class="tx-row is-clickable" role="button" tabindex="0" data-action="open-tx" data-tx="${escapeHtml(tx.id || '')}" title="View details">
    <div class="tx-type-icon t-${tx.type}">${meta.icon}</div>
    <div class="tx-main">
      <div class="tx-title">${escapeHtml(txTitle(tx))}</div>
      <div class="tx-sub">${meta.label} · ${timeAgo(tx.at)} · ${escapeHtml(asset.symbol)}${tx.type === 'swap' && tx.toAsset ? ` → ${ASSET_MAP[tx.toAsset].symbol}` : ''}</div>
    </div>
    <div class="tx-amount">
      <div class="tx-amount-main ${amount.cls}">${amount.main}</div>
      <div class="tx-amount-sub">${tx.type === 'swap' ? amount.sub : fmtMoney(value)}</div>
    </div>
    <div class="tx-date">${shortDate(tx.at)}</div>
    <div class="tx-pill">Completed</div>
  </div>`;
}

function activityForAsset(assetId) {
  return state.activity
    .filter((tx) => tx.asset === assetId || tx.toAsset === assetId)
    .sort((a, b) => new Date(b.at) - new Date(a.at));
}

/* --------------------------------------------------------------------------
   Wallet view
   -------------------------------------------------------------------------- */

function walletTabRows() {
  const EX26_ORDER = ['btc', 'eth', 'usdt', 'usdc', 'bnb', 'xrp', 'sol'];
  const rows = allRows();
  const rank = (id) => {
    const i = EX26_ORDER.indexOf(id);
    return i === -1 ? 100 + rows.findIndex((row) => row.id === id) : i;
  };
  const ordered = rows.slice().sort((a, b) => rank(a.id) - rank(b.id));
  if (state.walletFavoritesOnly) {
    return ordered.filter((row) => state.favorites.includes(row.id));
  }
  return ordered;
}

function ensureWalletTabsAsset() {
  const tabs = walletTabRows();
  if (tabs.length && !tabs.some((row) => row.id === state.walletAsset)) {
    state.walletAsset = tabs[0].id;
  }
}

function renderWallet() {
  ensureWalletAsset();
  ensureWalletTabsAsset();
  let tabs = walletTabRows();
  if (!tabs.length) {
    state.walletFavoritesOnly = false;
    tabs = walletTabRows();
  }

  const asset = ASSET_MAP[state.walletAsset];
  const holding = holdingFor(asset.id);
  const row = decorate(asset, holding || null);
  const change = row.change;
  const priceChange = row.price - row.price / (1 + change / 100);
  const favorite = state.favorites.includes(asset.id);
  const assetTx = activityForAsset(asset.id).slice(0, 5);
  const stripTabs = tabs.map((tab) => {
    const isActive = tab.id === asset.id;
    return `<button class="wallet-tab${isActive ? ' active' : ''}" type="button" role="tab" aria-selected="${isActive}" data-action="wallet-asset" data-asset="${tab.id}" style="--tab-color:${tab.color}; --tab-glow:${hexA(tab.color, 0.35)}">
      ${tab.id === 'sol' && tab.apy > 0 ? '<span class="wallet-tab-apy" aria-hidden="true"></span>' : ''}
      <span class="ex26-wn-name">${tab.name}${tab.id === 'bnb' ? '<img class="ex26-wn-badge" src="assets/exodus26/coins/bnb-mark.svg" alt="">' : ''}</span>
      <span class="ex26-wn-unit">${fmtQty(tab.qty, tab)} ${tab.symbol}</span>
    </button>`;
  }).join('');

  const fiatMarkup = walletFiatMarkup(row.value);

  const ex26Star = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.6 2.55 5.28 5.8.8-4.23 4.06 1.05 5.76L12 16.74 6.83 19.5l1.05-5.76L3.65 9.68l5.8-.8L12 3.6Z"/></svg>`;
  const ex26Kebab = `<svg viewBox="0 0 20 20" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="10" cy="4" r="1.45"/><circle cx="10" cy="10" r="1.45"/><circle cx="10" cy="16" r="1.45"/></svg>`;

  chartCtx = {
    assetId: asset.id,
    range: state.chartRange,
    price: row.price,
    change,
    color: asset.color
  };

  return `<section class="wallet-page view-enter" style="--coin-color:${asset.color}; --coin-glow:${hexA(asset.color, 0.3)}">
    <div class="wallet-navigation">
      <div class="wallet-strip-tools">
        <button class="wallet-icon-btn wn-tool${state.walletFavoritesOnly ? ' is-on' : ''}" type="button" data-action="wallet-fav-filter" title="${state.walletFavoritesOnly ? 'Show all assets' : 'Show favorites only'}" aria-label="Filter wallet assets">${EX26_ICONS.filter}</button>
        <button class="wallet-icon-btn wn-tool wn-search" type="button" data-action="open-palette" title="Search assets (Ctrl+K)" aria-label="Search assets">${EX26_ICONS.search}</button>
      </div>
      <div class="wallet-strip" role="tablist" aria-label="Wallet assets">
        ${stripTabs}
      </div>
      <div class="wallet-strip-fade"></div>
    </div>

    <div class="wallet-detail">
      <div class="wallet-detail-tools">
        <button class="wallet-icon-btn${favorite ? ' is-fav' : ''}" type="button" data-action="toggle-fav" data-asset="${asset.id}" title="${favorite ? 'Remove from favorites' : 'Add to favorites'}" aria-label="Toggle favorite">${ex26Star}</button>
        <button class="wallet-icon-btn" type="button" data-action="asset-menu" data-asset="${asset.id}" title="More options" aria-label="More options">${ex26Kebab}</button>
      </div>

      <div class="wallet-details__header">
        <div class="wallet-hero-mark${asset.hexLogo ? ' is-art' : ''}"><img class="wallet-coin-logo" src="${asset.icon}" alt="${asset.name}"></div>
        <div class="wallet-amount" title="${fmtQty(row.qty, asset)} ${asset.symbol}">
          <span class="wallet-amount-num">${fmtQty(row.qty, asset)}</span>
          <span class="wallet-amount-ticker">${asset.symbol}</span>
        </div>
        <div class="wallet-fiat">${fiatMarkup}</div>
        <div class="wallet-details-header__actions">
          <button class="ex-button ex-button--coin-button pill-action" type="button" data-action="notice" data-notice="send" data-asset="${asset.id}">Send</button>
          <button class="ex-button ex-button--coin-button pill-action" type="button" data-action="notice" data-notice="receive" data-asset="${asset.id}">Receive</button>
          <button class="wallet-circle-button round-action" type="button" data-action="go-swap" data-asset="${asset.id}" title="Swap ${asset.name}" aria-label="Swap ${asset.name}">${UI.swap}</button>
        </div>
      </div>

      <div class="wallet-details__content">
        <div class="ex26-chart-accordion${state.chartCollapsed ? ' is-collapsed' : ''}">
          <button class="ex26-accordion-label" type="button" data-action="chart-collapse" aria-expanded="${!state.chartCollapsed}" title="${state.chartCollapsed ? 'Show chart' : 'Hide chart'}">
            <span>Price Chart</span>
            <img class="ex26-accordion-arrow" src="assets/exodus26/icons/arrow-disclosure.svg" alt="">
          </button>
          ${state.chartCollapsed ? '' : `
          <div class="ex26-chart-body">
            <div class="chart-top">
              <div class="chart-price-group">
                <div class="chart-price">${fmtPrice(row.price)}<small>1 ${asset.symbol}</small></div>
                <div class="chart-change ${changeClass(change)}">${fmtChange(change)}<small>24h change</small></div>
              </div>
              <div class="chart-ranges" role="group" aria-label="Chart range">
                ${Object.keys(RANGE_META).map((range) => `<button class="chart-range${state.chartRange === range ? ' active' : ''}" type="button" data-action="chart-range" data-range="${range}">${range}</button>`).join('')}
              </div>
            </div>
            <div class="chart-shell">
              <div class="chart-yaxis" id="chartYAxis"></div>
              <div class="chart-canvas" id="priceChart">
                <div class="chart-grid" id="chartGrid"></div>
                <svg class="chart-svg" id="chartSvg" viewBox="0 0 900 264" preserveAspectRatio="none" aria-hidden="true"></svg>
                <div class="chart-tooltip" id="chartTooltip"></div>
              </div>
            </div>
            <div class="chart-xaxis" id="chartXAxis"></div>
          </div>`}
        </div>

        <div class="ex26-wallet-section activity-block">
          ${assetTx.length ? `
          <div class="activity-head">
            <span class="activity-title">Recent activity</span>
            <button class="link-btn" type="button" data-action="open-activity">View all activity</button>
          </div>
          <div class="tx-list">
            ${assetTx.map((tx) => renderTxRow(tx, { assetId: asset.id })).join('')}
          </div>` : `<div class="activity-empty">No ${asset.name} Transactions</div>`}
        </div>
      </div>
    </div>
  </section>`;
}

/* --------------------------------------------------------------------------
   Price chart
   -------------------------------------------------------------------------- */

function formatAxisDate(date, range) {
  if (range === '1D') return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (range === '1Y' || range === '6M') return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatTooltipDate(date, range) {
  if (range === '1D') return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  if (range === '1Y') return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return date.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function initChart() {
  if (!chartCtx || state.tab !== 'wallet' || state.chartCollapsed) return;
  const canvas = document.getElementById('priceChart');
  const svg = document.getElementById('chartSvg');
  const axisY = document.getElementById('chartYAxis');
  const axisX = document.getElementById('chartXAxis');
  const grid = document.getElementById('chartGrid');
  const tooltip = document.getElementById('chartTooltip');
  if (!canvas || !svg || !axisY || !axisX || !grid || !tooltip) return;

  const width = Math.max(260, Math.round(canvas.clientWidth || 900));
  const height = 264;
  const topPad = 9;
  const bottomPad = 9;
  const config = RANGE_META[chartCtx.range] || RANGE_META['1Y'];
  const asset = ASSET_MAP[chartCtx.assetId];
  let changePercent;
  if (chartCtx.range === '1D') changePercent = chartCtx.change;
  else changePercent = asset.chg[config.changeKey];
  const values = generateSeries(chartCtx.assetId, chartCtx.range, config.points, chartCtx.price, changePercent);
  const times = seriesDates(chartCtx.range, config.points);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const spanRaw = rawMax - rawMin || rawMax * 0.01 || 1;
  const min = rawMin - spanRaw * 0.07;
  const max = rawMax + spanRaw * 0.07;
  const span = max - min;
  const plotH = height - topPad - bottomPad;

  const pointAt = (index) => {
    const x = (index / (values.length - 1)) * width;
    const y = topPad + ((max - values[index]) / span) * plotH;
    return { x, y };
  };

  const linePath = values
    .map((value, index) => {
      const point = pointAt(index);
      return `${index === 0 ? 'M' : 'L'}${point.x.toFixed(2)} ${point.y.toFixed(2)}`;
    })
    .join(' ');
  const areaPath = `${linePath} L${width} ${height - bottomPad} L0 ${height - bottomPad} Z`;
  const end = pointAt(values.length - 1);

  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.style.setProperty('--chart-color', chartCtx.color);
  svg.innerHTML = `<defs>
      <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${chartCtx.color}" stop-opacity="0.24"/>
        <stop offset="70%" stop-color="${chartCtx.color}" stop-opacity="0.055"/>
        <stop offset="100%" stop-color="${chartCtx.color}" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <path d="${areaPath}" fill="url(#chartFill)"/>
    <path class="chart-glow" d="${linePath}"/>
    <path class="chart-line" d="${linePath}" style="--chart-color:${chartCtx.color}"/>
    <circle class="chart-end-dot" cx="${end.x}" cy="${end.y}" r="3.5" style="--chart-color:${chartCtx.color}"/>
    <line class="chart-hover-line" id="chartHoverLine" x1="0" y1="0" x2="0" y2="0" style="display:none"/>
    <circle class="chart-hover-dot" id="chartHoverDot" cx="0" cy="0" r="4.5" style="display:none; --chart-color:${chartCtx.color}"/>`;

  grid.innerHTML = [0, 25, 50, 75, 100]
    .map((pct) => `<i style="top:${topPad + (plotH * pct) / 100}px"></i>`)
    .join('');

  const tickCount = 4;
  axisY.innerHTML = Array.from({ length: tickCount }, (_, index) => {
    const fraction = index / (tickCount - 1);
    const value = max - span * fraction;
    const top = topPad + plotH * fraction;
    return `<span style="top:${top}px">${fmtPrice(value)}</span>`;
  }).join('');

  const labelCount = width < 480 ? 4 : 5;
  axisX.innerHTML = Array.from({ length: labelCount }, (_, index) => {
    const fraction = index / (labelCount - 1);
    const dateIndex = Math.round(fraction * (times.length - 1));
    return `<span>${formatAxisDate(times[dateIndex], chartCtx.range)}</span>`;
  }).join('');

  const hoverLine = document.getElementById('chartHoverLine');
  const hoverDot = document.getElementById('chartHoverDot');
  chartHovering = false;

  const moveHandler = (event) => {
    chartHovering = true;
    const rect = canvas.getBoundingClientRect();
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const index = Math.round(ratio * (values.length - 1));
    const point = pointAt(index);
    if (hoverLine) {
      hoverLine.setAttribute('x1', point.x);
      hoverLine.setAttribute('x2', point.x);
      hoverLine.setAttribute('y1', 0);
      hoverLine.setAttribute('y2', height);
      hoverLine.style.display = '';
    }
    if (hoverDot) {
      hoverDot.setAttribute('cx', point.x);
      hoverDot.setAttribute('cy', point.y);
      hoverDot.style.display = '';
    }
    const tooltipLeft = Math.min(width - 64, Math.max(64, point.x));
    tooltip.style.left = `${tooltipLeft}px`;
    tooltip.style.top = `${Math.max(48, point.y - 12)}px`;
    tooltip.innerHTML = `<div class="chart-tooltip-date">${formatTooltipDate(times[index], chartCtx.range)}</div><div class="chart-tooltip-price">${fmtPrice(values[index])} <span style="color:#7d818c;font-weight:400">${currencyCode()}</span></div>`;
    tooltip.classList.add('is-on');
  };

  const leaveHandler = () => {
    chartHovering = false;
    tooltip.classList.remove('is-on');
    if (hoverLine) hoverLine.style.display = 'none';
    if (hoverDot) hoverDot.style.display = 'none';
  };

  canvas.onpointermove = moveHandler;
  canvas.onpointerleave = leaveHandler;
}

/* --------------------------------------------------------------------------
   Token picker
   -------------------------------------------------------------------------- */

function pickerAssets(kind) {
  if (kind === 'from') {
    return heldRows()
      .filter((row) => row.qty > 0)
      .sort((a, b) => b.value - a.value);
  }
  return ASSET_LIBRARY.map((asset) => {
    const holding = holdingFor(asset.id);
    return decorate(asset, holding || null);
  }).sort((a, b) => {
    if ((b.value > 0) !== (a.value > 0)) return b.value > 0 ? 1 : -1;
    return a.name.localeCompare(b.name);
  });
}

function renderPicker(kind, selectedId) {
  if (state.picker !== kind) return '';
  const title = kind === 'from' ? 'Your assets' : 'Choose an asset';
  const assets = pickerAssets(kind);
  return `<div class="token-popover" data-picker="${kind}" role="listbox">
    <div class="token-popover-head">${title}</div>
    <div class="token-popover-list">
      ${assets.length ? assets.map((row) => `<button class="token-option${row.id === selectedId ? ' is-selected' : ''}" type="button" role="option" data-action="pick-token" data-picker="${kind}" data-asset="${row.id}">
        <img src="${row.icon}" alt="">
        <span class="token-option-text">
          <span class="token-option-name">${row.name}</span>
          <span class="token-option-ticker">${row.symbol}</span>
        </span>
        <span class="token-option-bal">${row.qty > 0 ? `${fmtQty(row.qty, row)} ${row.symbol}` : '—'}</span>
      </button>`).join('') : `<div class="palette-empty">No held assets to swap.</div>`}
    </div>
  </div>`;
}

/* --------------------------------------------------------------------------
   Swap view
   -------------------------------------------------------------------------- */

function parseAmount(value) {
  const clean = String(value == null ? '' : value).replace(/,/g, '').trim();
  if (!clean) return 0;
  const number = Number(clean);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

const MIN_SWAP_USD = 20;

function minSwapTolerance(fromPrice) {
  return Math.max(0.01, fromPrice * 1e-8 + 0.001);
}

function swapQuote() {
  ensureSwapAssets();
  const fromAsset = ASSET_MAP[state.swapFrom];
  const toAsset = ASSET_MAP[state.swapTo];
  const fromPrice = priceFor(fromAsset.id);
  const toPrice = priceFor(toAsset.id);
  const fromHolding = holdingFor(fromAsset.id);
  const balance = fromHolding ? fromHolding.qty : 0;
  const amount = parseAmount(state.swapAmount);
  const spread = 0.005;
  const inputValueUsd = amount * fromPrice;
  const outputValueUsd = inputValueUsd * (1 - spread);
  const outputAmount = toPrice > 0 ? outputValueUsd / toPrice : 0;
  const feeUsd = Math.min(fromAsset.feeUsd || 0, inputValueUsd * 0.02);
  const feeCrypto = fromPrice > 0 ? feeUsd / fromPrice : 0;
  const totalDebit = amount + feeCrypto;
  const insufficient = amount > 0 && totalDebit > balance + 1e-10;
  const belowMinimum = amount > 0 && inputValueUsd < MIN_SWAP_USD - minSwapTolerance(fromPrice);
  const valid = fromAsset.id !== toAsset.id && amount > 0 && !insufficient && !belowMinimum;
  let error = '';
  if (fromAsset.id === toAsset.id) error = 'Pick two different assets.';
  else if (amount > 0 && insufficient) error = `Not enough ${fromAsset.symbol}. You have ${fmtQty(balance, fromAsset)} ${fromAsset.symbol}.`;
  else if (amount > 0 && belowMinimum) error = `Minimum swap is about ${fmtMoney(MIN_SWAP_USD, { force: true })}.`;
  const rate = toPrice > 0 ? (fromPrice * (1 - spread)) / toPrice : 0;
  return {
    fromAsset, toAsset, fromPrice, toPrice, balance, amount, spread, inputValueUsd,
    outputValueUsd, outputAmount, feeUsd, feeCrypto, totalDebit, insufficient, valid, error, rate
  };
}

function updateSwapDynamic() {
  if (state.tab !== 'swap') return;
  const quote = swapQuote();
  const setText = (id, text) => {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  };

  const input = document.getElementById('swapAmountInput');
  if (input && document.activeElement !== input) input.value = state.swapAmount;

  const usd = document.getElementById('swapFromUsd');
  if (usd) {
    usd.textContent = fmtMoney(quote.inputValueUsd);
    usd.classList.toggle('is-error', quote.insufficient);
  }
  setText('swapToAmount', quote.outputAmount > 0 ? fmtQty(quote.outputAmount, quote.toAsset) : '0.00');
  setText('swapToUsd', fmtMoney(quote.outputValueUsd));
  const info = document.getElementById('swapInfo');
  if (info) {
    const infoHtml = swapInfoText(quote);
    info.hidden = !infoHtml;
    info.innerHTML = infoHtml;
  }
  setText('swapError', quote.error);
  const errorNode = document.getElementById('swapError');
  if (errorNode) errorNode.hidden = !quote.error;

  const submit = document.getElementById('swapSubmit');
  if (submit) {
    submit.disabled = !quote.valid;
    submit.textContent = swapSubmitLabel(quote);
  }
  document.querySelectorAll('[data-action="swap-segment"]').forEach((button) => {
    button.classList.toggle('active', state.swapSegment === button.dataset.segment);
  });
}

function swapInfoText(quote) {
  if (!(quote.amount > 0) || quote.fromAsset.id === quote.toAsset.id) return '';
  const feeLabel = isStockAsset(quote.fromAsset) ? 'Settlement fee' : `${quote.fromAsset.network} network fee`;
  const rate = quote.rate.toLocaleString('en-US', { maximumFractionDigits: 6 });
  const fee = `${fmtQty(quote.feeCrypto, quote.fromAsset)} ${quote.fromAsset.symbol} (${fmtMoney(quote.feeUsd)})`;
  return `1 ${quote.fromAsset.symbol} = ${rate} ${quote.toAsset.symbol}<span class="swap-info-sep">·</span>${feeLabel} ${fee}`;
}

function swapSubmitLabel(quote) {
  return quote.amount > 0 && quote.fromAsset.id !== quote.toAsset.id ? 'Exchange' : 'Enter amount';
}

function renderSwap() {
  ensureSwapAssets();
  const quote = swapQuote();
  const { fromAsset, toAsset } = quote;
  const fromHolding = holdingFor(fromAsset.id);
  const fromBalance = fromHolding ? fromHolding.qty : 0;
  const infoHtml = swapInfoText(quote);

  return `<section class="page view-enter swap-page">
    <div class="swap-shell">
      <div class="swap-card">
        <div class="swap-side swap-side-from">
          <div class="swap-have">I have ${fmtQty(fromBalance, fromAsset)} ${fromAsset.name}</div>
          <div class="swap-line">
            <div class="token-select-wrap">
              <button class="token-select${state.picker === 'from' ? ' is-open' : ''}" type="button" data-action="picker" data-picker="from" aria-haspopup="listbox" aria-expanded="${state.picker === 'from'}">
                <span class="token-icon"><img src="${fromAsset.icon}" alt="">${assetChainBadge(fromAsset)}</span>
                <span>${fromAsset.symbol}</span>
                ${UI.chevron}
              </button>
              ${renderPicker('from', fromAsset.id)}
            </div>
            <div class="amount-block">
              <input class="swap-amount-input" id="swapAmountInput" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0.00" value="${escapeHtml(state.swapAmount)}" aria-label="Amount to swap">
              <div class="swap-usd" id="swapFromUsd">${fmtMoney(quote.inputValueUsd)}</div>
            </div>
          </div>
        </div>

        <button class="swap-flip" type="button" data-action="swap-flip" title="Switch direction" aria-label="Switch swap direction"><svg viewBox="0 0 12 16" width="11" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.2 6 2.2l4 4M2 9.8l4 4 4-4"></path></svg></button>

        <div class="swap-side swap-side-to">
          <div class="swap-have">I want ${toAsset.name}</div>
          <div class="swap-line">
            <div class="token-select-wrap">
              <button class="token-select${state.picker === 'to' ? ' is-open' : ''}" type="button" data-action="picker" data-picker="to" aria-haspopup="listbox" aria-expanded="${state.picker === 'to'}">
                <span class="token-icon"><img src="${toAsset.icon}" alt="">${assetChainBadge(toAsset)}</span>
                <span>${toAsset.symbol}</span>
                ${UI.chevron}
              </button>
              ${renderPicker('to', toAsset.id)}
            </div>
            <div class="amount-block">
              <span class="swap-amount-static" id="swapToAmount">${quote.outputAmount > 0 ? fmtQty(quote.outputAmount, toAsset) : '0.00'}</span>
              <div class="swap-usd" id="swapToUsd">${fmtMoney(quote.outputValueUsd)}</div>
            </div>
          </div>
        </div>
      </div>

      <div class="swap-info" id="swapInfo"${infoHtml ? '' : ' hidden'}>${infoHtml}</div>

      <div class="swap-split" role="group" aria-label="Amount shortcuts">
        <button class="split-btn${state.swapSegment === 'min' ? ' active' : ''}" type="button" data-action="swap-segment" data-segment="min" title="Minimum swap (about $20)">MIN</button>
        <button class="split-btn${state.swapSegment === 'half' ? ' active' : ''}" type="button" data-action="swap-segment" data-segment="half">HALF</button>
        <button class="split-btn${state.swapSegment === 'all' ? ' active' : ''}" type="button" data-action="swap-segment" data-segment="all">MAX</button>
      </div>

      <button class="swap-submit" id="swapSubmit" type="button" data-action="swap-execute" ${quote.valid ? '' : 'disabled'}>${swapSubmitLabel(quote)}</button>
      <div class="swap-error" id="swapError"${quote.error ? '' : ' hidden'}>${escapeHtml(quote.error)}</div>
      <div class="swap-disclaimer">Swap services are available through third-party API providers.</div>
    </div>
  </section>`;
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function executeSwap() {
  const quote = swapQuote();
  if (!quote.valid) return;
  const { fromAsset, toAsset } = quote;

  let fromHolding = holdingFor(fromAsset.id);
  if (!fromHolding) return;
  fromHolding.qty = Math.max(0, fromHolding.qty - quote.amount - quote.feeCrypto);

  let toHolding = holdingFor(toAsset.id);
  if (!toHolding) {
    toHolding = { id: toAsset.id, qty: 0, price: basePriceFor(toAsset.id), change: baseChangeFor(toAsset.id) };
    state.holdings.push(toHolding);
  }
  toHolding.qty += quote.outputAmount;

  state.activity.unshift({
    id: newId('swap'),
    asset: fromAsset.id,
    type: 'swap',
    qty: quote.amount,
    toAsset: toAsset.id,
    toQty: quote.outputAmount,
    at: new Date().toISOString()
  });

  const soldAmount = quote.amount;
  const soldFee = quote.feeCrypto;
  const receivedAmount = quote.outputAmount;
  const soldValue = quote.inputValueUsd;
  const receivedValue = quote.outputValueUsd;
  const rateText = `1 ${fromAsset.symbol} = ${quote.rate.toLocaleString('en-US', { maximumFractionDigits: 6 })} ${toAsset.symbol}`;
  const feeText = `${fmtQty(soldFee, fromAsset)} ${fromAsset.symbol} (${fmtMoney(quote.feeUsd)})`;

  state.swapAmount = '';
  state.swapSegment = null;
  state.picker = null;
  saveState();
  render();

  openOverlay(`<div class="overlay" data-overlay="success">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Swap complete">
    <div class="notice-card">
      <div class="notice-icon green">${UI.check}</div>
      <h2 class="notice-title">Swap complete</h2>
      <p class="notice-text">Your exchange is complete. <strong>Your portfolio has been updated.</strong></p>
      <div class="detail-list">
        <div class="detail-row"><span>Sold</span><strong>${fmtQty(soldAmount, fromAsset)} ${fromAsset.symbol} · ${fmtMoney(soldValue)}</strong></div>
        <div class="detail-row"><span>Received</span><strong>${fmtQty(receivedAmount, toAsset)} ${toAsset.symbol} · ${fmtMoney(receivedValue)}</strong></div>
        <div class="detail-row"><span>Rate</span><strong>${rateText}</strong></div>
        <div class="detail-row"><span>Network fee</span><strong>${feeText}</strong></div>
      </div>
      <div class="notice-actions">
        <button class="btn btn-outline" type="button" data-action="go-tab" data-tab="portfolio">View portfolio</button>
        <button class="btn btn-primary" type="button" data-action="close-overlay">Done</button>
      </div>
    </div>
    </div>
  </div>`);
}

/* --------------------------------------------------------------------------
   Buy view
   -------------------------------------------------------------------------- */

function buyQuote() {
  const asset = ASSET_MAP[state.buyAsset] || ASSET_MAP.btc;
  const price = priceFor(asset.id);
  const localAmount = parseAmount(state.buyAmount);
  const usdAmount = localAmount / FIAT[state.currency].rate;
  const qty = price > 0 ? usdAmount / price : 0;
  const valid = localAmount > 0 && qty > 0;
  return { asset, price, localAmount, usdAmount, qty, valid };
}

const BUY_MAX_AMOUNT = 10000;

function updateBuyDynamic() {
  if (state.tab !== 'buy') return;
  const quote = buyQuote();
  const qtyNode = document.getElementById('buyReceiveQty');
  if (qtyNode) qtyNode.textContent = quote.qty > 0 ? fmtQty(quote.qty, quote.asset) : '0.00';
  const feeLine = document.getElementById('buyFeeLine');
  if (feeLine) feeLine.textContent = `1 ${quote.asset.symbol} ≈ ${fmtPrice(priceFor(quote.asset.id))} ${currencyCode()} (includes fee)`;
  const submit = document.getElementById('buySubmit');
  if (submit) submit.disabled = !quote.valid;
  document.querySelectorAll('[data-action="buy-chip"]').forEach((button) => {
    button.classList.toggle('active', Math.abs(Number(button.dataset.amount) - quote.localAmount) < 1e-9);
  });
}

const FIAT_NAMES = { USD: 'US Dollar', EUR: 'Euro', GBP: 'British Pound' };

function buyFiatIconMarkup(code = state.currency) {
  if (code === 'USD') return '<img src="assets/exodus26/icons/flag-us.svg" alt="">';
  return `<span class="buy-fiat-glyph">${FIAT[code].symbol}</span>`;
}

function renderBuy() {
  const quote = buyQuote();
  const { asset } = quote;
  const symbol = FIAT[state.currency].symbol;
  const quickAmounts = [100, 500];
  return `<section class="page view-enter buy-page">
    <div class="buy-shell">
      <div class="buy-card">
        <div class="buy-section buy-pay">
          <div class="buy-label">You pay</div>
          <div class="buy-row">
            <div class="buy-fiat-wrap">
              <button class="buy-fiat-select${buyCurrencyMenuOpen ? ' is-open' : ''}" type="button" data-action="buy-currency-toggle" data-currency="${currencyCode()}" aria-haspopup="listbox" aria-expanded="${buyCurrencyMenuOpen}" title="Currency: ${currencyCode()}">
                <span class="buy-fiat-icon">${buyFiatIconMarkup()}</span>
                <span class="buy-fiat-code">${currencyCode()}</span>
                ${UI.chevron}
              </button>
              ${buyCurrencyMenuOpen ? `<div class="buy-currency-menu" role="listbox" aria-label="Display currency">
                ${Object.keys(FIAT).map((code) => `<button class="buy-currency-option${code === state.currency ? ' is-active' : ''}" type="button" role="option" aria-selected="${code === state.currency}" data-action="buy-currency" data-currency="${code}">
                  <span class="buy-currency-icon">${buyFiatIconMarkup(code)}</span>
                  <span class="buy-currency-copy"><strong>${code}</strong><small>${FIAT_NAMES[code]}</small></span>
                  ${code === state.currency ? `<span class="buy-currency-check">${UI.check}</span>` : ''}
                </button>`).join('')}
              </div>` : ''}
            </div>
            <div class="buy-amount-wrap">
              <input class="buy-amount-input" id="buyAmountInput" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0.00" value="${escapeHtml(state.buyAmount)}" aria-label="Amount to spend">
            </div>
          </div>
        </div>
        <div class="buy-divider" aria-hidden="true"></div>
        <div class="buy-section buy-receive">
          <div class="buy-best-price" title="Exodus offers you the best price by searching through multiple on-ramp providers.">
            <span class="buy-best-main">Best Price</span><span class="buy-best-i">i</span>
          </div>
          <div class="buy-label">You receive</div>
          <div class="buy-row">
            <div class="token-select-wrap">
              <button class="token-select${state.picker === 'buyTo' ? ' is-open' : ''}" type="button" data-action="picker" data-picker="buyTo" aria-haspopup="listbox" aria-expanded="${state.picker === 'buyTo'}">
                <span class="token-icon"><img src="${asset.icon}" alt="">${assetChainBadge(asset)}</span>
                <span>${asset.symbol}</span>
                ${UI.chevron}
              </button>
              ${renderPicker('buyTo', asset.id)}
            </div>
            <div class="buy-amount-output" id="buyReceiveQty">${quote.qty > 0 ? fmtQty(quote.qty, asset) : '0.00'}</div>
          </div>
        </div>
      </div>

      <div class="buy-fee-line" id="buyFeeLine">1 ${asset.symbol} ≈ ${fmtPrice(priceFor(asset.id))} ${currencyCode()} (includes fee)</div>
      <div class="buy-provider">Debit Card with <span class="buy-provider-link">Blockchain</span></div>

      <div class="buy-presets" role="group" aria-label="Quick amounts">
        ${quickAmounts.map((amount) => `<button class="buy-chip${Math.abs(quote.localAmount - amount) < 1e-9 ? ' active' : ''}" type="button" data-action="buy-chip" data-amount="${amount}">${symbol}${amount}</button>`).join('')}
        <button class="buy-chip${Math.abs(quote.localAmount - BUY_MAX_AMOUNT) < 1e-9 ? ' active' : ''}" type="button" data-action="buy-chip" data-amount="${BUY_MAX_AMOUNT}" title="Maximum quick amount">MAX</button>
      </div>

      <button class="buy-submit" id="buySubmit" type="button" data-action="buy-execute" ${quote.valid ? '' : 'disabled'}>Continue</button>
    </div>
  </section>`;
}

function executeBuy() {
  const quote = buyQuote();
  if (!quote.valid) return;
  const { asset } = quote;
  let holding = holdingFor(asset.id);
  if (!holding) {
    holding = { id: asset.id, qty: 0, price: basePriceFor(asset.id), change: baseChangeFor(asset.id) };
    state.holdings.push(holding);
  }
  holding.qty += quote.qty;
  state.activity.unshift({
    id: newId('buy'),
    asset: asset.id,
    type: 'buy',
    qty: quote.qty,
    at: new Date().toISOString()
  });
  const localText = `${FIAT[state.currency].symbol}${quote.localAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currencyCode()}`;
  state.picker = null;
  saveState();
  render();

  openOverlay(`<div class="overlay" data-overlay="success">
    <div class="modal" role="dialog" aria-modal="true" aria-label="Purchase complete">
    <div class="notice-card">
      <div class="notice-icon green">${UI.check}</div>
      <h2 class="notice-title">Purchase complete</h2>
      <p class="notice-text">Your purchase is complete. <strong>Your portfolio has been updated.</strong></p>
      <div class="detail-list">
        <div class="detail-row"><span>Received</span><strong>${fmtQty(quote.qty, asset)} ${asset.symbol}</strong></div>
        <div class="detail-row"><span>Amount</span><strong>${localText}</strong></div>
        <div class="detail-row"><span>Market price</span><strong>${fmtPrice(quote.price)}</strong></div>
        <div class="detail-row"><span>Paid with</span><strong>Cash balance · ${localText}</strong></div>
      </div>
      <div class="notice-actions">
        <button class="btn btn-outline" type="button" data-action="go-tab" data-tab="portfolio">View portfolio</button>
        <button class="btn btn-primary" type="button" data-action="close-overlay">Done</button>
      </div>
    </div>
    </div>
  </div>`);
}

/* --------------------------------------------------------------------------
   Rewards view
   -------------------------------------------------------------------------- */

/* Staking Rewards (Exodus 26): fixed asset order, like the real grid. */
const STAKE_ORDER = ['sol', 'ada', 'pol', 'atom', 'eth', 'dot', 'avax', 'bnb'];
const STAKE_EARN_COLORS = {
  sol: '#23d18b', ada: '#4a86ff', pol: '#a26bff', atom: '#a8a3ff', eth: '#8f9cf5',
  dot: '#e858a0', avax: '#e84142', bnb: '#f0b90b'
};
const REWARDS_SORT_LABELS = { estimate: 'Estimate earnings', apy: 'APY', name: 'Asset name' };

function stakingAssetRows() {
  const rows = STAKE_ORDER
    .map((id) => ASSET_MAP[id])
    .filter((asset) => asset && asset.apy && asset.apy > 0)
    .map((asset) => {
      const earned = (state.activity || [])
        .filter((tx) => tx.asset === asset.id && tx.type === 'reward')
        .reduce((sum, tx) => sum + (Number(tx.qty) || 0), 0);
      return { asset, earned };
    });
  const mode = state.rewardsSort || 'estimate';
  // "Estimate earnings" keeps the featured order from Exodus 26 (Solana, Cardano, Polygon, Cosmos, ...).
  if (mode === 'apy') rows.sort((a, b) => b.asset.apy - a.asset.apy);
  else if (mode === 'name') rows.sort((a, b) => a.asset.name.localeCompare(b.asset.name));
  return rows;
}

function renderRewards() {
  const rows = stakingAssetRows();
  const view = state.rewardsView === 'list' ? 'list' : 'grid';
  const sortMode = REWARDS_SORT_LABELS[state.rewardsSort] ? state.rewardsSort : 'estimate';
  const sortLabel = REWARDS_SORT_LABELS[sortMode];
  const chevron = `<svg viewBox="0 0 20 20" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5.5 8 4.5 4.5L14.5 8"></path></svg>`;
  const iconGrid = `<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.35" aria-hidden="true"><rect x="3" y="3" width="5.2" height="5.2"></rect><rect x="11.8" y="3" width="5.2" height="5.2"></rect><rect x="3" y="11.8" width="5.2" height="5.2"></rect><rect x="11.8" y="11.8" width="5.2" height="5.2"></rect></svg>`;
  const iconList = `<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M4 5.5h12M4 10h12M4 14.5h12"></path></svg>`;

  return `<section class="page view-enter ex26-rewards-page">
    <div class="ex26-rewards">
      <div class="rewards-top">
        <div class="rewards-sort">
          <button class="rewards-sort-btn" type="button" data-action="rewards-sort-toggle" aria-haspopup="listbox" aria-expanded="${rewardsMenuOpen}">
            <span>${sortLabel}</span>${chevron}
          </button>
          ${rewardsMenuOpen ? `<div class="rewards-sort-menu" role="listbox">
            ${Object.keys(REWARDS_SORT_LABELS).map((key) => `<button class="rewards-sort-option${key === sortMode ? ' is-active' : ''}" type="button" role="option" aria-selected="${key === sortMode}" data-action="rewards-sort" data-by="${key}">${REWARDS_SORT_LABELS[key]}</button>`).join('')}
          </div>` : ''}
        </div>

        <div class="rewards-title-wrap">
          <h1 class="rewards-title">Staking Rewards</h1>
          <p class="rewards-sub">Choose an asset to start earning rewards.</p>
        </div>

        <div class="rewards-controls">
          <div class="rewards-view-toggle" role="group" aria-label="Layout">
            <button class="rewards-view-btn${view === 'grid' ? ' active' : ''}" type="button" data-action="rewards-view" data-view="grid" title="Grid view" aria-label="Grid view" aria-pressed="${view === 'grid'}">${iconGrid}</button>
            <button class="rewards-view-btn${view === 'list' ? ' active' : ''}" type="button" data-action="rewards-view" data-view="list" title="List view" aria-label="List view" aria-pressed="${view === 'list'}">${iconList}</button>
          </div>
          <button class="rewards-history-btn" type="button" data-action="rewards-history" title="History" aria-label="Rewards history">${EX26_ICONS.history}</button>
        </div>
      </div>

      <div class="rewards-cards${view === 'list' ? ' is-list' : ''}">
        ${rows.map(({ asset, earned }) => {
          const earnText = state.hidden ? '••••' : `+${earned > 0 ? fmtQty(earned, asset) : '0'} ${asset.symbol}`;
          const earnColor = STAKE_EARN_COLORS[asset.id] || asset.color || '#4fd1c5';
          const ticker = asset.name.toLowerCase() === asset.symbol.toLowerCase() ? '' : ` <span>(${asset.symbol})</span>`;
          return `<article class="stake-card" data-asset="${asset.id}">
            <div class="stake-icon"><img src="${asset.icon}" alt="${asset.name}" draggable="false">${assetChainBadge(asset)}</div>
            <div class="stake-name">${asset.name}${ticker}</div>
            <div class="stake-apy">${asset.apy.toFixed(2)}% APY</div>
            <div class="stake-earn-wrap">
              <div class="stake-earn-label">All-time earnings</div>
              <div class="stake-earn" style="color:${earnColor}">${earnText}</div>
            </div>
            <button class="stake-btn reward-claim" type="button" data-action="claim-reward" data-asset="${asset.id}" title="Adds one month of estimated staking rewards to your local balance">Stake</button>
          </article>`;
        }).join('')}
      </div>
    </div>
  </section>`;
}

function claimReward(assetId) {
  const holding = holdingFor(assetId);
  const asset = ASSET_MAP[assetId];
  if (!holding || !asset || !asset.apy || holding.qty <= 0) return 0;
  const rewardQty = (holding.qty * (asset.apy / 100)) / 12;
  if (!(rewardQty > 0)) return 0;
  holding.qty += rewardQty;
  state.activity.unshift({
    id: newId('reward'),
    asset: assetId,
    type: 'reward',
    qty: rewardQty,
    at: new Date().toISOString()
  });
  return rewardQty;
}

function claimOne(assetId) {
  const asset = ASSET_MAP[assetId];
  const rewardQty = claimReward(assetId);
  if (!(rewardQty > 0)) {
    if (asset) showToast(`No ${asset.name} balance to stake. Add a balance in Edit balances first.`, 'info');
    return;
  }
  saveState();
  render();
  showToast(`Staked ${fmtQty(rewardQty, asset)} ${asset.symbol} in local rewards (1 month estimate)`);
}

/* --------------------------------------------------------------------------
   Price alerts
   Alerts are local and compare the current price with your target.
   -------------------------------------------------------------------------- */

function updateAlertsBadge() {
  const badge = document.getElementById('alertBadge');
  const button = document.getElementById('alertsBtn');
  const count = Array.isArray(state.alerts) ? state.alerts.length : 0;
  if (badge) {
    badge.textContent = count > 9 ? '9+' : String(count);
    badge.hidden = count === 0;
  }
  if (button) {
    button.title = count ? `Price alerts (${count})` : 'Price alerts';
    button.setAttribute('aria-label', count ? `Price alerts, ${count} active` : 'Price alerts');
  }
}

function renderAlertsPopover() {
  const alerts = Array.isArray(state.alerts) ? state.alerts : [];
  const list = alerts.map((alert) => {
    const asset = ASSET_MAP[alert.asset];
    if (!asset) return '';
    return `<div class="alert-item" role="button" tabindex="0" data-action="open-asset" data-asset="${asset.id}">
      <img src="${asset.icon}" alt="">
      <div class="alert-copy">
        <div class="alert-title">${asset.symbol} ${alert.direction === 'above' ? 'above' : 'below'} <strong>${fmtPrice(alert.target)}</strong></div>
        <div class="alert-sub"><span class="alert-now" data-asset="${asset.id}">Now ${fmtPrice(priceFor(asset.id))}</span> · ${asset.name}</div>
      </div>
      <button class="alert-remove" type="button" data-action="remove-alert" data-id="${escapeHtml(alert.id)}" aria-label="Remove alert" title="Remove alert">${UI.close}</button>
    </div>`;
  }).join('');
  return `<div class="popover-head"><span class="popover-title">Price alerts</span><span class="popover-count">${alerts.length}</span></div>
    ${list ? `<div class="alert-list">${list}</div>` : `<div class="alert-empty">
      <div class="alert-empty-icon">${UI.bell}</div>
      <div class="alert-empty-title">No price alerts</div>
      <div class="alert-empty-text">Open any asset, click the <strong>•••</strong> menu and choose <strong>Set price alert</strong>.</div>
    </div>`}
    <div class="alert-foot">Price alerts are checked while the app is open.</div>`;
}

function refreshAlertsPopover() {
  const existing = document.querySelector('[data-popover="alerts"]');
  if (!existing || !alertsPopoverAnchor) return;
  positionPopover('alerts', renderAlertsPopover(), alertsPopoverAnchor);
}

function toggleAlertsMenu(anchor) {
  const root = ensurePopoverRoot();
  if (root.querySelector('[data-popover="alerts"]')) {
    closePopovers();
    return;
  }
  closePopovers();
  alertsPopoverAnchor = anchor;
  positionPopover('alerts', renderAlertsPopover(), anchor);
}

function removeAlert(id) {
  state.alerts = (state.alerts || []).filter((alert) => alert.id !== id);
  saveState();
  updateAlertsBadge();
  refreshAlertsPopover();
  const modalBody = document.querySelector('[data-overlay="alerts"] .alerts-modal-body');
  if (modalBody) modalBody.innerHTML = renderAlertsPopover();
}

function updateAlertPopoverPrices() {
  document.querySelectorAll('[data-popover="alerts"] .alert-now[data-asset]').forEach((node) => {
    node.textContent = `Now ${fmtPrice(priceFor(node.dataset.asset))}`;
  });
}

function formatAlertTargetInput(value) {
  const number = Number(value) || 0;
  if (number >= 100) return number.toFixed(2);
  if (number >= 1) return number.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  return number.toPrecision(4).replace(/0+$/, '').replace(/\.$/, '');
}

function openAlertModal(assetId) {
  const asset = ASSET_MAP[assetId];
  if (!asset) return;
  closePopovers();
  const localPrice = convertFiat(priceFor(assetId));
  openOverlay(`<div class="overlay" data-overlay="alert">
    <div class="modal alert-modal" role="dialog" aria-modal="true" aria-label="New price alert">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">New price alert</h2>
          <p class="modal-sub">Get a local alert when the price crosses your target.</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="modal-body">
        <div class="alert-asset-chip">
          <img src="${asset.icon}" alt="">
          <div>
            <div class="alert-asset-name">${asset.name}</div>
            <div class="alert-asset-sub">${asset.symbol} · ${assetClassLabel(asset)} · Now ${fmtPrice(priceFor(assetId))}</div>
          </div>
        </div>
        <div class="alert-direction" role="group" aria-label="Alert direction">
          <button class="segment-btn is-active" type="button" data-action="alert-direction" data-direction="above">Rises above</button>
          <button class="segment-btn" type="button" data-action="alert-direction" data-direction="below">Falls below</button>
        </div>
        <label class="alert-field-label" for="alertTargetInput">Target price (${currencyCode()})</label>
        <div class="alert-input-wrap">
          <span class="alert-input-symbol">${FIAT[state.currency].symbol}</span>
          <input class="alert-input" id="alertTargetInput" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${state.hidden ? '' : formatAlertTargetInput(localPrice * 1.03)}"${state.hidden ? ' placeholder="Enter target"' : ''} data-asset="${assetId}" aria-label="Target price">
        </div>
        <div class="alert-error" id="alertError" role="alert" hidden></div>
        <p class="alert-hint">Alerts are checked while the app is open and send no notifications outside this device.</p>
      </div>
      <div class="modal-foot">
        <button class="btn btn-quiet" type="button" data-action="close-overlay">Cancel</button>
        <button class="btn btn-primary" type="button" data-action="alert-save">Create alert</button>
      </div>
    </div>
  </div>`);
  const input = document.getElementById('alertTargetInput');
  if (input) {
    input.focus();
    input.select();
  }
}

function setAlertDirection(button) {
  const wrap = button.closest('.alert-direction');
  if (!wrap) return;
  wrap.querySelectorAll('.segment-btn').forEach((item) => item.classList.toggle('is-active', item === button));
  const input = document.getElementById('alertTargetInput');
  if (input) {
    if (state.hidden) {
      input.value = '';
    } else {
      const localPrice = convertFiat(priceFor(input.dataset.asset));
      const multiplier = button.dataset.direction === 'below' ? 0.97 : 1.03;
      input.value = formatAlertTargetInput(localPrice * multiplier);
    }
    const error = document.getElementById('alertError');
    if (error) error.hidden = true;
  }
}

function saveAlertFromModal() {
  const modal = document.querySelector('.overlay[data-overlay="alert"]');
  if (!modal) return;
  const input = document.getElementById('alertTargetInput');
  if (!input) return;
  const asset = ASSET_MAP[input.dataset.asset];
  if (!asset) return;
  const activeDirection = modal.querySelector('.alert-direction .segment-btn.is-active');
  const direction = activeDirection && activeDirection.dataset.direction === 'below' ? 'below' : 'above';
  const errorNode = document.getElementById('alertError');
  const showError = (message) => {
    if (errorNode) {
      errorNode.textContent = message;
      errorNode.hidden = false;
    }
    input.focus();
  };
  const localTarget = parseAmount(input.value);
  if (!(localTarget > 0)) {
    showError('Enter a target price above 0.');
    return;
  }
  const usdTarget = localTarget / FIAT[state.currency].rate;
  const current = priceFor(asset.id);
  const tolerance = Math.max(current * 1e-6, 1e-9);
  if (direction === 'above' && usdTarget <= current + tolerance) {
    showError(state.hidden ? 'For an upward alert, enter a target above the current price.' : `For an upward alert, enter a target above ${fmtPrice(current)}.`);
    return;
  }
  if (direction === 'below' && usdTarget >= current - tolerance) {
    showError(state.hidden ? 'For a downward alert, enter a target below the current price.' : `For a downward alert, enter a target below ${fmtPrice(current)}.`);
    return;
  }
  if ((state.alerts || []).some((alert) => alert.asset === asset.id && alert.direction === direction && Math.abs(alert.target - usdTarget) < tolerance)) {
    showError('You already have an alert at this price.');
    return;
  }
  state.alerts = state.alerts || [];
  state.alerts.push({ id: newId('alert'), asset: asset.id, direction, target: usdTarget, createdAt: new Date().toISOString() });
  saveState();
  closeOverlay();
  updateAlertsBadge();
  showToast(`Alert set: ${asset.symbol} ${direction} ${fmtPrice(usdTarget)}`);
}

function checkPriceAlerts() {
  if (!Array.isArray(state.alerts) || !state.alerts.length) return [];
  const triggered = [];
  state.alerts = state.alerts.filter((alert) => {
    const asset = ASSET_MAP[alert.asset];
    if (!asset) return false;
    const price = priceFor(alert.asset);
    const hit = alert.direction === 'above' ? price >= alert.target : price <= alert.target;
    if (hit) {
      triggered.push({ id: alert.id, asset: alert.asset, direction: alert.direction, target: alert.target, price });
      return false;
    }
    return true;
  });
  if (triggered.length) {
    saveState();
    updateAlertsBadge();
    refreshAlertsPopover();
  }
  return triggered;
}

function notifyTriggeredAlerts(triggered) {
  if (!triggered || !triggered.length) return;
  const alert = triggered[0];
  const asset = ASSET_MAP[alert.asset];
  if (!asset) return;
  const extra = triggered.length > 1 ? ` (+${triggered.length - 1} more)` : '';
  showToast(`${asset.name} crossed ${alert.direction} ${fmtPrice(alert.target)} — now ${fmtPrice(alert.price)}${extra}`, 'info');
}

/* --------------------------------------------------------------------------
   Activity details
   -------------------------------------------------------------------------- */

function openTxDetail(txId) {
  const tx = state.activity.find((item) => item.id === txId);
  if (!tx) return;
  const asset = ASSET_MAP[tx.asset];
  if (!asset) return;
  const meta = txTypeMeta(tx.type);
  const target = tx.toAsset ? ASSET_MAP[tx.toAsset] : null;
  let seed = hashString(`${tx.id || ''}-${tx.asset}-${tx.at || ''}`) || 1;
  let hash = '';
  for (let i = 0; i < 8; i += 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    hash += seed.toString(16).padStart(8, '0');
  }
  hash = hash.slice(0, 64);
  const detailRows = [];
  if (tx.type === 'swap' && target) {
    detailRows.push(['Sold', `${fmtQty(tx.qty, asset)} ${asset.symbol} · ${fmtMoney(tx.qty * priceFor(tx.asset))}`]);
    detailRows.push(['Received', `${fmtQty(tx.toQty, target)} ${target.symbol} · ${fmtMoney(tx.toQty * priceFor(tx.toAsset))}`]);
  } else {
    detailRows.push([tx.type === 'sent' ? 'Amount sent' : 'Amount', `${fmtQty(tx.qty, asset)} ${asset.symbol} · ${fmtMoney(tx.qty * priceFor(tx.asset))}`]);
  }
  detailRows.push(['Network', isStockAsset(asset) ? `${asset.network} · Instant settlement` : asset.network]);
  detailRows.push(['Network fee', fmtMoney(asset.feeUsd || 0)]);
  detailRows.push(['Date', new Date(tx.at).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })]);
  detailRows.push(['Confirmations', isStockAsset(asset) || tx.type === 'buy' || tx.type === 'reward' ? '—' : '148']);
  detailRows.push(['Status', 'Completed']);
  openOverlay(`<div class="overlay" data-overlay="tx-detail">
    <div class="modal tx-modal" role="dialog" aria-modal="true" aria-label="Activity details">
      <div class="modal-head">
        <div class="tx-modal-head">
          <span class="tx-type-icon t-${tx.type}">${meta.icon}</span>
          <div>
            <h2 class="modal-title">${escapeHtml(txTitle(tx))}</h2>
            <p class="modal-sub">${meta.label} · ${timeAgo(tx.at)}</p>
          </div>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="modal-body">
        <div class="tx-amount-hero">
          <img src="${asset.icon}" alt="">
          <div>
            <div class="tx-amount-hero-main">${fmtQty(tx.qty, asset)} ${asset.symbol}</div>
            <div class="tx-amount-hero-sub">${fmtMoney(tx.qty * priceFor(tx.asset))} at current price</div>
          </div>
          <span class="tx-detail-pill">Completed</span>
        </div>
        <div class="detail-list">
          ${detailRows.map(([label, value]) => `<div class="detail-row"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></div>`).join('')}
        </div>
        <div class="tx-hash-label">Transaction ID</div>
        <div class="tx-hash">${hash}</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-quiet" type="button" data-action="open-asset" data-asset="${asset.id}">View ${asset.symbol}</button>
        <button class="btn btn-primary" type="button" data-action="close-overlay">Done</button>
      </div>
    </div>
  </div>`);
}

/* --------------------------------------------------------------------------
   Overlays, popovers and settings
   -------------------------------------------------------------------------- */

function overlayRoot() {
  return document.getElementById('overlayRoot');
}

function openOverlay(html) {
  closePopovers();
  const root = overlayRoot();
  if (!root) return;
  root.innerHTML = html;
  document.body.classList.add('overlay-open');
}

function closeOverlay() {
  const root = overlayRoot();
  if (root) root.innerHTML = '';
  document.body.classList.remove('overlay-open');
  editorDraft = null;
}

function ensurePopoverRoot() {
  let root = document.getElementById('popoverRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'popoverRoot';
    document.body.appendChild(root);
  }
  return root;
}

function closePopovers() {
  const root = document.getElementById('popoverRoot');
  if (root) root.innerHTML = '';
  state.picker = null;
}

function showToast(message, kind = 'success') {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  root.innerHTML = `<div class="toast ${kind === 'info' ? 'info' : ''}"><span class="toast-dot">${kind === 'info' ? UI.info : UI.check}</span><span>${escapeHtml(message)}</span></div>`;
  window.clearTimeout(toastTimer);
  const node = root.firstElementChild;
  toastTimer = window.setTimeout(() => {
    if (!node) return;
    node.classList.add('is-leaving');
    window.setTimeout(() => {
      if (node.parentNode === root) root.innerHTML = '';
    }, 210);
  }, 2300);
}

function openNotice(kind, assetId) {
  const asset = assetId && ASSET_MAP[assetId] ? ASSET_MAP[assetId] : null;
  const isSend = kind === 'send';
  const symbol = asset ? asset.symbol : '';
  const title = isSend ? 'Sending is not available' : 'No receiving address';
  const body = isSend
    ? `Sending is turned off in this build. It never asks for a wallet address, recovery phrase or private key. <strong>No funds can leave this app.</strong>`
    : `This build does not create wallet addresses. It has no QR code or address to share and cannot receive crypto. <strong>No real funds can be held here.</strong>`;
  openOverlay(`<div class="overlay" data-overlay="notice">
    <div class="modal" role="dialog" aria-modal="true" aria-label="${title}">
      <div class="notice-card">
        <div class="notice-icon">${isSend ? UI.send : UI.receive}</div>
        <h2 class="notice-title">${title}${symbol ? ` <span class="muted" style="font-weight:400">for ${symbol}</span>` : ''}</h2>
        <p class="notice-text">${body}</p>
        <div class="notice-actions">
          <button class="btn btn-primary" type="button" data-action="close-overlay">Got it</button>
        </div>
      </div>
    </div>
  </div>`);
}

function filteredActivity() {
  const filter = state.activityFilter;
  const list = [...state.activity].sort((a, b) => new Date(b.at) - new Date(a.at));
  if (filter === 'all') return list;
  if (filter === 'swaps') return list.filter((tx) => tx.type === 'swap');
  if (filter === 'rewards') return list.filter((tx) => tx.type === 'reward');
  return list.filter((tx) => tx.type === filter);
}

function renderActivityList() {
  const rows = filteredActivity();
  if (!rows.length) return `<div class="activity-empty">Nothing here yet. Your swaps, buys and rewards will show up here.</div>`;
  return rows.map((tx) => renderTxRow(tx)).join('');
}

function refreshActivityModal() {
  const list = document.getElementById('activityList');
  if (list) list.innerHTML = renderActivityList();
  document.querySelectorAll('[data-action="activity-filter"]').forEach((button) => {
    button.classList.toggle('active', button.dataset.filter === state.activityFilter);
  });
}

function openActivityModal() {
  const filters = [
    ['all', 'All'],
    ['received', 'Received'],
    ['sent', 'Sent'],
    ['swaps', 'Swaps'],
    ['buy', 'Buys'],
    ['rewards', 'Rewards']
  ];
  openOverlay(`<div class="overlay" data-overlay="activity">
    <div class="modal modal-wide" role="dialog" aria-modal="true" aria-label="Activity">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">Activity</h2>
          <p class="modal-sub">Your local history and recent actions.</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="activity-filters">
        ${filters.map(([key, label]) => `<button class="filter-pill${state.activityFilter === key ? ' active' : ''}" type="button" data-action="activity-filter" data-filter="${key}">${label}</button>`).join('')}
      </div>
      <div class="modal-body" style="padding-top:0">
        <div class="activity-modal-list" id="activityList">${renderActivityList()}</div>
      </div>
    </div>
  </div>`);
}

function openSettings() {
  const themes = THEMES.map((theme) => `<button class="theme-card${state.theme === theme.id ? ' active' : ''}" type="button" data-action="set-theme" data-theme="${theme.id}">
    <span class="theme-swatch" style="--swatch-1:${theme.colors[0]}; --swatch-2:${theme.colors[1]}; --swatch-3:${theme.colors[2]}"></span>
    <span>${theme.label}</span>
  </button>`).join('');
  const currencies = Object.keys(FIAT).map((code) => `<button class="currency-btn${state.currency === code ? ' active' : ''}" type="button" data-action="set-currency" data-currency="${code}">${code}</button>`).join('');

  openOverlay(`<div class="drawer-overlay" data-overlay="settings">
    <aside class="drawer" role="dialog" aria-modal="true" aria-label="Settings">
      <div class="drawer-head">
        <div>
          <h2 class="drawer-title">Settings</h2>
          <p class="drawer-sub">Personalize your wallet</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close settings">${UI.close}</button>
      </div>
      <div class="drawer-body">
        <section class="settings-section">
          <div class="settings-label">Appearance</div>
          <div class="theme-grid">${themes}</div>
        </section>

        <section class="settings-section">
          <div class="settings-label">Display</div>
          <div class="currency-segment">${currencies}</div>
          <div style="height:8px"></div>
          <label class="switch-row">
            <span class="switch-copy"><span class="switch-title">Hide balances</span><span class="switch-desc">Masks every amount with dots. Shortcut: H</span></span>
            <input type="checkbox" data-setting="toggleHidden" ${state.hidden ? 'checked' : ''}>
            <span class="switch"></span>
          </label>
          <label class="switch-row">
            <span class="switch-copy"><span class="switch-title">Clean mode</span><span class="switch-desc">Hides edit buttons and labels for clean screenshots. Shortcut: P</span></span>
            <input type="checkbox" data-setting="toggleClean" ${state.clean ? 'checked' : ''}>
            <span class="switch"></span>
          </label>
        </section>

        <section class="settings-section">
          <div class="settings-label">Portfolio</div>
          <button class="settings-action" type="button" data-action="settings-edit">
            <span>Edit balances and prices<small>Type any amounts you want</small></span>
            ${UI.pencil}
          </button>
          <button class="settings-action" type="button" data-action="open-activity">
            <span>Activity history<small>Recent transactions and your activity</small></span>
            ${UI.receive}
          </button>
          <button class="settings-action" type="button" data-action="reset-demo">
            <span>Reset portfolio<small>Restore default balances and settings</small></span>
            ${UI.reset}
          </button>
        </section>

        <section class="settings-section">
          <div class="settings-label">Shortcuts</div>
          <p class="about-note" style="margin:0"><strong>1–5</strong> switch tabs · <strong>6</strong> markets · <strong>P</strong> clean mode · <strong>H</strong> hide balances · <strong>E</strong> edit portfolio · <strong>Ctrl+Q</strong> quick balance · <strong>Ctrl/⌘ K</strong> search · <strong>Esc</strong> close</p>
        </section>

        <section class="settings-section">
          <div class="settings-label">About</div>
          <span class="about-badge">${UI.info} Unofficial fan project</span>
          <p class="about-note">An unofficial, fan-made desktop interface for roleplay, screenshots and videos. Not affiliated with Exodus Movement, Inc. Exodus and the Exodus logo are trademarks of their owner. This app cannot hold, send or receive real crypto. It has no wallet keys, addresses or recovery phrase. Prices load from public sources (CoinGecko and Yahoo Finance) when online; balances, history and trades stay on this device.</p>
        </section>
      </div>
    </aside>
  </div>`);
}

function openAlertsModal() {
  closePopovers();
  openOverlay(`<div class="overlay" data-overlay="alerts">
    <div class="modal ex26-modal alerts-modal" role="dialog" aria-modal="true" aria-label="Price alerts">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">Price alerts</h2>
          <p class="modal-sub">Get a local alert when a price crosses your target.</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="modal-body alerts-modal-body">${renderAlertsPopover()}</div>
    </div>
  </div>`);
}

function openSupportModal() {
  closePopovers();
  const alertCount = Array.isArray(state.alerts) ? state.alerts.length : 0;
  openOverlay(`<div class="overlay" data-overlay="support">
    <div class="modal ex26-modal support-modal" role="dialog" aria-modal="true" aria-label="Support">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">Support</h2>
          <p class="modal-sub">Help, shortcuts and app information.</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="modal-body">
        <div class="support-links">
          <button class="support-row" type="button" data-action="open-alerts"><span class="support-row-icon">${UI.bell}</span><span class="support-row-copy"><strong>Price alerts</strong><small>${alertCount ? `${alertCount} active ${alertCount === 1 ? 'alert' : 'alerts'}` : 'Set alerts from any asset menu'}</small></span><span class="support-row-arrow">›</span></button>
          <button class="support-row" type="button" data-action="open-activity"><span class="support-row-icon">${UI.receive}</span><span class="support-row-copy"><strong>Activity history</strong><small>Recent transactions on this device</small></span><span class="support-row-arrow">›</span></button>
          <button class="support-row" type="button" data-action="open-settings"><span class="support-row-icon">${UI.info}</span><span class="support-row-copy"><strong>Settings</strong><small>Themes, currency, clean mode and reset</small></span><span class="support-row-arrow">›</span></button>
        </div>
        <div class="support-keys-title">Keyboard shortcuts</div>
        <div class="support-keys">
          <div><span>Switch tabs</span><span class="support-kbd-group"><kbd>1</kbd><span>–</span><kbd>5</kbd></span></div>
          <div><span>Open markets</span><span class="support-kbd-group"><kbd>6</kbd></span></div>
          <div><span>Search assets</span><span class="support-kbd-group"><kbd>Ctrl</kbd><span>+</span><kbd>K</kbd></span></div>
          <div><span>Edit balances</span><span class="support-kbd-group"><kbd>E</kbd></span></div>
          <div><span>Quick balance popup</span><span class="support-kbd-group"><kbd>Ctrl</kbd><span>+</span><kbd>Q</kbd></span></div>
          <div><span>Hide balances</span><span class="support-kbd-group"><kbd>H</kbd></span></div>
          <div><span>Clean mode</span><span class="support-kbd-group"><kbd>P</kbd></span></div>
        </div>
        <p class="about-note support-about">An unofficial, fan-made desktop interface for roleplay, screenshots and videos. Not affiliated with Exodus Movement, Inc. This app cannot hold, send or receive real crypto. It has no wallet keys, addresses or recovery phrase. Live prices come from public CoinGecko and Yahoo Finance feeds when online; balances and history stay local.</p>
      </div>
    </div>
  </div>`);
}

function openConfirmReset() {
  openOverlay(`<div class="overlay" data-overlay="confirm">
    <div class="modal" style="width:min(100%,430px)" role="dialog" aria-modal="true" aria-label="Reset portfolio">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">Reset the portfolio?</h2>
          <p class="modal-sub">Restores default balances, activity and settings on this device.</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="modal-body">
        <div class="confirm-text">This clears the balances and history saved on this device.</div>
      </div>
      <div class="modal-foot">
        <button class="btn btn-quiet" type="button" data-action="close-overlay">Cancel</button>
        <button class="btn btn-primary" type="button" data-action="confirm-reset">Reset portfolio</button>
      </div>
    </div>
  </div>`);
}

function resetDemo() {
  state = defaultState();
  liveMarket.clear();
  indexLive.clear();
  alertsPopoverAnchor = null;
  saveState();
  closePopovers();
  closeOverlay();
  render({ scrollTop: true });
  showToast('Portfolio reset', 'info');
}

/* --------------------------------------------------------------------------
   Portfolio editor
   -------------------------------------------------------------------------- */

function numToInput(value, digits = 8) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0';
  return number
    .toFixed(digits)
    .replace(/(\.\d*?)0+$/, '$1')
    .replace(/\.$/, '');
}

function detectPreset(rows) {
  const signature = (list) => list
    .filter((item) => item.qty > 0)
    .map((item) => `${item.id}:${Number(item.qty).toFixed(8)}`)
    .sort()
    .join('|');
  const current = signature(rows);
  for (const [key, preset] of Object.entries(PRESETS)) {
    if (signature(preset.holdings) === current) return key;
  }
  return null;
}

function editorAddOptions() {
  const used = new Set(editorDraft.rows.map((row) => row.id));
  const available = ASSET_LIBRARY.filter((asset) => !used.has(asset.id));
  if (!available.length) return `<option value="">All assets added</option>`;
  return `<option value="">Add an asset…</option>${available.map((asset) => `<option value="${asset.id}">${asset.name} (${asset.symbol})</option>`).join('')}`;
}

function renderEditorRows() {
  const rows = editorDraft.rows;
  if (!rows.length) {
    return `<div class="editor-empty">No assets yet. Pick a preset above or add an asset below.</div>`;
  }
  return rows.map((row, index) => {
    const asset = ASSET_MAP[row.id];
    return `<div class="editor-row" data-editor-index="${index}">
      <div class="editor-asset">
        <img src="${asset.icon}" alt="">
        <div style="min-width:0">
          <div class="editor-asset-name">${asset.name}</div>
          <div class="editor-asset-ticker">${asset.symbol}</div>
        </div>
      </div>
      <div class="input-wrap">
        <input class="editor-input has-suffix" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-editor-field="qty" value="${numToInput(row.qty)}" aria-label="${asset.name} amount">
        <span class="input-suffix">${asset.symbol}</span>
      </div>
      <div class="input-wrap">
        <input class="editor-input" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-editor-field="price" value="${numToInput(row.price, 8)}" aria-label="${asset.name} price in USD">
      </div>
      <div class="input-wrap">
        <input class="editor-input has-suffix" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" data-editor-field="change" value="${numToInput(row.change, 2)}" aria-label="${asset.name} 24 hour change">
        <span class="input-suffix">%</span>
      </div>
      <button class="editor-remove" type="button" data-action="editor-remove" data-index="${index}" title="Remove ${asset.name}" aria-label="Remove ${asset.name}">${UI.close}</button>
    </div>`;
  }).join('');
}

function openEditor() {
  closePopovers();
  const rows = [...state.holdings]
    .sort((a, b) => b.qty * b.price - a.qty * a.price)
    .map((row) => ({ id: row.id, qty: row.qty, price: row.price, change: row.change }));
  editorDraft = { rows, preset: detectPreset(rows) };

  openOverlay(`<div class="overlay" data-overlay="editor">
    <div class="modal modal-editor" role="dialog" aria-modal="true" aria-label="Edit portfolio">
      <div class="modal-head">
        <div>
          <h2 class="modal-title">Edit portfolio</h2>
          <p class="modal-sub">Change balances, prices and 24h moves. Values are in USD and stay on this device.</p>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close editor">${UI.close}</button>
      </div>
      <div class="editor-presets">
        ${Object.entries(PRESETS).map(([key, preset]) => `<button class="preset-btn${editorDraft.preset === key ? ' active' : ''}" type="button" data-action="editor-preset" data-preset="${key}"><strong>${preset.label}</strong><small>${preset.hint}</small></button>`).join('')}
      </div>
      <div class="editor-toolbar">
        <div class="editor-hint">Changes apply only when you press <strong>Apply changes</strong>. Use the 24h % column to make gainers or losers.</div>
        <div class="editor-add">
          <select class="dark-select" id="editorAddSelect" aria-label="Choose an asset to add">${editorAddOptions()}</select>
          <button class="btn btn-outline" type="button" data-action="editor-add" style="min-height:32px;padding:0 11px">${UI.plus} Add</button>
        </div>
      </div>
      <div class="editor-table-wrap">
        <div class="editor-head"><span>Asset</span><span>Amount</span><span>Price (USD)</span><span>24h %</span><span></span></div>
        <div id="editorRows">${renderEditorRows()}</div>
      </div>
      <div class="editor-error" id="editorError" role="alert" hidden></div>
      <div class="editor-foot">
        <div>
          <div class="editor-total-label">Portfolio value</div>
          <div class="editor-total" id="editorTotal">—</div>
        </div>
        <div class="editor-foot-actions">
          <button class="btn btn-quiet" type="button" data-action="close-overlay">Cancel</button>
          <button class="btn btn-primary" id="editorApply" type="button" data-action="editor-apply">Apply changes</button>
        </div>
      </div>
    </div>
  </div>`);
  updateEditorSummary();
}

function draftTotal() {
  if (!editorDraft) return 0;
  return editorDraft.rows.reduce((sum, row) => sum + Math.max(0, row.qty) * Math.max(0, row.price), 0);
}

function updateEditorSummary() {
  if (!editorDraft) return;
  const errorNode = document.getElementById('editorError');
  if (errorNode) errorNode.hidden = true;
  const node = document.getElementById('editorTotal');
  if (!node) return;
  const count = editorDraft.rows.filter((row) => row.qty > 0).length;
  node.innerHTML = `${fmtMoney(draftTotal(), { force: true })} <small>${count} ${count === 1 ? 'asset' : 'assets'} with balance · ${currencyCode()}</small>`;
  document.querySelectorAll('[data-action="editor-preset"]').forEach((button) => {
    button.classList.toggle('active', button.dataset.preset === editorDraft.preset);
  });
}

function refreshEditorRows(focusQtyIndex = null) {
  if (!editorDraft) return;
  const rowsNode = document.getElementById('editorRows');
  const select = document.getElementById('editorAddSelect');
  if (rowsNode) rowsNode.innerHTML = renderEditorRows();
  if (select) {
    select.innerHTML = editorAddOptions();
    select.disabled = !ASSET_LIBRARY.some((asset) => !editorDraft.rows.some((row) => row.id === asset.id));
  }
  updateEditorSummary();
  if (focusQtyIndex != null) {
    const input = document.querySelector(`.editor-row[data-editor-index="${focusQtyIndex}"] [data-editor-field="qty"]`);
    if (input) {
      input.focus();
      input.select();
    }
  }
}

function handleEditorInput(input) {
  if (!editorDraft) return;
  const rowNode = input.closest('.editor-row');
  if (!rowNode) return;
  const index = Number(rowNode.dataset.editorIndex);
  const row = editorDraft.rows[index];
  if (!row) return;
  const field = input.dataset.editorField;
  const raw = input.value.replace(/,/g, '').trim();
  let value = raw === '' ? 0 : Number(raw);
  if (!Number.isFinite(value)) value = 0;
  if (field === 'qty') value = Math.max(0, value);
  if (field === 'price') value = Math.max(0, value);
  if (field === 'change') value = Math.max(-100, Math.min(10000, value));
  row[field] = value;
  editorDraft.preset = null;
  updateEditorSummary();
}

function applyEditorPreset(key) {
  const preset = PRESETS[key];
  if (!preset || !editorDraft) return;
  editorDraft.rows = preset.holdings.map((holding) => {
    const asset = ASSET_MAP[holding.id];
    return { id: holding.id, qty: holding.qty, price: asset.price, change: asset.chg.h24 };
  });
  editorDraft.preset = key;
  refreshEditorRows();
}

function addEditorAsset() {
  if (!editorDraft) return;
  const select = document.getElementById('editorAddSelect');
  const id = select ? select.value : '';
  if (!id || !ASSET_MAP[id]) return;
  if (editorDraft.rows.some((row) => row.id === id)) return;
  const asset = ASSET_MAP[id];
  editorDraft.rows.push({ id, qty: 0, price: asset.price, change: asset.chg.h24 });
  editorDraft.preset = null;
  refreshEditorRows(editorDraft.rows.length - 1);
}

function removeEditorAsset(index) {
  if (!editorDraft) return;
  if (!editorDraft.rows[index]) return;
  editorDraft.rows.splice(index, 1);
  editorDraft.preset = null;
  refreshEditorRows();
}

function applyEditor() {
  if (!editorDraft) return;
  const badIndex = editorDraft.rows.findIndex((row) => ASSET_MAP[row.id] && Number(row.qty) > 0 && !(Number(row.price) > 0));
  if (badIndex !== -1) {
    const bad = editorDraft.rows.filter((row) => ASSET_MAP[row.id] && Number(row.qty) > 0 && !(Number(row.price) > 0));
    const errorNode = document.getElementById('editorError');
    if (errorNode) {
      errorNode.textContent = `Set a price above 0 for ${bad.map((row) => ASSET_MAP[row.id].symbol).join(', ')} before applying.`;
      errorNode.hidden = false;
    }
    const priceInput = document.querySelector(`.editor-row[data-editor-index="${badIndex}"] [data-editor-field="price"]`);
    if (priceInput) {
      priceInput.focus();
      priceInput.select();
    }
    return;
  }
  const next = [];
  const seen = new Set();
  editorDraft.rows.forEach((row) => {
    const asset = ASSET_MAP[row.id];
    if (!asset || seen.has(row.id)) return;
    seen.add(row.id);
    const qty = Number.isFinite(Number(row.qty)) ? Math.max(0, Number(row.qty)) : 0;
    const price = Number.isFinite(Number(row.price)) && Number(row.price) > 0 ? Number(row.price) : asset.price;
    const change = Number.isFinite(Number(row.change)) ? Number(row.change) : asset.chg.h24;
    next.push({ id: row.id, qty, price, change });
  });
  state.holdings = next;
  saveState();
  closeOverlay();
  render();
  const count = next.filter((row) => row.qty > 0).length;
  showToast(`Portfolio updated — ${count} ${count === 1 ? 'asset' : 'assets'} with balance`);
}

/* --------------------------------------------------------------------------
   Quick balance popup (Ctrl+Q)
   A small dialog that changes the amount of one asset.
   -------------------------------------------------------------------------- */

function quickBalanceStartAsset() {
  if (state.tab === 'wallet' && ASSET_MAP[state.walletAsset]) return state.walletAsset;
  if (state.tab === 'swap' && ASSET_MAP[state.swapFrom]) return state.swapFrom;
  if (state.tab === 'buy' && ASSET_MAP[state.buyAsset]) return state.buyAsset;
  const held = heldRows();
  return held.length ? held[0].id : 'btc';
}

function quickBalanceOptions(selected) {
  const heldIds = new Set(state.holdings.map((holding) => holding.id));
  const assets = [...ASSET_LIBRARY].sort((a, b) => {
    const ah = heldIds.has(a.id) ? 0 : 1;
    const bh = heldIds.has(b.id) ? 0 : 1;
    if (ah !== bh) return ah - bh;
    return a.name.localeCompare(b.name);
  });
  return assets.map((asset) => `<option value="${asset.id}"${asset.id === selected ? ' selected' : ''}>${asset.name} (${asset.symbol})</option>`).join('');
}

function openQuickBalance() {
  if (hasOverlay()) return;
  closePopovers();
  buyCurrencyMenuOpen = false;
  const assetId = quickBalanceStartAsset();
  const asset = ASSET_MAP[assetId];
  const holding = holdingFor(assetId);
  const qty = holding ? holding.qty : 0;
  openOverlay(`<div class="overlay" data-overlay="quick-balance">
    <div class="modal quick-balance-modal" role="dialog" aria-modal="true" aria-labelledby="quickBalanceTitle">
      <div class="quick-balance-head">
        <div class="quick-balance-heading">
          <span class="quick-balance-icon" id="quickBalanceIcon"><img src="${asset.icon}" alt=""></span>
          <div>
            <h2 class="quick-balance-title" id="quickBalanceTitle">Edit balance</h2>
            <p class="quick-balance-sub">Type a new amount. Press <kbd>Ctrl</kbd>+<kbd>Q</kbd> to close.</p>
          </div>
        </div>
        <button class="modal-close" type="button" data-action="close-overlay" aria-label="Close">${UI.close}</button>
      </div>
      <div class="quick-balance-body">
        <label class="quick-balance-label" for="quickBalanceAsset">Asset</label>
        <div class="quick-balance-select-wrap">
          <select class="quick-balance-select" id="quickBalanceAsset">${quickBalanceOptions(assetId)}</select>
        </div>
        <label class="quick-balance-label" for="quickBalanceAmount">Amount you have</label>
        <div class="quick-balance-amount-wrap">
          <input class="quick-balance-input" id="quickBalanceAmount" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${escapeHtml(qty > 0 ? numToInput(qty, 8) : '')}" placeholder="0.00" aria-label="Amount you have">
          <span class="quick-balance-symbol" id="quickBalanceSymbol">${asset.symbol}</span>
        </div>
        <div class="quick-balance-value" id="quickBalanceValue">≈ ${fmtMoney(priceFor(asset.id) * qty, { force: true })}</div>
        <div class="quick-balance-error" id="quickBalanceError" role="alert" hidden></div>
      </div>
      <div class="quick-balance-foot">
        <button class="quick-balance-btn quick-balance-btn-cancel" type="button" data-action="close-overlay">Cancel</button>
        <button class="quick-balance-btn quick-balance-btn-save" type="button" data-action="quick-balance-save">Save balance</button>
      </div>
    </div>
  </div>`);
  const input = document.getElementById('quickBalanceAmount');
  if (input) {
    input.focus();
    input.select();
  }
}

function updateQuickBalancePreview() {
  const select = document.getElementById('quickBalanceAsset');
  const input = document.getElementById('quickBalanceAmount');
  const valueNode = document.getElementById('quickBalanceValue');
  const errorNode = document.getElementById('quickBalanceError');
  if (!select || !input || !valueNode) return;
  if (errorNode) errorNode.hidden = true;
  const asset = ASSET_MAP[select.value];
  if (!asset) return;
  const raw = input.value.replace(/,/g, '').trim();
  const number = raw === '' ? 0 : Number(raw);
  const qty = Number.isFinite(number) ? Math.max(0, number) : 0;
  valueNode.textContent = `≈ ${fmtMoney(priceFor(asset.id) * qty, { force: true })}`;
}

function refreshQuickBalanceAsset() {
  const select = document.getElementById('quickBalanceAsset');
  const input = document.getElementById('quickBalanceAmount');
  if (!select || !input) return;
  const asset = ASSET_MAP[select.value];
  if (!asset) return;
  const holding = holdingFor(asset.id);
  const qty = holding ? holding.qty : 0;
  input.value = qty > 0 ? numToInput(qty, 8) : '';
  const icon = document.getElementById('quickBalanceIcon');
  if (icon) icon.innerHTML = `<img src="${asset.icon}" alt="">`;
  const symbol = document.getElementById('quickBalanceSymbol');
  if (symbol) symbol.textContent = asset.symbol;
  updateQuickBalancePreview();
  input.focus();
  input.select();
}

function saveQuickBalance() {
  const select = document.getElementById('quickBalanceAsset');
  const input = document.getElementById('quickBalanceAmount');
  const errorNode = document.getElementById('quickBalanceError');
  if (!select || !input) return;
  const asset = ASSET_MAP[select.value];
  if (!asset) return;
  const raw = input.value.replace(/,/g, '').trim();
  const parsed = raw === '' ? 0 : Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    if (errorNode) {
      errorNode.textContent = 'Enter a number of 0 or more.';
      errorNode.hidden = false;
    }
    input.focus();
    input.select();
    return;
  }
  const qty = Number(parsed.toFixed(8));
  let holding = holdingFor(asset.id);
  if (holding) {
    holding.qty = qty;
  } else {
    state.holdings.push({ id: asset.id, qty, price: asset.price, change: asset.chg ? asset.chg.h24 : 0 });
  }
  saveState();
  closeOverlay();
  render();
  showToast(qty > 0 ? `${asset.name} balance set to ${numToInput(qty, 8)} ${asset.symbol}` : `${asset.name} balance set to 0`);
}

/* --------------------------------------------------------------------------
   Command palette
   -------------------------------------------------------------------------- */

function buildPaletteItems(query) {
  const q = String(query || '').trim().toLowerCase();
  const match = (text) => !q || text.toLowerCase().includes(q);
  const actions = [
    { group: 'Actions', kind: 'action', id: 'edit', label: 'Edit balances and prices', icon: UI.pencil },
    { group: 'Actions', kind: 'action', id: 'swap', label: 'Open Swap', icon: UI.swap },
    { group: 'Actions', kind: 'action', id: 'buy', label: 'Open Buy', icon: UI.plus },
    { group: 'Actions', kind: 'action', id: 'rewards', label: 'Open Rewards', icon: UI.reward },
    { group: 'Actions', kind: 'action', id: 'markets', label: 'Open Markets', icon: UI.bell },
    { group: 'Actions', kind: 'action', id: 'portfolio', label: 'Open Portfolio', icon: UI.walletSmall },
    { group: 'Actions', kind: 'action', id: 'clean', label: 'Toggle clean mode', icon: UI.sparkles },
    { group: 'Actions', kind: 'action', id: 'hidden', label: 'Hide or show balances', icon: UI.info },
    { group: 'Actions', kind: 'action', id: 'activity', label: 'Activity history', icon: UI.receive },
    { group: 'Actions', kind: 'action', id: 'settings', label: 'Settings', icon: UI.info },
    { group: 'Actions', kind: 'action', id: 'reset', label: 'Reset portfolio', icon: UI.reset }
  ].filter((item) => match(item.label));

  const assets = allRows()
    .sort((a, b) => {
      if ((b.value > 0) !== (a.value > 0)) return b.value > 0 ? 1 : -1;
      return a.name.localeCompare(b.name);
    })
    .filter((row) => match(`${row.name} ${row.symbol}`))
    .slice(0, q ? 9 : 8)
    .map((row) => ({
      group: 'Assets',
      kind: 'asset',
      id: row.id,
      label: row.name,
      sub: row.symbol,
      meta: row.qty > 0 ? `${fmtQty(row.qty, row)} ${row.symbol}` : fmtPrice(row.price),
      iconUrl: row.icon
    }));

  return [...actions.slice(0, q ? 5 : 4), ...assets];
}

function renderPaletteList() {
  const list = document.getElementById('paletteList');
  if (!list) return;
  if (!paletteItems.length) {
    list.innerHTML = `<div class="palette-empty">No matches. Try an asset name, or “swap” or “edit”.</div>`;
    return;
  }
  let html = '';
  let lastGroup = '';
  paletteItems.forEach((item, index) => {
    if (item.group !== lastGroup) {
      html += `<div class="palette-group">${item.group}</div>`;
      lastGroup = item.group;
    }
    const icon = item.iconUrl
      ? `<img src="${item.iconUrl}" alt="">`
      : `<span class="palette-item-icon">${item.icon || UI.sparkles}</span>`;
    html += `<button class="palette-item${index === paletteIndex ? ' is-active' : ''}" type="button" data-action="palette-run" data-index="${index}">
      ${icon}
      <span class="palette-item-text">${escapeHtml(item.label)}${item.sub ? `<small>${escapeHtml(item.sub)}</small>` : ''}</span>
      <span class="palette-item-meta">${item.meta || ''}</span>
    </button>`;
  });
  list.innerHTML = html;
}

function updatePalette(query) {
  paletteItems = buildPaletteItems(query);
  paletteIndex = 0;
  renderPaletteList();
}

function openPalette() {
  closePopovers();
  paletteItems = [];
  paletteIndex = 0;
  openOverlay(`<div class="palette-overlay" data-overlay="palette">
    <div class="palette" role="dialog" aria-modal="true" aria-label="Search assets and actions">
      <div class="palette-input-row">
        ${UI.search}
        <input class="palette-input" id="paletteInput" type="text" autocomplete="off" spellcheck="false" placeholder="Search assets or actions…" aria-label="Search">
        <span class="palette-key">ESC</span>
      </div>
      <div class="palette-list" id="paletteList"></div>
    </div>
  </div>`);
  updatePalette('');
  const input = document.getElementById('paletteInput');
  if (input) input.focus();
}

function executePaletteItem(index) {
  const item = paletteItems[index];
  if (!item) return;
  closeOverlay();
  if (item.kind === 'asset') {
    openWalletAsset(item.id);
    return;
  }
  if (item.id === 'edit') openEditor();
  else if (item.id === 'swap' || item.id === 'buy' || item.id === 'rewards' || item.id === 'portfolio' || item.id === 'markets') setTab(item.id);
  else if (item.id === 'clean') toggleClean();
  else if (item.id === 'hidden') toggleHidden();
  else if (item.id === 'activity') openActivityModal();
  else if (item.id === 'settings') openSettings();
  else if (item.id === 'reset') openConfirmReset();
}

/* --------------------------------------------------------------------------
   Header popovers and small actions
   -------------------------------------------------------------------------- */

function hasOverlay() {
  const root = overlayRoot();
  return !!(root && root.innerHTML);
}

function positionPopover(name, html, anchor) {
  const root = ensurePopoverRoot();
  const rect = anchor.getBoundingClientRect();
  const top = Math.min(window.innerHeight - 70, Math.round(rect.bottom + 8));
  const right = Math.max(10, Math.round(window.innerWidth - rect.right));
  root.innerHTML = `<div class="header-popover" data-popover="${name}" style="top:${top}px;right:${right}px">${html}</div>`;
  const popover = root.querySelector('.header-popover');
  if (popover) {
    const box = popover.getBoundingClientRect();
    if (box.left < 10) {
      popover.style.right = 'auto';
      popover.style.left = '10px';
    } else if (box.right > window.innerWidth - 10) {
      popover.style.right = '10px';
      popover.style.left = 'auto';
    }
    if (box.bottom > window.innerHeight - 10) {
      popover.style.maxHeight = `${Math.max(180, window.innerHeight - top - 12)}px`;
      popover.style.overflowY = 'auto';
    }
  }
}

function toggleProfileMenu(anchor) {
  const root = ensurePopoverRoot();
  if (root.querySelector('[data-popover="profile"]')) {
    closePopovers();
    return;
  }
  closePopovers();
  positionPopover('profile', `
    <div class="popover-account">
      <span class="popover-avatar"><img src="assets/brand/exodus-symbol.svg" alt=""></span>
      <div>
        <div class="popover-account-name">Main Portfolio</div>
        <div class="popover-account-sub">Local profile</div>
      </div>
    </div>
    <button class="popover-item" type="button" data-action="edit-portfolio">${UI.pencil} Edit portfolio</button>
    <button class="popover-item" type="button" data-action="open-activity">${UI.receive} Activity</button>
    <button class="popover-item" type="button" data-action="open-settings">${UI.info} Settings</button>
    <button class="popover-item danger" type="button" data-action="reset-demo">${UI.reset} Reset portfolio</button>
  `, anchor);
}

function openAssetMenu(anchor, assetId) {
  const asset = ASSET_MAP[assetId];
  if (!asset) return;
  const root = ensurePopoverRoot();
  if (root.querySelector('[data-popover="asset"]')) {
    closePopovers();
    return;
  }
  closePopovers();
  positionPopover('asset', `
    <div class="popover-account">
      <span class="popover-avatar${asset.hexLogo ? ' is-hex' : ''}" style="background:linear-gradient(140deg, ${hexA(asset.color, 0.95)}, ${hexA(asset.color, 0.55)})"><img src="${asset.icon}" alt="" style="filter:none;object-fit:contain"></span>
      <div>
        <div class="popover-account-name">${asset.name}</div>
        <div class="popover-account-sub">${asset.symbol} · ${assetClassLabel(asset)}</div>
      </div>
    </div>
    <button class="popover-item" type="button" data-action="go-swap" data-asset="${asset.id}">${UI.swap} Swap ${asset.symbol}</button>
    <button class="popover-item" type="button" data-action="price-alert" data-asset="${asset.id}">${UI.bell} Set price alert</button>
    <button class="popover-item" type="button" data-action="open-alerts">${UI.bell} Price alerts${Array.isArray(state.alerts) && state.alerts.length ? ` (${state.alerts.length})` : ''}</button>
    <button class="popover-item" type="button" data-action="edit-portfolio">${UI.pencil} Edit balances</button>
    <button class="popover-item" type="button" data-action="open-activity">${UI.receive} View activity</button>
  `, anchor);
}

function toggleFavorite(assetId) {
  const asset = ASSET_MAP[assetId];
  if (!asset) return;
  const index = state.favorites.indexOf(assetId);
  let added;
  if (index >= 0) {
    state.favorites.splice(index, 1);
    added = false;
  } else {
    state.favorites.push(assetId);
    added = true;
  }
  saveState();
  render();
  showToast(`${asset.name} ${added ? 'added to' : 'removed from'} favorites`, 'info');
}

function toggleSort(key) {
  if (state.sort.key === key) state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
  else {
    state.sort.key = key;
    state.sort.dir = key === 'name' ? 'asc' : 'desc';
  }
  saveState();
  render();
}

function toggleMarketSort(key) {
  if (!['name', 'price', 'change', 'volume', 'd30', 'marketCap'].includes(key)) return;
  if (state.marketSort.key === key) {
    state.marketSort.dir = state.marketSort.dir === 'asc' ? 'desc' : 'asc';
  } else {
    state.marketSort.key = key;
    state.marketSort.dir = key === 'name' ? 'asc' : 'desc';
  }
  saveState();
  render();
}

function setSubtab(subtab) {
  if (!['overview', 'price', 'portfolio'].includes(subtab)) return;
  state.subtab = subtab;
  saveState();
  render();
}

function openWalletAsset(assetId) {
  if (!ASSET_MAP[assetId]) return;
  state.tab = 'wallet';
  state.walletAsset = assetId;
  state.walletFavoritesOnly = false;
  closePopovers();
  saveState();
  render({ scrollTop: true });
}

function startSwapWith(assetId) {
  if (!ASSET_MAP[assetId]) return;
  if (state.swapTo === assetId) state.swapTo = state.swapFrom;
  state.swapFrom = assetId;
  if (state.swapTo === assetId) state.swapTo = assetId === 'eth' ? 'sol' : 'eth';
  state.swapAmount = '';
  state.swapSegment = null;
  state.picker = null;
  state.tab = 'swap';
  saveState();
  render({ scrollTop: true });
}

function handleTokenPick(kind, assetId) {
  if (!ASSET_MAP[assetId]) return;
  state.picker = null;
  if (kind === 'from') {
    if (assetId !== state.swapFrom) {
      if (assetId === state.swapTo) state.swapTo = state.swapFrom;
      state.swapFrom = assetId;
      state.swapAmount = '';
      state.swapSegment = null;
    }
  } else if (kind === 'to') {
    if (assetId !== state.swapTo) {
      if (assetId === state.swapFrom) {
        state.swapFrom = state.swapTo;
        state.swapAmount = '';
        state.swapSegment = null;
      }
      state.swapTo = assetId;
    }
  } else if (kind === 'buyTo') {
    state.buyAsset = assetId;
  }
  saveState();
  render();
}

function flipSwap() {
  const oldFrom = state.swapFrom;
  state.swapFrom = state.swapTo;
  state.swapTo = oldFrom;
  state.swapAmount = '';
  state.swapSegment = null;
  state.picker = null;
  ensureSwapAssets();
  saveState();
  render();
}

function applySwapSegment(segment) {
  const quote = swapQuote();
  const { fromAsset, fromPrice } = quote;
  const fixedFeeCrypto = fromPrice > 0 ? (fromAsset.feeUsd || 0) / fromPrice : 0;
  const available = Math.max(0, quote.balance - fixedFeeCrypto);
  if (!(available > 0)) {
    showToast(`No ${fromAsset.symbol} available to swap`, 'info');
    return;
  }
  let amount = 0;
  if (segment === 'min') {
    if (available * fromPrice < MIN_SWAP_USD - minSwapTolerance(fromPrice)) {
      showToast(`Balance is below the ${fmtMoney(MIN_SWAP_USD, { force: true })} minimum swap`, 'info');
      return;
    }
    amount = Math.min(available, MIN_SWAP_USD / fromPrice);
  } else if (segment === 'half') amount = available * 0.5;
  else amount = available;
  if (!(amount > 0)) return;
  state.swapAmount = inputQty(amount);
  state.swapSegment = segment;
  saveState();
  updateSwapDynamic();
}

function setBuyAmount(amount) {
  state.buyAmount = (Number(amount) || 0).toFixed(2);
  const input = document.getElementById('buyAmountInput');
  if (input) input.value = state.buyAmount;
  saveState();
  updateBuyDynamic();
}

function toggleHidden() {
  state.hidden = !state.hidden;
  saveState();
  render();
  syncSettingsControls();
  showToast(state.hidden ? 'Balances hidden' : 'Balances shown', 'info');
}

function toggleClean() {
  state.clean = !state.clean;
  saveState();
  render();
  syncSettingsControls();
  showToast(state.clean ? 'Clean mode on — press P to exit' : 'Clean mode off', 'info');
}

function setTheme(themeId) {
  if (!THEMES.some((theme) => theme.id === themeId)) return;
  state.theme = themeId;
  saveState();
  renderHeader();
  syncSettingsControls();
  showToast(`Theme: ${THEMES.find((theme) => theme.id === themeId).label}`, 'info');
}

function setCurrency(code) {
  if (!FIAT[code]) return;
  state.currency = code;
  saveState();
  render();
  syncSettingsControls();
  showToast(`Display currency: ${code}`, 'info');
}

function cycleCurrency() {
  const codes = Object.keys(FIAT);
  const next = codes[(codes.indexOf(state.currency) + 1) % codes.length];
  setCurrency(next);
}

function syncSettingsControls() {
  document.querySelectorAll('.currency-btn').forEach((button) => {
    button.classList.toggle('active', button.dataset.currency === state.currency);
  });
  document.querySelectorAll('[data-action="set-theme"]').forEach((button) => {
    button.classList.toggle('active', button.dataset.theme === state.theme);
  });
  const hiddenInput = document.querySelector('[data-setting="toggleHidden"]');
  if (hiddenInput) hiddenInput.checked = state.hidden;
  const cleanInput = document.querySelector('[data-setting="toggleClean"]');
  if (cleanInput) cleanInput.checked = state.clean;
}

function afterRender() {
  if (state.tab === 'wallet') {
    const strip = document.querySelector('.wallet-strip');
    const activeTab = strip && strip.querySelector('.wallet-tab.active');
    if (strip && activeTab) {
      strip.scrollLeft = Math.max(0, activeTab.offsetLeft - (strip.clientWidth - activeTab.offsetWidth) / 2);
    }
    if (!state.chartCollapsed) initChart();
  }
}

/* --------------------------------------------------------------------------
   Event handling
   -------------------------------------------------------------------------- */

function handleAction(actionEl, event) {
  const action = actionEl.dataset.action;
  const assetId = actionEl.dataset.asset;
  if (state.picker && action !== 'picker' && action !== 'pick-token') {
    state.picker = null;
  }
  if (rewardsMenuOpen && action !== 'rewards-sort-toggle' && action !== 'rewards-sort') {
    rewardsMenuOpen = false;
  }
  if (buyCurrencyMenuOpen && action !== 'buy-currency-toggle' && action !== 'buy-currency') {
    buyCurrencyMenuOpen = false;
  }
  switch (action) {
    case 'tab':
    case 'go-tab':
      setTab(actionEl.dataset.tab);
      break;
    case 'buy-sell-tab':
      showToast('Selling is not available in this fan-made UI. Use Swap to exchange assets.', 'info');
      break;
    case 'buy-history':
      openActivityModal();
      break;
    case 'buy-currency-toggle':
      buyCurrencyMenuOpen = !buyCurrencyMenuOpen;
      state.picker = null;
      render({ keepBuyMenu: true });
      break;
    case 'buy-currency': {
      buyCurrencyMenuOpen = false;
      const code = actionEl.dataset.currency;
      if (code && FIAT[code] && code !== state.currency) setCurrency(code);
      else render();
      break;
    }
    case 'rewards-view':
      state.rewardsView = actionEl.dataset.view === 'list' ? 'list' : 'grid';
      saveState();
      render();
      break;
    case 'rewards-history':
      openActivityModal();
      break;
    case 'rewards-sort-toggle':
      rewardsMenuOpen = !rewardsMenuOpen;
      render();
      break;
    case 'rewards-sort':
      state.rewardsSort = REWARDS_SORT_LABELS[actionEl.dataset.by] ? actionEl.dataset.by : 'estimate';
      rewardsMenuOpen = false;
      saveState();
      render();
      break;
    case 'close-overlay':
      closeOverlay();
      break;
    case 'toggle-fav':
      toggleFavorite(assetId);
      break;
    case 'open-asset':
      closeOverlay();
      openWalletAsset(assetId);
      break;
    case 'market-filter':
      state.marketFilter = actionEl.dataset.filter;
      saveState();
      render();
      break;
    case 'market-show-all':
      state.marketFilter = 'all';
      saveState();
      render();
      break;
    case 'market-sort':
      toggleMarketSort(actionEl.dataset.key);
      break;
    case 'price-alert':
      openAlertModal(assetId);
      break;
    case 'alert-direction':
      setAlertDirection(actionEl);
      break;
    case 'alert-save':
      saveAlertFromModal();
      break;
    case 'remove-alert':
      removeAlert(actionEl.dataset.id);
      break;
    case 'open-tx':
      openTxDetail(actionEl.dataset.tx);
      break;
    case 'sort':
      toggleSort(actionEl.dataset.key);
      break;
    case 'subtab':
      setSubtab(actionEl.dataset.subtab);
      break;
    case 'edit-portfolio':
      closePopovers();
      openEditor();
      break;
    case 'clear-filters':
      state.favoritesOnly = false;
      state.withBalance = true;
      saveState();
      render();
      break;
    case 'toggle-btc':
      state.displayBtc = !state.displayBtc;
      render();
      break;
    case 'portfolio-range':
      state.portfolioRange = actionEl.dataset.range;
      saveState();
      render();
      break;
    case 'wallet-asset':
      state.walletAsset = assetId;
      state.picker = null;
      saveState();
      render();
      break;
    case 'wallet-fav-filter':
      state.walletFavoritesOnly = !state.walletFavoritesOnly;
      state.picker = null;
      saveState();
      render();
      break;
    case 'open-palette':
      openPalette();
      break;
    case 'asset-menu':
      openAssetMenu(actionEl, assetId);
      break;
    case 'go-swap':
      closePopovers();
      startSwapWith(assetId);
      break;
    case 'go-buy':
      closePopovers();
      state.buyAsset = assetId;
      state.tab = 'buy';
      state.picker = null;
      saveState();
      render({ scrollTop: true });
      break;
    case 'notice':
      openNotice(actionEl.dataset.notice, assetId);
      break;
    case 'chart-collapse':
      // Session-only, like Exodus 26: every reload starts with the chart closed.
      state.chartCollapsed = !state.chartCollapsed;
      render();
      break;
    case 'chart-range':
      state.chartRange = actionEl.dataset.range;
      saveState();
      render();
      break;
    case 'open-activity':
      closePopovers();
      openActivityModal();
      break;
    case 'activity-filter':
      state.activityFilter = actionEl.dataset.filter;
      refreshActivityModal();
      break;
    case 'picker': {
      const kind = actionEl.dataset.picker;
      const next = state.picker === kind ? null : kind;
      state.picker = next;
      render();
      break;
    }
    case 'pick-token':
      handleTokenPick(actionEl.dataset.picker, assetId);
      break;
    case 'swap-flip':
      flipSwap();
      break;
    case 'swap-segment':
      applySwapSegment(actionEl.dataset.segment);
      break;
    case 'swap-execute':
      executeSwap();
      break;
    case 'buy-chip':
      setBuyAmount(Number(actionEl.dataset.amount));
      break;
    case 'buy-execute':
      executeBuy();
      break;
    case 'claim-reward':
      claimOne(assetId);
      break;
    case 'quick-balance-save':
      saveQuickBalance();
      break;
    case 'set-theme':
      setTheme(actionEl.dataset.theme);
      break;
    case 'set-currency':
      setCurrency(actionEl.dataset.currency);
      break;
    case 'settings-edit':
      closeOverlay();
      openEditor();
      break;
    case 'reset-demo':
      closePopovers();
      openConfirmReset();
      break;
    case 'confirm-reset':
      resetDemo();
      break;
    case 'editor-preset':
      applyEditorPreset(actionEl.dataset.preset);
      break;
    case 'editor-add':
      addEditorAsset();
      break;
    case 'editor-remove':
      removeEditorAsset(Number(actionEl.dataset.index));
      break;
    case 'editor-apply':
      applyEditor();
      break;
    case 'palette-run':
      executePaletteItem(Number(actionEl.dataset.index));
      break;
    case 'open-settings':
      closePopovers();
      openSettings();
      break;
    case 'open-alerts':
      openAlertsModal();
      break;
    default:
      break;
  }
}

function onDocumentClick(event) {
  const actionEl = event.target.closest('[data-action]');
  const popRoot = document.getElementById('popoverRoot');
  const inPopover = event.target.closest('.header-popover');
  const isMenuTrigger = actionEl && actionEl.dataset.action === 'asset-menu';
  const inBuyCurrency = event.target.closest('.buy-fiat-wrap');

  if (buyCurrencyMenuOpen && !inBuyCurrency) {
    buyCurrencyMenuOpen = false;
    const refocusBuy = event.target && event.target.id === 'buyAmountInput';
    render();
    if (refocusBuy) {
      const input = document.getElementById('buyAmountInput');
      if (input) {
        input.focus();
        try { input.setSelectionRange(input.value.length, input.value.length); } catch (error) { /* non-text input */ }
      }
    }
    if (!actionEl) return;
  }

  if (state.picker && !event.target.closest('.token-select-wrap') && !actionEl) {
    state.picker = null;
    render();
    return;
  }

  if (popRoot && popRoot.innerHTML && !inPopover && !isMenuTrigger) {
    closePopovers();
  }

  if (!actionEl) {
    if (rewardsMenuOpen) {
      rewardsMenuOpen = false;
      render();
      return;
    }
    if (event.target.matches('.overlay, .drawer-overlay, .palette-overlay')) {
      closeOverlay();
    }
    return;
  }

  handleAction(actionEl, event);
}

function onDocumentInput(event) {
  const target = event.target;
  if (!target) return;
  if (target.id === 'swapAmountInput') {
    state.swapAmount = target.value;
    state.swapSegment = null;
    updateSwapDynamic();
    return;
  }
  if (target.id === 'buyAmountInput') {
    state.buyAmount = target.value;
    updateBuyDynamic();
    return;
  }
  if (target.id === 'quickBalanceAmount') {
    updateQuickBalancePreview();
    return;
  }
  if (target.matches && target.matches('[data-editor-field]')) {
    handleEditorInput(target);
    return;
  }
  if (target.id === 'paletteInput') {
    updatePalette(target.value);
  }
}

function onDocumentChange(event) {
  const target = event.target;
  if (!target || !target.dataset) return;
  if (target.id === 'quickBalanceAsset') {
    refreshQuickBalanceAsset();
    return;
  }
  const setting = target.dataset.setting;
  if (setting === 'withBalance') {
    state.withBalance = target.checked;
    saveState();
    render();
  } else if (setting === 'favoritesOnly') {
    state.favoritesOnly = target.checked;
    saveState();
    render();
  } else if (setting === 'toggleHidden') {
    toggleHidden();
  } else if (setting === 'toggleClean') {
    toggleClean();
  }
}

function movePalette(delta) {
  if (!paletteItems.length) return;
  paletteIndex = (paletteIndex + delta + paletteItems.length) % paletteItems.length;
  renderPaletteList();
  const active = document.querySelector('.palette-item.is-active');
  if (active && active.scrollIntoView) active.scrollIntoView({ block: 'nearest' });
}

function onDocumentKeydown(event) {
  const key = event.key;

  if (document.querySelector('.palette-overlay')) {
    if (key === 'Escape') {
      event.preventDefault();
      closeOverlay();
    } else if (key === 'ArrowDown') {
      event.preventDefault();
      movePalette(1);
    } else if (key === 'ArrowUp') {
      event.preventDefault();
      movePalette(-1);
    } else if (key === 'Enter') {
      event.preventDefault();
      executePaletteItem(paletteIndex);
    }
    return;
  }

  if (key === 'Escape') {
    if (buyCurrencyMenuOpen) {
      buyCurrencyMenuOpen = false;
      render();
      return;
    }
    if (rewardsMenuOpen) {
      rewardsMenuOpen = false;
      render();
      return;
    }
    const popRoot = document.getElementById('popoverRoot');
    if (popRoot && popRoot.innerHTML) {
      closePopovers();
      return;
    }
    if (state.picker) {
      state.picker = null;
      render();
      return;
    }
    if (hasOverlay()) closeOverlay();
    return;
  }

  const target = event.target;
  const activeTag = (document.activeElement && document.activeElement.tagName) || '';
  const typing = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT' || (document.activeElement && document.activeElement.isContentEditable);

  if ((event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === 'q') {
    event.preventDefault();
    if (document.querySelector('.quick-balance-modal')) {
      closeOverlay();
    } else if (!hasOverlay()) {
      if (buyCurrencyMenuOpen) {
        buyCurrencyMenuOpen = false;
        render();
      }
      openQuickBalance();
    }
    return;
  }

  if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'k') {
    event.preventDefault();
    if (!hasOverlay()) openPalette();
    return;
  }

  if (key === 'Enter' && event.target && event.target.id === 'quickBalanceAmount') {
    event.preventDefault();
    saveQuickBalance();
    return;
  }

  if (typing) return;

  const clickableRow = target && target.closest ? target.closest('.asset-row, .tx-row, .alert-item') : null;
  if ((key === 'Enter' || key === ' ') && clickableRow && event.target === clickableRow) {
    event.preventDefault();
    clickableRow.click();
    return;
  }

  if (hasOverlay()) return;

  if (key === '/') {
    event.preventDefault();
    openPalette();
    return;
  }

  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const lower = key.toLowerCase();
  if (/^[1-6]$/.test(lower)) {
    event.preventDefault();
    setTab(Number(lower) === 6 ? 'markets' : NAV_ITEMS[Number(lower) - 1].tab);
  } else if (lower === 'p') {
    event.preventDefault();
    toggleClean();
  } else if (lower === 'h') {
    event.preventDefault();
    toggleHidden();
  } else if (lower === 'e') {
    event.preventDefault();
    openEditor();
  }
}

/* --------------------------------------------------------------------------
   Desktop app window
   -------------------------------------------------------------------------- */

function applyWindowChrome() {
  // Only the desktop shell (preload.js) sets window.desktopApp. In a normal
  // browser tab this does nothing and the page keeps its normal layout.
  const bridge = window.desktopApp;
  if (!bridge) return;
  const root = document.documentElement;
  root.classList.add('app-window');
  // The desktop shell draws the window buttons at the top right. Keep the
  // top bar controls clear of them when the window is narrow.
  if (bridge.platform === 'darwin') root.classList.add('app-window-mac');
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

function init() {
  // Apply saved real prices and start the public price refresh before the first paint.
  startMarketRefresh();
  renderHeader();
  if (state.tab === 'wallet') ensureWalletAsset();
  if (state.tab === 'swap') ensureSwapAssets();
  render();

  const bind = (id, handler) => {
    const node = document.getElementById(id);
    if (node) node.addEventListener('click', handler);
  };

  bind('brandButton', () => setTab('portfolio'));
  bind('navBackBtn', () => setTab('portfolio'));
  bind('headerBalanceBtn', toggleHeaderCurrency);
  bind('lockBtn', toggleHidden);
  bind('alertsBtn', (event) => {
    event.stopPropagation();
    toggleAlertsMenu(event.currentTarget);
  });
  bind('historyBtn', openActivityModal);
  bind('supportBtn', openSupportModal);
  bind('currencyBtn', cycleCurrency);
  bind('settingsBtn', openSettings);
  bind('avatarBtn', (event) => {
    event.stopPropagation();
    toggleProfileMenu(event.currentTarget);
  });

  document.addEventListener('click', onDocumentClick);
  document.addEventListener('input', onDocumentInput);
  document.addEventListener('change', onDocumentChange);
  document.addEventListener('keydown', onDocumentKeydown);
  applyWindowChrome();
  startLiveMarket();

  let resizeFrame = null;
  window.addEventListener('resize', () => {
    if (resizeFrame) window.cancelAnimationFrame(resizeFrame);
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = null;
      if (state.tab === 'wallet' && !state.chartCollapsed) initChart();
    });
  });

  // When the window comes back to the front, refresh only if a scheduled slow
  // tick is already due. Alt-tabbing back must not force an early update.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !liveMarketStarted) return;
    if (Date.now() >= nextLiveTickAt) {
      performLiveTick();
      scheduleLiveMarket();
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
