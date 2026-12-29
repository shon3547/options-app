// Builds the HTML report. Used by the app's Report button and by scripts/daily-report.js.
//
// data = {
//   generatedAt: Date, source: string, notes: [string],
//   outlook: { SYMBOL: { quote, bias } },
//   tickers: [{ symbol, name, quote, atr, vol, bias, ma200info, rsiInfo, ivRank, entry, earnings, news }],
//   watchlist: [{ symbol, name, quote, bias }],            (app only)
//   journal: [{ symbol, strategy, ..., pnl }],             (app only)
// }
// earnings: undefined = not looked up, null = none scheduled.

function rEsc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const rUsd = (n) => (typeof n === 'number' && isFinite(n) ? `$${n.toFixed(2)}` : n == null ? 'n/a' : rEsc(n));
const rPct = (n, d = 2) => (typeof n === 'number' && isFinite(n) ? `${n >= 0 ? '+' : ''}${n.toFixed(d)}%` : 'n/a');
const rTone = (n) => (n > 0 ? 'bull' : n < 0 ? 'bear' : '');
const rBiasTone = (b) => ({ bull: 'bull', bear: 'bear', volatile: 'warn' }[b.tag] || '');
const rEntryTone = (e) => (!e ? '' : e.actionClass === 'enter' ? 'bull' : e.actionClass === 'avoid' ? 'bear' : 'warn');

// Adds strategies, probability of profit and Greeks, then ranks tickers the same way
// the app picks its Option of the Day: strategy fit x size of move x day range.
function analyzeTickers(tickers) {
  return tickers.map(t => {
    const q = t.quote;
    const iv = t.vol ? Math.min(t.vol * 1.15, 2) : 0.35; // the estimate generateStrategies prices with
    const strats = generateStrategies(q, t.atr, t.vol).map(s => ({
      ...s,
      pop: computePOP(s, q.c, iv, s.expiration.dte),
      greeks: aggregateStrategyGreeks(s, q.c, iv, s.expiration.dte),
      spansEarnings: !!(t.earnings && t.earnings.days <= s.expiration.dte),
    }));
    const rangePct = q.h && q.l ? ((q.h - q.l) / q.c) * 100 : 0;
    const rank = strats[0].score * (1 + Math.abs(q.dp || 0) * 0.15) * (1 + rangePct * 0.05);
    return { ...t, strats, rank };
  }).sort((a, b) => b.rank - a.rank);
}

function marketMood(outlook) {
  const count = (key) => {
    const c = { bull: 0, bear: 0, other: 0, total: 0 };
    for (const sym of OUTLOOK_SECTIONS.find(s => s.key === key).symbols) {
      if (!outlook[sym]) continue;
      const tag = outlook[sym].bias.tag;
      c.total++;
      c[tag === 'bull' || tag === 'bear' ? tag : 'other']++;
    }
    return c;
  };
  const broad = count('broad'), sectors = count('sectors');
  let headline = 'Markets are mixed.', tone = '';
  if (!broad.total) headline = 'No market data in this report.';
  else if (broad.bull >= 3) { headline = 'Risk on. Broad market leans bullish.'; tone = 'bull'; }
  else if (broad.bear >= 3) { headline = 'Risk off. Broad market leans bearish.'; tone = 'bear'; }
  return { headline, tone, broad, sectors };
}

const rCost = (s) => `${rUsd(Math.abs(s.debit))} ${s.debit < 0 ? 'credit' : 'debit'}`;
const rLegs = (s) => s.legs.map(l => `${l.action === 'BUY' ? 'Buy' : 'Sell'} ${l.strike} ${l.desc.toLowerCase()}`).join(', ');
const rPop = (s) => (s.pop == null ? 'n/a' : `${Math.round(s.pop * 100)}%`);
const rEarnings = (e) => (e ? `${rEsc(e.date)} (${e.days}d)` : e === null ? 'None in 90 days' : 'n/a');

// The entry signal asks "is this a good time to buy the shares?", so it can contradict an options trade.
function rConflict(t) {
  const bias = t.strats[0].bias, signal = t.entry && t.entry.actionClass;
  if (bias === 'bearish' && signal === 'enter') return 'Mixed signals: this trade profits if the stock falls, but the buy signal says it looks oversold and may bounce.';
  if (bias === 'bullish' && signal === 'avoid') return 'Mixed signals: this trade profits if the stock rises, but the buy signal says it looks overextended.';
  return '';
}

function rIndicators(t) {
  const cells = [
    ['200-day MA', t.ma200info ? `${rUsd(t.ma200info.ma200)} <small class="${rTone(t.ma200info.distance)}">${rPct(t.ma200info.distance, 1)}</small>` : 'n/a'],
    ['RSI (14)', t.rsiInfo ? `${t.rsiInfo.rsi.toFixed(0)} <small>${rEsc(t.rsiInfo.label)}</small>` : 'n/a'],
    ['Volatility rank', t.ivRank ? `${Math.round(t.ivRank.rank)} <small>${t.ivRank.status}${t.ivRank.estimated ? ', rough' : ''}</small>` : 'n/a'],
    ['Realized vol', t.vol ? `${(t.vol * 100).toFixed(1)}%` : 'n/a'],
    ['ATR (14)', t.atr ? rUsd(t.atr) : 'n/a'],
    ['Stock buy signal', t.entry ? `<span class="${rEntryTone(t.entry)}">${rEsc(t.entry.action)}</span>${t.entry.entryPrice != null ? ` <small>near ${rUsd(t.entry.entryPrice)}</small>` : ''}` : 'n/a'],
    ['Next earnings', rEarnings(t.earnings)],
  ];
  return `<dl class="ind">${cells.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
}

function rStrategyTable(t) {
  const rows = t.strats.map(s => `<tr>
    <td><b>${rEsc(s.name)}</b><br><small>${rLegs(s)}</small></td>
    <td class="n">${s.score}</td>
    <td>${rEsc(s.expiration.dateStr)}<br><small>${s.expiration.dte} days${s.spansEarnings ? ', <span class="warn">spans earnings</span>' : ''}</small></td>
    <td class="n">${rCost(s)}</td>
    <td class="n">${rUsd(s.maxLoss)}</td>
    <td class="n">${rUsd(s.maxGain)}</td>
    <td class="n">${rUsd(s.breakeven)}</td>
    <td class="n">${rPop(s)}</td>
    <td class="n">${s.greeks ? s.greeks.delta.toFixed(0) : 'n/a'}</td>
    <td class="n">${s.greeks ? s.greeks.theta.toFixed(1) : 'n/a'}</td>
    <td class="n">${s.greeks ? s.greeks.vega.toFixed(1) : 'n/a'}</td></tr>`).join('');
  return `<div class="scroll"><table><thead><tr><th>Strategy</th><th class="n">Fit</th><th>Expiration</th><th class="n">Cost</th><th class="n">Max loss</th><th class="n">Max gain</th><th class="n">Breakeven</th><th class="n">Chance of profit</th><th class="n">Delta</th><th class="n">Theta/day</th><th class="n">Vega</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function rNews(t) {
  if (!t.news || !t.news.length) return '';
  return `<ul class="news">${t.news.map(n => {
    const title = rEsc(n.headline);
    const linked = /^https?:\/\//i.test(n.url || '') ? `<a href="${rEsc(n.url)}" rel="noopener noreferrer">${title}</a>` : title;
    return `<li>${linked} <small>${rEsc(n.source)}</small></li>`;
  }).join('')}</ul>`;
}

function rQuoteTable(rows) {
  return `<table>${rows.map(r => `<tr><td><b>${rEsc(r.symbol)}</b> <small>${rEsc(r.name)}</small></td><td class="n">${rUsd(r.quote.c)}</td><td class="n ${rTone(r.quote.dp)}">${rPct(r.quote.dp)}</td><td class="n ${rBiasTone(r.bias)}">${rEsc(r.bias.label)}</td></tr>`).join('')}</table>`;
}

function rJournal(entries) {
  const rows = entries.map(j => `<tr><td>${rEsc(j.entryDate)}</td><td><b>${rEsc(j.symbol)}</b> ${rEsc(j.strategy)}</td><td class="n">${rEsc(j.qty)}</td><td class="n">${rUsd(j.entryPrice)}</td><td class="n">${j.exitPrice == null ? 'Open' : rUsd(j.exitPrice)}</td><td class="n ${rTone(j.pnl)}">${j.pnl == null ? '' : `${j.pnl < 0 ? '-' : '+'}$${Math.abs(j.pnl).toFixed(2)}`}</td><td>${rEsc(j.notes)}</td></tr>`).join('');
  return `<h2>Your trade journal</h2><div class="scroll"><table><thead><tr><th>Date</th><th>Trade</th><th class="n">Qty</th><th class="n">Entry</th><th class="n">Exit</th><th class="n">P&amp;L</th><th>Notes</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

const REPORT_CSS = `
:root{--bg:#0a0a0a;--card:#141414;--line:#2a2a2a;--ink:#f4f1ea;--dim:#a39d90;--accent:#d4ff3a;--bull:#00d68f;--bear:#ff5c78;--warn:#ffb547}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.5 'JetBrains Mono',ui-monospace,Menlo,Consolas,monospace}
main{max-width:1180px;margin:0 auto;padding:32px 20px 64px}
h1,h2{font-family:Fraunces,Georgia,serif;line-height:1.15;margin:0}
h1{font-size:36px}h2{font-size:24px;margin:48px 0 14px}h3{font-size:14px;margin:22px 0 6px;color:var(--dim)}
p{margin:8px 0;max-width:80ch}small{color:var(--dim);font-size:12px}a{color:var(--accent)}
.bull,small.bull{color:var(--bull)}.bear,small.bear{color:var(--bear)}.warn{color:var(--warn)}
.note{border:1px solid var(--line);padding:12px 16px;margin:20px 0;color:var(--dim)}
.pick{border:1px solid var(--accent);background:var(--card);padding:20px}
.pick .name{font:600 26px/1.2 Fraunces,Georgia,serif;margin:0 0 6px}
.scroll{overflow-x:auto}table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;color:var(--dim);font-weight:400;font-size:12px}
th,td{padding:8px 14px 8px 0;border-bottom:1px solid var(--line);vertical-align:top}
.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.ind{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:14px 0}
.ind dt{color:var(--dim);font-size:12px}.ind dd{margin:0;font-size:15px}
details{border-bottom:1px solid var(--line)}summary{cursor:pointer;padding:12px 0}details[open]{padding-bottom:20px}
.news{padding-left:18px}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:0 40px}
.pnl-chart{max-width:560px;margin-top:16px}.pnl-chart-svg{width:100%;height:140px}
.pnl-chart-legend{display:flex;justify-content:space-between;color:var(--dim);font-size:12px}
`;

const REPORT_CAVEAT = 'Option costs, chance of profit and Greeks are model estimates based on recent price swings, not live option quotes. Check the real bid and ask with your broker before acting. Prices are per share and one contract is 100 shares; Greeks are per contract. Educational only, not financial advice.';

function buildReportHtml(data) {
  const ranked = analyzeTickers(data.tickers);
  const mood = marketMood(data.outlook);
  const pick = ranked[0], top = pick.strats[0];
  const when = data.generatedAt.toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

  const outlookHtml = OUTLOOK_SECTIONS.map(sec => {
    const rows = sec.symbols.filter(s => data.outlook[s])
      .map(s => ({ symbol: s, name: OUTLOOK_NAMES[s], ...data.outlook[s] }));
    return rows.length ? `<div><h3>${rEsc(sec.title)}</h3>${rQuoteTable(rows)}</div>` : '';
  }).join('');

  const pickHtml = `<div class="pick">
    <p class="name">${rEsc(pick.symbol)}: ${rEsc(top.name)}</p>
    <p>${rEsc(pick.name)} at ${rUsd(pick.quote.c)} <span class="${rTone(pick.quote.dp)}">${rPct(pick.quote.dp)}</span></p>
    <p>${rLegs(top)}, expiring ${rEsc(top.expiration.dateStr)}. ${rCost(top)}, max loss ${rUsd(top.maxLoss)}, max gain ${rUsd(top.maxGain)}, breakeven ${rUsd(top.breakeven)}, chance of profit ${rPop(top)}.</p>
    <p>${rEsc(top.thesis)}</p>
    ${top.spansEarnings ? `<p class="warn">Earnings on ${rEsc(pick.earnings.date)} fall before this expires.</p>` : ''}
    ${pick.entry ? `<p>Stock buy signal: <span class="${rEntryTone(pick.entry)}">${rEsc(pick.entry.action)}</span>. ${rEsc(pick.entry.reasons.join('; '))}</p>` : ''}
    ${rConflict(pick) ? `<p class="warn">${rConflict(pick)}</p>` : ''}
    ${rIndicators(pick)}${renderPnLDiagram(top, pick.quote.c)}</div>`;

  const rankRows = ranked.map((t, i) => `<tr>
    <td class="n">${i + 1}</td>
    <td><b>${rEsc(t.symbol)}</b><br><small>${rEsc(t.name)}</small></td>
    <td class="n">${rUsd(t.quote.c)}</td>
    <td class="n ${rTone(t.quote.dp)}">${rPct(t.quote.dp)}</td>
    <td class="${rBiasTone(t.bias)}">${rEsc(t.bias.label)}</td>
    <td>${rEsc(t.strats[0].name)}</td>
    <td class="n">${rPop(t.strats[0])}</td>
    <td class="${rEntryTone(t.entry)}">${t.entry ? rEsc(t.entry.action) : 'n/a'}</td>
    <td class="n">${t.rsiInfo ? t.rsiInfo.rsi.toFixed(0) : 'n/a'}</td>
    <td class="n">${t.ma200info ? rPct(t.ma200info.distance, 1) : 'n/a'}</td>
    <td class="n">${t.ivRank ? Math.round(t.ivRank.rank) : 'n/a'}</td>
    <td>${rEarnings(t.earnings)}</td></tr>`).join('');

  const detailHtml = ranked.map(t => `<details><summary><b>${rEsc(t.symbol)}</b> ${rUsd(t.quote.c)} <span class="${rTone(t.quote.dp)}">${rPct(t.quote.dp)}</span> <small>${rEsc(t.strats[0].name)}</small></summary>
    ${rIndicators(t)}${t.entry && t.entry.reasons.length ? `<p><small>${rEsc(t.entry.reasons.join('; '))}</small></p>` : ''}${rStrategyTable(t)}${rNews(t)}</details>`).join('');

  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Volatility Desk report</title><style>${REPORT_CSS}</style></head><body><main>
<h1>Volatility Desk report</h1>
<p><small>${when} ET. Data: ${rEsc(data.source)}</small></p>
<div class="note"><p>${REPORT_CAVEAT}</p>${data.notes.map(n => `<p>${rEsc(n)}</p>`).join('')}</div>
<h2>Option of the day</h2>${pickHtml}
<h2>Market outlook</h2>
<p class="${mood.tone}">${mood.headline}</p>
${mood.broad.total ? `<p><small>Indices: ${mood.broad.bull} bullish, ${mood.broad.bear} bearish, ${mood.broad.other} neither. Sectors: ${mood.sectors.bull} bullish, ${mood.sectors.bear} bearish, ${mood.sectors.other} neither.</small></p>` : ''}
<div class="cols">${outlookHtml}</div>
<h2>All tickers, ranked</h2>
<p><small>Ranked by strategy fit, size of today's move and day range. The stock buy signal is separate: it looks for oversold shares to buy, so on a bearish trade "Enter" counts against the trade.</small></p>
<div class="scroll"><table><thead><tr><th class="n">#</th><th>Ticker</th><th class="n">Price</th><th class="n">Today</th><th>Bias</th><th>Top strategy</th><th class="n">Chance of profit</th><th>Stock buy signal</th><th class="n">RSI</th><th class="n">vs 200-day</th><th class="n">Vol rank</th><th>Earnings</th></tr></thead><tbody>${rankRows}</tbody></table></div>
${data.watchlist && data.watchlist.length ? `<h2>Your watchlist</h2>${rQuoteTable(data.watchlist)}` : ''}
${data.journal && data.journal.length ? rJournal(data.journal) : ''}
<h2>Every indicator and strategy</h2>
<p><small>Open a ticker for its 7 indicators and 8 strategies.</small></p>
${detailHtml}
</main></body></html>`;
}

// Short email body. Mail apps strip most styling, so this is a plain table with inline styles.
function buildEmailSummary(data) {
  const ranked = analyzeTickers(data.tickers);
  const p = ranked[0], s = p.strats[0];
  const td = 'style="padding:6px 14px 6px 0;border-bottom:1px solid #ddd;text-align:left"';
  const row = (cells, tag = 'td') => `<tr>${cells.map(c => `<${tag} ${td}>${c}</${tag}>`).join('')}</tr>`;
  const rows = ranked.slice(0, 10).map(t => row([
    `<b>${rEsc(t.symbol)}</b>`, rUsd(t.quote.c), rPct(t.quote.dp), rEsc(t.strats[0].name), rPop(t.strats[0]), t.entry ? rEsc(t.entry.action) : 'n/a',
  ])).join('');
  return {
    subject: `Volatility Desk: ${p.symbol} ${s.name} (${rPct(p.quote.dp)})`,
    html: `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.5;max-width:640px">
<p>${marketMood(data.outlook).headline}</p>
<p><b>Option of the day: ${rEsc(p.symbol)} ${rEsc(s.name)}</b><br>${rLegs(s)}, expiring ${rEsc(s.expiration.dateStr)}.<br>${rCost(s)}, max loss ${rUsd(s.maxLoss)}, max gain ${rUsd(s.maxGain)}, chance of profit ${rPop(s)}.</p>
${rConflict(p) ? `<p><b>${rConflict(p)}</b></p>` : ''}
<table style="border-collapse:collapse;font-size:14px">${row(['Ticker', 'Price', 'Today', 'Top strategy', 'Chance of profit', 'Stock buy signal'], 'th')}${rows}</table>
<p>Open the attached file for all ${ranked.length} tickers, every strategy and every indicator.</p>
<p style="color:#666;font-size:12px">${REPORT_CAVEAT}</p></div>`,
  };
}
