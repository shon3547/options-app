// The workflow has several scheduled times, because GitHub sometimes skips one.
// Prints done=true when an earlier scheduled run already succeeded today (Eastern time),
// so the backups do not send the report twice. If the check itself fails, the report is sent.
const etDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

async function alreadySent({ repo, token, now = Date.now() }) {
  const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/daily-report.yml/runs?event=schedule&status=success&per_page=10`, {
    headers: { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()).workflow_runs.some(r => etDay(r.created_at) === etDay(now));
}

if (require.main === module) {
  alreadySent({ repo: process.env.GITHUB_REPOSITORY, token: process.env.GH_TOKEN })
    .catch(e => { console.error(`Could not check earlier runs: ${e.message}`); return false; })
    .then(done => console.log(`done=${done}`));
}
module.exports = { alreadySent };
