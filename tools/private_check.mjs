// node tools/private_check.mjs   looks through every file git has or would add for things that must not be public. Prints the place, never the text.
// It proves itself first: if it can't find a planted example of each kind, it fails. It can't recognise names; keep your own list, one regular
// expression per line, in a file OUTSIDE this repository and point PRIVATE_PATTERNS at it.
import fs from 'fs'; import { execFileSync } from 'child_process'; const R = new URL('..', import.meta.url).pathname, j = (...a) => a.join('');
const kinds = { // [pattern, a planted example, put together here so that this file passes its own check]
  'home folder': [/\/(?:Users|home)\/[a-z][\w.-]*|[A-Z]:\\+Users\\/, j('/Use', 'rs/sam/x')], 'home network address': [/\b(?:192\.168|10\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7]))\.\d{1,3}\.\d{1,3}\b/, j('192.', '168.1.20')],
  'email address': [/[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/i, j('sam', '@', 'mail.test')], 'hardware address': [/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/i, j('02:00:', '00:aa:bb:cc')], 'device or home hostname': [/\b[a-z0-9-]+\.(?:local|lan|home\.arpa)\b(?!\.)/i, j('den-mac', '.local')],
  'key or token': [/\bsk-[\w-]{20,}|\bgh[pousr]_\w{20,}|\bgithub_pat_\w{20,}|\bAKIA[0-9A-Z]{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY|\bxox[abp]-\w+|\beyJ[\w-]{20,}\.|\b(?:api[_-]?key|secret|password|token)["']?\s*[:=]\s*["'][^"'\s]{8,}["']/i, j('ghp', '_', 'a'.repeat(30))], 'account or zone id': [/\b(?:account|zone)_id\s*[=:]\s*["']?[0-9a-f]{32}/i, j('account', '_id = "', 'ab'.repeat(16), '"')],
};
const own = process.env.PRIVATE_PATTERNS ? fs.readFileSync(process.env.PRIVATE_PATTERNS, 'utf8').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#')) : []; own.forEach((l, i) => { kinds['your pattern ' + (i + 1)] = [new RegExp(l, 'i')]; });
const allowed = { 'email address': /@example\.(?:com|org)$|^git@github\.com$|noreply@/i }; const scan = text => text.split('\n').flatMap((l, i) => Object.entries(kinds).flatMap(([k, [re]]) => { const m = re.exec(l); return m && !allowed[k]?.test(m[0]) ? [[i + 1, k]] : []; }));
for (const [k, [, sample]] of Object.entries(kinds)) if (sample && !scan('x ' + sample + ' x').some(h => h[1] === k)) { console.error('The check is broken: it missed a planted ' + k); process.exit(2); }
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: R, encoding: 'utf8' }).split('\0').filter(f => f && fs.existsSync(R + f)); if (files.length < 20) { console.error('Only ' + files.length + ' files found: not a real check'); process.exit(2); }
let bad = 0; const say = (f, what) => { bad++; console.log(`${f}: ${what}`); };
for (const f of files) {
  if (/(^|\/)(telemetry\/|\.env|\.dev\.vars)|\.(jsonl|pem|p8|key|log)$/.test(f)) say(f, 'this kind of file must not be added'); const b = fs.readFileSync(R + f);
  if (/\.mp4$/i.test(f)) { const s = b.toString('latin1'); if (/\xa9xyz|com\.apple|<x:xmpmeta|location|creationdate/i.test(s)) say(f, 'film carries metadata'); continue; } // the rest is random bytes
  if (/\.(jpe?g|png|webp|gif)$/i.test(f)) { const s = b.toString('latin1'); if (/Exif\0|<x:xmpmeta|photoshop:|tEXt|iTXt|eXIf|EXIF/.test(s)) say(f, 'picture carries metadata'); continue; }
  if (!f.startsWith('game/vendor/')) for (const [n, k] of scan(b.toString('utf8'))) say(`${f}:${n}`, k);
}
console.log(bad ? `${bad} to look at` : `Clean: ${files.length} files. ${own.length ? own.length + ' patterns of your own.' : 'Names were not checked (no PRIVATE_PATTERNS).'}`); process.exit(bad ? 1 : 0);
