// Real option quotes from a provider the user has a key for.
// Used by index.html (the app) and scripts/daily-report.js (the emailed report).
//
// Every provider is normalized to:
//   chain = { symbol, spot, expiration: 'YYYY-MM-DD', dte, asOf: ms, source, calls: [contract], puts: [contract] }
//   contract = { strike, bid, ask, last, iv, delta, theta, vega, volume, openInterest }
// Read-only by design: only data keys are supported, never a key that could place real trades.
// Prices and Greeks are per share. Nothing here invents a price: no quote means no contract.

const OPTION_PROVIDERS = {
  marketdata: { label: 'MarketData.app', pauseMs: 150 },
  'tradier-sandbox': { label: 'Tradier sandbox (15 min delayed)', base: 'https://sandbox.tradier.com/v1', pauseMs: 1100 },
};

// MarketData.app serves AAPL without a key, so the app can show one real example.
function canGetOptions(cfg, symbol) {
  return !!cfg.token || (cfg.provider === 'marketdata' && symbol === 'AAPL');
}

function marketDate(d = new Date()) {
  return d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
}
function daysUntil(expiration) {
  return Math.round((Date.parse(expiration) - Date.parse(marketDate())) / 86400000);
}

async function optionsFetch(cfg, url) {
  const headers = { Accept: 'application/json' };
  if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
  let res;
  try {
    res = await fetch(url, { headers });
  } catch {
    throw new Error('Could not reach the option data provider.');
  }
  if (res.status === 401 || res.status === 403) throw new Error('The option data provider rejected your key.');
  if (res.status === 402) throw Object.assign(new Error('Your option data plan does not include this request.'), { status: 402 });
  if (res.status === 429) throw Object.assign(new Error('Your option data plan has used up its requests for now.'), { status: 429 });
  if (res.status === 404 || res.status === 204) return null; // nothing to return
  if (!res.ok) throw new Error(`The option data provider returned an error (${res.status}).`);
  return res.json();
}

const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

async function getOptionExpirations(cfg, symbol) {
  let dates;
  if (cfg.provider === 'marketdata') {
    const d = await optionsFetch(cfg, `https://api.marketdata.app/v1/options/expirations/${encodeURIComponent(symbol)}/`);
    dates = d && d.s === 'ok' ? d.expirations : [];
  } else {
    const d = await optionsFetch(cfg, `${OPTION_PROVIDERS[cfg.provider].base}/markets/options/expirations?symbol=${encodeURIComponent(symbol.replace('.', '/'))}`);
    dates = asList(d && d.expirations && d.expirations.date);
  }
  return dates.filter(e => daysUntil(e) >= 1).sort();
}

// Closest listed expiration to 38 days out: the usual 30-45 day window for these strategies.
function pickListedExpiration(expirations, target = 38) {
  return expirations.reduce((best, e) =>
    (best == null || Math.abs(daysUntil(e) - target) < Math.abs(daysUntil(best) - target) ? e : best), null);
}

// vol sets how wide a band of strikes to request, which keeps API usage down.
async function getOptionChainFor(cfg, symbol, expiration, spot, vol) {
  const dte = daysUntil(expiration);
  const band = Math.max(0.1, 2 * (vol || 0.5) * Math.sqrt(Math.max(dte, 5) / 365));
  const lo = Math.floor(spot * Math.max(0.05, 1 - band)), hi = Math.ceil(spot * (1 + band));
  const chain = cfg.provider === 'marketdata'
    ? await fetchMarketDataChain(cfg, symbol, expiration, lo, hi)
    : await fetchTradierChain(cfg, symbol, expiration, lo, hi);
  if (!chain) return null;
  Object.assign(chain, { symbol, expiration, dte, source: OPTION_PROVIDERS[cfg.provider].label });
  for (const isCall of [true, false]) {
    const side = isCall ? chain.calls : chain.puts;
    side.sort((a, b) => a.strike - b.strike);
    side.forEach(c => fillGreeks(c, isCall, chain.spot, dte));
  }
  return chain;
}

async function fetchMarketDataChain(cfg, symbol, expiration, lo, hi) {
  const d = await optionsFetch(cfg, `https://api.marketdata.app/v1/options/chain/${encodeURIComponent(symbol)}/?expiration=${expiration}&strike=${lo}-${hi}`);
  if (!d || d.s !== 'ok' || !d.strike.length) return null;
  const rows = d.strike.map((strike, i) => ({
    side: d.side[i], strike, bid: d.bid[i], ask: d.ask[i], last: d.last[i], iv: d.iv[i],
    delta: d.delta[i], theta: d.theta[i], vega: d.vega[i], volume: d.volume[i] || 0, openInterest: d.openInterest[i] || 0,
  }));
  return {
    spot: d.underlyingPrice[0], asOf: Math.max(...d.updated) * 1000,
    calls: rows.filter(r => r.side === 'call'), puts: rows.filter(r => r.side === 'put'),
  };
}

async function fetchTradierChain(cfg, symbol, expiration, lo, hi) {
  const base = OPTION_PROVIDERS[cfg.provider].base, sym = encodeURIComponent(symbol.replace('.', '/'));
  const [d, q] = await Promise.all([
    optionsFetch(cfg, `${base}/markets/options/chains?symbol=${sym}&expiration=${expiration}&greeks=true`),
    optionsFetch(cfg, `${base}/markets/quotes?symbols=${sym}`),
  ]);
  const quote = asList(q && q.quotes && q.quotes.quote)[0];
  const list = asList(d && d.options && d.options.option)
    .filter(o => o.contract_size === 100 && o.strike >= lo && o.strike <= hi); // skip split-adjusted contracts
  if (!list.length || !quote || !quote.last) return null;
  const rows = list.map(o => {
    const g = o.greeks || {};
    return {
      side: o.option_type, strike: o.strike, bid: o.bid, ask: o.ask, last: o.last, iv: g.mid_iv,
      delta: g.delta, theta: g.theta, vega: g.vega, volume: o.volume || 0, openInterest: o.open_interest || 0,
    };
  });
  return {
    spot: quote.last, asOf: Math.max(...list.map(o => Math.max(o.bid_date || 0, o.ask_date || 0))),
    calls: rows.filter(r => r.side === 'call'), puts: rows.filter(r => r.side === 'put'),
  };
}

const isQuoted = (c) => c.bid > 0 && c.ask >= c.bid;
const midPrice = (c) => (c.bid + c.ask) / 2;

// Some feeds omit IV or Greeks. Work them out from the contract's real bid/ask, never from history.
function fillGreeks(c, isCall, spot, dte) {
  if (c.iv > 0 && c.delta != null && c.theta != null && c.vega != null) return;
  const iv = c.iv > 0 ? c.iv : isQuoted(c) ? impliedVol(isCall, spot, c.strike, midPrice(c), dte) : null;
  const g = iv ? bsGreeks(isCall, spot, c.strike, iv, dte) : null;
  Object.assign(c, { iv, delta: g && g.delta, theta: g && g.theta, vega: g && g.vega });
}

function impliedVol(isCall, spot, strike, price, dte) {
  let lo = 0.01, hi = 5;
  if (price <= bsPrice(isCall, spot, strike, lo, dte) || price >= bsPrice(isCall, spot, strike, hi, dte)) return null;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (bsPrice(isCall, spot, strike, mid, dte) < price) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// What the option market itself is saying about the stock.
function readChain(chain, realizedVol) {
  const strike = atmStrike(chain);
  if (strike == null) return null;
  const c = chain.calls.find(x => x.strike === strike), p = chain.puts.find(x => x.strike === strike);
  const ivs = [c.iv, p.iv].filter(v => v > 0);
  if (!ivs.length) return null;
  const atmIV = ivs.reduce((a, b) => a + b, 0) / ivs.length;
  const sum = (side, key) => side.reduce((n, x) => n + x[key], 0);
  const callVol = sum(chain.calls, 'volume'), callOI = sum(chain.calls, 'openInterest');
  const move = midPrice(c) + midPrice(p);
  return {
    atmIV,
    ivRatio: realizedVol ? atmIV / realizedVol : null,
    expectedMove: move, expectedMovePct: (move / chain.spot) * 100,
    putCallVolume: callVol ? sum(chain.puts, 'volume') / callVol : null,
    putCallOI: callOI ? sum(chain.puts, 'openInterest') / callOI : null,
  };
}

// Strike nearest the stock price where both the call and the put have a live quote.
function atmStrike(chain) {
  const puts = new Set(chain.puts.filter(isQuoted).map(p => p.strike));
  return chain.calls.filter(c => isQuoted(c) && puts.has(c.strike)).map(c => c.strike)
    .reduce((b, k) => (b == null || Math.abs(k - chain.spot) < Math.abs(b - chain.spot) ? k : b), null);
}
