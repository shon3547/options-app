// Run before committing a change to any script the page loads: node scripts/stamp.js
// Puts a content hash on each local <script src> in index.html, so browsers fetch changed files at once.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const page = path.join(root, 'index.html');
const html = fs.readFileSync(page, 'utf8');
const stamped = html.replace(/<script src="([\w./-]+\.js)(?:\?v=\w+)?"><\/script>/g, (_, file) => {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex').slice(0, 8);
  return `<script src="${file}?v=${hash}"></script>`;
});
fs.writeFileSync(page, stamped);
console.log(stamped === html ? 'Script versions already current.' : 'Updated script versions in index.html.');
