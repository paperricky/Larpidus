'use strict';

/* ---------------------------------------------------------------------------
   Public market price lookup for the desktop shell.
   Only two fixed HTTPS endpoints are used: CoinGecko for crypto quotes and
   Yahoo Finance for stocks, ETFs, indices and crypto history. No wallet,
   account or personal data is sent. If a request fails, the function returns
   partial data so the page keeps its last saved or local fallback prices.
   --------------------------------------------------------------------------- */

const https = require('https');

const CRYPTO_IDS = {
  btc: 'bitcoin', eth: 'ethereum', sol: 'solana', xrp: 'ripple',
  ada: 'cardano', link: 'chainlink', avax: 'avalanche-2', doge: 'dogecoin',
  zec: 'zcash', dot: 'polkadot', atom: 'cosmos', usdc: 'usd-coin',
  ltc: 'litecoin', bnb: 'binancecoin', trx: 'tron', uni: 'uniswap',
  arb: 'arbitrum', op: 'optimism', sui: 'sui', pol: 'polygon-ecosystem-token',
  aave: 'aave', shib: 'shiba-inu', pepe: 'pepe', near: 'near', usdt: 'tether'
};

// Yahoo symbols are used for 90/180-day crypto changes and as a full price
// backup if CoinGecko is busy or rate-limited.
const CRYPTO_HISTORY_SYMBOLS = {
  btc: 'BTC-USD', eth: 'ETH-USD', sol: 'SOL-USD', xrp: 'XRP-USD',
  ada: 'ADA-USD', link: 'LINK-USD', avax: 'AVAX-USD', doge: 'DOGE-USD',
  zec: 'ZEC-USD', dot: 'DOT-USD', atom: 'ATOM-USD', usdc: 'USDC-USD',
  ltc: 'LTC-USD', bnb: 'BNB-USD', trx: 'TRX-USD', uni: 'UNI7083-USD',
  arb: 'ARB11841-USD', op: 'OP-USD', sui: 'SUI20947-USD', pol: 'POL28321-USD',
  aave: 'AAVE-USD', shib: 'SHIB-USD', pepe: 'PEPE24478-USD', near: 'NEAR-USD',
  usdt: 'USDT-USD'
};

const STOCK_SYMBOLS = {
  aapl: 'AAPL', msft: 'MSFT', nvda: 'NVDA', amzn: 'AMZN', googl: 'GOOGL',
  meta: 'META', tsla: 'TSLA', avgo: 'AVGO', nflx: 'NFLX', amd: 'AMD',
  coin: 'COIN', mstr: 'MSTR', spy: 'SPY', qqq: 'QQQ'
};

const INDEX_SYMBOLS = {
  spx: '^GSPC', ndx: '^NDX', dji: '^DJI', gold: 'GC=F', vix: '^VIX'
};

const ALLOWED_HOSTS = new Set(['api.coingecko.com', 'query1.finance.yahoo.com']);
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 ExodusUI/1.0';
const SNAPSHOT_CACHE_MS = 15000;
const HISTORY_CACHE_MS = 15 * 60 * 1000;

function finiteNumber(value) {
  if (value == null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function invertMap(map) {
  return Object.fromEntries(Object.entries(map).map(([local, remote]) => [remote, local]));
}

function requestJson(url, timeoutMs = 10000, redirects = 0) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(url);
    } catch (error) {
      reject(new Error('Bad price URL'));
      return;
    }
    if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.has(parsed.hostname)) {
      reject(new Error('Blocked price host'));
      return;
    }

    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      fn(value);
    };

    const req = https.get(parsed, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/json',
        'Accept-Encoding': 'identity'
      }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        if (redirects >= 2) {
          finish(reject, new Error('Too many price redirects'));
          return;
        }
        let nextUrl;
        try {
          nextUrl = new URL(res.headers.location, parsed).toString();
        } catch (error) {
          finish(reject, new Error('Bad price redirect'));
          return;
        }
        requestJson(nextUrl, timeoutMs, redirects + 1).then(
          (value) => finish(resolve, value),
          (error) => finish(reject, error)
        );
        return;
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        finish(reject, new Error(`HTTP ${res.statusCode}`));
        return;
      }

      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => {
        body += chunk;
        if (body.length > 3000000) req.destroy(new Error('Price response too large'));
      });
      res.on('end', () => {
        if (settled) return;
        try {
          finish(resolve, JSON.parse(body));
        } catch (error) {
          finish(reject, new Error('Bad price JSON'));
        }
      });
      res.on('error', (error) => finish(reject, error));
    });

    req.setTimeout(timeoutMs, () => req.destroy(new Error('Price request timed out')));
    req.on('error', (error) => finish(reject, error));
  });
}

function parseCoinGecko(list) {
  const crypto = {};
  const localByRemote = invertMap(CRYPTO_IDS);
  if (!Array.isArray(list)) return crypto;
  list.forEach((item) => {
    if (!item || !item.id) return;
    const local = localByRemote[item.id];
    if (!local) return;
    const price = finiteNumber(item.current_price);
    if (!(price > 0)) return;
    const marketCap = finiteNumber(item.market_cap);
    const volume = finiteNumber(item.total_volume);
    const high = finiteNumber(item.high_24h);
    const low = finiteNumber(item.low_24h);
    crypto[local] = {
      price,
      change24h: finiteNumber(item.price_change_percentage_24h),
      change7d: finiteNumber(item.price_change_percentage_7d_in_currency),
      change30d: finiteNumber(item.price_change_percentage_30d_in_currency),
      change1y: finiteNumber(item.price_change_percentage_1y_in_currency),
      marketCap: marketCap > 0 ? marketCap : null,
      volume: volume > 0 ? volume : null,
      high24h: high > 0 ? high : null,
      low24h: low > 0 ? low : null
    };
  });
  return crypto;
}

function seriesChanges(response, price) {
  const timestamps = Array.isArray(response.timestamp) ? response.timestamp : [];
  const quote = response.indicators && response.indicators.quote && response.indicators.quote[0]
    ? response.indicators.quote[0]
    : {};
  const closes = Array.isArray(quote.close) ? quote.close : [];
  const points = [];
  for (let i = 0; i < closes.length; i += 1) {
    const close = finiteNumber(closes[i]);
    const time = finiteNumber(timestamps[i]);
    if (close > 0 && time > 0) points.push({ close, time });
  }
  const changeSince = (days) => {
    if (!points.length) return null;
    const lastTime = points[points.length - 1].time;
    const target = lastTime - days * 86400;
    let past = points[0].close;
    for (const point of points) {
      if (point.time <= target) past = point.close;
      else break;
    }
    return past > 0 ? (price / past - 1) * 100 : null;
  };
  return {
    change7d: changeSince(7),
    change30d: changeSince(30),
    change90d: changeSince(90),
    change180d: changeSince(180)
  };
}

function extractYahooQuote(entry) {
  if (!entry || !entry.symbol || !Array.isArray(entry.response)) return null;
  const response = entry.response[0];
  if (!response) return null;
  const meta = response.meta || {};
  let price = finiteNumber(meta.regularMarketPrice);
  if (!(price > 0)) {
    const quote = response.indicators && response.indicators.quote && response.indicators.quote[0];
    const closes = quote && Array.isArray(quote.close) ? quote.close : [];
    for (let i = closes.length - 1; i >= 0; i -= 1) {
      const close = finiteNumber(closes[i]);
      if (close > 0) {
        price = close;
        break;
      }
    }
  }
  if (!(price > 0)) return null;

  const chartPreviousClose = finiteNumber(meta.chartPreviousClose);
  let change24h = finiteNumber(meta.regularMarketChangePercent);
  if (change24h == null && chartPreviousClose > 0) change24h = (price / chartPreviousClose - 1) * 100;
  return {
    symbol: entry.symbol,
    price,
    change24h,
    change1y: chartPreviousClose > 0 ? (price / chartPreviousClose - 1) * 100 : null,
    series: seriesChanges(response, price),
    high: finiteNumber(meta.regularMarketDayHigh),
    low: finiteNumber(meta.regularMarketDayLow),
    volume: finiteNumber(meta.regularMarketVolume)
  };
}

function yahooResults(payload) {
  return payload && payload.spark && Array.isArray(payload.spark.result) ? payload.spark.result : [];
}

function parseYahoo(payload) {
  const stocks = {};
  const indices = {};
  const stockBySymbol = invertMap(STOCK_SYMBOLS);
  const indexBySymbol = invertMap(INDEX_SYMBOLS);

  yahooResults(payload).forEach((entry) => {
    const quote = extractYahooQuote(entry);
    if (!quote) return;
    const stockId = stockBySymbol[quote.symbol];
    const indexId = indexBySymbol[quote.symbol];
    if (stockId) {
      stocks[stockId] = {
        price: quote.price,
        change24h: quote.change24h,
        change7d: quote.series.change7d,
        change30d: quote.series.change30d,
        change90d: quote.series.change90d,
        change180d: quote.series.change180d,
        change1y: quote.change1y,
        high: quote.high > 0 ? quote.high : null,
        low: quote.low > 0 ? quote.low : null,
        volume: quote.volume > 0 ? quote.volume : null
      };
    } else if (indexId) {
      indices[indexId] = {
        value: quote.price,
        change24h: quote.change24h,
        change7d: quote.series.change7d,
        change30d: quote.series.change30d,
        change90d: quote.series.change90d,
        change180d: quote.series.change180d,
        change1y: quote.change1y
      };
    }
  });

  return { stocks, indices };
}

function parseYahooCryptoHistory(payload) {
  const crypto = {};
  const cryptoBySymbol = invertMap(CRYPTO_HISTORY_SYMBOLS);
  yahooResults(payload).forEach((entry) => {
    const quote = extractYahooQuote(entry);
    if (!quote) return;
    const id = cryptoBySymbol[quote.symbol];
    if (!id) return;
    crypto[id] = {
      price: quote.price,
      change24h: quote.change24h,
      change7d: quote.series.change7d,
      change30d: quote.series.change30d,
      change90d: quote.series.change90d,
      change180d: quote.series.change180d,
      change1y: quote.change1y
    };
  });
  return crypto;
}

let inFlight = null;
let lastSuccess = null;
let cryptoHistoryCache = { at: 0, data: {} };

async function fetchCryptoHistory() {
  if (
    cryptoHistoryCache.at &&
    Date.now() - cryptoHistoryCache.at < HISTORY_CACHE_MS &&
    Object.keys(cryptoHistoryCache.data).length >= 20
  ) {
    return cryptoHistoryCache.data;
  }

  // Yahoo spark accepts at most 20 symbols per request.
  const symbols = Object.values(CRYPTO_HISTORY_SYMBOLS);
  const batches = [symbols.slice(0, 15), symbols.slice(15)];
  const results = await Promise.allSettled(batches.map((batch) => {
    const url = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(batch.join(','))}&range=1y&interval=1d`;
    return requestJson(url, 10000);
  }));

  const fresh = {};
  results.forEach((result) => {
    if (result.status !== 'fulfilled') return;
    Object.assign(fresh, parseYahooCryptoHistory(result.value));
  });

  const merged = { ...cryptoHistoryCache.data, ...fresh };
  if (Object.keys(fresh).length >= 20) {
    cryptoHistoryCache = { at: Date.now(), data: merged };
    return merged;
  }
  if (Object.keys(merged).length) return merged;
  throw new Error('Crypto history unavailable');
}

async function fetchMarketSnapshot() {
  if (lastSuccess && Date.now() - lastSuccess.fetchedAt < SNAPSHOT_CACHE_MS) return lastSuccess;
  if (inFlight) return inFlight;

  inFlight = (async () => {
    const fetchedAt = Date.now();
    const cryptoIds = Object.values(CRYPTO_IDS).join(',');
    const yahooSymbols = [
      ...Object.values(STOCK_SYMBOLS),
      ...Object.values(INDEX_SYMBOLS)
    ].join(',');
    const coinGeckoUrl = `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${cryptoIds}&price_change_percentage=24h,7d,30d,1y&sparkline=false&per_page=250&page=1&order=market_cap_desc`;
    const yahooUrl = `https://query1.finance.yahoo.com/v7/finance/spark?symbols=${encodeURIComponent(yahooSymbols)}&range=1y&interval=1d`;

    const [coinGeckoResult, yahooResult, historyResult] = await Promise.allSettled([
      requestJson(coinGeckoUrl, 10000),
      requestJson(yahooUrl, 10000),
      fetchCryptoHistory()
    ]);

    const crypto = {};
    const stocks = {};
    const indices = {};
    const errors = {};

    if (coinGeckoResult.status === 'fulfilled') {
      Object.assign(crypto, parseCoinGecko(coinGeckoResult.value));
    } else {
      errors.crypto = (coinGeckoResult.reason && coinGeckoResult.reason.message) || 'unavailable';
    }

    if (yahooResult.status === 'fulfilled') {
      const parsed = parseYahoo(yahooResult.value);
      Object.assign(stocks, parsed.stocks);
      Object.assign(indices, parsed.indices);
    } else {
      errors.stocks = (yahooResult.reason && yahooResult.reason.message) || 'unavailable';
    }

    const history = historyResult.status === 'fulfilled' && historyResult.value ? historyResult.value : {};
    if (historyResult.status === 'rejected') {
      errors.cryptoHistory = (historyResult.reason && historyResult.reason.message) || 'unavailable';
    }

    Object.entries(history).forEach(([id, quote]) => {
      if (!quote || !(quote.price > 0)) return;
      const existing = crypto[id];
      if (!existing) {
        crypto[id] = {
          price: quote.price,
          change24h: quote.change24h,
          change7d: quote.change7d,
          change30d: quote.change30d,
          change90d: quote.change90d,
          change180d: quote.change180d,
          change1y: quote.change1y,
          marketCap: null,
          volume: null,
          high24h: null,
          low24h: null,
          fallback: true
        };
        return;
      }
      ['change7d', 'change30d', 'change90d', 'change180d', 'change1y'].forEach((key) => {
        if (existing[key] == null && quote[key] != null) existing[key] = quote[key];
      });
    });

    const snapshot = {
      ok: Object.keys(crypto).length > 0 || Object.keys(stocks).length > 0 || Object.keys(indices).length > 0,
      fetchedAt,
      crypto,
      stocks,
      indices,
      errors
    };
    if (snapshot.ok) lastSuccess = snapshot;
    return snapshot;
  })().finally(() => {
    inFlight = null;
  });

  return inFlight;
}

module.exports = { fetchMarketSnapshot };
