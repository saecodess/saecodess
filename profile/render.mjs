import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as icons from 'simple-icons';

const root = new URL('../', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('profile/config.json', root)));
let data = await readFile(new URL('profile/data/github.json', root), 'utf8').then(JSON.parse).catch(() => null);
const sample = !data;
if (sample) {
  const days = Array.from({ length: 365 }, (_, i) => [new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10), (i > 200 && i < 214) ? 3 : Math.max(0, (i * 37 % 11) - 5)]);
  data = { commits: 420, prs: 24, issues: 11, stars: 8, repos: 14, days, total: days.reduce((a, d) => a + d[1], 0),
    languages: [['Python', 55], ['JavaScript', 25], ['TypeScript', 12], ['CSS', 8]].map(([name, size]) => ({ name, size })) };
}
const font = await readFile(createRequire(import.meta.url).resolve('@fontsource/jetbrains-mono/files/jetbrains-mono-latin-500-normal.woff2'));
const themes = {
  light: { card: '#FBF3EC', line: '#EAD3CC', text: '#1E0B0C', sub: '#7A5E5A', s: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'] },
  dark: { card: '#140A0B', line: '#2E1A1C', text: '#FBF3EC', sub: '#A98F8B', s: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'] }
};
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rect = (x, y, w, h, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w, h) * .2}" fill="${fill}" ${extra}/>`;
const pop = (d, inner) => `<g class="p" style="animation-delay:${d.toFixed(2)}s">${inner}</g>`;

async function card(w, h, t, body, isSample) {
  let chars = '';
  const text = (x, y, s, size = 20, fill = t.text, anchor = 'start') => { chars += s; return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}">${esc(s)}</text>`; };
  const inner = body(text) + (isSample ? text(w - 20, 28, 'Sample data', 15, t.sub, 'end') : '');
  const f = (await subsetFont(font, chars || ' ', { targetFormat: 'woff2' })).toString('base64');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><style>
@font-face{font-family:m;src:url(data:font/woff2;base64,${f}) format('woff2')}text{font-family:m,monospace}
.p{transform-box:fill-box;transform-origin:center;animation:p 12s ease-out infinite backwards}
@keyframes p{0%{opacity:0;transform:scale(.2)}5%,88%{opacity:1;transform:none}93%,100%{opacity:0;transform:scale(.2)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>${rect(1, 1, w - 2, h - 2, t.card, `stroke="${t.line}" stroke-width="2" style="rx:16px"`)}${inner}</svg>`;
}

const icon = (name, x, y, size, fill) => {
  const key = name.toLowerCase().replace(/\.js$/, 'dotjs').replace(/[^a-z0-9]/g, '');
  const i = Object.values(icons).find(v => v?.slug === key);
  return i ? `<path transform="translate(${x} ${y}) scale(${size / 24})" d="${i.path}" fill="${fill}"/>`
    : `<path transform="translate(${x} ${y}) scale(${size / 24})" d="M8 6 2 12l6 6M16 6l6 6-6 6" fill="none" stroke="${fill}" stroke-width="2.5"/>`;
};

// 5x7 pixel font: each letter is seven rows, written as base-32 digits
const glyphs = { A:'EHHVHHH',B:'UHHUHHU',C:'EHGGGHE',D:'UHHHHHU',E:'VGGUGGV',F:'VGGUGGG',G:'EHGNHHF',H:'HHHVHHH',I:'E44444E',J:'72222IC',K:'HIKOKIH',L:'GGGGGGV',M:'HRLLHHH',N:'HPLJHHH',O:'EHHHHHE',P:'UHHUGGG',Q:'EHHHLID',R:'UHHUKIH',S:'FGGE11U',T:'V444444',U:'HHHHHHE',V:'HHHHHA4',W:'HHHLLLA',X:'HHA4AHH',Y:'HHA4444',Z:'V1248GV' };

// portrait: ink is dark in the red channel, the background is bright
const px = await sharp(new URL('profile/avatar.jpg', root).pathname).resize(40, 40).removeAlpha().raw().toBuffer();

const lum = hex => parseInt(hex.slice(1, 3), 16);
const streaks = () => {
  let best = [0, 0], run = 0;
  data.days.forEach(([, n], i) => { run = n ? run + 1 : 0; if (run > best[1]) best = [i - run + 1, run]; });
  let i = data.days.length - 1, cur = 0;
  if (!data.days[i][1]) i--;
  while (i >= 0 && data.days[i--][1]) cur++;
  return { best, cur };
};

const langColors = t => [t.s[3], t.s[4], t.s[2], t.s[1], t.sub, t.text];
const cards = {};

cards.header = [1280, 420, false, (t, text) => {
  let o = '';
  for (let i = 0; i < 1600; i++) {
    const v = Math.min(1, Math.max(0, (110 - px[i * 3]) / 100)), lv = Math.round(v * 4);
    const x = 40 + (i % 40) * 9, y = 30 + Math.floor(i / 40) * 9;
    o += lv ? pop((i % 40) * .02 + Math.floor(i / 40) * .02, rect(x, y, 8, 8, t.s[lv])) : rect(x, y, 8, 8, t.s[0], 'opacity=".5"');
  }
  const name = [...cfg.name.toUpperCase()].filter(c => glyphs[c]).slice(0, 8);
  const cols = name.length * 6 + 3, c = Math.min(24, Math.floor(790 / cols)), x0 = 440, y0 = 60;
  for (let x = 0; x < cols; x++) for (let y = 0; y < 9; y++) {
    const k = x - 2, L = name[Math.floor(k / 6)], bit = k >= 0 && L && k % 6 < 5 && y > 0 && y < 8 && (parseInt(glyphs[L][y - 1], 32) >> (4 - k % 6)) & 1;
    const X = x0 + x * c, Y = y0 + y * c;
    o += rect(X, Y, c - 3, c - 3, t.s[(x * 7 + y * 13) % 5 === 0 ? 1 : 0]);
    if (bit) o += pop(1 + x * .06, rect(X, Y, c - 3, c - 3, t.s[3]));
  }
  return o + text(440, 330, cfg.role, 24) + text(440, 372, cfg.location, 20, t.sub);
}];

cards.about = [1280, 90 + cfg.about.length * 56, false, (t, text) => {
  let o = text(40, 46, '$ git log --graph', 20, t.sub) + `<path d="M50 90V${90 + (cfg.about.length - 1) * 56}" stroke="${t.s[2]}" stroke-width="4"/>`;
  cfg.about.forEach((a, i) => {
    const y = 90 + i * 56, hash = createHash('sha1').update(a.msg).digest('hex').slice(0, 7);
    o += pop(i * .5, rect(40, y - 10, 20, 20, t.s[3]) + text(90, y + 7, hash, 20, t.s[3]) + text(200, y + 7, (i ? '' : '(HEAD -> main) ') + a.msg) + text(1240, y + 7, a.when, 17, t.sub, 'end'));
  });
  return o;
}];

cards.stack = [1280, 40 + Math.ceil(cfg.stack.length / 8) * 150, false, (t, text) => cfg.stack.map((n, i) => {
  const x = 30 + (i % 8) * 154, y = 30 + Math.floor(i / 8) * 150;
  return pop(i * .12, rect(x, y, 142, 130, t.s[0], 'style="rx:12px"') + icon(n, x + 47, y + 22, 48, t.s[3]) + text(x + 71, y + 108, n, 15, t.text, 'middle'));
}).join('')];

cards.stats = [630, 360, true, (t, text) => {
  let o = text(24, 36, 'Stats', 22);
  [['Commits/yr', data.commits], ['PRs', data.prs], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]].forEach(([label, n], i) => {
    const x = 40 + i * 116, blocks = n ? Math.max(1, Math.min(10, Math.round(Math.log10(n + 1) * 3.6))) : 0;
    for (let b = 0; b < blocks; b++) o += pop(i * .2 + b * .1, rect(x + 20, 294 - b * 22, 50, 19, t.s[b > 6 ? 4 : 3]));
    o += text(x + 45, 305 - blocks * 22, String(n), 22, t.text, 'middle') + text(x + 45, 342, label, 15, t.sub, 'middle');
  });
  return o;
}];

cards.languages = [630, 360, true, (t, text) => {
  const sum = data.languages.reduce((a, l) => a + l.size, 0) || 1, top = data.languages.slice(0, 5);
  const rest = sum - top.reduce((a, l) => a + l.size, 0);
  const list = rest > 0 && data.languages.length > 5 ? [...top, { name: 'Other', size: rest }] : top;
  let acc = 0;
  const ends = list.map(l => Math.round((acc += l.size) / sum * 100)), col = langColors(t);
  let o = text(24, 36, 'Languages', 22);
  for (let i = 0; i < 100; i++) {
    const k = ends.findIndex(e => i < e);
    o += pop(i * .025, rect(30 + (i % 10) * 29, 55 + Math.floor(i / 10) * 29, 25, 25, k < 0 ? t.s[0] : col[k]));
  }
  list.forEach((l, i) => { o += rect(350, 70 + i * 44, 18, 18, col[i]) + text(380, 85 + i * 44, `${l.name} ${Math.round(l.size / sum * 100)}%`, 18); });
  return o;
}];

cards.streak = [1280, 280, true, (t, text) => {
  const { best, cur } = streaks(), first = new Date(data.days[0][0]).getUTCDay(), max = Math.max(1, ...data.days.map(d => d[1]));
  let o = text(30, 40, 'Contributions, last year', 22);
  data.days.forEach(([, n], i) => {
    const k = i + first, x = 30 + Math.floor(k / 7) * 17, y = 70 + (k % 7) * 17, inBest = i >= best[0] && i < best[0] + best[1];
    o += rect(x, y, 14, 14, t.s[n ? Math.min(3, Math.ceil(n / max * 3)) : 0]);
    if (inBest) o += pop(1 + (i - best[0]) * Math.min(.2, 4 / best[1]), rect(x, y, 14, 14, t.s[4]));
  });
  const range = best[1] ? `${data.days[best[0]][0]} to ${data.days[best[0] + best[1] - 1][0]}` : '';
  return o + text(970, 90, `${data.total} total`, 26) + text(970, 140, `${cur} day current streak`, 20) + text(970, 185, `${best[1]} day longest streak`, 20, t.s[3]) + text(970, 215, range, 14, t.sub);
}];

cards['projects-title'] = [1280, 80, false, (t, text) => text(640, 50, 'Selected projects', 28, t.text, 'middle')];
cfg.projects.forEach((p, i) => {
  cards[`project-${i}`] = [630, 230, false, (t, text) => {
    const words = p.desc.split(' '), lines = [''];
    for (const w of words) (lines.at(-1) + w).length > 46 ? lines.push(w + ' ') : lines[lines.length - 1] += w + ' ';
    let o = text(30, 56, p.name, 32, t.s[3]) + lines.map((l, j) => text(30, 100 + j * 28, l.trim(), 19)).join('');
    o += rect(30, 186, 16, 16, t.s[3]) + text(54, 200, p.lang, 16, t.sub) + text(600, 200, p.tags.join(', '), 16, t.sub, 'end');
    for (let k = 0; k < 6; k++) o += pop(k * .15, rect(600 - k * 20, 26, 14, 14, t.s[4 - (k % 4)]));
    return o;
  }];
});
const links = Object.entries(cfg.links).filter(([, u]) => u);
links.forEach(([name]) => {
  cards[`link-${name.toLowerCase()}`] = [300, 90, false, (t, text) => pop(0, icon(name === 'Portfolio' ? 'Vercel' : name === 'Email' ? 'Gmail' : name, 50, 30, 30, t.s[3]) + text(100, 53, name, 22))];
});
cards.footer = [1280, 160, false, (t, text) => {
  let o = text(40, 50, '$ git push origin main', 22);
  for (let i = 0; i < 50; i++) o += pop(i * .07, rect(40 + i * 24, 72, 20, 20, t.s[1 + Math.floor(i / 13)]));
  return o + pop(3.8, text(40, 132, 'Everything up-to-date', 20, t.sub));
}];

await mkdir(new URL('profile/cards/', root), { recursive: true });
for (const [id, [w, h, usesData, draw]] of Object.entries(cards))
  for (const [mode, t] of Object.entries(themes))
    await writeFile(new URL(`profile/cards/${id}-${mode}.svg`, root), await card(w, h, t, text => draw(t, text), usesData && sample));

const pic = (id, alt, width, link) => {
  const p = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${id}-dark.svg"><img src="profile/cards/${id}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
  return link ? `<a href="${link}">${p}</a>` : p;
};
const md = [
  pic('header', `${cfg.name}. ${cfg.role} ${cfg.location}`, '100%'),
  pic('about', 'About: ' + cfg.about.map(a => a.msg).join('; '), '100%'),
  pic('stack', 'Stack: ' + cfg.stack.join(', '), '100%'),
  pic('stats', 'GitHub stats', '49%') + ' ' + pic('languages', 'Languages used', '49%'),
  pic('streak', 'Contributions and streaks', '100%'),
  pic('projects-title', 'Selected projects', '100%'),
  cfg.projects.map((p, i) => pic(`project-${i}`, `${p.name}: ${p.desc}`, '49%', p.link)).join(' '),
  links.map(([n, u]) => pic(`link-${n.toLowerCase()}`, n, '23%', n === 'Email' ? `mailto:${u}` : u)).join(' '),
  pic('footer', 'git push origin main: everything up-to-date', '100%')
];
await writeFile(new URL('README.md', root), md.map(s => `<p align="center">${s}</p>`).join('\n\n') + '\n');
console.log(`Rendered ${Object.keys(cards).length} cards${sample ? ' with sample data' : ''}.`);
