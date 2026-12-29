// Builds the daily HTML report and, with --send, emails it.
//
//   node scripts/daily-report.js          writes volatility-desk-report.html
//   --send                                also emails it (needs GMAIL_USER, GMAIL_APP_PASSWORD)
//   --force                               runs even if the market did not trade today
//
// Also writes history/SYMBOL.json for every ticker the app lists. The workflow publishes
// those on the "data" branch, where the app reads them for its indicators and charts.
//
// The report goes to GMAIL_USER. REPORT_TO is optional: more addresses, comma-separated, sent as BCC.
// FINNHUB_API_KEY is optional and adds earnings dates and headlines.
// MARKETDATA_TOKEN (or TRADIER_SANDBOX_TOKEN) provides real option quotes. Without one the report has
// indicators but no trades (except AAPL, which MarketData.app serves free).
process.env.TZ = 'America/New_York'; // expirations are worked out in market time

const fs = require('fs');
const path = require('path');
const vm = require('vm');

for (const file of ['engine.js', 'options-data.js', 'strategies.js', 'report.js']) {
  vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', file), 'utf8'), { filename: file });
}

const SEND = process.argv.includes('--send');
const FORCE = process.argv.includes('--force');
const FINNHUB_KEY = process.env.FINNHUB_API_KEY;
const OPTIONS = process.env.TRADIER_SANDBOX_TOKEN
  ? { provider: 'tradier-sandbox', token: process.env.TRADIER_SANDBOX_TOKEN }
  : { provider: 'marketdata', token: process.env.MARKETDATA_TOKEN || '' };
const OUT = 'volatility-desk-report.html';
const HISTORY_DIR = 'history';
const HISTORY_BARS = 300; // enough for the 200-day average and one-year volatility rank
const DAY = 86400000;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const etDate = (d) => d.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

// Quote plus two years of daily bars, from Yahoo's public chart endpoint.
async function getHistory(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol.replace('.', '-'))}?range=2y&interval=1d`;
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return parseHistory((await res.json()).chart.result[0]);
    } catch (e) {
      if (attempt === 2) throw e;
      await sleep(3000 * (attempt + 1));
    }
  }
}

function parseHistory(r) {
  const k = r.indicators.quote[0], m = r.meta;
  const tradeDate = etDate(new Date(m.regularMarketTime * 1000));
  const past = r.timestamp
    .map((t, i) => ({ date: etDate(new Date(t * 1000)), o: k.open[i], h: k.high[i], l: k.low[i], c: k.close[i], v: k.volume[i] }))
    .filter(b => b.c != null && b.h != null && b.l != null);
  const today = past.length && past[past.length - 1].date === tradeDate ? past.pop() : null;
  const c = m.regularMarketPrice, h = m.regularMarketDayHigh, l = m.regularMarketDayLow;
  const pc = past[past.length - 1].c;
  // Before the close, today's volume is only part of a day, so leave it out
  const closed = Date.now() / 1000 >= m.currentTradingPeriod.regular.end || tradeDate !== etDate(new Date());
  return {
    tradeDate,
    bars: [...past, { date: tradeDate, o: today ? today.o : pc, h, l, c, v: closed ? m.regularMarketVolume : null }],
    quote: { c, d: c - pc, dp: ((c - pc) / pc) * 100, h, l, pc },
  };
}

// The free Finnhub plan allows 60 calls a minute.
async function finnhub(endpoint) {
  await sleep(1100);
  const res = await fetch(`https://finnhub.io/api/v1${endpoint}`, {
    headers: { 'X-Finnhub-Token': FINNHUB_KEY }, signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function getEarnings(symbol) {
  const today = etDate(new Date());
  const data = await finnhub(`/calendar/earnings?from=${today}&to=${etDate(new Date(Date.now() + 90 * DAY))}&symbol=${encodeURIComponent(symbol)}`);
  const next = (data.earningsCalendar || []).sort((a, b) => a.date.localeCompare(b.date))[0];
  return next ? { date: next.date, days: Math.round((Date.parse(next.date) - Date.parse(today)) / DAY) } : null;
}

async function getNews(symbol) {
  const items = await finnhub(`/company-news?symbol=${encodeURIComponent(symbol)}&from=${etDate(new Date(Date.now() - 3 * DAY))}&to=${etDate(new Date())}`);
  return items.slice(0, 3);
}

function analyze(symbol, { bars, quote }) {
  const tech = analyzeHistory(bars.map(b => ({ ...b, dateStr: b.date })), quote);
  return { symbol, name: COMPANY_NAMES[symbol] || symbol, quote, tech, bias: classifyBias(quote, tech && tech.vol) };
}

async function addOptionChains(tickers) {
  const failed = [];
  for (const t of tickers.filter(t => canGetOptions(OPTIONS, t.symbol))) {
    try {
      const expiration = pickListedExpiration(await getOptionExpirations(OPTIONS, t.symbol));
      t.chain = expiration && await getOptionChainFor(OPTIONS, t.symbol, expiration, t.quote.c, t.tech && t.tech.vol);
      if (!t.chain) failed.push(t.symbol);
    } catch (e) {
      failed.push(t.symbol);
      console.warn(`${t.symbol} options: ${e.message}`);
    }
    await sleep(OPTION_PROVIDERS[OPTIONS.provider].pauseMs);
  }
  return failed;
}

// [[date, open, high, low, close, volume], ...], oldest first
function saveHistory(histories) {
  const round = (n) => Math.round((n || 0) * 1e4) / 1e4;
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
  for (const [symbol, { bars }] of Object.entries(histories)) {
    const rows = bars.slice(-HISTORY_BARS).map(b => [b.date, round(b.o || b.c), round(b.h), round(b.l), round(b.c), b.v || 0]);
    fs.writeFileSync(path.join(HISTORY_DIR, `${symbol}.json`), JSON.stringify(rows));
  }
  console.log(`Saved price history for ${Object.keys(histories).length} tickers.`);
}

// Every ordinary US-listed stock, for the app's gappers page to scan. From Nasdaq's official symbol lists.
const NOT_COMMON = /\b(warrants?|rights?|units?|preferred|notes?|debentures?|bonds?|fund|acquisition corp\w*)\b|%/i;
async function saveUniverse() {
  const rows = async (file) => {
    const res = await fetch(`https://www.nasdaqtrader.com/dynamic/symdir/${file}.txt`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.text()).trim().split(/\r?\n/).slice(1, -1).map(l => l.split('|'));
  };
  const [nasdaq, other] = await Promise.all([rows('nasdaqlisted'), rows('otherlisted')]);
  const symbols = [
    ...nasdaq.filter(r => r[3] === 'N' && r[6] === 'N'),                          // no test issues, no ETFs
    ...other.filter(r => 'NA'.includes(r[2]) && r[4] === 'N' && r[6] === 'N'),    // NYSE and NYSE American
  ].filter(r => /^[A-Z.]+$/.test(r[0]) && !NOT_COMMON.test(r[1])).map(r => r[0]);
  if (symbols.length < 3000) throw new Error(`only ${symbols.length} stocks listed`);
  fs.writeFileSync(path.join(HISTORY_DIR, '_universe.json'), JSON.stringify({ updated: etDate(new Date()), symbols }));
  console.log(`Saved ${symbols.length} stocks for the gappers scan.`);
}

async function collect() {
  const histories = { SPY: await getHistory('SPY') };
  if (histories.SPY.tradeDate !== etDate(new Date()) && !FORCE) return null;

  const universe = [...new Set([...UNIVERSES.megacap, ...OOTD_UNIVERSE])];
  const outlookSymbols = OUTLOOK_SECTIONS.flatMap(s => s.symbols);
  const inReport = new Set([...outlookSymbols, ...universe]);
  const queue = [...new Set([...inReport, ...Object.values(UNIVERSES).flat()])].filter(s => !histories[s]);
  const missing = [];
  // Three at a time, with a pause, to stay polite to Yahoo.
  await Promise.all([1, 2, 3].map(async () => {
    while (queue.length) {
      const symbol = queue.shift();
      try {
        histories[symbol] = await getHistory(symbol);
      } catch (e) {
        if (inReport.has(symbol)) missing.push(symbol);
        console.warn(`${symbol}: ${e.message}`);
      }
      await sleep(250);
    }
  }));
  saveHistory(histories);
  // The app keeps using the last good list if this fails
  await saveUniverse().catch(e => console.warn(`Gappers stock list: ${e.message}`));

  const outlook = {};
  for (const s of outlookSymbols) {
    if (histories[s]) outlook[s] = { quote: histories[s].quote, bias: classifyBias(histories[s].quote, null) };
  }
  const tickers = universe.filter(s => histories[s]).map(s => analyze(s, histories[s]));
  if (tickers.length < universe.length / 2) {
    throw new Error(`Only ${tickers.length} of ${universe.length} tickers loaded, so no report was made.`);
  }

  const notes = [];
  if (missing.length) notes.push(`No data today for: ${missing.join(', ')}.`);
  const noOptions = await addOptionChains(tickers);
  if (noOptions.length) notes.push(`No option quotes today for: ${noOptions.join(', ')}.`);
  if (!OPTIONS.token) notes.push('Only AAPL has trades, because no option data key is set.');
  if (FINNHUB_KEY) {
    let failed = 0;
    for (const t of tickers) {
      try { t.earnings = await getEarnings(t.symbol); } catch { failed++; }
      try { t.news = await getNews(t.symbol); } catch { failed++; }
    }
    if (failed) notes.push(`${failed} earnings or news lookups failed. Earnings dates that could not be checked show as n/a.`);
  } else {
    notes.push('Earnings dates and headlines are missing because no Finnhub key is set.');
  }
  return { generatedAt: new Date(), source: ['Yahoo Finance', FINNHUB_KEY && 'Finnhub', OPTION_PROVIDERS[OPTIONS.provider].label].filter(Boolean).join(', '), notes, outlook, tickers };
}

async function send(data, report) {
  const { GMAIL_USER, GMAIL_APP_PASSWORD, REPORT_TO } = process.env;
  const { subject, html } = buildEmailSummary(data);
  // SMTP_URL is for testing against a local mail server.
  const transport = require('nodemailer').createTransport(process.env.SMTP_URL
    || { service: 'gmail', auth: { user: GMAIL_USER, pass: GMAIL_APP_PASSWORD } });
  await transport.sendMail({
    from: `Volatility Desk <${GMAIL_USER}>`,
    to: GMAIL_USER,
    bcc: REPORT_TO, // hidden, so recipients don't see each other's addresses
    subject, html,
    attachments: [{ filename: `volatility-desk-${etDate(data.generatedAt)}.html`, content: report, contentType: 'text/html' }],
  });
}

async function main() {
  const data = await collect();
  if (!data) {
    console.log('The market did not trade today, so there is no report.');
    return;
  }
  const report = buildReportHtml(data);
  fs.writeFileSync(OUT, report);
  console.log(`Wrote ${OUT}: ${data.tickers.length} tickers, ${Math.round(report.length / 1024)} KB`);
  if (SEND) {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      throw new Error('Not emailed: set GMAIL_USER and GMAIL_APP_PASSWORD to send the report.');
    }
    await send(data, report);
    console.log('Email sent.');
  }
}

main().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
