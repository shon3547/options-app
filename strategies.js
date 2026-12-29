// Indicators from real price history, and 15 strategies priced from a real option chain.
// Used by index.html and scripts/daily-report.js. Load after engine.js and options-data.js.

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

// ====================================================================
// PRICE INDICATORS
// ====================================================================

// Puts the live quote on the end of saved daily bars, so indicators match the price on screen.
function withLiveBar(bars, quote) {
  if (!quote.t) return bars;
  const date = marketDate(new Date(quote.t * 1000));
  const last = bars[bars.length - 1];
  if (date < last.dateStr) return bars;
  const live = { dateStr: date, h: quote.h || quote.c, l: quote.l || quote.c, c: quote.c, v: date === last.dateStr ? last.v : null };
  return [...(date === last.dateStr ? bars.slice(0, -1) : bars), live];
}

function emaSeries(values, period) {
  const k = 2 / (period + 1);
  const out = [values.slice(0, period).reduce((a, b) => a + b, 0) / period];
  for (let i = period; i < values.length; i++) out.push(values[i] * k + out[out.length - 1] * (1 - k));
  return out; // out[0] lines up with values[period - 1]
}

function computeMACD(closes) {
  if (closes.length < 60) return null;
  const slow = emaSeries(closes, 26), fast = emaSeries(closes, 12).slice(14);
  const line = fast.map((f, i) => f - slow[i]);
  const signal = emaSeries(line, 9);
  const macd = line[line.length - 1], sig = signal[signal.length - 1];
  return { macd, signal: sig, hist: macd - sig };
}

// Where price sits in its 20-day, 2-standard-deviation bands: 0% = lower band, 100% = upper.
function computeBollinger(closes) {
  if (closes.length < 20) return null;
  const w = closes.slice(-20), mean = w.reduce((a, b) => a + b, 0) / 20;
  const sd = Math.sqrt(w.reduce((s, c) => s + (c - mean) ** 2, 0) / 20);
  if (!sd) return null;
  const lower = mean - 2 * sd, upper = mean + 2 * sd;
  return { lower, upper, pct: ((closes[closes.length - 1] - lower) / (upper - lower)) * 100 };
}

// Everything the app and report show about the stock itself. null when there is no price history.
function analyzeHistory(savedBars, quote) {
  if (!savedBars || savedBars.length < 60) return null;
  const bars = withLiveBar(savedBars, quote);
  const closes = bars.map(b => b.c), price = quote.c;
  const candles = { h: bars.map(b => b.h), l: bars.map(b => b.l), c: closes };

  const year = bars.slice(-252);
  const high = Math.max(...year.map(b => b.h)), low = Math.min(...year.map(b => b.l));
  const full = bars.filter(b => b.v > 0); // the live bar has no full-day volume yet
  const avgVol = full.slice(-21, -1).reduce((s, b) => s + b.v, 0) / 20;

  const ma50 = computeMA(closes, 50);
  const ma200info = classifyMA(price, computeMA(closes, 200));
  const rsiInfo = classifyRSI(computeRSI(closes));
  const tech = {
    atr: calcATR(candles),
    vol: calcRealizedVol(candles),
    volRank: computeIVRank(closes.slice(-272)),
    ma50info: { ma50, distance: ((price - ma50) / ma50) * 100 },
    ma200info, rsiInfo,
    macd: computeMACD(closes),
    bollinger: computeBollinger(closes),
    range52: bars.length >= 252 ? { high, low, pct: ((price - low) / (high - low)) * 100 } : null,
    relVolume: full.length > 21 && avgVol ? { ratio: full[full.length - 1].v / avgVol, date: full[full.length - 1].dateStr } : null,
    monthReturn: (price / closes[closes.length - 21] - 1) * 100,
    entry: computeEntrySignal(quote, ma200info, rsiInfo),
  };
  tech.trend = computeTrend(tech, quote);
  return tech;
}

// Trend from -100 (all signs point down) to +100 (all up): the average of five signs.
function computeTrend(tech, quote) {
  const signs = [
    [Math.sign(tech.ma50info.distance), 'above its 50-day average', 'below its 50-day average'],
    [tech.macd ? Math.sign(tech.macd.hist) : 0, 'MACD rising', 'MACD falling'],
    [clamp(tech.monthReturn / 10, -1, 1), `up ${Math.abs(tech.monthReturn).toFixed(1)}% in a month`, `down ${Math.abs(tech.monthReturn).toFixed(1)}% in a month`],
    [clamp((quote.dp || 0) / 3, -1, 1), `up ${Math.abs(quote.dp || 0).toFixed(1)}% today`, `down ${Math.abs(quote.dp || 0).toFixed(1)}% today`],
  ];
  if (tech.ma200info) {
    signs.push([Math.sign(tech.ma50info.ma50 - tech.ma200info.ma200), '50-day average above the 200-day', '50-day average below the 200-day']);
  }
  const score = Math.round((signs.reduce((s, [v]) => s + v, 0) / signs.length) * 100);
  const label = score >= 50 ? 'Strong up' : score >= 20 ? 'Up' : score <= -50 ? 'Strong down' : score <= -20 ? 'Down' : 'Sideways';
  return { score, label, reasons: signs.filter(([v]) => Math.abs(v) >= 0.1).map(([v, up, down]) => (v > 0 ? up : down)) };
}

// Orders tickers for the daily pick and the report: strong trend first, then a big move today.
function opportunityScore(tech, quote) {
  return (tech ? Math.abs(tech.trend.score) : 0) * (1 + Math.abs(quote.dp || 0) * 0.15);
}

// ====================================================================
// STRATEGIES
// ====================================================================
// dir: 1 profits from a rise, -1 from a fall, 0 from staying put, null from a big move either way.
// premium: 1 sells options (better when they are expensive), -1 buys them, 0 a bit of both.
// legs(k) returns the contracts, where k.call(d) / k.put(d) find the strike nearest delta d.
const STRATEGIES = [
  { name: 'Long Call', bias: 'bullish', dir: 1, premium: -1, legs: k => [k.buy(k.call(0.45))],
    thesis: 'Profits from a rise. The most you can lose is what you pay.' },
  { name: 'Long Put', bias: 'bearish', dir: -1, premium: -1, legs: k => [k.buy(k.put(0.45))],
    thesis: 'Profits from a fall. The most you can lose is what you pay.' },
  { name: 'Bull Call Spread', bias: 'bullish', dir: 1, premium: 0, legs: k => [k.buy(k.call(0.5)), k.sell(k.call(0.25))],
    thesis: 'A cheaper way to back a rise. Selling the higher strike cuts the cost and caps the gain.' },
  { name: 'Bear Put Spread', bias: 'bearish', dir: -1, premium: 0, legs: k => [k.buy(k.put(0.5)), k.sell(k.put(0.25))],
    thesis: 'A cheaper way to back a fall. Selling the lower strike cuts the cost and caps the gain.' },
  { name: 'Bull Put Spread', bias: 'bullish', dir: 1, premium: 1, legs: k => [k.sell(k.put(0.3)), k.buy(k.put(0.15))],
    thesis: 'You are paid up front and keep it if the stock stays above the higher strike. Loss is capped.' },
  { name: 'Bear Call Spread', bias: 'bearish', dir: -1, premium: 1, legs: k => [k.sell(k.call(0.3)), k.buy(k.call(0.15))],
    thesis: 'You are paid up front and keep it if the stock stays below the lower strike. Loss is capped.' },
  { name: 'Long Straddle', bias: 'volatile', dir: null, premium: -1, legs: k => [k.buy(k.callAt(k.atm)), k.buy(k.putAt(k.atm))],
    thesis: 'Profits from a big move either way. Loses if the stock goes nowhere.' },
  { name: 'Long Strangle', bias: 'volatile', dir: null, premium: -1, legs: k => [k.buy(k.call(0.25)), k.buy(k.put(0.25))],
    thesis: 'Cheaper than a straddle, but needs a bigger move either way.' },
  { name: 'Iron Condor', bias: 'neutral', dir: 0, premium: 1, legs: k => [k.sell(k.put(0.2)), k.buy(k.put(0.1)), k.sell(k.call(0.2)), k.buy(k.call(0.1))],
    thesis: 'You are paid up front and keep it if the stock stays between the two sold strikes. Loss is capped.' },
  { name: 'Iron Butterfly', bias: 'neutral', dir: 0, premium: 1, legs: k => [k.sell(k.putAt(k.atm)), k.buy(k.put(0.15)), k.sell(k.callAt(k.atm)), k.buy(k.call(0.15))],
    thesis: 'Pays more than an iron condor, but needs the stock to finish close to the middle strike.' },
  { name: 'Call Butterfly', bias: 'neutral', dir: 0, premium: 0, legs: k => {
    const wing = k.wing();
    return wing ? [k.buy(k.callAt(k.atm - wing)), k.sell(k.callAt(k.atm)), k.sell(k.callAt(k.atm)), k.buy(k.callAt(k.atm + wing))] : [null];
  }, thesis: 'A small cost for a larger gain if the stock finishes close to the middle strike.' },
  { name: 'Covered Call', bias: 'bullish', dir: 0.5, premium: 1, legs: k => [k.stock(), k.sell(k.call(0.3))],
    thesis: 'Own 100 shares and collect income. You give up gains above the strike and keep the downside.' },
  { name: 'Cash-Secured Put', bias: 'bullish', dir: 0.5, premium: 1, legs: k => [k.sell(k.put(0.3))],
    thesis: 'You are paid to agree to buy 100 shares at the strike. You need the cash set aside.' },
  { name: 'Protective Put', bias: 'bullish', dir: 1, premium: -1, legs: k => [k.stock(), k.buy(k.put(0.3))],
    thesis: 'Own 100 shares with a floor under the price. Works like insurance.' },
  { name: 'Collar', bias: 'bullish', dir: 0.5, premium: 0, legs: k => [k.stock(), k.buy(k.put(0.25)), k.sell(k.call(0.25))],
    thesis: 'Own 100 shares with a floor under the price, paid for by capping the gain.' },
];

function legPicker(chain) {
  const calls = chain.calls.filter(c => isQuoted(c) && c.delta != null);
  const puts = chain.puts.filter(p => isQuoted(p) && p.delta != null);
  const atm = atmStrike(chain);
  const near = (list, d, type) => {
    const best = list.reduce((b, c) => (b == null || Math.abs(Math.abs(c.delta) - d) < Math.abs(Math.abs(b.delta) - d) ? c : b), null);
    // Too far from the intended delta means the strike this strategy needs is not quoted.
    return best && Math.abs(Math.abs(best.delta) - d) <= 0.12 ? { ...best, type } : null;
  };
  const at = (list, k, type) => { const c = list.find(x => x.strike === k); return c ? { ...c, type } : null; };
  // You buy at the ask and sell at the bid: the prices available right now.
  const leg = (action, c) => c && {
    action, desc: c.type, strike: `$${c.strike.toFixed(2)}`, k: c.strike,
    price: action === 'BUY' ? c.ask : c.bid, bid: c.bid, ask: c.ask, delta: c.delta, theta: c.theta, vega: c.vega,
  };
  return {
    atm,
    call: d => near(calls, d, 'Call'), put: d => near(puts, d, 'Put'),
    callAt: k => at(calls, k, 'Call'), putAt: k => at(puts, k, 'Put'),
    buy: c => leg('BUY', c), sell: c => leg('SELL', c),
    stock: () => ({ action: 'BUY', desc: '100 Shares', strike: `$${chain.spot.toFixed(2)}`, k: 0, price: chain.spot, bid: chain.spot, ask: chain.spot, delta: 1, theta: 0, vega: 0, isStock: true }),
    // Widest even wing up to about the 25-delta call, so both sides are the same distance away
    wing: () => {
      const limit = near(calls, 0.25, 'Call');
      return calls.map(c => c.strike - atm)
        .filter(w => w > 0 && limit && w <= limit.strike - atm && calls.some(c => c.strike === atm - w)).pop() || null;
    },
  };
}

function legValueAtExpiry(leg, S) {
  const v = leg.isStock ? S : leg.desc === 'Call' ? Math.max(0, S - leg.k) : Math.max(0, leg.k - S);
  return leg.action === 'BUY' ? v : -v;
}

// Profit per share if the stock finishes at S. debit > 0 is paid, < 0 is received.
function profitAtExpiry(s, S) {
  return s.legs.reduce((sum, l) => sum + legValueAtExpiry(l, S), 0) - s.debit;
}

function computePayoffPoints(strategy, spot) {
  const steps = 80;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const S = spot * (0.75 + (0.5 * i) / steps);
    return { S, pnl: profitAtExpiry(strategy, S) };
  });
}

// Payoffs are straight lines between strikes, so the corners give exact limits and breakevens.
function solvePayoff(s, spot, iv, dte) {
  const corners = [...new Set([0, ...s.legs.map(l => l.k)])].sort((a, b) => a - b);
  const last = corners[corners.length - 1];
  const slope = profitAtExpiry(s, last + 1) - profitAtExpiry(s, last); // above the top strike
  const values = corners.map(S => profitAtExpiry(s, S));

  const breakevens = [];
  for (let i = 1; i < corners.length; i++) {
    const a = values[i - 1], b = values[i];
    if (a * b < 0) breakevens.push(corners[i - 1] + (corners[i] - corners[i - 1]) * (a / (a - b)));
  }
  if (values[values.length - 1] * slope < 0) breakevens.push(last - values[values.length - 1] / slope);

  // Chance of finishing in a profitable zone, using the volatility the options are trading at.
  const above = S => (S <= 0 ? 1 : probAbove(spot, S, iv, dte));
  const edges = [0, ...breakevens, Infinity];
  let pop = 0;
  for (let i = 1; i < edges.length; i++) {
    const from = edges[i - 1], to = edges[i];
    const inside = to === Infinity ? from + 1 : (from + to) / 2;
    if (profitAtExpiry(s, inside) > 0) pop += above(from) - (to === Infinity ? 0 : above(to));
  }

  s.maxLoss = -Math.min(...values);
  s.maxGain = slope > 1e-9 ? 'Unlimited' : Math.max(...values);
  s.breakeven = breakevens.length === 1 ? breakevens[0] : breakevens.map(b => `$${b.toFixed(2)}`).join(' / ');
  s.pop = pop;
  return slope > -1e-9 && breakevens.length > 0; // no unlimited-loss trades
}

function describeExpiration(expiration, dte) {
  const [y, m, d] = expiration.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const dateStr = date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  const isMonthly = date.getDay() === 5 && d >= 15 && d <= 21;
  return { dateStr, dte, tag: isMonthly ? 'Monthly' : 'Weekly' };
}

// How well a strategy suits the trend and the price of options, 0-100. 50 is neutral.
function fitScore(def, trend, ivRatio) {
  const t = trend / 100;
  const direction = def.dir == null ? 0 : def.dir === 0 ? 1 - 2 * Math.abs(t) : t * def.dir;
  const expensive = ivRatio ? clamp((ivRatio - 1.1) / 0.3, -1, 1) : 0;
  return Math.round(clamp(50 + 35 * direction + 15 * expensive * def.premium, 0, 100));
}

// Returns every strategy that can be traded at the chain's current quotes, best fit first.
function buildStrategies(chain, tech) {
  const market = readChain(chain, tech && tech.vol);
  if (!market) return [];
  const k = legPicker(chain);
  const trend = tech ? tech.trend.score : 0;
  const out = [];

  for (const def of STRATEGIES) {
    const legs = def.legs(k);
    if (legs.some(l => !l)) continue; // a needed strike has no quote
    if (def.name !== 'Call Butterfly' && new Set(legs.map(l => l.desc + l.k)).size < legs.length) continue;
    const signed = (key) => legs.reduce((n, l) => n + (l.action === 'BUY' ? 1 : -1) * l[key], 0);
    const s = {
      name: def.name, bias: def.bias, thesis: def.thesis, legs,
      debit: signed('price'),
      score: fitScore(def, trend, market.ivRatio),
      expiration: describeExpiration(chain.expiration, chain.dte),
      wideQuotes: legs.some(l => !l.isStock && l.ask - l.bid > 0.25 * midPrice(l)),
    };
    const ok = solvePayoff(s, chain.spot, market.atmIV, chain.dte);
    // At real bid/ask a trade can have nothing left to win. Leave it out.
    if (!ok || !(s.maxLoss > 0) || (typeof s.maxGain === 'number' && s.maxGain <= 0)) continue;
    s.greeks = {
      delta: signed('delta') * 100, theta: signed('theta') * 100, vega: signed('vega') * 100,
      legDeltas: legs.map(l => (l.isStock ? null : { delta: l.delta, signedDelta: l.action === 'BUY' ? l.delta : -l.delta, isCall: l.desc === 'Call' })),
    };
    out.push(s);
  }
  return out.sort((a, b) => b.score - a.score || b.pop - a.pop);
}
