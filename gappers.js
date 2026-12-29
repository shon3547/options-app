// Small cap gappers page. Uses finnhubFetch/state/switchPage from index.html, plus options-data.js and chart.js.
//
// The three rules come from TraderTV Live, "3 Essential Rules for Trading Small Cap Gappers"
// (youtube.com/shorts/pMv25BfyDkk). The video gives no numbers, so the limits below are this app's own reading of it.
const GAPPER = {
  minPrice: 1, maxPrice: 20,
  maxCap: 2e9,          // what counts as a small cap
  minVolume: 100000,    // shares today, before looking closer
  minPreVolume: 50000,  // rule 1: enough pre-market trading for the high to mean something
  minPullback: 0.05,    // rule 1: price fell at least this far from the high, so it stands out as a level
  rows: 15,
  profiles: 40,         // most company lookups per scan (Finnhub's free plan allows 60 calls a minute)
};

// Applies the rules to one day of 1-minute bars (see chart.js for the bar shape).
// live: { price, t } newer than the candles, or null. phase: 'pre' | 'reg' | 'closed'.
function checkGapper(allBars, prevClose, live, phase) {
  if (!allBars.length) return null;
  const day = chartDay(allBars[allBars.length - 1].t);
  const bars = allBars.filter(b => chartDay(b.t) === day);
  const pre = bars.filter(b => b.s === 'pre'), reg = bars.filter(b => b.s === 'reg');
  const last = bars[bars.length - 1], close = reg.length ? reg[reg.length - 1] : last;
  const price = phase === 'reg' && live && live.t >= last.t ? live.price : phase === 'closed' ? close.c : last.c;
  // Same VWAP as the chart: from the first pre-market trade. Once closed, as it stood at the close.
  const vwaps = vwapSeries(bars), vwap = vwaps[phase === 'closed' ? bars.indexOf(close) : bars.length - 1];

  const preVolume = pre.reduce((a, b) => a + (b.v || 0), 0);
  let high = null;
  pre.forEach((b, i) => { if (!high || b.h > high.price) high = { price: b.h, t: b.t, i }; });
  const after = high ? pre.slice(high.i + 1) : [];
  const pullback = after.length ? (high.price - Math.min(...after.map(b => b.l))) / high.price : 0;

  const clear = !!high && preVolume >= GAPPER.minPreVolume && pullback >= GAPPER.minPullback;
  const above = high && reg.length && phase !== 'pre' ? price > high.price : null;
  const overVwap = vwap != null ? price > vwap : null;
  const broke = high && reg.find(b => b.h > high.price);

  let status;
  if (phase === 'pre') status = clear ? 'wait' : 'unclear';
  else if (!clear) status = 'unclear';
  else if (!above) status = 'below-high';
  else status = overVwap ? 'met' : 'below-vwap';

  return {
    day, price, prevClose, high, preVolume, pullback, vwap, status,
    rules: { clear, above, overVwap }, asOf: last.t, brokeAt: broke ? broke.t : null,
    gap: prevClose ? (reg.length ? reg[0].o : last.c) / prevClose - 1 : null,
    change: prevClose ? price / prevClose - 1 : null,
    volume: bars.reduce((a, b) => a + (b.v || 0), 0),
  };
}

// Quotes that could be gappers: from the newest trading day, in the price range, up enough on real volume.
function pickGapCandidates(quotes, minGap) {
  const newest = Math.max(0, ...quotes.map(q => q.day));
  const fresh = quotes.filter(q => q.day === newest);
  return {
    fresh: fresh.length,
    list: fresh.filter(q => q.changePct >= minGap && q.last >= GAPPER.minPrice && q.last <= GAPPER.maxPrice && q.volume >= GAPPER.minVolume)
      .sort((a, b) => b.changePct - a.changePct),
  };
}

// Splits symbols so each request stays under the provider's URL limit.
function symbolBatches(symbols, maxChars = 3500) {
  const out = [];
  let cur = [], len = 0;
  for (const s of symbols) {
    if (cur.length && len + s.length + 1 > maxChars) { out.push(cur); cur = []; len = 0; }
    cur.push(s); len += s.length + 1;
  }
  if (cur.length) out.push(cur);
  return out;
}

const gappersPage = (() => {
  const STATUS = {
    met: ['All 3 rules met', 'good'], wait: ['Clear high. Wait for the open', 'warn'], 'below-high': ['Not above pre-market high', 'warn'],
    'below-vwap': ['Below VWAP', 'bad'], unclear: ['No clear pre-market high', 'dim'],
  };
  const ORDER = ['met', 'wait', 'below-high', 'below-vwap', 'unclear'];
  const CAP_KEY = 'voldesk.shares';
  let el, rows = [], scanning = false, ticks = 0, universe = null;

  const token = () => optionsCfg.provider === 'marketdata' && optionsCfg.token;
  const usd = (v) => `$${v.toFixed(v < 1 ? 4 : 2)}`;
  const pct = (v) => `${v >= 0 ? '+' : '−'}${Math.abs(v * 100).toFixed(1)}%`;
  const short = (v) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${Math.round(v / 1e3)}K` : String(Math.round(v)));
  const clock = (t) => new Date(t * 1000).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
  const nowEt = () => toChartTime(Date.now() / 1000);
  const phaseFor = (day) => { const s = sessionAt(nowEt()); return day === chartDay(nowEt()) && (s === 'pre' || s === 'reg') ? s : 'closed'; };

  // ----- data -----
  async function loadUniverse() {
    if (!universe) {
      const res = await fetch(`${HISTORY_BASE}_universe.json`);
      if (!res.ok) throw new Error('The list of stocks to scan is not available yet. It is published by the daily GitHub job.');
      universe = (await res.json()).symbols;
    }
    return universe;
  }

  // mode 'cached' costs 1 credit per request. Without it, 1 credit per stock.
  async function bulkQuotes(symbols, cached) {
    const out = [], batches = symbolBatches(symbols);
    let done = 0;
    await Promise.all([1, 2, 3].map(async () => {
      while (batches.length) {
        const batch = batches.shift();
        const d = await optionsFetch(optionsCfg, `https://api.marketdata.app/v1/stocks/quotes/?symbols=${batch.map(encodeURIComponent).join(',')}${cached ? '&mode=cached' : ''}`);
        if (d && d.s === 'ok') {
          d.symbol.forEach((symbol, i) => {
            if (d.last[i] == null || d.changepct[i] == null || !d.updated[i]) return;
            out.push({ symbol, last: d.last[i], prevClose: d.last[i] - d.change[i], changePct: d.changepct[i], volume: d.volume[i] || 0, day: chartDay(toChartTime(d.updated[i])) });
          });
        }
        done += batch.length;
        progress(`Checking ${done.toLocaleString()} of ${symbols.length.toLocaleString()} stocks…`);
      }
    }));
    return out;
  }

  // Shares outstanding and name, remembered for a week.
  async function company(symbol) {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(CAP_KEY)) || {}; } catch { /* start fresh */ }
    const hit = all[symbol];
    if (hit && Date.now() - hit.at < 7 * 86400000) return hit;
    const p = await finnhubFetch(`/stock/profile2?symbol=${encodeURIComponent(symbol)}`);
    // Finnhub counts home-market shares for foreign companies, which would give a wrong US market cap.
    const info = { at: Date.now(), name: p.name || '', shares: p.currency === 'USD' && p.shareOutstanding ? p.shareOutstanding * 1e6 : null };
    try {
      const fresh = JSON.parse(localStorage.getItem(CAP_KEY)) || {};
      fresh[symbol] = info;
      localStorage.setItem(CAP_KEY, JSON.stringify(fresh));
    } catch { /* storage full or blocked */ }
    return info;
  }

  async function onlySmallCaps(list) {
    const keep = [];
    for (let i = 0; i < Math.min(list.length, GAPPER.profiles) && keep.length < GAPPER.rows; i += 5) {
      const found = await Promise.all(list.slice(i, Math.min(i + 5, GAPPER.profiles)).map(async (q) => {
        const info = await company(q.symbol).catch(() => ({ name: '', shares: null }));
        return { ...q, name: info.name, cap: info.shares ? info.shares * q.last : null };
      }));
      keep.push(...found.filter(r => r.cap == null || r.cap < GAPPER.maxCap));
    }
    return keep.slice(0, GAPPER.rows);
  }

  async function loadCandles(r) {
    const from = new Date(r.day * 86400000).toISOString().slice(0, 10);
    r.bars = barsFromProvider(await optionsFetch(optionsCfg, `https://api.marketdata.app/v1/stocks/candles/1/${encodeURIComponent(r.symbol)}/?from=${from}&extended=true`), '1');
  }
  async function loadLive(r) {
    const q = await getQuote(r.symbol);
    if (q && q.c && q.t) r.live = { price: q.c, t: toChartTime(q.t), pc: q.pc };
  }
  function evaluate(r) {
    const sameDay = r.live && chartDay(r.live.t) === r.day;
    r.check = checkGapper(r.bars || [], sameDay && r.live.pc ? r.live.pc : r.prevClose, r.live, phaseFor(r.day));
  }

  async function inChunks(list, n, fn) {
    for (let i = 0; i < list.length; i += n) await Promise.all(list.slice(i, i + n).map(x => fn(x).catch(() => {})));
  }

  // ----- scanning -----
  async function scan(cached = true) {
    if (scanning) return;
    if (!token()) { message('Connect your MarketData.app key to scan for gappers. It provides the real pre-market candles this strategy needs.', 'Connect data', () => openModal()); return; }
    if (!state.apiKey) { message('Add your Finnhub key too. It is used to check each company’s size and live price.', 'Add key', () => openModal()); return; }
    scanning = true; el.scan.disabled = true; rows = [];
    message('Scanning…');
    try {
      const symbols = await loadUniverse(), minGap = +el.min.value / 100;
      const quotes = await bulkQuotes(symbols, cached);
      const { fresh, list } = pickGapCandidates(quotes, minGap);
      const coverage = `Checked ${fresh.toLocaleString()} of ${symbols.length.toLocaleString()} stocks`;
      progress(`Checking company sizes for ${list.length} stocks…`);
      const small = await onlySmallCaps(list);
      progress(`Loading pre-market candles for ${small.length} stocks…`);
      await inChunks(small, 5, loadCandles);
      await inChunks(small, 5, loadLive);
      small.forEach(evaluate);
      rows = small.filter(r => r.check && (r.check.gap == null || r.check.gap >= minGap));
      el.note.textContent = coverage;
      // Cached quotes can miss quiet stocks, so offer the complete (costlier) scan.
      el.full.style.display = cached && fresh < symbols.length * 0.8 ? '' : 'none';
      el.full.textContent = `Check all ${symbols.length.toLocaleString()} (uses about ${symbols.length.toLocaleString()} credits)`;
      if (rows.length) render();
      else message(sessionAt(nowEt()) ? `No small caps are gapping up ${el.min.value}% or more right now.` : 'Nothing to show overnight. Pre-market trading starts at 4:00 AM ET.');
      progress(`Updated ${clock(nowEt())} ET`);
    } catch (e) {
      const known = { BAD_KEY: 'Finnhub rejected your key.', RATE_LIMIT: 'Finnhub’s limit was reached. Wait a minute and scan again.' };
      const refused = {
        402: 'Your MarketData.app plan does not include this scan. Free plans and free trials cannot use it. It works once a paid plan is active.',
        429: 'Your MarketData.app credits are used up for today. They reset at 9:30 AM ET.',
      }[e.status];
      message(known[e.message] || refused || e.message.replace('option data provider', 'market data provider'));
      progress('Stopped');
    } finally {
      scanning = false; el.scan.disabled = false;
    }
  }

  // Prices every minute, candles every five. Only while the page is open and the market is trading.
  async function refresh() {
    if (!rows.length || scanning || document.hidden || !el.page.classList.contains('active')) return;
    const phase = phaseFor(rows[0].day);
    if (phase === 'closed') { rows.forEach(evaluate); render(); return; }
    ticks++;
    const mine = rows;
    if (ticks % 5 === 0) await inChunks(mine, 5, loadCandles);
    if (phase === 'reg') await inChunks(mine, 5, loadLive);
    if (mine !== rows || scanning) return;
    rows.forEach(evaluate); rows = rows.filter(r => r.check);
    render();
    progress(`Updated ${clock(nowEt())} ET`);
  }

  // ----- display -----
  const progress = (text) => { el.update.textContent = text; };
  function message(text, button, onClick) {
    el.out.innerHTML = '<div class="empty-state"><div class="empty-state-text"></div></div>';
    el.out.querySelector('.empty-state-text').textContent = text;
    el.count.textContent = '—';
    if (!button) return;
    const b = document.createElement('button');
    b.className = 'btn-primary'; b.style.marginTop = '16px'; b.textContent = button;
    b.addEventListener('click', onClick);
    el.out.firstChild.append(b);
  }

  function rule(ok, text) {
    const mark = ok == null ? '–' : ok ? '✓' : '✗';
    return `<li class="${ok == null ? 'na' : ok ? 'yes' : 'no'}"><b aria-label="${ok == null ? 'Not yet' : ok ? 'Met' : 'Not met'}">${mark}</b><span>${text}</span></li>`;
  }

  function card(r) {
    const c = r.check, [label, tone] = STATUS[c.status], phase = phaseFor(r.day), h = c.high;
    const preText = !h ? 'No pre-market trading'
      : c.rules.clear ? `Pre-market high ${usd(h.price)} at ${clock(h.t)}, then fell ${(c.pullback * 100).toFixed(0)}%`
      : c.preVolume < GAPPER.minPreVolume ? `Pre-market high ${usd(h.price)}, but only ${short(c.preVolume)} shares traded`
      : `Pre-market high ${usd(h.price)}, but no real pullback from it`;
    const aboveText = !h ? 'Needs a pre-market high' : phase === 'pre' ? `Needs to trade above ${usd(h.price)} after 9:30`
      : c.rules.above ? `${pct(c.price / h.price - 1)} above the pre-market high`
      : `${pct(c.price / h.price - 1)} from the pre-market high${c.brokeAt ? `. Broke it at ${clock(c.brokeAt)}, then fell back` : ''}`;
    const vwapText = c.vwap == null ? 'VWAP not available' : `${pct(c.price / c.vwap - 1)} from VWAP of ${usd(c.vwap)}`;
    return `<article class="gap-card ${tone}">
      <header><div><strong>${r.symbol}</strong><span class="gap-name"></span></div>
        <div class="gap-price">${usd(c.price)}<small>${c.change == null ? '' : pct(c.change)}</small></div></header>
      <div class="gap-status ${tone}">${phase === 'closed' ? 'At the close: ' : ''}${label}</div>
      <ol>${rule(c.rules.clear, preText)}${rule(c.rules.above, aboveText)}${rule(c.rules.overVwap, vwapText)}</ol>
      <footer><span>Gap ${c.gap == null ? 'n/a' : pct(c.gap)}</span><span>Volume ${short(c.volume)}</span><span>Market cap ${r.cap ? `$${short(r.cap)}` : 'not confirmed'}</span><span>Candles to ${clock(c.asOf)} ET</span>
        <button class="mt-action" type="button" data-gap="${r.symbol}">Chart →</button></footer>
    </article>`;
  }

  function render() {
    rows.sort((a, b) => ORDER.indexOf(a.check.status) - ORDER.indexOf(b.check.status) || (b.check.gap || 0) - (a.check.gap || 0));
    el.count.textContent = rows.length;
    el.out.innerHTML = `<div class="gap-grid">${rows.map(card).join('')}</div>`;
    el.out.querySelectorAll('.gap-name').forEach((n, i) => { n.textContent = rows[i].name; });
  }

  async function openChart(symbol) {
    const r = rows.find(x => x.symbol === symbol);
    state.chartFocus = { symbol, level: r && r.check.high ? { price: r.check.high.price, title: 'Pre-mkt high' } : null };
    switchPage('strategies');
    document.getElementById('ticker-input').value = symbol;
    await runAnalysis(symbol);
    document.getElementById('chart-container').scrollIntoView({ block: 'start' });
  }

  function init() {
    const id = (x) => document.getElementById(`gappers-${x}`);
    el = { page: document.getElementById('page-gappers'), scan: id('scan'), full: id('full'), min: id('min'), out: id('output'), update: id('update'), count: id('count'), note: id('note') };
    el.scan.addEventListener('click', () => scan(true));
    el.full.addEventListener('click', () => scan(false));
    el.out.addEventListener('click', (e) => { const b = e.target.closest('[data-gap]'); if (b) openChart(b.dataset.gap); });
    setInterval(() => refresh().catch(() => {}), 60000);
  }

  return { init, scan, refresh, rows: () => rows };
})();
