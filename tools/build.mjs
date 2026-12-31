// node tools/build.mjs [outdir]          -> outdir (default dist)/web, only the files the game loads, unbundled, for `npm run lan` or any web server, and
//                                           hot-rodryk.html, one offline file: double-click to play
// node tools/build.mjs [outdir] --site   -> outdir (default build/site), the hosted game (wrangler.toml)
// ... --site --beta                      -> the same for the test copy: hidden from search engines, and it says "beta" in the settings (docs/hosting.md)
// Only dist/web has the performance metrics setting (docs/measuring.md). It is left out of the other two, and of the files listed in files.json.
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { createHash } from 'crypto'; import { execSync } from 'child_process';
const R = path.resolve(import.meta.dirname, '..'), G = R + '/game', args = process.argv.slice(2), site = args.includes('--site'), beta = args.includes('--beta'), D = path.resolve(args.find(a => !a.startsWith('--')) ?? R + (site ? '/build/site' : '/dist'));
if (R.startsWith(D) || G.startsWith(D)) throw Error('refusing to replace ' + D);
const read = f => fs.readFileSync(f, 'utf8'), put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); }, hash = (s, n = 10) => createHash('sha256').update(s).digest('hex').slice(0, n);
const METRICS = ['js/metrics.js', 'js/metrics_schema.js'], clean = (s, f) => { if (/metrics/i.test(s)) throw Error('performance metrics got into ' + f); return s; };
const notices = `Hot Rodryk\n\n${read(R + '/LICENSE')}\n\n${read(R + '/THIRD_PARTY_NOTICES.md')}`; if (notices.includes('-->')) throw Error('a license text would end the HTML comment early');
let commit = process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA; if (!commit) try { commit = execSync('git rev-parse HEAD', { cwd: R, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { }
const changed = () => { try { return !!execSync('git status --porcelain -uno', { cwd: R, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return false; } };
const version = JSON.parse(read(R + '/package.json')).version + (beta ? ' beta' : '') + (commit ? ` (${commit.slice(0, 7)}${changed() ? ' + changes' : ''})` : '');
const r = await build({ entryPoints: [G + '/js/main.js'], bundle: true, write: false, format: 'esm', metafile: true, target: 'safari16', alias: { three: G + '/vendor/three.module.js' }, minify: true, legalComments: 'inline', define: { NO_METRICS: 'true', GAME_VERSION: JSON.stringify(version) }, logLevel: 'error', outdir: D });
const js = r.outputFiles.find(f => f.path.endsWith('.js')).text.replaceAll('import.meta.url', 'document.baseURI'), css = read(G + '/js/ui/ui.css'), index = read(G + '/index.html'), importmap = /<script type="importmap">.*?<\/script>/s, main = /<script type="module" src=.*?<\/script>/;
fs.rmSync(D, { recursive: true, force: true });
const listed = [...read(G + '/js/ui/shots.js').match(/SHOTS = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]), ids = read(G + '/js/main.js').match(/LEVELS = \[([^\]]+)\]/)[1].split(',').map(s => s.trim()), shots = listed.filter(i => ids.includes(i)).flatMap(i => [i + '.webp', i + '_s.webp']).concat(['police', 'outlaw', 'fire', 'two'].map(n => n + '_s.webp')), films = ['intro', 'police', 'outlaw', 'fire', ...ids.filter(i => listed.includes(i))].map(i => i + '.mp4');

if (!site) {
  const used = Object.keys(r.metafile.inputs).map(f => path.relative(G, path.resolve(f))); used.push(...METRICS, 'index.html', 'js/ui/ui.css', 'vendor/LICENSE', ...shots.map(f => 'img/' + f), ...films.map(f => 'vid/' + f));
  for (const f of used) { if (f.startsWith('..')) throw Error('outside game/: ' + f); put(`${D}/web/${f}`, fs.readFileSync(`${G}/${f}`)); }
  put(D + '/web/licenses.txt', notices); used.push('licenses.txt');
  // the offline file carries the intro; behind its menu are photos instead of films, or it would be three times as big
  const film = 'data:video/mp4;base64,' + fs.readFileSync(G + '/vid/intro.mp4').toString('base64'), inline = js.replace(/<\/script/g, '<\\/script').replace(/<!--/g, '<\\!--'), h = index.replace(importmap, () => `<style id="ui-css">${css}</style>`).replace(main, () => `<script>window.__SHOTS=${JSON.stringify(Object.fromEntries(shots.map(f => [f, 'data:image/webp;base64,' + fs.readFileSync(G + '/img/' + f).toString('base64')])))}</script><script type="module">${inline}</script>`).replace('./vid/intro.mp4', () => film) + `<!--\n${notices}\n-->\n`; clean(h.replace(/<!--\nHot Rodryk[\s\S]*$/, ''), 'hot-rodryk.html'); put(D + '/hot-rodryk.html', h);
  put(D + '/files.json', JSON.stringify(used.filter(f => !METRICS.includes(f)).map(f => ({ as: f, path: `${D}/web/${f}` })))); console.log(used.length, 'files', (used.reduce((a, f) => a + fs.statSync(`${D}/web/${f}`).size, 0) / 1e6).toFixed(2), 'MB; offline', (h.length / 1e6).toFixed(2), 'MB');
} else {
  const J = `assets/game.${hash(js)}.js`, C = `assets/ui.${hash(css)}.css`; for (const f of shots) { fs.mkdirSync(D + '/img', { recursive: true }); fs.copyFileSync(`${G}/img/${f}`, `${D}/img/${f}`); } for (const f of films) { fs.mkdirSync(D + '/vid', { recursive: true }); fs.copyFileSync(`${G}/vid/${f}`, `${D}/vid/${f}`); } put(`${D}/${J}`, js); put(`${D}/${C}`, css);
  const icons = '<link rel="icon" href="/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/touch-icon.png">'; fs.copyFileSync(R + '/marketing/assets/mark.svg', D + '/icon.svg'); fs.copyFileSync(R + '/marketing/assets/touch-icon.png', D + '/touch-icon.png');
  // what search engines, link previews and assistants read. The address comes from wrangler.toml, the facts from marketing/features.json
  const host = /^pattern = "([^"/]+)/m.exec(read(R + '/wrangler.toml'))[1], home = `https://${host}/`, F = JSON.parse(read(R + '/marketing/features.json')), about = /<meta name="description" content="([^"]+)">/.exec(index)[1], title = `${F.project.name}: ${F.project.tagline}`;
  const ld = { '@context': 'https://schema.org', '@type': ['VideoGame', 'WebApplication'], '@id': home + '#app', name: F.project.name, description: about, url: home, image: home + 'share.jpg', genre: 'Racing', gamePlatform: 'Web browser', applicationCategory: 'GameApplication', operatingSystem: 'Any', browserRequirements: 'Requires WebGL 2', playMode: 'SinglePlayer', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, license: F.project.license_url, inLanguage: 'en-US' };
  const card = `<link rel="canonical" href="${home}"><meta property="og:type" content="website"><meta property="og:site_name" content="${F.project.name}"><meta property="og:title" content="${title}"><meta property="og:description" content="${about}"><meta property="og:url" content="${home}"><meta property="og:image" content="${home}share.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="The Hot Rodryk logo beside a yellow truck racing toward a T. rex"><meta name="twitter:card" content="summary_large_image"><script type="application/ld+json">${JSON.stringify(ld)}</script>`;
  fs.copyFileSync(R + '/marketing/assets/share.jpg', D + '/share.jpg'); put(D + '/robots.txt', beta ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\n\nSitemap: ${home}sitemap.xml\n`);
  put(D + '/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${home}</loc><lastmod>${F.updated}</lastmod></url>\n  <url><loc>${home}privacy</loc></url>\n</urlset>\n`);
  put(D + '/llms.txt', `# ${F.project.name}\n\n> ${about}\n\n${F.project.intro}\n\n## Pages\n\n- [Play](${home}): the game itself\n- [Privacy](${home}privacy): the game collects nothing\n- [Source](${F.project.repo_url}): ${F.project.license}\n`);
  const h = index.replace('<title>Hot Rodryk</title>', `<title>${title}</title>`).replace('<div id="game"></div>', `<noscript><h1>${F.project.name}</h1><p>${about}</p><p>The game needs JavaScript.</p></noscript><div id="game"></div>`).replace(importmap, () => `<link id="ui-css" rel="stylesheet" href="/${C}">${icons}${card}`).replace(main, () => `<script type="module" src="/${J}"></script>`); clean(js, 'the game code'); put(D + '/index.html', clean(h, 'index.html'));
  // small pages in the same plain style, made from the Markdown files so there is one text to keep right
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), line = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>').replace(/\[(.+?)\]\((https:.+?)\)/g, '<a href="$2">$1</a>');
  const md = s => s.trim().split(/\n\n+/).map(b => b.startsWith('- ') ? `<ul>${b.split(/\n(?=- )/).map(l => `<li>${line(l.slice(2).replace(/\n\s*/g, ' '))}</li>`).join('')}</ul>` : /^#+ /.test(b) ? b.replace(/^(#+) (.*)$/s, (_, n, t) => `<h${n.length}>${line(t)}</h${n.length}>`) : `<p>${line(b.replace(/\n/g, ' '))}</p>`).join('\n');
  const page = (title, body) => `<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>${title}</title><meta name="viewport" content="width=device-width,initial-scale=1">${icons}<style>:root{color-scheme:light dark}body{font:17px/1.6 system-ui,sans-serif;max-width:42rem;margin:0 auto;padding:24px 20px 64px}h1,h2{line-height:1.25}h2{margin-top:2em;font-size:1.25em}li{margin:.35em 0}</style></head><body>\n${body}\n<p><a href="/">Play Hot Rodryk</a></p>\n</body></html>\n`;
  put(D + '/privacy.html', page('Privacy: Hot Rodryk', md(read(R + '/PRIVACY.md')))); put(D + '/404.html', page('Not found: Hot Rodryk', '<h1>Nothing here</h1><p>That page does not exist.</p>')); put(D + '/licenses.txt', notices);
  const inline = [...h.matchAll(/<script>(.*?)<\/script>/gs)].map(m => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
  put(D + '/_headers', `/*
  Content-Security-Policy: default-src 'none'; script-src 'self' ${inline.join(' ')}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self'; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff${beta ? '\n  X-Robots-Tag: noindex, nofollow' : ''}
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
  Cross-Origin-Opener-Policy: same-origin
  Strict-Transport-Security: max-age=31536000
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/vid/*
  Cache-Control: public, max-age=86400
/.build-id
  Cache-Control: no-store
  Content-Type: text/plain; charset=utf-8
`);
  put(D + '/.build-id', (commit || 'unknown') + '\n');
  console.log('site', path.relative(R, D), (js.length / 1e6).toFixed(2), 'MB of code');
}
