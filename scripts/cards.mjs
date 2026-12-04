// Generates the profile README cards in assets/ from live GitHub data.
// Usage: GITHUB_TOKEN=... node scripts/cards.mjs
// No dependencies: Node 20+ (global fetch).

import { mkdir, writeFile } from "node:fs/promises";

const CONFIG = {
  login: "hrishikeshkhandade",
  name: "Hrishikesh",
  tagline: "CS at UIUC · seeking Summer 2027 SWE / ML / quant roles",
  links: [
    { icon: "G", label: "GitHub", value: "@hrishikeshkhandade" },
    { icon: "in", label: "LinkedIn", value: "/in/hrishikeshkhandade" },
    { icon: "P", label: "Portfolio", value: "Live project demos" },
  ],
  outDir: "assets",
};

const token = process.env.GITHUB_TOKEN;
if (!token) throw new Error("GITHUB_TOKEN is required");

// ---------- data ----------

const QUERY = `query($login: String!) {
  user(login: $login) {
    login
    avatarUrl(size: 240)
    followers { totalCount }
    repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges { size node { name } }
        }
      }
    }
    pinnedItems(first: 6, types: REPOSITORY) {
      nodes {
        ... on Repository {
          name description stargazerCount pushedAt
          primaryLanguage { name }
          repositoryTopics(first: 3) { nodes { topic { name } } }
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            totalSize edges { size node { name } }
          }
        }
      }
    }
    contributionsCollection {
      contributionCalendar {
        totalContributions
        weeks { contributionDays { contributionCount weekday date } }
      }
    }
  }
}`;

async function fetchData() {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query: QUERY, variables: { login: CONFIG.login } }),
  });
  const json = await res.json();
  if (json.errors) throw new Error(JSON.stringify(json.errors));
  return json.data.user;
}

async function fetchAvatar(url) {
  const res = await fetch(url);
  const type = res.headers.get("content-type") || "image/png";
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${type};base64,${buf.toString("base64")}`;
}

// ---------- helpers ----------

const esc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const fmt = (n) => n.toLocaleString("en-US");

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI','Helvetica Neue',Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,'SF Mono',Menlo,Consolas,monospace";

const C = {
  teal: "#2dd4bf",
  tealSoft: "#5eead4",
  mint: "#ccfbf1",
  text: "#e6fffa",
  muted: "#8fd9cc",
  purple: "#a78bfa",
  blue: "#60a5fa",
  cyan: "#22d3ee",
  green: "#4ade80",
};

function relTime(iso) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  const h = s / 3600;
  if (h < 1) return "just now";
  if (h < 24) return `${Math.floor(h)}h ago`;
  const d = h / 24;
  if (d < 30) return `${Math.floor(d)}d ago`;
  const m = d / 30;
  if (m < 12) return `${Math.floor(m)}mo ago`;
  return `${Math.floor(m / 12)}y ago`;
}

function wrap(text, max, lines) {
  const words = String(text || "").split(/\s+/).filter(Boolean);
  const out = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= max) cur = (cur + " " + w).trim();
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  if (out.length > lines) {
    const kept = out.slice(0, lines);
    let last = kept[lines - 1];
    if (last.length > max - 1) last = last.slice(0, max - 1);
    kept[lines - 1] = last + "…";
    return kept;
  }
  return out;
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f);
  const g = Math.round(((n >> 8) & 255) * f);
  const b = Math.round((n & 255) * f);
  return "#" + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
}

// Shared glass frame: outer card + inner panel + glows.
function frame(id, w, h, body, { panel = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<defs>
  <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#14403f"/>
    <stop offset=".55" stop-color="#0d2a2c"/>
    <stop offset="1" stop-color="#101d2e"/>
  </linearGradient>
  <radialGradient id="${id}-g1" cx=".12" cy="0" r=".55">
    <stop offset="0" stop-color="${C.teal}" stop-opacity=".38"/>
    <stop offset="1" stop-color="${C.teal}" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="${id}-g2" cx=".85" cy="1.05" r=".55">
    <stop offset="0" stop-color="#3b82f6" stop-opacity=".38"/>
    <stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="${id}-edge" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${C.tealSoft}" stop-opacity=".75"/>
    <stop offset=".5" stop-color="${C.teal}" stop-opacity=".3"/>
    <stop offset="1" stop-color="${C.blue}" stop-opacity=".55"/>
  </linearGradient>
</defs>
<style>
  text { font-family: ${SANS}; }
  .mono { font-family: ${MONO}; }
  .fade { animation: fade .8s ease-out both; }
  .grow { transform-box: fill-box; transform-origin: left; animation: grow 1.2s cubic-bezier(.2,.8,.2,1) both; }
  .blink { animation: blink 1.1s steps(1) infinite; }
  .pulse { animation: pulse 2.4s ease-in-out infinite; }
  @keyframes fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
  @keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @keyframes blink { 50% { opacity: 0; } }
  @keyframes pulse { 0%,100% { opacity: .45; } 50% { opacity: 1; } }
</style>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="26" fill="url(#${id}-bg)"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="26" fill="url(#${id}-g1)"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="26" fill="url(#${id}-g2)"/>
<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="26" fill="none" stroke="url(#${id}-edge)" stroke-width="1.5"/>
${panel ? `<rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="20" fill="#061416" fill-opacity=".42" stroke="${C.teal}" stroke-opacity=".28"/>` : ""}
${body}
</svg>
`;
}

function chip(x, y, label, { mono = false, w, h = 30, size = 14 } = {}) {
  const width = w ?? Math.round(label.length * (mono ? 7.6 : 8.4) + 30);
  return {
    width,
    svg: `<g>
  <rect x="${x}" y="${y}" width="${width}" height="${h}" rx="${h / 2}" fill="#ffffff" fill-opacity=".05" stroke="${C.teal}" stroke-opacity=".6"/>
  <text x="${x + (mono ? width / 2 : 16)}" y="${y + h / 2 + size * 0.35}" ${mono ? `class="mono" text-anchor="middle"` : ""} font-size="${size}" font-weight="700" fill="${C.mint}">${esc(label)}</text>
</g>`,
  };
}

// ---------- cards ----------

function heroCard(u, avatar, langs, stars) {
  const id = "hero";
  let x = 48;
  const chips = langs
    .slice(0, 4)
    .map((l, i) => {
      const c = chip(x, 206, l, { w: 150 });
      x += c.width + 18;
      return `<g class="fade" style="animation-delay:${150 + i * 90}ms">${c.svg}</g>`;
    })
    .join("\n");
  const body = `
<defs>
  <clipPath id="hero-clip"><circle cx="128" cy="116" r="68"/></clipPath>
  <linearGradient id="hero-name" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="${C.mint}"/>
    <stop offset="1" stop-color="${C.tealSoft}"/>
  </linearGradient>
</defs>
<circle cx="128" cy="116" r="74" fill="#061416" stroke="${C.teal}" stroke-width="4"/>
<image href="${avatar}" x="60" y="48" width="136" height="136" clip-path="url(#hero-clip)" preserveAspectRatio="xMidYMid slice"/>
<g class="fade">
  <text x="232" y="78" font-size="15" font-weight="800" letter-spacing="4" fill="${C.teal}">@${esc(u.login)}</text>
  <path d="M232 86 C330 62 430 62 520 88" fill="none" stroke="${C.teal}" stroke-opacity=".45" stroke-width="2" stroke-linecap="round"/>
  <text x="228" y="142" font-size="58" font-weight="800" letter-spacing="-2" fill="url(#hero-name)">${esc(CONFIG.name)}</text>
  <text x="232" y="178" font-size="18" fill="${C.tealSoft}">${esc(CONFIG.tagline)}</text>
</g>
${chips}
<g class="fade" style="animation-delay:300ms">
  <circle cx="772" cy="104" r="62" fill="none" stroke="${C.teal}" stroke-opacity=".12" stroke-width="2"/>
  <circle class="pulse" cx="826" cy="66" r="5" fill="${C.teal}"/>
  <text x="772" y="122" text-anchor="middle" font-size="52" font-weight="800" fill="${C.teal}">${fmt(stars)}</text>
  <text x="772" y="156" text-anchor="middle" font-size="13" font-weight="800" letter-spacing="4" fill="${C.mint}">TOTAL STARS</text>
</g>`;
  return frame(id, 900, 270, body);
}

function cityCard(u) {
  const id = "city";
  const cal = u.contributionsCollection.contributionCalendar;
  const days = [];
  cal.weeks.forEach((wk, w) => wk.contributionDays.forEach((d) => days.push({ w, d: d.weekday, n: d.contributionCount })));
  const max = Math.max(1, ...days.map((d) => d.n));
  const active = days.filter((d) => d.n > 0).length;

  const a = 8.4, b = 4.2, ox = 392, oy = 150, maxH = 120, inset = 0.1;
  const P = (w, d, z = 0) => [ox + (w - d) * a, oy + (w + d) * b - z];
  const pts = (arr) => arr.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const palette = ["#1c5753", "#1f8f84", "#2dd4bf", "#5eead4", "#a7f3e6"];

  const cells = days
    .slice()
    .sort((p, q) => p.w + p.d - (q.w + q.d) || p.w - q.w)
    .map(({ w, d, n }) => {
      const h = n > 0 ? 5 + Math.pow(n / max, 0.65) * maxH : 1.6;
      const lvl = n === 0 ? 0 : Math.min(4, 1 + Math.floor((n / max) * 4));
      const top = palette[lvl];
      const w0 = w + inset, w1 = w + 1 - inset, d0 = d + inset, d1 = d + 1 - inset;
      const topFace = [P(w0, d0, h), P(w1, d0, h), P(w1, d1, h), P(w0, d1, h)];
      const right = [P(w1, d0, h), P(w1, d1, h), P(w1, d1), P(w1, d0)];
      const left = [P(w0, d1, h), P(w1, d1, h), P(w1, d1), P(w0, d1)];
      return `<polygon points="${pts(right)}" fill="${shade(top, 0.62)}"/><polygon points="${pts(left)}" fill="${shade(top, 0.8)}"/><polygon points="${pts(topFace)}" fill="${top}"${n === 0 ? ` fill-opacity=".75"` : ""}/>`;
    })
    .join("");

  const body = `
<g class="fade">
  <text x="56" y="84" class="mono" font-size="15" font-weight="700" letter-spacing="3.5" fill="${C.teal}">CONTRIBUTION CITY</text>
  <text x="54" y="138" font-size="50" font-weight="800" fill="${C.text}">${fmt(cal.totalContributions)}</text>
  <text x="56" y="168" font-size="17" font-weight="600" fill="${C.tealSoft}">contributions in the last year</text>
  <text x="56" y="210" font-size="17" font-weight="600" fill="${C.tealSoft}">${fmt(active)} active days</text>
  <text x="56" y="238" font-size="17" font-weight="600" fill="${C.tealSoft}">Busiest day: ${fmt(max)}</text>
  <text x="56" y="400" class="mono" font-size="14" fill="${C.muted}">@${esc(u.login)}</text>
</g>
<g class="fade" style="animation-delay:200ms">${cells}</g>`;
  return frame(id, 900, 440, body, { panel: false });
}

function statsCard(u, stars) {
  const id = "stats";
  const contributions = u.contributionsCollection.contributionCalendar.totalContributions;
  const tiles = [
    { label: "Stars", v: stars, color: C.teal, target: 100 },
    { label: "Contributions", v: contributions, color: C.purple, target: 1000 },
    { label: "Repos", v: u.repositories.totalCount, color: C.blue, target: 50 },
    { label: "Followers", v: u.followers.totalCount, color: C.cyan, target: 100 },
  ];
  const tw = (852 - 40 - 3 * 18) / 4;
  const body =
    `
<g class="fade">
  <text x="52" y="74" font-size="34" font-weight="800" letter-spacing="-1" fill="${C.mint}">Profile Signal</text>
  <text x="54" y="100" font-size="14" font-weight="700" letter-spacing="1.5" fill="${C.tealSoft}">Live GitHub stats · refreshed daily</text>
</g>` +
    tiles
      .map((t, i) => {
        const x = 44 + i * (tw + 18), y = 120;
        const frac = Math.max(0.04, Math.min(1, Math.log10(t.v + 1) / Math.log10(t.target + 1)));
        const bw = tw - 48;
        return `<g class="fade" style="animation-delay:${120 + i * 90}ms">
  <rect x="${x}" y="${y}" width="${tw}" height="108" rx="16" fill="#061416" fill-opacity=".55" stroke="${C.teal}" stroke-opacity=".45"/>
  <text x="${x + 24}" y="${y + 32}" font-size="14" font-weight="800" letter-spacing="1.5" fill="${C.mint}">${t.label}</text>
  <text x="${x + 22}" y="${y + 76}" font-size="40" font-weight="800" fill="${t.color}">${fmt(t.v)}</text>
  <rect x="${x + 24}" y="${y + 88}" width="${bw}" height="6" rx="3" fill="#ffffff" fill-opacity=".08"/>
  <rect class="grow" style="animation-delay:${300 + i * 90}ms" x="${x + 24}" y="${y + 88}" width="${(bw * frac).toFixed(1)}" height="6" rx="3" fill="${t.color}"/>
</g>`;
      })
      .join("\n");
  return frame(id, 900, 262, body);
}

function projectsCard(u) {
  const id = "projects";
  const repos = u.pinnedItems.nodes.filter(Boolean);
  const cols = 2, gap = 18, cw = (852 - 40 - gap) / 2, ch = 172;
  const rows = Math.ceil(repos.length / cols);
  const h = 112 + rows * (ch + gap) + 22;

  const cards = repos
    .map((r, i) => {
      const x = 44 + (i % cols) * (cw + gap);
      const y = 106 + Math.floor(i / cols) * (ch + gap);
      const fresh = Date.now() - new Date(r.pushedAt).getTime() < 7 * 864e5;
      const topics = r.repositoryTopics.nodes.map((n) => n.topic.name);
      const tags = topics.length ? topics : r.primaryLanguage ? [r.primaryLanguage.name] : [];
      let tx = x + 24;
      const tagSvg = tags
        .slice(0, 3)
        .map((t) => {
          const c = chip(tx, y + 120, t, { mono: true, h: 22, size: 12 });
          tx += c.width + 8;
          return c.svg;
        })
        .join("");
      const lines = wrap(r.description || "No description yet.", 34, 2);
      const total = r.languages.totalSize || 0;
      const top = r.languages.edges[0];
      const share = total && top ? Math.round((top.size / total) * 100) : null;
      const R = 30, circ = 2 * Math.PI * R;
      const ring =
        share === null
          ? ""
          : `<circle cx="${x + cw - 62}" cy="${y + 96}" r="${R}" fill="none" stroke="#ffffff" stroke-opacity=".08" stroke-width="8"/>
  <circle cx="${x + cw - 62}" cy="${y + 96}" r="${R}" fill="none" stroke="${C.blue}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${((circ * share) / 100).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${x + cw - 62} ${y + 96})"/>
  <text x="${x + cw - 62}" y="${y + 101}" text-anchor="middle" class="mono" font-size="13" font-weight="800" fill="${C.text}">${share}%</text>`;
      return `<g class="fade" style="animation-delay:${120 + i * 90}ms">
  <rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="14" fill="#061416" fill-opacity=".55" stroke="${C.teal}" stroke-opacity=".45"/>
  <text x="${x + 24}" y="${y + 23}" class="mono" font-size="12.5" fill="${C.mint}">• ${esc(r.name)}</text>
  <circle class="${fresh ? "pulse" : ""}" cx="${x + cw - 22}" cy="${y + 19}" r="5" fill="${fresh ? C.green : C.teal}" fill-opacity="${fresh ? 1 : 0.6}"/>
  <line x1="${x}" y1="${y + 36}" x2="${x + cw}" y2="${y + 36}" stroke="${C.teal}" stroke-opacity=".35"/>
  <text x="${x + 24}" y="${y + 66}" class="mono" font-size="20" font-weight="800" fill="${C.text}">${esc(r.name)}<tspan class="blink" fill="${C.teal}"> _</tspan></text>
  ${lines.map((l, j) => `<text x="${x + 24}" y="${y + 90 + j * 18}" class="mono" font-size="12.5" fill="${C.muted}">${esc(l)}</text>`).join("")}
  ${tagSvg}
  <text x="${x + 24}" y="${y + 160}" class="mono" font-size="12.5" fill="${C.muted}"><tspan fill="${C.teal}">★</tspan> ${r.stargazerCount}<tspan dx="14">updated ${relTime(r.pushedAt)}</tspan></text>
  ${ring}
</g>`;
    })
    .join("\n");

  const body = `
<g class="fade">
  <text x="52" y="66" class="mono" font-size="15" letter-spacing="3" fill="${C.teal}">PROJECTS.LIST</text>
  <text x="222" y="66" class="mono" font-size="14" fill="${C.mint}">./projects.sh --pinned</text>
  <text x="848" y="66" text-anchor="end" class="mono" font-size="14" fill="${C.mint}">${repos.length} projects</text>
  <line x1="48" y1="82" x2="852" y2="82" stroke="${C.teal}" stroke-opacity=".5"/>
</g>
${cards}`;
  return frame(id, 900, h, body);
}

function visitCard() {
  const id = "visit";
  const pw = 248, gap = 22, total = CONFIG.links.length * pw + (CONFIG.links.length - 1) * gap;
  let x = (900 - total) / 2;
  const pills = CONFIG.links
    .map((l, i) => {
      const px = x;
      x += pw + gap;
      return `<g class="fade" style="animation-delay:${i * 100}ms">
  <rect x="${px}" y="62" width="${pw}" height="62" rx="31" fill="#061416" fill-opacity=".85" stroke="${C.tealSoft}" stroke-opacity=".7" stroke-width="2"/>
  <circle cx="${px + 34}" cy="93" r="18" fill="#ffffff" fill-opacity=".14"/>
  <text x="${px + 34}" y="99" text-anchor="middle" font-size="${l.icon.length > 1 ? 14 : 16}" font-weight="800" fill="#ffffff">${esc(l.icon)}</text>
  <text x="${px + 64}" y="86" font-size="12.5" font-weight="800" letter-spacing="1" fill="${C.tealSoft}">${esc(l.label)}</text>
  <text x="${px + 64}" y="107" font-size="15" font-weight="800" fill="#ffffff">${esc(l.value)}</text>
</g>`;
    })
    .join("\n");
  return frame(id, 900, 186, pills);
}

// ---------- main ----------

const u = await fetchData();
const avatar = await fetchAvatar(u.avatarUrl);
const stars = u.repositories.nodes.reduce((s, r) => s + r.stargazerCount, 0);
const langBytes = {};
for (const r of u.repositories.nodes)
  for (const e of r.languages.edges) langBytes[e.node.name] = (langBytes[e.node.name] || 0) + e.size;
const langs = Object.entries(langBytes)
  .sort((p, q) => q[1] - p[1])
  .map(([n]) => n);

await mkdir(CONFIG.outDir, { recursive: true });
const out = {
  "hero.svg": heroCard(u, avatar, langs, stars),
  "city.svg": cityCard(u),
  "stats.svg": statsCard(u, stars),
  "projects.svg": projectsCard(u),
  "visit.svg": visitCard(),
};
for (const [f, svg] of Object.entries(out)) await writeFile(`${CONFIG.outDir}/${f}`, svg);
console.log(`wrote ${Object.keys(out).length} cards to ${CONFIG.outDir}/`);
