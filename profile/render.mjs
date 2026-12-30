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
  light: { card: '#FBF3EC', line: '#EAD3CC', text: '#1E0B0C', sub: '#7A5E5A', s: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    face: ['#F9D5CF', '#F5B5AD', '#F08A80', '#E94D4A', '#E1141A', '#BC1015', '#9A0B10'] },
  dark: { card: '#000000', line: '#222222', text: '#F2F2F2', sub: '#8B8B8B', s: ['#121212', '#3B2226', '#7C3A43', '#C4505F', '#E9E9E9'], face: [] }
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
@keyframes p{0%{opacity:0;transform:scale(.2)}5%,90%{opacity:1;transform:none}95%,100%{opacity:0;transform:scale(.2)}}
.p{transform-box:fill-box;transform-origin:center;animation:p 12s ease-out infinite backwards}
.f{animation-name:f}@keyframes f{0%{opacity:0;transform:scaleX(0)}6%,90%{opacity:1;transform:none}95%,100%{opacity:0;transform:scaleX(0)}}
.d{animation-name:d}@keyframes d{0%{opacity:0;transform:translateY(-120px)}6%,90%{opacity:1;transform:none}95%,100%{opacity:0}}
.l{stroke-dasharray:1;animation:l 12s infinite}@keyframes l{0%{stroke-dashoffset:1}22%,90%{stroke-dashoffset:0}100%{stroke-dashoffset:1}}
.w{opacity:0;animation:w 12s infinite}@keyframes w{0%,22%{opacity:0;transform:none}24%{opacity:.25}40%{opacity:.25;transform:translateX(800px)}41%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>${rect(1, 1, w - 2, h - 2, t.card, `stroke="${t.line}" stroke-width="2" style="rx:16px"`)}${inner}</svg>`;
}

const icon = (name, x, y, size, fill) => {
  const key = name.toLowerCase().replace(/\.js$/, 'dotjs').replace(/[^a-z0-9]/g, '');
  const i = Object.values(icons).find(v => v?.slug === key);
  return i ? `<path transform="translate(${x} ${y}) scale(${size / 24})" d="${i.path}" fill="${fill}"/>`
    : `<path transform="translate(${x} ${y}) scale(${size / 24})" d="M8 6 2 12l6 6M16 6l6 6-6 6" fill="none" stroke="${fill}" stroke-width="2.5"/>`;
};

const glyphs = { A:'EHHVHHH',B:'UHHUHHU',C:'EHGGGHE',D:'UHHHHHU',E:'VGGUGGV',F:'VGGUGGG',G:'EHGNHHF',H:'HHHVHHH',I:'E44444E',J:'72222IC',K:'HIKOKIH',L:'GGGGGGV',M:'HRLLHHH',N:'HPLJHHH',O:'EHHHHHE',P:'UHHUGGG',Q:'EHHHLID',R:'UHHUKIH',S:'FGGE11U',T:'V444444',U:'HHHHHHE',V:'HHHHHA4',W:'HHHLLLA',X:'HHA4AHH',Y:'HHA4444',Z:'V1248GV' };
const px = await sharp(new URL('profile/avatar.jpg', root).pathname).resize(40, 40).removeAlpha().raw().toBuffer();
const anim = (cls, d, inner) => `<g class="p ${cls}" style="animation-delay:${d.toFixed(2)}s">${inner}</g>`;
const title = (text, t, name, cmd) => rect(24, 24, 12, 12, t.s[3]) + text(46, 36, name, 20) + text(60 + name.length * 12, 36, cmd, 15, t.sub);
const streaks = () => {
  let best = [0, 0], run = 0;
  data.days.forEach(([, n], i) => { run = n ? run + 1 : 0; if (run > best[1]) best = [i - run + 1, run]; });
  let i = data.days.length - 1, cur = 0;
  if (!data.days[i][1]) i--;
  while (i >= 0 && data.days[i--][1]) cur++;
  return { best, cur };
};
const cards = {};

const art = (await sharp(new URL('profile/avatar.jpg', root).pathname).grayscale().linear(1.5, -4).resize(600, 600).png().toBuffer()).toString('base64');
cards.header = [1280, 360, false, (t, text) => {
  const name = [...cfg.name.toUpperCase()].filter(c => glyphs[c]).slice(0, 8);
  const c = Math.min(22, Math.floor(790 / (name.length * 6 - 1)));
  let o = '';
  name.forEach((L, n) => {
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++)
      if ((parseInt(glyphs[L][y], 32) >> (4 - x)) & 1) {
        const col = n * 6 + x;
        o += anim('', col * .05, rect(72 + col * c, 76 + y * c, c - 4, c - 4, t.text));
      }
  });
  o += text(72, 282, cfg.role, 22) + rect(72, 307, 10, 10, t.s[3]) + text(92, 318, cfg.location, 17, t.sub);
  return o + `<defs><clipPath id="c"><circle cx="1088" cy="180" r="140"/></clipPath></defs>`
    + `<image x="948" y="40" width="280" height="280" clip-path="url(#c)" href="data:image/png;base64,${art}"/>`
    + `<circle cx="1088" cy="180" r="140" fill="none" stroke="${t.line}" stroke-width="3"/>`;
}];

cards.about = [1280, 100 + cfg.about.length * 52, false, (t, text) => {
  let o = title(text, t, 'about', 'git log --graph') + `<path class="l" pathLength="1" d="M50 90V${90 + (cfg.about.length - 1) * 52}" stroke="${t.s[2]}" stroke-width="3"/>`;
  cfg.about.forEach((a, i) => {
    const y = 90 + i * 52, hash = createHash('sha1').update(a.msg).digest('hex').slice(0, 7);
    o += anim('', i * .6, rect(42, y - 8, 16, 16, t.s[3]) + text(90, y + 6, hash, 18, t.sub) + (i ? '' : text(190, y + 6, '(HEAD -> main)', 18, t.s[3])) + text(i ? 190 : 355, y + 6, a.msg, 18) + text(1240, y + 6, a.when, 15, t.sub, 'end'));
  });
  return o;
}];

cards.stack = [1280, 70 + Math.ceil(cfg.stack.length / 8) * 145, false, (t, text) => title(text, t, 'stack', 'ls ~/stack') + cfg.stack.map((n, i) => {
  const x = 30 + (i % 8) * 154, y = 60 + Math.floor(i / 8) * 145;
  return anim('f', i * .14, rect(x, y, 142, 130, t.s[0], 'style="rx:12px"') + icon(n, x + 49, y + 26, 44, t.text) + text(x + 71, y + 108, n, 15, t.text, 'middle'));
}).join('')];

cards.stats = [630, 360, true, (t, text) => {
  let o = title(text, t, 'stats', '');
  [['Commits', data.commits], ['PRs', data.prs], ['Issues', data.issues], ['Stars', data.stars], ['Repos', data.repos]].forEach(([label, n], i) => {
    const x = 40 + i * 116, blocks = n ? Math.max(1, Math.min(10, Math.round(Math.log10(n + 1) * 3.6))) : 0;
    for (let b = 0; b < blocks; b++) o += anim('d', i * .25 + b * .12, rect(x + 20, 294 - b * 22, 50, 19, t.s[3]));
    o += text(x + 45, 305 - blocks * 22, String(n), 22, t.text, 'middle') + text(x + 45, 342, label, 15, t.sub, 'middle');
  });
  return o;
}];

cards.languages = [630, 360, true, (t, text) => {
  const sum = data.languages.reduce((a, l) => a + l.size, 0) || 1, list = data.languages.slice(0, 5);
  let acc = 0;
  const ends = list.map(l => Math.round((acc += l.size) / sum * 100)), col = [t.s[3], t.s[4], t.s[2], t.s[1], t.sub];
  let o = title(text, t, 'languages', '');
  for (let i = 0; i < 100; i++) {
    const k = ends.findIndex(e => i < e);
    o += anim('', i * .03, rect(30 + (i % 10) * 29, 58 + Math.floor(i / 10) * 29, 25, 25, k < 0 ? t.s[0] : col[k]));
  }
  list.forEach((l, i) => { o += rect(350, 70 + i * 44, 18, 18, col[i]) + text(380, 85 + i * 44, `${l.name} ${Math.round(l.size / sum * 100)}%`, 18); });
  return o;
}];

cards.streak = [1280, 280, true, (t, text) => {
  const { best, cur } = streaks(), first = new Date(data.days[0][0]).getUTCDay(), max = Math.max(1, ...data.days.map(d => d[1]));
  let o = title(text, t, 'streak', 'last year');
  data.days.forEach(([, n], i) => {
    const k = i + first, x = 30 + Math.floor(k / 7) * 17, y = 80 + (k % 7) * 17;
    o += rect(x, y, 14, 14, t.s[n ? Math.min(3, Math.ceil(n / max * 3)) : 0]);
    if (i >= best[0] && i < best[0] + best[1]) o += anim('', 1 + (i - best[0]) * Math.min(.25, 5 / best[1]), rect(x, y, 14, 14, t.s[4]));
  });
  const range = best[1] ? `${data.days[best[0]][0]} to ${data.days[best[0] + best[1] - 1][0]}` : '';
  return o + text(970, 100, `${data.total} total`, 26) + text(970, 148, `${cur} day current streak`) + text(970, 192, `${best[1]} day longest streak`, 20, t.s[3]) + text(970, 220, range, 14, t.sub);
}];

cards['projects-title'] = [1280, 64, false, (t, text) => title(text, t, 'projects', 'ls ~/work')];
cfg.projects.forEach((p, i) => {
  cards[`project-${i}`] = [630, 210, false, (t, text) => {
    const lines = [''];
    for (const w of p.desc.split(' ')) (lines.at(-1) + w).length > 46 ? lines.push(w + ' ') : lines[lines.length - 1] += w + ' ';
    let o = text(30, 52, p.name, 28) + lines.map((l, j) => text(30, 92 + j * 28, l.trim(), 18, t.sub)).join('');
    o += rect(30, 170, 14, 14, t.s[3]) + text(54, 183, p.lang, 15) + text(600, 183, p.tags.join(', '), 15, t.sub, 'end');
    for (let k = 0; k < 5; k++) o += anim('', k * .2, rect(584 - k * 18, 30, 13, 13, t.s[4 - (k % 4)]));
    return o;
  }];
});
const links = Object.entries(cfg.links).filter(([, u]) => u);
for (const [name] of links) cards[`link-${name.toLowerCase()}`] = [300, 90, false, (t, text) => icon(name === 'Portfolio' ? 'Vercel' : name === 'Email' ? 'Gmail' : name, 50, 30, 30, t.s[3]) + text(100, 53, name, 22)];
cards.footer = [1280, 160, false, (t, text) => {
  let o = text(40, 50, '$ git push origin main', 22);
  for (let i = 0; i < 50; i++) o += anim('', i * .08, rect(40 + i * 24, 72, 20, 20, t.s[1 + Math.floor(i / 13)]));
  return o + anim('', 4.4, text(40, 132, 'Everything up-to-date', 20, t.sub));
}];

await mkdir(new URL('profile/cards/', root), { recursive: true });
let preview = '';
for (const [id, [w, h, usesData, draw]] of Object.entries(cards))
  for (const [mode, t] of Object.entries(themes))
    await writeFile(new URL(`profile/cards/${id}-${mode}.svg`, root), await card(w, h, t, text => draw(t, text), usesData && sample));

const pic = (id, alt, width, link) => {
  const p = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${id}-dark.svg"><img src="profile/cards/${id}-light.svg" width="${width}" alt="${esc(alt)}"></picture>`;
  return link ? `<a href="${link}">${p}</a>` : p;
};
const md = [
  pic('header', `${cfg.name}. ${cfg.role}. ${cfg.location}`, '100%'),
  pic('about', 'About: ' + cfg.about.map(a => a.msg).join('; '), '100%'),
  pic('stack', 'Stack: ' + cfg.stack.join(', '), '100%'),
  pic('stats', 'GitHub stats', '49%') + ' ' + pic('languages', 'Languages used', '49%'),
  pic('streak', 'Contributions and streaks', '100%'),
  pic('projects-title', 'Projects', '100%'),
  cfg.projects.map((p, i) => pic(`project-${i}`, `${p.name}: ${p.desc}`, '49%', p.link)).join(' '),
  links.map(([n, u]) => pic(`link-${n.toLowerCase()}`, n, '23%', n === 'Email' ? `mailto:${u}` : u)).join(' '),
  pic('footer', 'git push origin main: everything up-to-date', '100%')
].map(s => `<p align="center">${s}</p>`).join('\n\n') + '\n';
await writeFile(new URL('README.md', root), md);
console.log(`Rendered ${Object.keys(cards).length} cards${sample ? ' with sample data' : ''}.`);
