'use strict';

/* ---------------------------------------------------------------------------
   Market data and portfolio presets.
   Prices, changes, market caps and volumes below are local fallback values.
   The app replaces them with public market quotes when it is online.
   --------------------------------------------------------------------------- */

const FIAT = {
  USD: { symbol: '$', code: 'USD', rate: 1 },
  EUR: { symbol: '€', code: 'EUR', rate: 0.921 },
  GBP: { symbol: '£', code: 'GBP', rate: 0.789 }
};

const ASSET_LIBRARY = [
  {
    id: 'btc', symbol: 'BTC', name: 'Bitcoin', icon: 'assets/coins/btc.png',
    color: '#FFC82D', network: 'Bitcoin', price: 103794.44,
    chg: { h24: 2.89, d7: 6.41, d30: 12.84, d90: 18.62, d180: 31.47, y1: 58.20 },
    apy: null, beta: 0.85, feeUsd: 0.16
  },
  {
    id: 'eth', symbol: 'ETH', name: 'Ethereum', icon: 'assets/coins/eth.png',
    color: '#7B8CFA', network: 'Ethereum', price: 2730.28,
    chg: { h24: 1.42, d7: 3.80, d30: 7.12, d90: 11.40, d180: 16.80, y1: 24.60 },
    apy: 2.64, beta: 1.00, feeUsd: 1.84
  },
  {
    id: 'sol', symbol: 'SOL', name: 'Solana', icon: 'assets/coins/sol.png',
    color: '#2DE3A0', network: 'Solana', price: 142.65,
    chg: { h24: 5.18, d7: 12.74, d30: 21.36, d90: 34.90, d180: 46.25, y1: 72.40 },
    apy: 5.21, beta: 1.25, feeUsd: 0.01
  },
  {
    id: 'xrp', symbol: 'XRP', name: 'XRP', icon: 'assets/coins/xrp.png',
    color: '#6BB8FF', network: 'XRP Ledger', price: 2.1350,
    chg: { h24: -0.84, d7: 1.92, d30: 14.62, d90: 28.44, d180: 41.70, y1: 96.35 },
    apy: null, beta: 1.15, feeUsd: 0.002
  },
  {
    id: 'ada', symbol: 'ADA', name: 'Cardano', icon: 'assets/coins/ada.png',
    color: '#5D7BFF', network: 'Cardano', price: 0.6184,
    chg: { h24: 0.67, d7: -2.44, d30: 5.18, d90: 12.92, d180: 3.44, y1: 31.80 },
    apy: 2.98, beta: 1.20, feeUsd: 0.17
  },
  {
    id: 'link', symbol: 'LINK', name: 'Chainlink', icon: 'assets/coins/link.png',
    color: '#5B8DEF', network: 'Ethereum', price: 14.86,
    chg: { h24: 3.46, d7: 8.10, d30: 15.78, d90: 22.55, d180: 36.10, y1: 64.25 },
    apy: null, beta: 1.10, feeUsd: 0.65
  },
  {
    id: 'avax', symbol: 'AVAX', name: 'Avalanche', icon: 'assets/coins/avax.png',
    color: '#FF5A5F', network: 'Avalanche', price: 22.41,
    chg: { h24: -1.27, d7: -4.60, d30: -8.24, d90: 2.12, d180: 11.40, y1: 18.30 },
    apy: 4.35, beta: 1.20, feeUsd: 0.04
  },
  {
    id: 'doge', symbol: 'DOGE', name: 'Dogecoin', icon: 'assets/coins/doge.png',
    color: '#D6B54B', network: 'Dogecoin', price: 0.1584,
    chg: { h24: 4.12, d7: 9.75, d30: 18.42, d90: 27.80, d180: 39.15, y1: 85.60 },
    apy: null, beta: 1.50, feeUsd: 0.08
  },
  {
    id: 'zec', symbol: 'ZEC', name: 'Zcash', icon: 'assets/coins/zec.png',
    color: '#F4B728', network: 'Zcash', price: 485.20,
    chg: { h24: 6.34, d7: 18.50, d30: 34.20, d90: 62.80, d180: 118.40, y1: 214.70 },
    apy: null, beta: 1.35, feeUsd: 0.12
  },
  {
    id: 'dot', symbol: 'DOT', name: 'Polkadot', icon: 'assets/coins/dot.png',
    color: '#FF4DA6', network: 'Polkadot', price: 4.28,
    chg: { h24: -0.58, d7: -1.84, d30: 3.14, d90: -5.22, d180: 8.70, y1: 14.45 },
    apy: 9.42, beta: 1.15, feeUsd: 0.03
  },
  {
    id: 'atom', symbol: 'ATOM', name: 'Cosmos', icon: 'assets/coins/atom.png',
    color: '#9BA0C9', network: 'Cosmos', price: 4.92,
    chg: { h24: 0.12, d7: -3.20, d30: -6.10, d90: -11.30, d180: -4.50, y1: 9.80 },
    apy: 18.07, beta: 1.15, feeUsd: 0.02
  },
  {
    id: 'usdc', symbol: 'USDC', name: 'USDC', icon: 'assets/coins/usdc.png',
    color: '#4A90E2', network: 'Ethereum', price: 1.00,
    chg: { h24: 0.00, d7: 0.01, d30: -0.01, d90: 0.00, d180: 0.02, y1: 0.00 },
    apy: null, beta: 0.02, feeUsd: 0.72, stable: true
  },
  {
    id: 'ltc', symbol: 'LTC', name: 'Litecoin', icon: 'assets/coins/ltc.png',
    color: '#9DA6B5', network: 'Litecoin', price: 96.20,
    chg: { h24: 1.05, d7: 2.80, d30: 5.60, d90: 9.40, d180: 14.80, y1: 27.90 },
    apy: null, beta: 1.00, feeUsd: 0.04
  },
  {
    id: 'bnb', symbol: 'BNB', name: 'BNB', icon: 'assets/coins/bnb.png',
    color: '#F3BA2F', network: 'BNB Smart Chain', price: 581.58,
    chg: { h24: 0.92, d7: 2.20, d30: 6.30, d90: 10.40, d180: 15.20, y1: 29.50 },
    apy: 1.92, beta: 0.90, feeUsd: 0.12
  },
  {
    id: 'trx', symbol: 'TRX', name: 'Tron', icon: 'assets/coins/trx.png',
    color: '#FF4D4D', network: 'Tron', price: 0.2864,
    chg: { h24: 0.44, d7: 1.12, d30: 2.80, d90: 6.40, d180: 9.20, y1: 17.60 },
    apy: 4.10, beta: 0.80, feeUsd: 0.01
  },
  {
    id: 'uni', symbol: 'UNI', name: 'Uniswap', icon: 'assets/coins/uni.png',
    color: '#FF4DA6', network: 'Ethereum', price: 7.92,
    chg: { h24: -2.15, d7: -3.90, d30: 1.80, d90: 7.20, d180: 12.40, y1: 22.10 },
    apy: 1.40, beta: 1.30, feeUsd: 0.90
  },
  {
    id: 'arb', symbol: 'ARB', name: 'Arbitrum', icon: 'assets/coins/arb.jpeg',
    color: '#4DA9F5', network: 'Arbitrum', price: 0.4182,
    chg: { h24: -1.84, d7: -5.30, d30: -9.60, d90: -14.20, d180: -6.80, y1: 8.40 },
    apy: null, beta: 1.40, feeUsd: 0.15
  },
  {
    id: 'op', symbol: 'OP', name: 'Optimism', icon: 'assets/coins/op.png',
    color: '#FF4D5A', network: 'Optimism', price: 0.7445,
    chg: { h24: -2.42, d7: -6.15, d30: -11.20, d90: -18.40, d180: -9.60, y1: 3.20 },
    apy: null, beta: 1.40, feeUsd: 0.12
  },
  {
    id: 'sui', symbol: 'SUI', name: 'Sui', icon: 'assets/coins/sui.jpeg',
    color: '#6FB6FF', network: 'Sui', price: 2.184,
    chg: { h24: 3.64, d7: 8.90, d30: 16.40, d90: 25.10, d180: 44.60, y1: 79.20 },
    apy: 2.10, beta: 1.30, feeUsd: 0.02
  },
  {
    id: 'pol', symbol: 'POL', name: 'Polygon', icon: 'assets/coins/pol.png',
    color: '#9B6DFF', network: 'Polygon', price: 0.2812,
    chg: { h24: -0.76, d7: -2.30, d30: -4.60, d90: -8.10, d180: 1.90, y1: 11.40 },
    apy: 4.83, beta: 1.20, feeUsd: 0.01
  },
  {
    id: 'aave', symbol: 'AAVE', name: 'Aave', icon: 'assets/coins/aave.png',
    color: '#C77DFF', network: 'Ethereum', price: 268.40,
    chg: { h24: 1.28, d7: 4.20, d30: 9.60, d90: 14.80, d180: 22.10, y1: 38.40 },
    apy: 3.80, beta: 1.10, feeUsd: 0.85
  },
  {
    id: 'shib', symbol: 'SHIB', name: 'Shiba Inu', icon: 'assets/coins/shib.png',
    color: '#FFA409', network: 'Ethereum', price: 0.00001284,
    chg: { h24: -1.12, d7: -3.40, d30: -5.20, d90: -9.80, d180: -2.60, y1: 14.70 },
    apy: null, beta: 1.50, feeUsd: 0.90
  },
  {
    id: 'pepe', symbol: 'PEPE', name: 'Pepe', icon: 'assets/coins/pepe.jpeg',
    color: '#6BCB3D', network: 'Ethereum', price: 0.00000742,
    chg: { h24: 2.84, d7: 7.10, d30: 13.60, d90: 19.40, d180: 28.30, y1: 61.50 },
    apy: null, beta: 1.50, feeUsd: 0.90
  },
  {
    id: 'near', symbol: 'NEAR', name: 'NEAR Protocol', icon: 'assets/coins/near.jpeg',
    color: '#45E0B7', network: 'NEAR', price: 2.315,
    chg: { h24: 1.96, d7: 5.40, d30: 11.20, d90: 18.60, d180: 27.40, y1: 48.20 },
    apy: 7.85, beta: 1.25, feeUsd: 0.01
  },
  {
    id: 'usdt', symbol: 'USDT', name: 'Tether USD', icon: 'assets/coins/usdt.png',
    color: '#26A17B', network: 'Tron', price: 1.00,
    chg: { h24: 0.00, d7: 0.00, d30: 0.01, d90: -0.01, d180: 0.00, y1: 0.01 },
    apy: null, beta: 0.02, feeUsd: 0.90, stable: true
  },
  /* Stock and ETF tokens. */
  {
    id: 'aapl', symbol: 'AAPL', name: 'Apple', icon: 'assets/stocks/aapl.svg',
    color: '#A7ADB8', network: 'Equity', price: 268.42, assetClass: 'stock', sector: 'Consumer tech',
    chg: { h24: 0.84, d7: 2.15, d30: 5.40, d90: 9.80, d180: 16.25, y1: 27.60 },
    apy: null, beta: 0.95, feeUsd: 0.59, marketCap: 3.96e12
  },
  {
    id: 'msft', symbol: 'MSFT', name: 'Microsoft', icon: 'assets/stocks/msft.svg',
    color: '#4BA3E3', network: 'Equity', price: 512.30, assetClass: 'stock', sector: 'Software',
    chg: { h24: 0.46, d7: 1.24, d30: 3.62, d90: 7.25, d180: 11.80, y1: 22.40 },
    apy: null, beta: 0.92, feeUsd: 0.75, marketCap: 3.81e12
  },
  {
    id: 'nvda', symbol: 'NVDA', name: 'NVIDIA', icon: 'assets/stocks/nvda.svg',
    color: '#76B900', network: 'Equity', price: 186.75, assetClass: 'stock', sector: 'Semiconductors',
    chg: { h24: 2.64, d7: 6.18, d30: 11.45, d90: 21.30, d180: 32.60, y1: 58.40 },
    apy: null, beta: 1.55, feeUsd: 0.69, marketCap: 4.58e12
  },
  {
    id: 'amzn', symbol: 'AMZN', name: 'Amazon', icon: 'assets/stocks/amzn.svg',
    color: '#FF9A2E', network: 'Equity', price: 241.80, assetClass: 'stock', sector: 'E-commerce',
    chg: { h24: 1.12, d7: 2.84, d30: 6.75, d90: 10.40, d180: 17.90, y1: 31.20 },
    apy: null, beta: 1.18, feeUsd: 0.79, marketCap: 2.58e12
  },
  {
    id: 'googl', symbol: 'GOOGL', name: 'Alphabet', icon: 'assets/stocks/googl.svg',
    color: '#4285F4', network: 'Equity', price: 207.65, assetClass: 'stock', sector: 'Internet',
    chg: { h24: 0.58, d7: 1.92, d30: 4.85, d90: 13.60, d180: 24.80, y1: 44.90 },
    apy: null, beta: 1.05, feeUsd: 0.65, marketCap: 2.54e12
  },
  {
    id: 'meta', symbol: 'META', name: 'Meta Platforms', icon: 'assets/stocks/meta.svg',
    color: '#3B82F6', network: 'Equity', price: 684.20, assetClass: 'stock', sector: 'Social media',
    chg: { h24: 1.86, d7: 4.32, d30: 8.90, d90: 15.75, d180: 23.40, y1: 39.80 },
    apy: null, beta: 1.22, feeUsd: 0.89, marketCap: 1.74e12
  },
  {
    id: 'tsla', symbol: 'TSLA', name: 'Tesla', icon: 'assets/stocks/tsla.svg',
    color: '#E82127', network: 'Equity', price: 432.90, assetClass: 'stock', sector: 'Automotive',
    chg: { h24: -1.74, d7: -3.86, d30: 2.95, d90: 14.20, d180: 28.50, y1: 52.30 },
    apy: null, beta: 1.75, feeUsd: 0.95, marketCap: 1.42e12
  },
  {
    id: 'avgo', symbol: 'AVGO', name: 'Broadcom', icon: 'assets/stocks/avgo.svg',
    color: '#D65A7A', network: 'Equity', price: 372.45, assetClass: 'stock', sector: 'Semiconductors',
    chg: { h24: 1.94, d7: 5.12, d30: 9.80, d90: 18.30, d180: 29.40, y1: 48.70 },
    apy: null, beta: 1.38, feeUsd: 0.85, marketCap: 1.76e12
  },
  {
    id: 'nflx', symbol: 'NFLX', name: 'Netflix', icon: 'assets/stocks/nflx.svg',
    color: '#E8545C', network: 'Equity', price: 118.70, assetClass: 'stock', sector: 'Streaming',
    chg: { h24: -0.64, d7: 0.92, d30: -2.15, d90: 4.84, d180: 9.60, y1: 18.90 },
    apy: null, beta: 1.25, feeUsd: 0.79, marketCap: 5.04e11
  },
  {
    id: 'amd', symbol: 'AMD', name: 'AMD', icon: 'assets/stocks/amd.svg',
    color: '#55C8B8', network: 'Equity', price: 214.35, assetClass: 'stock', sector: 'Semiconductors',
    chg: { h24: 2.18, d7: 4.94, d30: 8.25, d90: 16.90, d180: 25.70, y1: 41.50 },
    apy: null, beta: 1.62, feeUsd: 0.69, marketCap: 3.47e11
  },
  {
    id: 'coin', symbol: 'COIN', name: 'Coinbase', icon: 'assets/stocks/coin.svg',
    color: '#1652F0', network: 'Equity', price: 312.60, assetClass: 'stock', sector: 'Crypto exchange',
    chg: { h24: 3.24, d7: 8.75, d30: 14.60, d90: 22.40, d180: 34.80, y1: 66.20 },
    apy: null, beta: 1.85, feeUsd: 0.99, marketCap: 7.96e10
  },
  {
    id: 'mstr', symbol: 'MSTR', name: 'Strategy', icon: 'assets/stocks/mstr.svg',
    color: '#F59E0B', network: 'Equity', price: 248.90, assetClass: 'stock', sector: 'Bitcoin treasury',
    chg: { h24: 4.48, d7: 11.62, d30: 6.25, d90: -8.40, d180: 18.20, y1: 37.60 },
    apy: null, beta: 2.00, feeUsd: 1.10, marketCap: 7.20e10
  },
  {
    id: 'spy', symbol: 'SPY', name: 'SPDR S&P 500 ETF', icon: 'assets/stocks/spy.svg',
    color: '#E8B44C', network: 'ETF', price: 684.25, assetClass: 'etf', sector: 'Broad market',
    chg: { h24: 0.34, d7: 1.18, d30: 2.45, d90: 5.10, d180: 8.90, y1: 15.80 },
    apy: null, beta: 0.85, feeUsd: 0.45, marketCap: 6.82e11
  },
  {
    id: 'qqq', symbol: 'QQQ', name: 'Invesco QQQ Trust', icon: 'assets/stocks/qqq.svg',
    color: '#A78BFA', network: 'ETF', price: 612.80, assetClass: 'etf', sector: 'Large-cap tech',
    chg: { h24: 0.52, d7: 1.65, d30: 3.90, d90: 8.75, d180: 14.20, y1: 24.60 },
    apy: null, beta: 1.08, feeUsd: 0.55, marketCap: 3.94e11
  }
];

/* Fallback market caps for the crypto assets (USD). */
const SAMPLE_MARKET_CAPS = {
  btc: 2.08e12, eth: 3.296e11, sol: 6.98e10, xrp: 1.284e11, ada: 2.24e10, link: 9.4e9,
  avax: 9.5e9, doge: 2.41e10, zec: 7.9e9, dot: 6.8e9, atom: 1.9e9, usdc: 6.12e10,
  ltc: 7.4e9, bnb: 8.47e10, trx: 2.48e10, uni: 4.8e9, arb: 2.1e9, op: 1.3e9,
  sui: 7.8e9, pol: 2.9e9, aave: 4.1e9, shib: 7.6e9, pepe: 3.1e9, near: 2.9e9, usdt: 1.185e11
};
/* Sample 24h volume. Stocks and ETFs use shares; crypto uses USD. */
const SAMPLE_VOLUMES = {
  aapl: 52.4e6, msft: 21.8e6, nvda: 198.4e6, amzn: 38.5e6, googl: 28.2e6, meta: 15.6e6,
  tsla: 92.4e6, avgo: 24.8e6, nflx: 4.2e6, amd: 46.5e6, coin: 9.8e6, mstr: 18.4e6,
  spy: 71.5e6, qqq: 44.2e6,
  btc: 48.2e9, eth: 21.4e9, sol: 5.6e9, xrp: 4.2e9, ada: 1.1e9, link: 0.72e9,
  avax: 0.58e9, doge: 1.2e9, zec: 0.34e9, dot: 0.31e9, atom: 0.19e9, usdc: 7.9e9,
  ltc: 0.36e9, bnb: 1.8e9, trx: 1.2e9, uni: 0.24e9, arb: 0.31e9, op: 0.21e9,
  sui: 0.62e9, pol: 0.12e9, aave: 0.28e9, shib: 0.42e9, pepe: 0.55e9, near: 0.26e9, usdt: 32.4e9
};
ASSET_LIBRARY.forEach((asset) => {
  if (!asset.assetClass) asset.assetClass = 'crypto';
  if (!asset.marketCap) asset.marketCap = SAMPLE_MARKET_CAPS[asset.id] || 0;
  if (!asset.volume) asset.volume = SAMPLE_VOLUMES[asset.id] || 0;
});

const ASSET_MAP = Object.fromEntries(ASSET_LIBRARY.map((asset) => [asset.id, asset]));

/* Market indices for the Markets overview. */
const MARKET_INDICES = [
  { id: 'btc', symbol: 'BTC', name: 'Bitcoin', unit: 'usd', value: 103794.44, change: 2.89, beta: 0.95, color: '#F7931A', assetId: 'btc' },
  { id: 'spx', symbol: 'SPX', name: 'S&P 500', unit: 'pts', value: 6842.15, change: 0.38, beta: 0.85, color: '#5B8DEF' },
  { id: 'ndx', symbol: 'NDX', name: 'Nasdaq 100', unit: 'pts', value: 25418.60, change: 0.64, beta: 1.10, color: '#8B5CF6' },
  { id: 'dji', symbol: 'DJI', name: 'Dow Jones', unit: 'pts', value: 48920.40, change: 0.21, beta: 0.75, color: '#F0A84A' },
  { id: 'gold', symbol: 'XAU', name: 'Gold', unit: 'usd', value: 4252.80, change: -0.24, beta: 0.35, color: '#F5C451' },
  { id: 'vix', symbol: 'VIX', name: 'VIX', unit: 'pts', value: 14.62, change: -3.80, beta: 1.35, inverse: true, color: '#FF6B81' }
];
const MARKET_INDEX_MAP = Object.fromEntries(MARKET_INDICES.map((index) => [index.id, index]));

/* Market headlines for the Markets sidebar. Relative hours keep the wire fresh. */
const MARKET_NEWS = [
  { tag: 'Bitcoin', hoursAgo: 0.4, title: 'Bitcoin holds gains as ETF inflows stay positive', summary: 'Large-cap crypto traded firm while spot volumes stayed near the weekly average.' },
  { tag: 'Stocks', hoursAgo: 0.9, title: 'Tech shares lead as AI spending forecasts rise', summary: 'Chip and software names outperformed in a quiet session, with broad indices slightly higher.' },
  { tag: 'Macro', hoursAgo: 1.8, title: 'Treasury yields ease after inflation data', summary: 'Rate-sensitive assets firmed as bond yields pulled back from early highs.' },
  { tag: 'Crypto', hoursAgo: 2.6, title: 'Ethereum staking demand climbs for a third week', summary: 'Validators and liquid staking products saw steady deposits this week.' },
  { tag: 'Commodities', hoursAgo: 3.4, title: 'Gold steadies near highs as the dollar softens', summary: 'Bullion held its range while energy prices traded mixed.' }
];

const DEFAULT_HOLDINGS = [
  { id: 'btc', qty: 1.24852 },
  { id: 'eth', qty: 14.2764 },
  { id: 'sol', qty: 312.84 },
  { id: 'xrp', qty: 18420 },
  { id: 'ada', qty: 24580 },
  { id: 'link', qty: 1240.5 },
  { id: 'avax', qty: 640.2 },
  { id: 'doge', qty: 68500 },
  { id: 'zec', qty: 18.4 },
  { id: 'dot', qty: 1845 },
  { id: 'atom', qty: 1120 },
  { id: 'usdc', qty: 5000 },
  { id: 'nvda', qty: 110 },
  { id: 'aapl', qty: 38 },
  { id: 'msft', qty: 16 },
  { id: 'spy', qty: 24 }
];

const PRESETS = {
  starter: {
    label: 'Starter',
    hint: 'About $14K, 13 assets',
    holdings: [
      { id: 'btc', qty: 0.062 },
      { id: 'eth', qty: 1.02 },
      { id: 'sol', qty: 8.4 },
      { id: 'xrp', qty: 160 },
      { id: 'ada', qty: 420 },
      { id: 'link', qty: 24 },
      { id: 'avax', qty: 11.5 },
      { id: 'doge', qty: 822.78 },
      { id: 'zec', qty: 0.092 },
      { id: 'atom', qty: 18 },
      { id: 'usdc', qty: 150 },
      { id: 'nvda', qty: 3 },
      { id: 'spy', qty: 2 }
    ]
  },
  serious: {
    label: 'Serious stack',
    hint: 'A balanced six-figure crypto and stock wallet',
    holdings: DEFAULT_HOLDINGS
  },
  whale: {
    label: 'Whale mode',
    hint: 'A large multi-asset portfolio',
    holdings: [
      { id: 'btc', qty: 15.2 },
      { id: 'eth', qty: 180 },
      { id: 'sol', qty: 4200 },
      { id: 'xrp', qty: 260000 },
      { id: 'ada', qty: 300000 },
      { id: 'link', qty: 15000 },
      { id: 'avax', qty: 8000 },
      { id: 'doge', qty: 900000 },
      { id: 'zec', qty: 250 },
      { id: 'dot', qty: 25000 },
      { id: 'atom', qty: 15000 },
      { id: 'usdc', qty: 85000 },
      { id: 'ltc', qty: 1200 },
      { id: 'bnb', qty: 900 },
      { id: 'uni', qty: 18000 },
      { id: 'nvda', qty: 650 },
      { id: 'aapl', qty: 280 },
      { id: 'msft', qty: 120 },
      { id: 'tsla', qty: 200 },
      { id: 'spy', qty: 140 },
      { id: 'coin', qty: 180 }
    ]
  },
  empty: {
    label: 'Empty',
    hint: 'Start from zero',
    holdings: []
  }
};

const THEMES = [
  { id: 'obsidian', label: 'Obsidian', colors: ['#111216', '#1b1d22', '#8b5cf6'] },
  { id: 'midnight', label: 'Midnight', colors: ['#0d1420', '#151f2e', '#38bdf8'] },
  { id: 'nebula', label: 'Nebula', colors: ['#14101d', '#1e1830', '#d946ef'] },
  { id: 'graphite', label: 'Graphite', colors: ['#17181a', '#222428', '#94a3b8'] }
];

/* Activity seeds are stored as relative hours so the feed always looks current. */
const SEED_ACTIVITY = [
  { key: 'seed-1', asset: 'btc', type: 'received', qty: 0.214, hoursAgo: 7 },
  { key: 'seed-2', asset: 'eth', type: 'swap', qty: 4.2, toAsset: 'sol', toQty: 80.31, hoursAgo: 26 },
  { key: 'seed-3', asset: 'sol', type: 'reward', qty: 1.84, hoursAgo: 50 },
  { key: 'seed-4', asset: 'xrp', type: 'buy', qty: 2400, hoursAgo: 78 },
  { key: 'seed-5', asset: 'btc', type: 'sent', qty: 0.085, hoursAgo: 120 },
  { key: 'seed-6', asset: 'link', type: 'received', qty: 210, hoursAgo: 145 },
  { key: 'seed-7', asset: 'ada', type: 'reward', qty: 38.4, hoursAgo: 210 },
  { key: 'seed-8', asset: 'eth', type: 'buy', qty: 2.4, hoursAgo: 260 },
  { key: 'seed-9', asset: 'avax', type: 'swap', qty: 95, toAsset: 'zec', toQty: 4.1, hoursAgo: 300 },
  { key: 'seed-10', asset: 'doge', type: 'received', qty: 12500, hoursAgo: 360 },
  { key: 'seed-11', asset: 'nvda', type: 'buy', qty: 18, hoursAgo: 14 },
  { key: 'seed-12', asset: 'aapl', type: 'buy', qty: 12, hoursAgo: 62 },
  { key: 'seed-13', asset: 'spy', type: 'received', qty: 6, hoursAgo: 188 }
];
