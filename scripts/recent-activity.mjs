// Gera assets/recent-activity.svg com os releases e commits mais recentes de hexgrav.
// Uso: GITHUB_TOKEN=<token> node scripts/recent-activity.mjs [saida.svg]
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const USER = "hexgrav";
const OUT = process.argv[2] || "assets/recent-activity.svg";
const TOKEN = process.env.GITHUB_TOKEN || "";

async function gh(path) {
  const headers = { "User-Agent": "hexgrav-recent-activity", Accept: "application/vnd.github+json" };
  if (TOKEN) headers.Authorization = "Bearer " + TOKEN;
  let res = await fetch("https://api.github.com" + path, { headers });
  if (!res.ok && TOKEN && (res.status === 404 || res.status === 403)) {
    // GITHUB_TOKEN de Actions e escopado ao repo do workflow; cai para leitura publica.
    const pub = { "User-Agent": "hexgrav-recent-activity", Accept: "application/vnd.github+json" };
    res = await fetch("https://api.github.com" + path, { headers: pub });
  }
  if (!res.ok) return null;
  return res.json();
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const cut = (s, n) => { s = String(s).replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1) + "…" : s; };
const day = (iso) => (iso || "").slice(0, 10);
const MONO = `font-family="'Fira Code','JetBrains Mono',ui-monospace,Consolas,'Courier New',monospace"`;

const repos = (await gh(`/users/${USER}/repos?type=owner&sort=pushed&per_page=100`)) || [];
const targets = repos.filter((r) => !r.private && r.name !== "hexgrav.github.io").slice(0, 8);

const releases = [];
const commits = [];
for (const r of targets) {
  const [rel, cm] = await Promise.all([
    gh(`/repos/${USER}/${r.name}/releases?per_page=1`),
    gh(`/repos/${USER}/${r.name}/commits?per_page=1`),
  ]);
  if (Array.isArray(rel) && rel[0]) {
    releases.push({ repo: r.name, tag: rel[0].tag_name, name: rel[0].name || rel[0].tag_name, date: rel[0].published_at, url: rel[0].html_url });
  }
  if (Array.isArray(cm) && cm[0]) {
    commits.push({ repo: r.name, sha: cm[0].sha.slice(0, 7), msg: cm[0].commit?.message?.split("\n")[0] || "", date: cm[0].commit?.committer?.date || cm[0].commit?.author?.date, url: cm[0].html_url });
  }
}
releases.sort((a, b) => String(b.date).localeCompare(String(a.date)));
commits.sort((a, b) => String(b.date).localeCompare(String(a.date)));
const topRel = releases.slice(0, 3);
const topCom = commits.slice(0, 5);

const W = 900, rowH = 34, top = 84;
const H = top + Math.max(topRel.length, topCom.length) * rowH + 26;
const LX = 40, RX = 476, MID = 452;

let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="raTitle raDesc">
  <title id="raTitle">Atividade recente do HexGrav</title>
  <desc id="raDesc">Últimos releases e commits de hexgrav.</desc>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1220"/><stop offset=".55" stop-color="#0f2027"/><stop offset="1" stop-color="#123244"/></linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14323f"/><stop offset=".55" stop-color="#2c5364"/><stop offset="1" stop-color="#00c6ff"/></linearGradient>
  </defs>
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="20" fill="url(#bg)"/>
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="20" fill="none" stroke="url(#edge)" stroke-width="1.8"/>
  <circle cx="40" cy="40" r="5" fill="#00c6ff"><animate attributeName="opacity" values="1;.25;1" dur="2.2s" repeatCount="indefinite"/></circle>
  <text x="56" y="45" ${MONO} font-size="14" font-weight="700" fill="#e6edf3" letter-spacing="1.5">ATIVIDADE RECENTE</text>
  <line x1="40" y1="60" x2="${W - 40}" y2="60" stroke="#1b3a49" stroke-width="1"/>
  <text x="${LX}" y="82" ${MONO} font-size="11.5" font-weight="700" fill="#7dd3fc" letter-spacing="1.2">RELEASES</text>
  <text x="${RX}" y="82" ${MONO} font-size="11.5" font-weight="700" fill="#7dd3fc" letter-spacing="1.2">ÚLTIMOS COMMITS</text>
  <line x1="${MID}" y1="72" x2="${MID}" y2="${H - 24}" stroke="#1b3a49" stroke-width="1"/>`;

topRel.forEach((r, i) => {
  const y = top + 24 + i * rowH;
  s += `
  <a href="${esc(r.url)}" target="_blank">
    <rect x="${LX - 8}" y="${y - 19}" width="384" height="29" rx="8" fill="#00c6ff" fill-opacity="0"/>
    <circle cx="${LX + 2}" cy="${y - 4}" r="3.5" fill="#00c6ff"/>
    <text x="${LX + 16}" y="${y}" ${MONO} font-size="13.5" font-weight="700" fill="#ffffff">${esc(cut(r.repo, 16))}</text>
    <text x="${LX + 138}" y="${y}" ${MONO} font-size="12.5" fill="#7dd3fc">${esc(cut(r.tag, 16))}</text>
    <text x="${LX + 366}" y="${y}" text-anchor="end" ${MONO} font-size="11.5" fill="#6f8ea6">${esc(day(r.date))}</text>
  </a>`;
});
if (topRel.length === 0) s += `
  <text x="${LX}" y="${top + 22}" ${MONO} font-size="12.5" fill="#6f8ea6">sem releases</text>`;

topCom.forEach((c, i) => {
  const y = top + 24 + i * rowH;
  s += `
  <a href="${esc(c.url)}" target="_blank">
    <circle cx="${RX + 2}" cy="${y - 4}" r="3.5" fill="#2c9fc4"/>
    <text x="${RX + 16}" y="${y}" ${MONO} font-size="12.5" font-weight="700" fill="#7dd3fc">${esc(cut(c.repo, 13))}</text>
    <text x="${RX + 122}" y="${y}" ${MONO} font-size="12.5" fill="#c9d6e2">${esc(cut(c.msg, 25))}</text>
    <text x="${W - 40}" y="${y}" text-anchor="end" ${MONO} font-size="11.5" fill="#6f8ea6">${esc(day(c.date))}</text>
  </a>`;
});
if (topCom.length === 0) s += `
  <text x="${RX}" y="${top + 22}" ${MONO} font-size="12.5" fill="#6f8ea6">sem commits</text>`;

s += `
</svg>\n`;
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, s);
console.log(`recent-activity: ${topRel.length} releases, ${topCom.length} commits -> ${OUT} (${s.length} bytes)`);
