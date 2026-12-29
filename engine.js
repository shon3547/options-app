// Shared maths and strategy engine.
// Used by index.html (the app) and scripts/daily-report.js (the emailed report).

// Universes for screening
const UNIVERSES = {
  megacap: ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','BRK.B','LLY','AVGO','JPM','V','UNH','XOM','MA','PG','JNJ','HD','COST','MRK','ABBV','BAC','CVX','KO','PEP','ADBE','CRM','NFLX','TMO','MCD'],
  tech:    ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','AVGO','ORCL','CRM','ADBE','AMD','INTC','CSCO','QCOM','TXN','IBM','NOW','PLTR','SNOW'],
  etfs:    ['SPY','QQQ','IWM','DIA','VTI','VOO','XLK','XLF','XLE','XLV','XLY','XLI','XLP','SMH','ARKK','TLT','GLD','USO','UVXY','VXX'],
  ai:      ['NVDA','AMD','AVGO','TSM','MU','MRVL','SMCI','ARM','PLTR','AI','SOUN','BBAI','MSFT','GOOGL','META','META','ASML','LRCX','AMAT','KLAC'],
  meme:    ['GME','AMC','BB','BBBY','SOFI','RIVN','LCID','MARA','RIOT','COIN','HOOD','DKNG','PLTR','SNAP','PYPL','ROKU','FUBO','TLRY','SNDL','NIO']
};

// Market Outlook universe — organized by category for display
const OUTLOOK_SECTIONS = [
  {
    key: 'broad',
    title: 'Broad Market',
    symbols: ['SPY','QQQ','DIA','IWM','VTI'],
  },
  {
    key: 'sectors',
    title: 'Sector ETFs',
    symbols: ['XLK','XLF','XLV','XLY','XLP','XLE','XLI','XLB','XLU','XLRE','XLC'],
  },
  {
    key: 'volatility',
    title: 'Volatility',
    symbols: ['UVXY','VXX'],
  },
  {
    key: 'fixed_income',
    title: 'Fixed Income',
    symbols: ['TLT','IEF','SHY','HYG','LQD'],
  },
  {
    key: 'commodities',
    title: 'Commodities & Currencies',
    symbols: ['GLD','SLV','USO','UNG','UUP'],
  },
];

const OUTLOOK_NAMES = {
  SPY: 'S&P 500',
  QQQ: 'Nasdaq 100',
  DIA: 'Dow Jones 30',
  IWM: 'Russell 2000',
  VTI: 'Total US Market',
  XLK: 'Technology',
  XLF: 'Financials',
  XLV: 'Healthcare',
  XLY: 'Consumer Discretionary',
  XLP: 'Consumer Staples',
  XLE: 'Energy',
  XLI: 'Industrials',
  XLB: 'Materials',
  XLU: 'Utilities',
  XLRE: 'Real Estate',
  XLC: 'Communication Svcs',
  UVXY: 'VIX Short-Term Futures',
  VXX: 'iPath VIX Futures',
  TLT: '20+ Yr Treasury',
  IEF: '7-10 Yr Treasury',
  SHY: '1-3 Yr Treasury',
  HYG: 'High Yield Corp',
  LQD: 'Investment Grade Corp',
  GLD: 'Gold',
  SLV: 'Silver',
  USO: 'Crude Oil',
  UNG: 'Natural Gas',
  UUP: 'US Dollar Index',
};

const COMPANY_NAMES = {
  AAPL: 'Apple Inc.', MSFT: 'Microsoft Corp.', NVDA: 'NVIDIA Corp.', GOOGL: 'Alphabet Inc.',
  AMZN: 'Amazon.com Inc.', META: 'Meta Platforms', TSLA: 'Tesla Inc.', 'BRK.B': 'Berkshire Hathaway',
  LLY: 'Eli Lilly', AVGO: 'Broadcom', JPM: 'JPMorgan Chase', V: 'Visa Inc.', UNH: 'UnitedHealth',
  XOM: 'Exxon Mobil', MA: 'Mastercard', PG: 'Procter & Gamble', JNJ: 'Johnson & Johnson',
  HD: 'Home Depot', COST: 'Costco', MRK: 'Merck & Co.', ABBV: 'AbbVie', BAC: 'Bank of America',
  CVX: 'Chevron', KO: 'Coca-Cola', PEP: 'PepsiCo', ADBE: 'Adobe Inc.', CRM: 'Salesforce',
  NFLX: 'Netflix Inc.', TMO: 'Thermo Fisher', MCD: "McDonald's", AMD: 'Advanced Micro Devices',
  ORCL: 'Oracle Corp.', INTC: 'Intel Corp.', CSCO: 'Cisco Systems', QCOM: 'Qualcomm',
  TXN: 'Texas Instruments', IBM: 'IBM Corp.', NOW: 'ServiceNow', PLTR: 'Palantir',
  SNOW: 'Snowflake Inc.', SPY: 'SPDR S&P 500', QQQ: 'Invesco QQQ', IWM: 'iShares Russell 2K',
  DIA: 'SPDR Dow Jones', VTI: 'Vanguard Total Mkt', VOO: 'Vanguard S&P 500', XLK: 'Tech Select',
  XLF: 'Financial Select', XLE: 'Energy Select', XLV: 'Healthcare Select', XLY: 'Consumer Disc.',
  XLI: 'Industrials Select', XLP: 'Consumer Staples', SMH: 'Semiconductor ETF', ARKK: 'ARK Innovation',
  TLT: '20+ Yr Treasury', GLD: 'Gold ETF', USO: 'US Oil Fund', UVXY: 'ProShares VIX',
  VXX: 'iPath VIX', TSM: 'Taiwan Semi', MU: 'Micron Tech', MRVL: 'Marvell Tech',
  SMCI: 'Super Micro Computer', ARM: 'Arm Holdings', AI: 'C3.ai Inc.', SOUN: 'SoundHound AI',
  BBAI: 'BigBear.ai', ASML: 'ASML Holding', LRCX: 'Lam Research', AMAT: 'Applied Materials',
  KLAC: 'KLA Corp.', GME: 'GameStop', AMC: 'AMC Entertainment', BB: 'BlackBerry',
  SOFI: 'SoFi Technologies', RIVN: 'Rivian Auto', LCID: 'Lucid Group', MARA: 'Marathon Digital',
  RIOT: 'Riot Platforms', COIN: 'Coinbase', HOOD: 'Robinhood', DKNG: 'DraftKings',
  SNAP: 'Snap Inc.', PYPL: 'PayPal Holdings', ROKU: 'Roku Inc.', FUBO: 'fuboTV',
  TLRY: 'Tilray Brands', SNDL: 'SNDL Inc.', NIO: 'NIO Inc.'
};

// Compute simple moving average from a series of closes (oldest first)
function computeMA(closes, period) {
  if (!closes || closes.length < period) return null;
  const slice = closes.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / slice.length;
}

// Compute Wilder's RSI from a series of closes
function computeRSI(closes, period = 14) {
  if (!closes || closes.length < period + 1) return null;
  const slice = closes.slice(-(period + 1));
  let gains = 0, losses = 0;
  for (let i = 1; i < slice.length; i++) {
    const diff = slice[i] - slice[i - 1];
    if (diff > 0) gains += diff;
    else losses -= diff;
  }
  const avgGain = gains / period;
  const avgLoss = losses / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

// Fast intraday RSI proxy when we don't have history.
// Uses the position of current price within today's range as a stand-in for momentum strength.
function intradayRSIProxy(quote) {
  if (!quote || !quote.h || !quote.l || quote.h === quote.l) return 50;
  // Where in the day's range are we? 0 = at low, 100 = at high.
  const positionPct = ((quote.c - quote.l) / (quote.h - quote.l)) * 100;
  // Blend with day-change to get a momentum-aware proxy.
  const changeBias = Math.max(-20, Math.min(20, (quote.dp || 0) * 2));
  return Math.max(0, Math.min(100, 15 + positionPct * 0.7 + changeBias * 0.3));
}

// ===== IMPLIED VOLATILITY (ESTIMATED via realized vol) =====
// Computes a rolling annualized realized vol from closes.
function rollingRealizedVol(closes, period = 20) {
  if (!closes || closes.length < period + 1) return null;
  const recent = closes.slice(-period - 1);
  const rets = [];
  for (let i = 1; i < recent.length; i++) {
    rets.push(Math.log(recent[i] / recent[i - 1]));
  }
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252);
}

// Compute IV Rank: where current vol sits relative to its 1-year range.
// Returns { rank, currentIV, minIV, maxIV, status } or null if insufficient data.
//   IV Rank = (current - min) / (max - min) * 100
//   < 33  → LOW (good for buying premium)
//   33-67 → MEDIUM
//   > 67  → HIGH (good for selling premium)
function computeIVRank(closes) {
  if (!closes || closes.length < 252) return null;

  // Current realized vol (most recent 20 days)
  const currentVol = rollingRealizedVol(closes, 20);
  if (!currentVol) return null;

  // Generate a series of rolling 20-day vols for the past 252 trading days
  const vols = [];
  for (let endIdx = 20; endIdx < closes.length; endIdx++) {
    const window = closes.slice(endIdx - 20, endIdx + 1);
    const v = rollingRealizedVol(window, 20);
    if (v != null) vols.push(v);
  }
  if (vols.length < 50) return null;

  const minIV = Math.min(...vols);
  const maxIV = Math.max(...vols);
  if (maxIV === minIV) return null;

  const rank = ((currentVol - minIV) / (maxIV - minIV)) * 100;
  let status;
  if (rank < 33) status = 'low';
  else if (rank > 67) status = 'high';
  else status = 'medium';

  return {
    rank: Math.max(0, Math.min(100, rank)),
    currentIV: currentVol,
    minIV,
    maxIV,
    status,
  };
}

// Fallback: estimate IV Rank from the day's intraday range alone
// (when we can't get 1y history). This is much rougher.
function estimateIVRankFromRange(quote, vol) {
  // We have NO history baseline, so just use absolute rangePct vs typical heuristics
  const range = (quote.h || 0) - (quote.l || 0);
  const rangePct = quote.c > 0 ? (range / quote.c) * 100 : 0;
  const dailyVolFromRealized = vol ? vol / Math.sqrt(252) * 100 : null;

  // Big intraday move suggests elevated IV
  // Typical large-cap daily range: 1-2%. Above 3% = elevated. Above 5% = high.
  let estimatedRank, status;
  if (rangePct < 1.5) { estimatedRank = 20; status = 'low'; }
  else if (rangePct < 2.5) { estimatedRank = 35; status = 'medium'; }
  else if (rangePct < 4) { estimatedRank = 55; status = 'medium'; }
  else if (rangePct < 6) { estimatedRank = 75; status = 'high'; }
  else { estimatedRank = 90; status = 'high'; }

  return {
    rank: estimatedRank,
    currentIV: dailyVolFromRealized != null ? vol : null,
    minIV: null,
    maxIV: null,
    status,
    estimated: true, // marks this as low-confidence
  };
}

// ====================================================================
// PROBABILITY MATH (used by POP + Greeks)
// ====================================================================
// Standard normal cumulative distribution function (Abramowitz-Stegun approximation)
function normCDF(x) {
  const a1 = 0.254829592, a2 = -0.284496736, a3 = 1.421413741;
  const a4 = -1.453152027, a5 = 1.061405429, p = 0.3275911;
  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x) / Math.sqrt(2);
  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1.0 + sign * y);
}

// Standard normal probability density function
function normPDF(x) {
  return Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
}

// Probability that the underlying will be above a target price at expiration,
// assuming geometric Brownian motion with annualized vol sigma.
// P(S_T > target) = N(d2) where d2 = (ln(S/K) + (-sigma^2/2)*T) / (sigma * sqrt(T))
function probAbove(spot, target, sigma, daysToExp) {
  if (sigma <= 0 || daysToExp <= 0 || spot <= 0 || target <= 0) return null;
  const T = daysToExp / 365;
  const d2 = (Math.log(spot / target) - 0.5 * sigma * sigma * T) / (sigma * Math.sqrt(T));
  return normCDF(d2);
}

// Probability target is BELOW
function probBelow(spot, target, sigma, daysToExp) {
  const above = probAbove(spot, target, sigma, daysToExp);
  return above == null ? null : 1 - above;
}

// Probability the underlying stays between low and high at expiration
function probBetween(spot, low, high, sigma, daysToExp) {
  const pHigh = probAbove(spot, high, sigma, daysToExp);
  const pLow = probAbove(spot, low, sigma, daysToExp);
  if (pHigh == null || pLow == null) return null;
  return Math.max(0, Math.min(1, pLow - pHigh));
}

// ====================================================================
// PROBABILITY OF PROFIT (POP) per strategy
// ====================================================================
// Computes POP given strategy archetype, spot, breakeven(s), IV, DTE.
function computePOP(strategy, spot, sigma, daysToExp) {
  if (!sigma || sigma <= 0 || !daysToExp || daysToExp <= 0) return null;

  switch (strategy.name) {
    case 'Long Call':
      // Profits if S_T > strike + premium = single-point breakeven
      if (typeof strategy.breakeven !== 'number') return null;
      return probAbove(spot, strategy.breakeven, sigma, daysToExp);
    case 'Long Put':
      if (typeof strategy.breakeven !== 'number') return null;
      return probBelow(spot, strategy.breakeven, sigma, daysToExp);
    case 'Bull Call Spread':
      if (typeof strategy.breakeven !== 'number') return null;
      return probAbove(spot, strategy.breakeven, sigma, daysToExp);
    case 'Bear Put Spread':
      if (typeof strategy.breakeven !== 'number') return null;
      return probBelow(spot, strategy.breakeven, sigma, daysToExp);
    case 'Long Straddle':
    case 'Long Strangle': {
      // Two breakevens (string formatted "$X / $Y"). Profits OUTSIDE the range.
      const m = String(strategy.breakeven || '').match(/\$([\d.]+)\s*\/\s*\$([\d.]+)/);
      if (!m) return null;
      const lo = parseFloat(m[1]), hi = parseFloat(m[2]);
      const below = probBelow(spot, lo, sigma, daysToExp);
      const above = probAbove(spot, hi, sigma, daysToExp);
      if (below == null || above == null) return null;
      return below + above;
    }
    case 'Iron Condor': {
      // Two breakevens. Profits INSIDE the range.
      const m = String(strategy.breakeven || '').match(/\$([\d.]+)\s*\/\s*\$([\d.]+)/);
      if (!m) return null;
      const lo = parseFloat(m[1]), hi = parseFloat(m[2]);
      return probBetween(spot, lo, hi, sigma, daysToExp);
    }
    case 'Cash-Secured Put':
      // Profits if S_T stays above breakeven (strike - premium)
      if (typeof strategy.breakeven !== 'number') return null;
      return probAbove(spot, strategy.breakeven, sigma, daysToExp);
    default:
      return null;
  }
}

// Classify POP for color coding
function classifyPOP(pop) {
  if (pop == null) return null;
  const pct = pop * 100;
  if (pct >= 65) return { pct, class: 'good' };
  if (pct >= 45) return { pct, class: 'mid' };
  return { pct, class: 'bad' };
}

// ====================================================================
// SIMPLIFIED GREEKS (delta, theta, vega) for strategy legs
// Uses Black-Scholes derivatives. Assumes zero rates and zero dividends.
// ====================================================================
// Returns { delta, theta, vega } per leg position.
// d1, d2 use ln(S/K) since we assume r=0, q=0.
function bsGreeks(isCall, S, K, sigma, daysToExp) {
  if (S <= 0 || K <= 0 || sigma <= 0 || daysToExp <= 0) return null;
  const T = daysToExp / 365;
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(S / K) + 0.5 * sigma * sigma * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const delta = isCall ? normCDF(d1) : normCDF(d1) - 1;
  const theta_year = -(S * normPDF(d1) * sigma) / (2 * sqrtT);  // per year
  const theta = theta_year / 365; // per day
  const vega_unit = S * normPDF(d1) * sqrtT;  // per 1.00 change in sigma
  const vega = vega_unit / 100; // per 1% change in sigma
  return { delta, theta, vega };
}

// Aggregate Greeks across strategy legs.
// Each leg has action (BUY/SELL) and strike. Type (call/put) is inferred from desc.
// Returns net Greeks (×100 multiplier) AND per-leg signed deltas (0-1 scale).
function aggregateStrategyGreeks(strategy, spot, sigma, daysToExp) {
  if (!strategy.legs || sigma == null || sigma <= 0 || daysToExp == null || daysToExp <= 0) return null;
  let totalDelta = 0, totalTheta = 0, totalVega = 0;
  let valid = 0;
  const legDeltas = []; // parallel to strategy.legs

  for (const leg of strategy.legs) {
    const isCall = /call/i.test(leg.desc || '');
    const isPut = /put/i.test(leg.desc || '');
    if (!isCall && !isPut) {
      legDeltas.push(null);
      continue;
    }
    const strikeMatch = String(leg.strike || '').match(/\$?([\d.]+)/);
    if (!strikeMatch) {
      legDeltas.push(null);
      continue;
    }
    const K = parseFloat(strikeMatch[1]);
    if (!K || isNaN(K)) {
      legDeltas.push(null);
      continue;
    }
    const g = bsGreeks(isCall, spot, K, sigma, daysToExp);
    if (!g) {
      legDeltas.push(null);
      continue;
    }
    const sign = leg.action === 'BUY' ? 1 : -1;
    const signedLegDelta = sign * g.delta; // -1 to +1 range
    legDeltas.push({ delta: g.delta, signedDelta: signedLegDelta, isCall });
    // Multiply by 100 because options control 100 shares per contract
    totalDelta += signedLegDelta * 100;
    totalTheta += sign * g.theta * 100;
    totalVega += sign * g.vega * 100;
    valid++;
  }
  if (valid === 0) return null;
  return { delta: totalDelta, theta: totalTheta, vega: totalVega, legDeltas };
}

// Classify per-strike delta to give traders quick context about moneyness.
// For CALLS: positive delta. ITM as |delta| approaches 1, ATM ~0.5, OTM ~0
// For PUTS: negative delta (in the same -1..0 range when long).
// This function takes the raw absolute delta (0..1) and the option type and returns a label.
function classifyDelta(rawDelta, isCall) {
  if (rawDelta == null) return null;
  const abs = Math.abs(rawDelta);
  let zone;
  if (abs >= 0.80) zone = 'deep-itm';
  else if (abs >= 0.60) zone = 'itm';
  else if (abs >= 0.40) zone = 'atm';
  else if (abs >= 0.20) zone = 'otm';
  else zone = 'deep-otm';

  let label;
  if (zone === 'deep-itm') label = 'Deep ITM';
  else if (zone === 'itm') label = 'ITM';
  else if (zone === 'atm') label = 'ATM';
  else if (zone === 'otm') label = 'OTM';
  else label = 'Far OTM';

  return { zone, label, abs };
}

// Natural-language description of a strategy's net delta.
// Used in the prominent Delta callout on strategy cards.
function describeNetDelta(netDelta) {
  // netDelta is the ×100 aggregate value (e.g. +52 means roughly equivalent to long 52 shares)
  const abs = Math.abs(netDelta);
  if (abs < 5) return { direction: 'neutral', label: 'Direction-neutral', detail: 'Profit doesn\'t depend on which way the stock moves' };
  if (abs < 25) return {
    direction: netDelta > 0 ? 'bull' : 'bear',
    label: netDelta > 0 ? 'Mildly bullish' : 'Mildly bearish',
    detail: `Like being ${netDelta > 0 ? 'long' : 'short'} ~${Math.round(abs)} shares per contract`
  };
  if (abs < 60) return {
    direction: netDelta > 0 ? 'bull' : 'bear',
    label: netDelta > 0 ? 'Moderately bullish' : 'Moderately bearish',
    detail: `Like being ${netDelta > 0 ? 'long' : 'short'} ~${Math.round(abs)} shares per contract`
  };
  if (abs < 90) return {
    direction: netDelta > 0 ? 'bull' : 'bear',
    label: netDelta > 0 ? 'Strongly bullish' : 'Strongly bearish',
    detail: `Like being ${netDelta > 0 ? 'long' : 'short'} ~${Math.round(abs)} shares per contract`
  };
  return {
    direction: netDelta > 0 ? 'bull' : 'bear',
    label: netDelta > 0 ? 'Near-stock bullish' : 'Near-stock bearish',
    detail: `Behaves almost exactly like ${Math.round(abs)} shares of stock`
  };
}

// ====================================================================
// P&L DIAGRAM
// Computes payoff at expiration for a strategy across a price range.
// ====================================================================
function computePayoffPoints(strategy, spot) {
  // Build a price range ±25% around spot
  const lo = spot * 0.75;
  const hi = spot * 1.25;
  const steps = 80;
  const points = [];

  // Initial debit/credit. debit > 0 means we paid, debit < 0 means we received credit.
  const debit = typeof strategy.debit === 'number' ? strategy.debit : 0;

  for (let i = 0; i <= steps; i++) {
    const S = lo + ((hi - lo) * i) / steps;
    let payoff = 0;
    for (const leg of strategy.legs) {
      const isCall = /call/i.test(leg.desc || '');
      const isPut = /put/i.test(leg.desc || '');
      const strikeMatch = String(leg.strike || '').match(/\$?([\d.]+)/);
      if (!strikeMatch) continue;
      const K = parseFloat(strikeMatch[1]);
      if (!K || isNaN(K)) continue;
      let intrinsic = 0;
      if (isCall) intrinsic = Math.max(0, S - K);
      else if (isPut) intrinsic = Math.max(0, K - S);
      const sign = leg.action === 'BUY' ? 1 : -1;
      payoff += sign * intrinsic;
    }
    // Subtract initial cost (or add credit)
    const totalPnL = payoff - debit;
    points.push({ S, pnl: totalPnL });
  }
  return points;
}

function renderPnLDiagram(strategy, spot) {
  const points = computePayoffPoints(strategy, spot);
  if (!points || points.length === 0) return '';

  const W = 400, H = 100;
  const padL = 40, padR = 12, padT = 8, padB = 18;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const pnls = points.map(p => p.pnl);
  const minPnL = Math.min(...pnls);
  const maxPnL = Math.max(...pnls);
  const range = maxPnL - minPnL || 1;
  // Pad the range a bit so the zero line shows
  const pad = range * 0.1;
  const yMin = minPnL - pad;
  const yMax = maxPnL + pad;
  const yRange = yMax - yMin;

  const xMin = points[0].S, xMax = points[points.length - 1].S;
  const xRange = xMax - xMin;
  const xFor = (s) => padL + ((s - xMin) / xRange) * innerW;
  const yFor = (p) => padT + (1 - (p - yMin) / yRange) * innerH;

  // Build path with separate fill regions for profit and loss zones
  let pathStr = '';
  points.forEach((p, i) => {
    pathStr += `${i === 0 ? 'M' : 'L'} ${xFor(p.S).toFixed(1)} ${yFor(p.pnl).toFixed(1)} `;
  });

  // Profit area (above zero)
  const zeroY = yFor(0);
  let profitArea = '';
  let lossArea = '';
  // Build a piecewise area: fills below the line down to zero (loss) and above zero up to the line (profit)
  // Simpler approach: render two separate clipped areas
  const profitPath = points.map((p, i) => {
    const x = xFor(p.S);
    const y = Math.min(yFor(p.pnl), zeroY);
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ') + ` L ${xFor(xMax)} ${zeroY} L ${xFor(xMin)} ${zeroY} Z`;
  const lossPath = points.map((p, i) => {
    const x = xFor(p.S);
    const y = Math.max(yFor(p.pnl), zeroY);
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ') + ` L ${xFor(xMax)} ${zeroY} L ${xFor(xMin)} ${zeroY} Z`;

  // Spot marker
  const spotX = xFor(spot);

  // Y-axis label values
  const yMaxLabel = maxPnL >= 0 ? `+$${maxPnL.toFixed(0)}` : `-$${Math.abs(maxPnL).toFixed(0)}`;
  const yMinLabel = minPnL >= 0 ? `+$${minPnL.toFixed(0)}` : `-$${Math.abs(minPnL).toFixed(0)}`;

  return `
    <div class="pnl-chart">
      <svg class="pnl-chart-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
        <!-- Profit zone fill (green tint) -->
        <path d="${profitPath}" fill="rgba(0,214,143,0.15)" stroke="none" />
        <!-- Loss zone fill (red tint) -->
        <path d="${lossPath}" fill="rgba(255,59,92,0.12)" stroke="none" />
        <!-- Zero line -->
        <line x1="${padL}" y1="${zeroY}" x2="${W - padR}" y2="${zeroY}" stroke="#555049" stroke-width="1" stroke-dasharray="3 3" />
        <!-- Payoff line -->
        <path d="${pathStr}" fill="none" stroke="#d4ff3a" stroke-width="1.5" stroke-linejoin="round" />
        <!-- Spot marker -->
        <line x1="${spotX}" y1="${padT}" x2="${spotX}" y2="${H - padB}" stroke="#8a857a" stroke-width="1" stroke-dasharray="2 4" />
        <text x="${spotX}" y="${padT + 8}" fill="#8a857a" font-size="8" font-family="JetBrains Mono" text-anchor="middle">$${spot.toFixed(0)}</text>
        <!-- Y labels -->
        <text x="${padL - 4}" y="${padT + 6}" text-anchor="end" fill="#555049" font-size="8" font-family="JetBrains Mono">${yMaxLabel}</text>
        <text x="${padL - 4}" y="${H - padB + 2}" text-anchor="end" fill="#555049" font-size="8" font-family="JetBrains Mono">${yMinLabel}</text>
        <text x="${padL - 4}" y="${zeroY + 3}" text-anchor="end" fill="#8a857a" font-size="8" font-family="JetBrains Mono">$0</text>
        <!-- X labels -->
        <text x="${padL}" y="${H - 4}" fill="#555049" font-size="8" font-family="JetBrains Mono">$${xMin.toFixed(0)}</text>
        <text x="${W - padR}" y="${H - 4}" text-anchor="end" fill="#555049" font-size="8" font-family="JetBrains Mono">$${xMax.toFixed(0)}</text>
      </svg>
      <div class="pnl-chart-legend">
        <span>Profit/loss at expiry</span>
        <span>Underlying price →</span>
      </div>
    </div>
  `;
}

// ====================================================================
// VOLATILITY / TARGET CALCULATIONS
// ====================================================================
function calcATR(candles, period = 14) {
  if (!candles || !candles.h || candles.h.length < period + 1) return null;
  const trs = [];
  for (let i = 1; i < candles.h.length; i++) {
    const tr = Math.max(
      candles.h[i] - candles.l[i],
      Math.abs(candles.h[i] - candles.c[i - 1]),
      Math.abs(candles.l[i] - candles.c[i - 1])
    );
    trs.push(tr);
  }
  const recent = trs.slice(-period);
  return recent.reduce((a, b) => a + b, 0) / recent.length;
}

function calcRealizedVol(candles, period = 20) {
  if (!candles || !candles.c || candles.c.length < period + 1) return null;
  const closes = candles.c.slice(-period - 1);
  const rets = [];
  for (let i = 1; i < closes.length; i++) {
    rets.push(Math.log(closes[i] / closes[i - 1]));
  }
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((s, r) => s + (r - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(variance) * Math.sqrt(252); // annualized
}

// ====================================================================
// TARGET CALCULATION (Page 2)
// ====================================================================
function computeTargets(price, atr, vol, changePct) {
  // Direction follows current move
  const dir = changePct >= 0 ? 1 : -1;

  // Base targets on ATR (1x and 2x) plus a vol-extension overlay
  let t1Move, t2Move;

  if (atr && atr > 0) {
    // ATR-based: T1 = 1.5x ATR, T2 = 2.5x ATR (typical breakout extensions)
    t1Move = atr * 1.5;
    t2Move = atr * 2.5;
  } else if (vol) {
    // Fall back to vol-derived: 1-week and 2-week 1-sigma move
    const dailyVol = vol / Math.sqrt(252);
    t1Move = price * dailyVol * Math.sqrt(5);   // ~1 week
    t2Move = price * dailyVol * Math.sqrt(10);  // ~2 weeks
  } else {
    // Last resort: simple % offsets
    t1Move = price * 0.05;
    t2Move = price * 0.10;
  }

  const t1 = price + dir * t1Move;
  const t2 = price + dir * t2Move;
  const t1Pct = (t1Move / price) * 100 * dir;
  const t2Pct = (t2Move / price) * 100 * dir;

  return {
    t1: t1, t2: t2,
    t1Pct: t1Pct, t2Pct: t2Pct,
    direction: dir > 0 ? 'up' : 'down'
  };
}

// ====================================================================
// STRATEGY GENERATION (Page 1)
// ====================================================================
function nearestStrike(price, offset) {
  const target = price * (1 + offset);
  // Round to nearest sensible strike increment
  let inc = 1;
  if (price < 25) inc = 0.5;
  else if (price < 100) inc = 1;
  else if (price < 250) inc = 2.5;
  else if (price < 500) inc = 5;
  else inc = 10;
  return Math.round(target / inc) * inc;
}

// ===== EXPIRATION HELPERS =====
// US equity options expire at market close on Friday (or Thursday if Friday is a holiday).
// Weeklies are listed for nearly every Friday on liquid names; monthlies are 3rd Friday.

function nextFriday(fromDate, weeksAhead = 0) {
  const d = new Date(fromDate);
  const day = d.getDay();
  // Days until next Friday (day 5)
  let daysToFriday = (5 - day + 7) % 7;
  if (daysToFriday === 0) daysToFriday = 7; // if today is Friday, skip to next
  d.setDate(d.getDate() + daysToFriday + weeksAhead * 7);
  d.setHours(16, 0, 0, 0);
  return d;
}

function thirdFridayOf(year, month /* 0-indexed */) {
  const d = new Date(year, month, 1, 16, 0, 0, 0);
  const day = d.getDay();
  // First Friday: offset from day-of-week
  const firstFridayDate = 1 + ((5 - day + 7) % 7);
  const thirdFridayDate = firstFridayDate + 14;
  return new Date(year, month, thirdFridayDate, 16, 0, 0, 0);
}

function nextMonthlyExpiration(fromDate) {
  const d = new Date(fromDate);
  let monthly = thirdFridayOf(d.getFullYear(), d.getMonth());
  // If this month's 3rd-Friday has already passed (or is today), jump to next month
  if (monthly.getTime() <= d.getTime() + 24 * 60 * 60 * 1000) {
    monthly = thirdFridayOf(d.getFullYear(), d.getMonth() + 1);
  }
  return monthly;
}

// Pick an expiration that gives close to `targetDTE` calendar days.
// Prefers weeklies if target < 35d, otherwise rolls to a monthly.
function pickExpiration(targetDTE) {
  const now = new Date();
  // Generate candidate Fridays for the next ~3 months
  const candidates = [];
  for (let w = 0; w < 14; w++) {
    candidates.push(nextFriday(now, w));
  }
  // Also add the next 3 monthlies (they may already be in the Friday list, but tag them)
  const monthlies = new Set();
  let mDate = nextMonthlyExpiration(now);
  for (let i = 0; i < 3; i++) {
    monthlies.add(mDate.toDateString());
    mDate = thirdFridayOf(mDate.getFullYear(), mDate.getMonth() + 1);
  }

  // Score each candidate: distance from target DTE, prefer monthlies for >= 35 DTE
  let best = candidates[0];
  let bestScore = Infinity;
  for (const c of candidates) {
    const dte = Math.round((c - now) / (1000 * 60 * 60 * 24));
    if (dte < 2) continue; // skip same-week if too close
    const isMonthly = monthlies.has(c.toDateString());
    const distance = Math.abs(dte - targetDTE);
    // Monthlies are more liquid — give them a 10% bonus when target >= 35 days
    const score = distance - (isMonthly && targetDTE >= 35 ? 5 : 0);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }
  const dte = Math.round((best - now) / (1000 * 60 * 60 * 24));
  return {
    date: best,
    dte,
    isMonthly: monthlies.has(best.toDateString()),
  };
}

function formatExpiration(exp) {
  // e.g. "Fri Jan 17, 2026 · 45 DTE · Monthly"
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  const d = exp.date;
  const dateStr = `${days[d.getDay()]} ${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  const tag = exp.isMonthly ? 'Monthly' : 'Weekly';
  return { dateStr, full: `${dateStr} · ${exp.dte} DTE · ${tag}`, tag, dte: exp.dte };
}

// Maps strategy name → target DTE based on textbook holding windows.
// Directional debit spreads/long calls want time to work; income trades want fast theta.
function targetDTEFor(strategyName, vol) {
  // Higher vol → can use shorter DTE for directional plays (premium more responsive)
  // Lower vol → need more time for moves to develop
  const volAdjust = vol ? Math.max(0.6, Math.min(1.4, 0.4 / vol)) : 1.0;

  const baseDTE = {
    'Long Call':            45,  // give the thesis time, balance theta
    'Long Put':             45,
    'Bull Call Spread':     35,  // shorter — defined-risk reduces theta pain
    'Bear Put Spread':      35,
    'Long Straddle':        21,  // vol plays decay fast — keep tight
    'Long Strangle':        28,  // slightly more room than straddle
    'Iron Condor':          35,  // theta is the whole strategy — 30-45 DTE classic
    'Cash-Secured Put':     30,  // collect monthly premium, manage at 21 DTE
  };

  const base = baseDTE[strategyName] || 35;
  return Math.round(base * volAdjust);
}

// Classify directional bias for the movers table — keeps strategy generator and movers
// row indicator in sync. Uses % change as primary, then refines with intraday position
// and volatility for an explicit "volatile/neutral" distinction.
function classifyBias(quote, vol) {
  const changePct = quote.dp || 0;
  const range = (quote.h || 0) - (quote.l || 0);
  const rangePct = quote.c > 0 ? (range / quote.c) * 100 : 0;
  // Where in the day's range is the current price? 0 = at low, 1 = at high
  const positionInRange = range > 0 ? (quote.c - quote.l) / range : 0.5;

  const isVolatile = (vol && vol > 0.5) || rangePct > 4;

  // Strong directional bias
  if (changePct > 2) return { tag: 'bull', label: 'Bullish' };
  if (changePct < -2) return { tag: 'bear', label: 'Bearish' };

  // Mild move with confirming intraday position
  if (changePct > 0.5 && positionInRange > 0.55) return { tag: 'bull', label: 'Bullish' };
  if (changePct < -0.5 && positionInRange < 0.45) return { tag: 'bear', label: 'Bearish' };

  // Choppy day with high volatility but no clear direction
  if (isVolatile) return { tag: 'volatile', label: 'Volatile' };

  return { tag: 'neutral', label: 'Neutral' };
}

// Black-Scholes price of one option (zero rates and dividends, like bsGreeks).
function bsPrice(isCall, S, K, sigma, daysToExp) {
  const sd = sigma * Math.sqrt(daysToExp / 365);
  const d1 = Math.log(S / K) / sd + sd / 2;
  const d2 = d1 - sd;
  return isCall
    ? S * normCDF(d1) - K * normCDF(d2)
    : K * normCDF(-d2) - S * normCDF(-d1);
}

// Prices every leg, then derives max loss, max gain and breakeven from the strikes,
// so the numbers always agree with each other (e.g. a spread's loss + gain = its width).
function priceStrategy(s, spot, sigma, dte) {
  const strikes = s.legs.map(l => parseFloat(l.strike.replace('$', '')));
  const net = s.legs.reduce((sum, l, i) =>
    sum + (l.action === 'BUY' ? 1 : -1) * bsPrice(l.desc === 'Call', spot, strikes[i], sigma, dte), 0);
  const p = Math.abs(net);
  const pair = (lo, hi) => `$${lo.toFixed(2)} / $${hi.toFixed(2)}`;
  const width = strikes.length > 1 ? Math.abs(strikes[0] - strikes[1]) : 0;
  s.debit = net;

  switch (s.name) {
    case 'Long Call':
      s.maxLoss = p; s.maxGain = 'Unlimited'; s.breakeven = strikes[0] + p; break;
    case 'Long Put':
      s.maxLoss = p; s.maxGain = strikes[0] - p; s.breakeven = strikes[0] - p; break;
    case 'Bull Call Spread':
      s.maxLoss = p; s.maxGain = width - p; s.breakeven = strikes[0] + p; break;
    case 'Bear Put Spread':
      s.maxLoss = p; s.maxGain = width - p; s.breakeven = strikes[0] - p; break;
    case 'Long Straddle':
    case 'Long Strangle': // legs: call, put
      s.maxLoss = p; s.maxGain = 'Unlimited'; s.breakeven = pair(strikes[1] - p, strikes[0] + p); break;
    case 'Iron Condor': { // legs: short put, long put, short call, long call
      const widest = Math.max(width, Math.abs(strikes[3] - strikes[2]));
      s.maxLoss = widest - p; s.maxGain = p; s.breakeven = pair(strikes[0] - p, strikes[2] + p); break;
    }
    case 'Cash-Secured Put':
      s.maxLoss = strikes[0] - p; s.maxGain = p; s.breakeven = strikes[0] - p; break;
  }
}

function generateStrategies(quote, atr, vol) {
  const price = quote.c;
  const changePct = quote.dp || 0;
  const range = quote.h - quote.l;
  const rangePct = (range / price) * 100;

  // Bias detection
  const isBullish = changePct > 1;
  const isBearish = changePct < -1;
  const isVolatile = (vol && vol > 0.4) || rangePct > 3;
  const isQuiet = !isVolatile && Math.abs(changePct) < 0.5;

  // Estimated IV proxy from realized vol (typical IV premium)
  const ivEst = vol ? Math.min(vol * 1.15, 2) : 0.35;
  const dailyMove = atr || (price * 0.02);

  const strats = [];

  // 1. LONG CALL (bullish momentum)
  const lcStrike = nearestStrike(price, 0.02);
  const lcCost = Math.max(price * ivEst * 0.08, dailyMove * 1.2);
  strats.push({
    name: 'Long Call',
    bias: 'bullish',
    score: isBullish ? 95 : (isVolatile ? 70 : 55),
    legs: [
      { action: 'BUY', desc: 'Call', strike: `$${lcStrike.toFixed(2)}` },
    ],
    debit: lcCost,
    maxLoss: lcCost,
    maxGain: 'Unlimited',
    breakeven: lcStrike + lcCost,
    thesis: isBullish
      ? `Momentum is firmly to the upside (+${changePct.toFixed(2)}%). Direct upside exposure with defined risk equal to premium paid.`
      : `Speculative upside positioning. Risk is capped at premium; reward is uncapped above breakeven.`
  });

  // 2. LONG PUT (bearish)
  const lpStrike = nearestStrike(price, -0.02);
  const lpCost = Math.max(price * ivEst * 0.08, dailyMove * 1.2);
  strats.push({
    name: 'Long Put',
    bias: 'bearish',
    score: isBearish ? 95 : (isVolatile ? 65 : 50),
    legs: [
      { action: 'BUY', desc: 'Put', strike: `$${lpStrike.toFixed(2)}` },
    ],
    debit: lpCost,
    maxLoss: lpCost,
    maxGain: lpStrike - lpCost,
    breakeven: lpStrike - lpCost,
    thesis: isBearish
      ? `Momentum is to the downside (${changePct.toFixed(2)}%). Direct downside exposure with risk capped at premium.`
      : `Hedge or speculative downside play. Defined risk equal to premium paid.`
  });

  // 3. BULL CALL SPREAD (defined-risk bullish, lower IV cost)
  const bcsLong = nearestStrike(price, 0.0);
  const bcsShort = nearestStrike(price, 0.05);
  const bcsDebit = (bcsShort - bcsLong) * 0.4;
  strats.push({
    name: 'Bull Call Spread',
    bias: 'bullish',
    score: isBullish ? 90 : 75,
    legs: [
      { action: 'BUY', desc: 'Call', strike: `$${bcsLong.toFixed(2)}` },
      { action: 'SELL', desc: 'Call', strike: `$${bcsShort.toFixed(2)}` },
    ],
    debit: bcsDebit,
    maxLoss: bcsDebit,
    maxGain: (bcsShort - bcsLong) - bcsDebit,
    breakeven: bcsLong + bcsDebit,
    thesis: `Bullish view with defined risk and reward. Lower cost than long call — sacrifices uncapped upside for cheaper entry. Best when expecting move to ~$${bcsShort.toFixed(2)}.`
  });

  // 4. BEAR PUT SPREAD
  const bpsLong = nearestStrike(price, 0.0);
  const bpsShort = nearestStrike(price, -0.05);
  const bpsDebit = (bpsLong - bpsShort) * 0.4;
  strats.push({
    name: 'Bear Put Spread',
    bias: 'bearish',
    score: isBearish ? 90 : 70,
    legs: [
      { action: 'BUY', desc: 'Put', strike: `$${bpsLong.toFixed(2)}` },
      { action: 'SELL', desc: 'Put', strike: `$${bpsShort.toFixed(2)}` },
    ],
    debit: bpsDebit,
    maxLoss: bpsDebit,
    maxGain: (bpsLong - bpsShort) - bpsDebit,
    breakeven: bpsLong - bpsDebit,
    thesis: `Bearish view with defined risk. Cheaper than naked long put because the short leg offsets premium. Best when expecting drop to ~$${bpsShort.toFixed(2)}.`
  });

  // 5. LONG STRADDLE (volatility play)
  const straddleStrike = nearestStrike(price, 0);
  const straddleCost = price * ivEst * 0.16;
  strats.push({
    name: 'Long Straddle',
    bias: 'volatile',
    score: isVolatile ? 92 : (isQuiet ? 80 : 65),
    legs: [
      { action: 'BUY', desc: 'Call', strike: `$${straddleStrike.toFixed(2)}` },
      { action: 'BUY', desc: 'Put', strike: `$${straddleStrike.toFixed(2)}` },
    ],
    debit: straddleCost,
    maxLoss: straddleCost,
    maxGain: 'Unlimited',
    breakeven: `$${(straddleStrike - straddleCost).toFixed(2)} / $${(straddleStrike + straddleCost).toFixed(2)}`,
    thesis: isVolatile
      ? `Implied volatility is elevated; expecting a continued large move in either direction. Profits if move exceeds breakeven on either side.`
      : `Profits from a large move in either direction. Best ahead of binary catalysts (earnings, FDA, Fed).`
  });

  // 6. STRANGLE (cheaper vol play)
  const strangleC = nearestStrike(price, 0.04);
  const strangleP = nearestStrike(price, -0.04);
  const strangleCost = price * ivEst * 0.10;
  strats.push({
    name: 'Long Strangle',
    bias: 'volatile',
    score: isVolatile ? 85 : 70,
    legs: [
      { action: 'BUY', desc: 'Call', strike: `$${strangleC.toFixed(2)}` },
      { action: 'BUY', desc: 'Put', strike: `$${strangleP.toFixed(2)}` },
    ],
    debit: strangleCost,
    maxLoss: strangleCost,
    maxGain: 'Unlimited',
    breakeven: `$${(strangleP - strangleCost).toFixed(2)} / $${(strangleC + strangleCost).toFixed(2)}`,
    thesis: `Cheaper than a straddle because both options are out-of-the-money. Requires a larger move to profit but lower upfront cost.`
  });

  // 7. IRON CONDOR (range-bound)
  const icCallShort = nearestStrike(price, 0.05);
  const icCallLong = nearestStrike(price, 0.10);
  const icPutShort = nearestStrike(price, -0.05);
  const icPutLong = nearestStrike(price, -0.10);
  const icCredit = (icCallLong - icCallShort) * 0.3;
  strats.push({
    name: 'Iron Condor',
    bias: 'neutral',
    score: isQuiet ? 92 : 60,
    legs: [
      { action: 'SELL', desc: 'Put', strike: `$${icPutShort.toFixed(2)}` },
      { action: 'BUY', desc: 'Put', strike: `$${icPutLong.toFixed(2)}` },
      { action: 'SELL', desc: 'Call', strike: `$${icCallShort.toFixed(2)}` },
      { action: 'BUY', desc: 'Call', strike: `$${icCallLong.toFixed(2)}` },
    ],
    debit: -icCredit,
    maxLoss: (icCallLong - icCallShort) - icCredit,
    maxGain: icCredit,
    breakeven: `$${(icPutShort - icCredit).toFixed(2)} / $${(icCallShort + icCredit).toFixed(2)}`,
    thesis: isQuiet
      ? `Price is consolidating with low realized volatility. Collect premium betting price stays in a defined range until expiration.`
      : `Income strategy for range-bound markets. Sells premium on both sides; profits if price stays between short strikes.`
  });

  // 8. CASH-SECURED PUT (bullish/income)
  const cspStrike = nearestStrike(price, -0.05);
  const cspCredit = price * ivEst * 0.04;
  strats.push({
    name: 'Cash-Secured Put',
    bias: 'bullish',
    score: isBullish ? 80 : 75,
    legs: [
      { action: 'SELL', desc: 'Put', strike: `$${cspStrike.toFixed(2)}` },
    ],
    debit: -cspCredit,
    maxLoss: cspStrike - cspCredit,
    maxGain: cspCredit,
    breakeven: cspStrike - cspCredit,
    thesis: `Get paid to wait. Receive premium upfront; if assigned, you buy stock at a discount to current price. Bullish-to-neutral income strategy.`
  });

  // Attach a real expiration date to each strategy based on its archetype + vol,
  // then replace the rough costs above with a model price for that expiration.
  for (const s of strats) {
    const targetDTE = targetDTEFor(s.name, vol);
    const exp = pickExpiration(targetDTE);
    s.expiration = formatExpiration(exp);
    s.expirationISO = exp.date.toISOString();
    s.targetDTE = targetDTE;
    priceStrategy(s, price, ivEst, exp.dte);
  }

  // On very cheap stocks the strikes can round together, leaving nothing to trade.
  const tradeable = strats.filter(s => s.maxLoss > 0 && (typeof s.maxGain !== 'number' || s.maxGain > 0));

  // Sort by score descending
  tradeable.sort((a, b) => b.score - a.score);
  return tradeable;
}

// Universe scanned for the daily pick — keep modest for quota safety
const OOTD_UNIVERSE = ['AAPL','MSFT','NVDA','GOOGL','AMZN','META','TSLA','AVGO','AMD','SPY','QQQ','IWM','SMH','COIN','PLTR','NFLX'];

function classifyMA(currentPrice, ma200) {
  if (!ma200) return null;
  const distance = ((currentPrice - ma200) / ma200) * 100;
  // 20% +/- threshold per user request
  let status;
  if (distance <= -20) status = 'oversold';
  else if (distance >= 20) status = 'overbought';
  else if (distance < 0) status = 'below';   // below MA but not 20%+
  else status = 'above';
  return { distance, ma200, status };
}

function classifyRSI(rsi) {
  if (rsi == null) return null;
  let status, label;
  if (rsi <= 30) { status = 'oversold'; label = 'Oversold'; }
  else if (rsi >= 70) { status = 'overbought'; label = 'Overbought'; }
  else if (rsi < 45) { status = 'neutral'; label = 'Weak'; }
  else if (rsi > 55) { status = 'neutral'; label = 'Strong'; }
  else { status = 'neutral'; label = 'Neutral'; }
  return { rsi, status, label };
}

// Compute entry signal — composite of MA distance, RSI, intraday range position, momentum
function computeEntrySignal(quote, ma200info, rsiInfo) {
  const price = quote.c;
  const changePct = quote.dp || 0;
  const dayRange = quote.h - quote.l;
  const positionInRange = dayRange > 0 ? (price - quote.l) / dayRange : 0.5; // 0=low, 1=high

  // Score 0-100 where higher = better entry
  let score = 50;
  const reasons = [];

  // RSI contribution
  if (rsiInfo) {
    if (rsiInfo.rsi <= 30) { score += 25; reasons.push(`RSI ${rsiInfo.rsi.toFixed(1)} signals oversold`); }
    else if (rsiInfo.rsi <= 40) { score += 12; reasons.push(`RSI ${rsiInfo.rsi.toFixed(1)} approaching oversold`); }
    else if (rsiInfo.rsi >= 70) { score -= 25; reasons.push(`RSI ${rsiInfo.rsi.toFixed(1)} signals overbought`); }
    else if (rsiInfo.rsi >= 60) { score -= 10; reasons.push(`RSI ${rsiInfo.rsi.toFixed(1)} approaching overbought`); }
  }

  // 200-MA distance contribution
  if (ma200info) {
    if (ma200info.distance <= -20) { score += 25; reasons.push(`Price ${Math.abs(ma200info.distance).toFixed(1)}% below 200-MA (deep oversold)`); }
    else if (ma200info.distance <= -10) { score += 12; reasons.push(`Price ${Math.abs(ma200info.distance).toFixed(1)}% below 200-MA`); }
    else if (ma200info.distance >= 20) { score -= 20; reasons.push(`Price ${ma200info.distance.toFixed(1)}% above 200-MA (extended)`); }
    else if (ma200info.distance >= 10) { score -= 8; reasons.push(`Price ${ma200info.distance.toFixed(1)}% above 200-MA`); }
  }

  // Intraday position — buying near day low is generally better entry than near day high
  if (dayRange > 0) {
    if (positionInRange < 0.25) { score += 5; reasons.push('Near day low'); }
    else if (positionInRange > 0.85) { score -= 8; reasons.push('Near day high — chasing risk'); }
  }

  // Sharp single-day moves warn against immediate entry
  if (changePct < -5) { score += 5; reasons.push(`Sharp ${changePct.toFixed(1)}% drop today — potential reversal setup`); }
  else if (changePct > 5) { score -= 10; reasons.push(`Sharp +${changePct.toFixed(1)}% spike — wait for pullback`); }

  // Action classification
  let action, actionClass, entryPrice;
  if (score >= 70) {
    action = 'Enter Now';
    actionClass = 'enter';
    entryPrice = price;
  } else if (score >= 55) {
    action = 'Enter';
    actionClass = 'enter';
    entryPrice = quote.l + dayRange * 0.3; // pull back to lower third of range
  } else if (score >= 40) {
    action = 'Wait';
    actionClass = 'wait';
    entryPrice = ma200info ? Math.max(quote.l, ma200info.ma200 * 0.95) : quote.l;
  } else {
    action = 'Avoid';
    actionClass = 'avoid';
    entryPrice = null;
  }

  // Cap and floor entry price reasonably
  if (entryPrice != null) {
    entryPrice = Math.max(price * 0.85, Math.min(price * 1.05, entryPrice));
  }

  return { score, action, actionClass, entryPrice, reasons, price };
}
