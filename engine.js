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
  let avgGain = 0, avgLoss = 0;
  for (let i = 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    const gain = Math.max(diff, 0), loss = Math.max(-diff, 0);
    if (i <= period) { avgGain += gain / period; avgLoss += loss / period; }
    else { avgGain = (avgGain * (period - 1) + gain) / period; avgLoss = (avgLoss * (period - 1) + loss) / period; }
  }
  if (avgLoss === 0) return 100;
  return 100 - 100 / (1 + avgGain / avgLoss);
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
// Two price levels in the direction of today's move, 1.5 and 2.5 average daily ranges away.
function computeTargets(price, atr, changePct) {
  if (!atr) return null;
  const dir = changePct >= 0 ? 1 : -1;
  const t1Move = atr * 1.5, t2Move = atr * 2.5;
  return {
    t1: price + dir * t1Move, t2: price + dir * t2Move,
    t1Pct: (t1Move / price) * 100 * dir, t2Pct: (t2Move / price) * 100 * dir,
    direction: dir > 0 ? 'up' : 'down',
  };
}

// ===== EXPIRATION HELPERS =====
// US equity options expire at market close on Friday (or Thursday if Friday is a holiday).
// Weeklies are listed for nearly every Friday on liquid names; monthlies are 3rd Friday.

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
