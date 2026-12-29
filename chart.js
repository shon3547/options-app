// Price chart, drawn with TradingView's open-source Lightweight Charts (vendor/).
// Used by index.html. Every candle is real: provider candles, saved daily history, or built from live quotes.
//
// A bar is { t, o, h, l, c, v, s }. t is Eastern wall-clock time written as a UTC timestamp in seconds,
// because the library always labels the axis in UTC. s is 'pre' | 'reg' | 'post'.

const CHART_INTERVALS = {
  '1':  { label: '1m',  sec: 60,    days: 6,    extended: true },
  '5':  { label: '5m',  sec: 300,   days: 15,   extended: true },
  '15': { label: '15m', sec: 900,   days: 45,   extended: true },
  '60': { label: '1h',  sec: 3600,  days: 365 },
  'D':  { label: 'D',  sec: 86400, days: 1830 },
  'W':  { label: 'W',  sec: 604800, days: 1830 },
};
const CHART_RANGES = [ // days: calendar days back from the last bar; sessions: trading days
  { label: '1D', interval: '1', sessions: 1 },
  { label: '5D', interval: '5', sessions: 5 },
  { label: '1M', interval: '15', days: 31 },
  { label: '3M', interval: '60', days: 92 },
  { label: '6M', interval: 'D', days: 183 },
  { label: 'YTD', interval: 'D', ytd: true },
  { label: '1Y', interval: 'D', days: 366 },
  { label: 'All', interval: 'D', all: true },
];
const CHART_STUDIES = {
  volume: 'Volume', ma50: 'MA 50', ma200: 'MA 200', bb: 'Bollinger Bands', vwap: 'VWAP', rsi: 'RSI', macd: 'MACD',
};
const CHART_COLORS = {
  bg: '#131722', grid: 'rgba(120,130,150,0.10)', border: '#2a2e39', text: '#b2b5be', cross: '#9598a1',
  up: '#089981', down: '#f23645', line: '#2962ff', ma50: '#2196f3', ma200: '#ff9800', bb: '#7e9bd1', vwap: '#e91e63',
  rsi: '#7e57c2', rsiMA: '#fdd835', macd: '#2962ff', signal: '#ff6d00', pre: 'rgba(255,152,0,0.10)', post: 'rgba(41,98,255,0.12)',
};

// ===== TIME =====
const etOffsets = new Map();
function etOffsetSec(sec) {
  const hour = Math.floor(sec / 3600);
  if (!etOffsets.has(hour)) {
    const name = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'longOffset' })
      .formatToParts(hour * 3600000).find(p => p.type === 'timeZoneName').value; // "GMT-05:00"
    const m = name.match(/([+-])(\d\d):(\d\d)/);
    etOffsets.set(hour, (m[1] === '-' ? -1 : 1) * (m[2] * 3600 + m[3] * 60));
  }
  return etOffsets.get(hour);
}
const toChartTime = (sec) => sec + etOffsetSec(sec);
const chartDay = (t) => Math.floor(t / 86400);

// Which session a chart time falls in, or null overnight.
function sessionAt(t) {
  const min = Math.floor((t % 86400) / 60);
  if (min < 240 || min >= 1200) return null;
  return min < 570 ? 'pre' : min < 960 ? 'reg' : 'post';
}

// Start of the bar a chart time belongs to. Hourly bars start at 9:30, like the provider's.
function barStart(t, interval) {
  const sec = CHART_INTERVALS[interval].sec;
  if (interval === '60') return Math.floor((t - 1800) / sec) * sec + 1800;
  return Math.floor(t / sec) * sec;
}

// ===== BARS =====
function barsFromProvider(d, interval) {
  if (!d || d.s !== 'ok') return [];
  const daily = interval === 'D';
  return d.t.map((sec, i) => {
    const wall = toChartTime(sec);
    const t = daily ? chartDay(wall) * 86400 : wall;
    return { t, o: d.o[i], h: d.h[i], l: d.l[i], c: d.c[i], v: d.v[i], s: daily ? 'reg' : sessionAt(t) };
  }).filter(b => b.s);
}

function weeklyBars(daily) {
  const weeks = [];
  for (const b of daily) {
    const t = b.t - ((new Date(b.t * 1000).getUTCDay() + 6) % 7) * 86400; // Monday
    const w = weeks[weeks.length - 1];
    if (w && w.t === t) {
      w.h = Math.max(w.h, b.h); w.l = Math.min(w.l, b.l); w.c = b.c;
      w.v = w.v == null && b.v == null ? null : (w.v || 0) + (b.v || 0);
    } else weeks.push({ ...b, t });
  }
  return weeks;
}

// Today's bar from the live quote, added to (or replacing) the last daily bar.
function withQuoteBar(daily, quote) {
  if (!quote || !quote.t || !quote.o || !daily.length) return daily;
  const t = chartDay(toChartTime(quote.t)) * 86400, last = daily[daily.length - 1];
  if (t < last.t) return daily;
  const bar = { t, o: quote.o, h: quote.h, l: quote.l, c: quote.c, v: t === last.t ? last.v : null, s: 'reg' };
  return t === last.t ? [...daily.slice(0, -1), bar] : [...daily, bar];
}

// Adds live quotes after the provider's last candle. Ticks are { t: chart time, p: price }.
function withLiveTicks(bars, ticks, interval) {
  if (!bars.length) return bars;
  const out = bars.slice(), lastReal = bars[bars.length - 1].t;
  for (const { t, p } of ticks) {
    const start = barStart(t, interval), s = sessionAt(t);
    if (!s || start < lastReal) continue;
    const last = out[out.length - 1];
    if (last.t === start) out[out.length - 1] = { ...last, h: Math.max(last.h, p), l: Math.min(last.l, p), c: p };
    else if (start > last.t) out.push({ t: start, o: p, h: p, l: p, c: p, v: null, s });
  }
  return out;
}

// Empty slots between delayed candles and live ones, so the missing minutes show as a gap.
function gapSlots(bars, interval) {
  const slots = [], sec = CHART_INTERVALS[interval].sec;
  for (let i = 1; i < bars.length; i++) {
    if (bars[i].v != null || chartDay(bars[i].t) !== chartDay(bars[i - 1].t)) continue;
    for (let t = bars[i - 1].t + sec; t < bars[i].t; t += sec) slots.push({ t, s: sessionAt(t) });
  }
  return slots;
}

// ===== STUDIES ===== each returns one value per bar, null until there is enough history
function smaSeries(vals, n) {
  let sum = 0, count = 0;
  return vals.map((v, i) => {
    if (v == null) return null;
    sum += v; count++;
    if (count > n) sum -= vals[i - n];
    return count >= n ? sum / n : null;
  });
}
function chartEma(vals, n) {
  const k = 2 / (n + 1), seed = [];
  let ema = null;
  return vals.map(v => {
    if (v == null) return null;
    if (ema == null) {
      seed.push(v);
      if (seed.length === n) ema = seed.reduce((a, b) => a + b, 0) / n;
    } else ema = v * k + ema * (1 - k);
    return ema;
  });
}
function rsiSeries(closes, n = 14) {
  let up = 0, down = 0;
  return closes.map((c, i) => {
    if (!i) return null;
    const d = c - closes[i - 1], u = Math.max(d, 0), w = Math.max(-d, 0);
    if (i <= n) { up += u / n; down += w / n; } else { up = (up * (n - 1) + u) / n; down = (down * (n - 1) + w) / n; }
    if (i < n) return null;
    return up + down === 0 ? 50 : (100 * up) / (up + down);
  });
}
function bollingerSeries(closes, n = 20, mult = 2) {
  const mid = smaSeries(closes, n);
  const dev = mid.map((m, i) => (m == null ? null
    : Math.sqrt(closes.slice(i - n + 1, i + 1).reduce((a, c) => a + (c - m) ** 2, 0) / n)));
  return { mid, upper: mid.map((m, i) => (m == null ? null : m + mult * dev[i])), lower: mid.map((m, i) => (m == null ? null : m - mult * dev[i])) };
}
function macdSeries(closes) {
  const fast = chartEma(closes, 12), slow = chartEma(closes, 26);
  const macd = slow.map((s, i) => (s == null ? null : fast[i] - s));
  const signal = chartEma(macd, 9);
  return { macd, signal, hist: signal.map((s, i) => (s == null ? null : macd[i] - s)) };
}
function vwapSeries(bars) { // restarts each day
  let day = null, pv = 0, vol = 0;
  return bars.map(b => {
    if (chartDay(b.t) !== day) { day = chartDay(b.t); pv = 0; vol = 0; }
    if (b.v) { pv += ((b.h + b.l + b.c) / 3) * b.v; vol += b.v; }
    return vol ? pv / vol : null;
  });
}

// ===== PRIMITIVES ===== custom painting on top of the library
class SessionShading {
  constructor() { this.spans = []; }
  attached({ chart }) { this.chart = chart; }
  setSlots(slots) {
    this.spans = [];
    for (const { t, s } of slots) {
      const last = this.spans[this.spans.length - 1];
      if (last && last.s === s && chartDay(last.from) === chartDay(t)) last.to = t;
      else this.spans.push({ s, from: t, to: t });
    }
    this.spans = this.spans.filter(x => x.s === 'pre' || x.s === 'post');
  }
  paneViews() {
    const draw = (target) => target.useBitmapCoordinateSpace(({ context, bitmapSize, horizontalPixelRatio: r }) => {
      const scale = this.chart.timeScale(), half = scale.options().barSpacing / 2;
      for (const { s, from, to } of this.spans) {
        const a = scale.timeToCoordinate(from), b = scale.timeToCoordinate(to);
        if (a == null || b == null) continue;
        const x0 = Math.max(0, (a - half) * r), x1 = Math.min(bitmapSize.width, (b + half) * r);
        if (x1 <= x0) continue;
        context.fillStyle = CHART_COLORS[s];
        context.fillRect(x0, 0, x1 - x0, bitmapSize.height);
      }
    });
    return [{ zOrder: () => 'bottom', renderer: () => ({ draw }) }];
  }
}

// Lines the user draws: { type: 'trend', a: {t, p}, b: {t, p} } or { type: 'level', p }
class DrawingLayer {
  constructor() { this.items = []; this.preview = null; }
  attached({ chart, series, requestUpdate }) { this.chart = chart; this.series = series; this.requestUpdate = requestUpdate; }
  set(items, preview = null) { this.items = items; this.preview = preview; if (this.requestUpdate) this.requestUpdate(); }
  xOf(t) {
    const scale = this.chart.timeScale(), i = scale.timeToIndex(t, true);
    return i == null ? null : scale.logicalToCoordinate(i);
  }
  paneViews() {
    const draw = (target) => target.useBitmapCoordinateSpace(({ context: g, bitmapSize, horizontalPixelRatio: rx, verticalPixelRatio: ry }) => {
      g.strokeStyle = CHART_COLORS.line; g.fillStyle = CHART_COLORS.line; g.lineWidth = Math.max(1, Math.round(1.5 * rx));
      for (const d of this.preview ? [...this.items, this.preview] : this.items) {
        g.beginPath();
        if (d.type === 'level') {
          const y = this.series.priceToCoordinate(d.p);
          if (y == null) continue;
          g.moveTo(0, y * ry); g.lineTo(bitmapSize.width, y * ry); g.stroke();
          g.font = `${11 * ry}px -apple-system, sans-serif`;
          g.fillText(d.p.toFixed(2), 8 * rx, (y - 5) * ry);
          continue;
        }
        const pts = [d.a, d.b].map(q => [this.xOf(q.t), this.series.priceToCoordinate(q.p)]);
        if (pts.some(q => q[0] == null || q[1] == null)) continue;
        g.moveTo(pts[0][0] * rx, pts[0][1] * ry); g.lineTo(pts[1][0] * rx, pts[1][1] * ry); g.stroke();
        for (const [x, y] of pts) { g.beginPath(); g.arc(x * rx, y * ry, 3 * rx, 0, 7); g.fill(); }
      }
    });
    return [{ zOrder: () => 'top', renderer: () => ({ draw }) }];
  }
}

// ===== THE CHART =====
const priceChart = (() => {
  const PREFS_KEY = 'voldesk.chart', DRAW_KEY = 'voldesk.drawings';
  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch { return fallback; } };
  const write = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private browsing */ } };

  const prefs = { interval: '5', type: 'hollow', extended: true, studies: ['volume', 'rsi'], ...read(PREFS_KEY, {}) };
  let root, el, symbol = null, quote = null, cfg = { provider: 'marketdata', token: '' }, loadDaily = null;
  let interval = 'D', base = [], ticks = [], source = '', range = null, token = 0, refreshTimer = null;
  let chart = null, series = {}, shading = [], drawings = new DrawingLayer(), tool = null, anchor = null;
  let bars = [], slots = [], studies = {}, hover = null, pendingView = null, focus = null;

  const savePrefs = () => write(PREFS_KEY, prefs);
  // focus: opened from the gappers page as { level: { price, title } }, with 1-minute candles and VWAP
  const on = (name) => prefs.studies.includes(name) || (name === 'vwap' && !!focus && focus.vwap);
  const intradayAllowed = () => cfg.provider === 'marketdata' && canGetOptions(cfg, symbol);
  const isIntraday = () => CHART_INTERVALS[interval].sec < 86400;
  const myDrawings = () => read(DRAW_KEY, {})[symbol] || [];
  function saveDrawings(list) {
    const all = read(DRAW_KEY, {});
    if (list.length) all[symbol] = list; else delete all[symbol];
    write(DRAW_KEY, all);
  }

  // ----- data -----
  function candles(iv, from) {
    const x = CHART_INTERVALS[iv].extended ? '&extended=true' : '';
    return optionsFetch(cfg, `https://api.marketdata.app/v1/stocks/candles/${iv}/${encodeURIComponent(symbol)}/?from=${from}${x}`);
  }
  const daysAgo = (n) => marketDate(new Date(Date.now() - n * 86400000));

  async function fetchBase(iv) {
    if (iv !== 'D' && iv !== 'W') {
      return { bars: barsFromProvider(await candles(iv, daysAgo(CHART_INTERVALS[iv].days)), iv), source: 'MarketData.app' };
    }
    if (intradayAllowed()) {
      try {
        const got = barsFromProvider(await candles('D', daysAgo(CHART_INTERVALS.D.days)), 'D');
        if (got.length) return { bars: got, source: 'MarketData.app' };
      } catch { /* the saved history below covers daily bars */ }
    }
    const saved = await loadDaily(symbol) || [];
    return { bars: saved.map(b => ({ t: Date.parse(`${b.dateStr}T00:00:00Z`) / 1000, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v || null, s: 'reg' })), source: 'Saved daily' };
  }

  async function load() {
    const mine = ++token;
    clearInterval(refreshTimer);
    base = []; bars = []; destroy(); syncButtons(); message('Loading…');
    let got;
    try {
      got = await fetchBase(interval);
    } catch (e) {
      if (mine === token) message(e.message);
      return;
    }
    if (mine !== token) return; // the user has moved on
    base = got.bars; source = got.source;
    if (!base.length) { message(`No ${CHART_INTERVALS[interval].label} candles available for ${symbol}.`); return; }
    message('');
    build();
    applyRange();
    if (isIntraday() && cfg.token) {
      refreshTimer = setInterval(refresh, Math.min(Math.max(CHART_INTERVALS[interval].sec, 60), 300) * 1000);
    }
  }

  // Picks up candles the provider has released since the last load.
  async function refresh() {
    const now = toChartTime(Date.now() / 1000), weekday = new Date(now * 1000).getUTCDay();
    if (document.hidden || !root.offsetParent || !sessionAt(now) || weekday === 0 || weekday === 6) return;
    const mine = token, last = base[base.length - 1].t;
    try {
      const fresh = barsFromProvider(await candles(interval, last - etOffsetSec(last)), interval);
      if (mine !== token || !fresh.length) return;
      base = [...base.filter(b => b.t < fresh[0].t), ...fresh];
      paint();
    } catch { /* try again next time */ }
  }

  // ----- drawing the chart -----
  function message(text) {
    el.msg.textContent = text;
    el.msg.style.display = text ? 'flex' : 'none';
    el.legend.style.display = el.paneLabels.style.display = text ? 'none' : '';
    if (text) el.foot.textContent = '';
  }

  function destroy() {
    if (chart) chart.remove();
    chart = null; series = {}; shading = []; hover = null;
  }

  function build() {
    const L = window.LightweightCharts, C = CHART_COLORS;
    destroy();
    if (!L) { message('The chart library did not load. Refresh the page to try again.'); return; }
    chart = L.createChart(el.canvas, {
      autoSize: true,
      layout: {
        background: { type: 'solid', color: C.bg }, textColor: C.text, fontSize: 12, attributionLogo: true,
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Trebuchet MS', Roboto, Ubuntu, sans-serif",
        panes: { separatorColor: C.border, separatorHoverColor: 'rgba(120,130,150,0.25)' },
      },
      grid: { vertLines: { color: C.grid }, horzLines: { color: C.grid } },
      crosshair: {
        mode: L.CrosshairMode.Normal,
        vertLine: { color: C.cross, style: L.LineStyle.Dashed, labelBackgroundColor: '#363a45' },
        horzLine: { color: C.cross, style: L.LineStyle.Dashed, labelBackgroundColor: '#363a45' },
      },
      rightPriceScale: { borderColor: C.border },
      timeScale: { borderColor: C.border, timeVisible: isIntraday(), secondsVisible: false, rightOffset: 6, minBarSpacing: 0.3 },
      handleScroll: { vertTouchDrag: false }, // leaves up/down swipes to the page
    });
    const quiet = { priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    const line = (color, pane = 0, extra = {}) => chart.addSeries(L.LineSeries, { ...quiet, color, lineWidth: 1, ...extra }, pane);

    if (prefs.type === 'line') {
      series.main = chart.addSeries(L.AreaSeries, { lineColor: C.line, lineWidth: 2, topColor: 'rgba(41,98,255,0.28)', bottomColor: 'rgba(41,98,255,0)', title: symbol });
    } else {
      series.main = chart.addSeries(L.CandlestickSeries, {
        upColor: prefs.type === 'hollow' ? C.bg : C.up, downColor: C.down, borderUpColor: C.up, borderDownColor: C.down,
        wickUpColor: C.up, wickDownColor: C.down, title: symbol,
      });
    }
    series.main.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: on('volume') ? 0.2 : 0.06 } });
    if (on('volume')) {
      series.volume = chart.addSeries(L.HistogramSeries, { ...quiet, priceScaleId: 'volume', priceFormat: { type: 'volume' } });
      series.volume.priceScale().applyOptions({ scaleMargins: { top: 0.84, bottom: 0 } });
    }
    if (on('ma50')) series.ma50 = line(C.ma50, 0, { lineWidth: 2 });
    if (on('ma200')) series.ma200 = line(C.ma200, 0, { lineWidth: 2 });
    if (on('bb')) { series.bbU = line(C.bb); series.bbM = line(C.bb, 0, { lineStyle: L.LineStyle.Dashed }); series.bbL = line(C.bb); }
    if (on('vwap') && isIntraday()) series.vwap = line(C.vwap, 0, { lineWidth: 2 });

    let pane = 0;
    if (on('rsi')) {
      pane++;
      const label = { lastValueVisible: true, priceFormat: { type: 'custom', minMove: 0.01, formatter: v => v.toFixed(2) } };
      series.rsi = chart.addSeries(L.BaselineSeries, { // tinted above 70 and below 30
        ...quiet, ...label, title: 'RSI', baseValue: { type: 'price', price: 50 }, lineWidth: 1,
        topLineColor: C.rsi, bottomLineColor: C.rsi, topFillColor1: 'rgba(126,87,194,0.22)', topFillColor2: 'rgba(126,87,194,0.03)',
        bottomFillColor1: 'rgba(126,87,194,0.03)', bottomFillColor2: 'rgba(126,87,194,0.22)',
        autoscaleInfoProvider: (orig) => {
          const r = orig();
          return r && { priceRange: { minValue: Math.min(20, r.priceRange.minValue), maxValue: Math.max(80, r.priceRange.maxValue) } };
        },
      }, pane);
      series.rsiMA = line(C.rsiMA, pane, label);
      for (const price of [70, 50, 30]) {
        series.rsi.createPriceLine({ price, color: price === 50 ? 'rgba(149,152,161,0.35)' : 'rgba(149,152,161,0.8)', lineWidth: 1, lineStyle: L.LineStyle.Dashed, axisLabelVisible: false });
      }
    }
    if (on('macd')) {
      pane++;
      const fmt = { priceFormat: { type: 'price', precision: 2, minMove: 0.01 } };
      series.hist = chart.addSeries(L.HistogramSeries, { ...quiet, ...fmt }, pane);
      series.macd = line(C.macd, pane, { ...fmt, lastValueVisible: true, title: 'MACD' });
      series.signal = line(C.signal, pane, { ...fmt, lastValueVisible: true, title: 'Signal' });
    }
    chart.panes().forEach((p, i) => p.setStretchFactor(i ? 1 : 2.4));

    for (const s of [series.main, series.rsi, series.macd]) {
      if (!s || !isIntraday()) continue;
      const shade = new SessionShading();
      s.attachPrimitive(shade); shading.push(shade);
    }
    drawings = new DrawingLayer();
    series.main.attachPrimitive(drawings);
    drawings.set(myDrawings());
    if (focus && focus.level) {
      series.main.createPriceLine({ price: focus.level.price, title: focus.level.title, color: '#ffb547', lineWidth: 1, lineStyle: L.LineStyle.Solid, axisLabelVisible: true });
    }
    chart.subscribeCrosshairMove(onCrosshair);
    chart.subscribeClick(onClick);
    paint();
  }

  // Works out the bars and studies and hands them to the library.
  function paint() {
    if (!chart) return;
    if (interval === 'D') bars = withQuoteBar(base, quote);
    else if (interval === 'W') bars = weeklyBars(withQuoteBar(base, quote));
    else bars = withLiveTicks(base, ticks, interval);
    if (!prefs.extended) bars = bars.filter(b => b.s === 'reg');
    const gaps = isIntraday() ? gapSlots(bars, interval) : [];
    slots = [...bars, ...gaps].sort((a, b) => a.t - b.t);

    const closes = bars.map(b => b.c), C = CHART_COLORS;
    studies = {};
    if (series.ma50) studies.ma50 = smaSeries(closes, 50);
    if (series.ma200) studies.ma200 = smaSeries(closes, 200);
    if (series.bbU) { const b = bollingerSeries(closes); Object.assign(studies, { bbU: b.upper, bbM: b.mid, bbL: b.lower }); }
    if (series.vwap) studies.vwap = vwapSeries(bars);
    if (series.rsi) { studies.rsi = rsiSeries(closes); studies.rsiMA = smaSeries(studies.rsi, 14); }
    if (series.macd) Object.assign(studies, macdSeries(closes));

    const up = (b) => b.c >= b.o;
    const blanks = gaps.map(g => ({ time: g.t }));
    const main = bars.map(b => (prefs.type === 'line' ? { time: b.t, value: b.c } : { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c }));
    series.main.setData([...main, ...blanks].sort((a, b) => a.time - b.time));
    if (series.volume) {
      series.volume.setData(bars.filter(b => b.v != null).map(b => ({ time: b.t, value: b.v, color: up(b) ? 'rgba(8,153,129,0.5)' : 'rgba(242,54,69,0.5)' })));
    }
    for (const [name, vals] of Object.entries(studies)) {
      series[name].setData(bars.map((b, i) => {
        if (vals[i] == null) return { time: b.t };
        const point = { time: b.t, value: vals[i] };
        if (name === 'hist') point.color = vals[i] >= 0 ? 'rgba(8,153,129,0.6)' : 'rgba(242,54,69,0.6)';
        return point;
      }));
    }
    const lastBar = bars[bars.length - 1];
    if (lastBar) series.main.applyOptions({ priceLineColor: up(lastBar) ? C.up : C.down });
    shading.forEach(s => s.setSlots(slots));
    legend();
    footer();
  }

  // A new chart sizes itself on the next frame, which can shift the view, so set it again then.
  function view(r) {
    const c = chart;
    pendingView = r;
    c.timeScale().setVisibleLogicalRange(r);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (c === chart && pendingView === r) { c.timeScale().setVisibleLogicalRange(r); legend(); }
      if (pendingView === r) pendingView = null;
    }));
  }

  function applyRange() {
    if (!chart || !slots.length) return;
    const last = slots[slots.length - 1].t;
    let from = Math.max(0, slots.length - (el.canvas.clientWidth < 600 ? 70 : 160));
    if (range) {
      let start = -Infinity;
      if (range.sessions) start = [...new Set(base.map(b => chartDay(b.t)))].slice(-range.sessions)[0] * 86400;
      else if (range.ytd) start = Date.UTC(new Date(last * 1000).getUTCFullYear(), 0, 1) / 1000;
      else if (range.days) start = last - range.days * 86400;
      from = Math.max(0, Math.min(slots.findIndex(s => s.t >= start), slots.length - 30)); // never just a few bars
    }
    view({ from: from - 0.5, to: slots.length - 1 + Math.max(2, (slots.length - from) * 0.04) });
  }

  // ----- legend -----
  const big = (v) => (v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(2)}K` : String(v));
  function legend() {
    const i = hover == null ? bars.length - 1 : bars.findIndex(b => b.t === hover);
    if (i < 0 || !chart) return;
    const b = bars[i], prev = bars[i - 1], C = CHART_COLORS, chg = prev ? b.c - prev.c : null;
    const color = chg == null || chg >= 0 ? C.up : C.down, n = (v) => v.toFixed(2);
    const ohlc = [['O', b.o], ['H', b.h], ['L', b.l], ['C', b.c]].map(([k, v]) => `<span>${k}<b style="color:${color}">${n(v)}</b></span>`).join('');
    const change = chg == null ? '' : `<b style="color:${color}">${chg >= 0 ? '+' : '−'}${n(Math.abs(chg))} (${chg >= 0 ? '+' : '−'}${n(Math.abs(chg / prev.c) * 100)}%)</b>`;
    const vol = b.v == null ? '' : `<span>Vol<b style="color:${color}">${big(b.v)}</b></span>`;
    el.ohlc.innerHTML = ohlc + change + vol;
    const val = (key, tone, label = '') => (studies[key] ? `${label}<b style="color:${tone}">${studies[key][i] == null ? 'n/a' : n(studies[key][i])}</b>` : '');
    el.studies.innerHTML = [
      val('ma50', C.ma50, 'MA 50 '), val('ma200', C.ma200, 'MA 200 '),
      studies.bbU ? `BB 20, 2 ${val('bbU', C.bb)} ${val('bbM', C.bb)} ${val('bbL', C.bb)}` : '',
      val('vwap', C.vwap, 'VWAP '),
    ].filter(Boolean).map(x => `<div>${x}</div>`).join('');
    // RSI and MACD are labelled at the top of their own panes
    const heights = chart.panes().map(p => p.getHeight());
    el.paneLabels.innerHTML = [
      studies.rsi && `RSI 14 ${val('rsi', '#9f7fe0')} ${val('rsiMA', C.rsiMA)}`,
      studies.macd && `MACD 12, 26, 9 ${val('macd', '#5b8bff')} ${val('signal', C.signal)}`,
    ].filter(Boolean).map((x, k) => `<div style="top:${heights.slice(0, k + 1).reduce((a, h) => a + h + 1, 0) + 4}px">${x}</div>`).join('');
  }

  function footer() {
    const last = (prefs.extended ? base.slice() : base.filter(b => b.s === 'reg')).pop();
    if (!last) return;
    const d = new Date(last.t * 1000), day = d.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
    const time = isIntraday() ? `, ${d.toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' })}` : '';
    const live = bars[bars.length - 1] !== last && quote ? '. Latest price from live quotes' : '';
    el.foot.textContent = `${source} candles to ${day}${time} ET${live}`;
  }

  // ----- drawing tools -----
  function onCrosshair(p) {
    hover = p.time && bars.some(b => b.t === p.time) ? p.time : null;
    legend();
    if (tool === 'trend' && anchor && p.point && p.time && !(p.paneIndex > 0)) {
      drawings.set(myDrawings(), { type: 'trend', a: anchor, b: { t: p.time, p: series.main.coordinateToPrice(p.point.y) } });
    }
  }
  function onClick(p) {
    if (!tool || !p.point || p.paneIndex > 0) return;
    const price = series.main.coordinateToPrice(p.point.y);
    if (price == null) return;
    if (tool === 'level') finish({ type: 'level', p: price });
    else if (!p.time) return;
    else if (!anchor) anchor = { t: p.time, p: price };
    else finish({ type: 'trend', a: anchor, b: { t: p.time, p: price } });
  }
  function finish(d) {
    saveDrawings([...myDrawings(), d]);
    setTool(null);
  }
  function setTool(name) {
    tool = tool === name ? null : name; anchor = null;
    if (chart) drawings.set(myDrawings());
    syncButtons();
  }

  // ----- controls -----
  function syncButtons() {
    const allowed = symbol && intradayAllowed();
    root.querySelectorAll('[data-iv]').forEach(b => {
      const blocked = CHART_INTERVALS[b.dataset.iv].sec < 86400 && !allowed;
      b.classList.toggle('active', b.dataset.iv === interval);
      b.classList.toggle('blocked', !!blocked);
      b.title = blocked ? 'Needs a MarketData.app key' : '';
    });
    root.querySelectorAll('[data-range]').forEach(b => b.classList.toggle('active', !!range && range.label === b.dataset.range));
    root.querySelectorAll('[data-type]').forEach(b => b.classList.toggle('active', b.dataset.type === prefs.type));
    root.querySelectorAll('[data-study]').forEach(b => { const v = on(b.dataset.study); b.classList.toggle('active', v); b.setAttribute('aria-pressed', v); });
    root.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('active', b.dataset.tool === (tool || 'cursor')));
    el.ext.classList.toggle('active', prefs.extended);
    el.ext.style.display = CHART_INTERVALS[interval].extended ? '' : 'none';
  }

  function rebuildInPlace() { // keeps the visible stretch when only the look changes
    if (!chart) { syncButtons(); return; }
    const seen = pendingView || chart.timeScale().getVisibleLogicalRange();
    build();
    if (chart && seen) view(seen);
    syncButtons();
  }

  function needKey() {
    message('Intraday candles for this ticker need a MarketData.app key. Add one under API Key.');
    destroy(); clearInterval(refreshTimer); token++;
  }

  function pickInterval(iv, r = null) {
    if (CHART_INTERVALS[iv].sec < 86400 && !intradayAllowed()) {
      if (r && r.days) iv = 'D'; // a month or more still reads well in daily candles
      else { interval = iv; range = r; syncButtons(); needKey(); return; }
    }
    const same = iv === interval && chart;
    interval = iv; range = r;
    if (!r) { prefs.interval = iv; savePrefs(); }
    if (same) { applyRange(); syncButtons(); } else load();
  }

  function setFull(full) {
    root.classList.toggle('full', full);
    document.body.classList.toggle('chart-full', full);
    el.full.setAttribute('aria-label', full ? 'Exit full screen' : 'Full screen');
  }

  function init(node) {
    root = node;
    const q = (s) => root.querySelector(s);
    el = { canvas: q('.tv-canvas'), msg: q('.tv-msg'), legend: q('.tv-legend'), ohlc: q('.tv-ohlc'), studies: q('.tv-studies'), paneLabels: q('.tv-pane-labels'), name: q('.tv-name'), foot: q('.tv-source'), ext: q('[data-act=ext]'), full: q('[data-act=full]') };
    q('.tv-intervals').innerHTML = Object.entries(CHART_INTERVALS).map(([k, v]) => `<button data-iv="${k}">${v.label}</button>`).join('');
    q('.tv-ranges').innerHTML = CHART_RANGES.map(r => `<button data-range="${r.label}">${r.label}</button>`).join('');
    q('.tv-study-list').innerHTML = Object.entries(CHART_STUDIES).map(([k, v]) => `<button data-study="${k}">${v}</button>`).join('');
    root.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.iv) pickInterval(d.iv);
      else if (d.range) { const r = CHART_RANGES.find(x => x.label === d.range); pickInterval(r.interval, r); }
      else if (d.type) { prefs.type = d.type; savePrefs(); rebuildInPlace(); }
      else if (d.study) {
        prefs.studies = on(d.study) ? prefs.studies.filter(s => s !== d.study) : [...prefs.studies, d.study];
        if (focus && d.study === 'vwap') focus.vwap = false;
        savePrefs(); rebuildInPlace();
      } else if (d.tool) setTool(d.tool === 'cursor' ? null : d.tool);
      else if (d.act === 'undo') { saveDrawings(myDrawings().slice(0, -1)); if (chart) drawings.set(myDrawings()); }
      else if (d.act === 'ext') { prefs.extended = !prefs.extended; savePrefs(); if (chart) { paint(); applyRange(); } syncButtons(); }
      else if (d.act === 'reset') { range = null; applyRange(); syncButtons(); }
      else if (d.act === 'full') setFull(!root.classList.contains('full'));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (tool) setTool(null); else if (root.classList.contains('full')) setFull(false);
    });
    new ResizeObserver(() => requestAnimationFrame(() => { if (chart) legend(); })).observe(el.canvas);
    syncButtons();
  }

  return {
    init,
    // daily(symbol) must resolve to saved daily bars: [{ dateStr, o, h, l, c, v }]
    show(sym, { quote: q, options, daily, focus: f }) {
      symbol = sym; quote = q; cfg = options; loadDaily = daily; ticks = []; tool = null; anchor = null; range = null;
      interval = intradayAllowed() || ['D', 'W'].includes(prefs.interval) ? prefs.interval : 'D';
      focus = f && intradayAllowed() ? { ...f, vwap: true } : null;
      if (focus) { interval = '1'; range = CHART_RANGES[0]; }
      root.style.display = '';
      el.name.textContent = sym;
      this.tick(q);
      return load();
    },
    hide() {
      token++; clearInterval(refreshTimer); destroy(); setFull(false); symbol = null; base = [];
      root.style.display = 'none';
    },
    // A new live quote. Its own trade time decides which candle it belongs to.
    tick(q) {
      if (!symbol || !q || !q.c || !q.t) return;
      quote = q;
      let t = toChartTime(q.t);
      if (t % 86400 === 57600) t--; // the 4:00 PM closing print belongs to the regular session
      const last = ticks[ticks.length - 1];
      if (!last || t > last.t || q.c !== last.p) ticks.push({ t, p: q.c });
      if (ticks.length > 8000) ticks = ticks.slice(-8000);
      if (base.length && chart) paint();
    },
  };
})();
