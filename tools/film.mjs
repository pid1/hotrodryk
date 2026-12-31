// Films the game for the menu, the loading screen and the intro -> game/vid/*.mp4. Needs ffmpeg with libx264, and `npm start` running.
// node tools/film.mjs <url> tracks <id,id|all>    three seconds of each track, as a loop (960x540)
// node tools/film.mjs <url> games [police,outlaw,fire]
// node tools/film.mjs <url> intro                 the garage, ignition, then six quick shots (1280x720). Look at every second of it afterwards
// OUT=<folder> writes somewhere else, to compare first. Every frame is computed, not recorded, so a slow computer gives the same film.
import { chromium } from 'playwright'; import { spawn, execFileSync as X } from 'child_process'; import fs from 'fs';
const [url = 'http://localhost:5180/', what, which = 'all'] = process.argv.slice(2), OUT = process.env.OUT ?? 'game/vid', RAW = 'game/shots/film/'; fs.mkdirSync(RAW, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
/** a new track needs a line here: [fraction of the lap, vehicle, paint]. Its headline moment, like its photo */
const TRACKS = { coast: [.47, 'blazewing', '#ff5a00'], neon: [.1, 'starlance', '#1f8bff'], canyon: [.1, 'rumblesaur', '#5fd00a'], muertos: [.65, 'quickfire', '#ff4fa3'], west: [.45, 'quickfire', '#d90f1e'], space: [.88, 'starlance', '#ff4fa3'], reef: [.4, 'gravelfox', '#ffc400'], snow: [.35, 'gravelfox', '#1f8bff'], site: [.4, 'tusker', '#ffc400'], stadium: [.3, 'pincher', '#d90f1e'], germany: [.4, 'sandstomper', '#d90f1e'], america: [.45, 'chromejaw', '#1f8bff'], texas: [.3, 'chromejaw', '#ff5a00'] };
const V = 'const P=g.race.player,t=g.world.track,c=g.camera;';
/** [the race, seconds into it, frames filmed, first and last second of the loop, camera] */
const GAMES = {
  police: [{ levelId: 'coast', carId: 'cruiser', color: '#0b0c0f', mode: 'police' }, 7, 120, [1.2, 5], V + 't.at(P.s-6.2,P.d-2.6+u*3.4,2.5,c.position);c.lookAt(t.at(P.s+12,P.d*.7,1+P.h*.6));c.fov=58;if(i===16)g.race.boost();'],
  outlaw: [{ levelId: 'muertos', carId: 'chromejaw', color: '#d90f1e', mode: 'outlaw' }, 10, 84, [0, 3.5], V + 't.at(P.s+9,P.d+2.6-u*4,1.5,c.position);c.lookAt(t.at(P.s-5,P.d*.7,1.3+P.h*.6));c.fov=58;'],
  fire: [{ levelId: 'site', mode: 'fire', color: '#d90f1e' }, 14, 144, [4, 6], V + 't.at(P.s-10,P.d-3+u*5,4.6,c.position);c.lookAt(t.at(P.s+12,P.d*.6,2));c.fov=62;'] };
const ALONE = 'for(let k=1;k<g.cars.length;k++)g.cars[k].group.visible=false;for(let k=1;k<g.fx.rigs.length;k++){const w=(o,d)=>{if(!o||d>3)return;if(o.isObject3D){o.visible=false;return;}if(typeof o==="object"&&!ArrayBuffer.isView(o))for(const v of Object.values(o))w(v,d+1);};w(g.fx.rigs[k],0);}'; // rivals and their flames out of the picture
/** the intro's six quick shots: [race, lap fraction, frames, first and last frame kept, seconds of racing per frame, camera] */
const TRAILER = [
  [{ levelId: 'canyon', carId: 'rumblesaur', color: '#5fd00a' }, .083, 30, [2, 28], 1 / 30, V + 'if(!i)M.s=P.s+46;t.at(M.s,P.d*.4+1.2,1.0,c.position);c.lookAt(t.at(P.s,P.d,1.6+P.h*.9));c.fov=50-u*6;'],
  [{ levelId: 'neon', carId: 'blazewing', color: '#ff5a00' }, .1, 26, [0, 24], 1 / 40, V + 't.at(P.s+3.6-u*3.2,P.d+3.4,.55,c.position);c.lookAt(t.at(P.s+.4,P.d,.75));c.fov=62;'],
  [{ levelId: 'space', carId: 'starlance', color: '#ff4fa3' }, .88, 26, [0, 24], 1 / 32, V + 't.at(P.s-8-u*3,P.d-3+u*6,3.4-u*1.4,c.position);c.lookAt(t.at(P.s+10,P.d,1.6+P.h*.7));c.fov=66;'],
  [{ levelId: 'texas', carId: 'quickfire', color: '#d90f1e' }, .3, 26, [0, 22], 1 / 40, V + 't.at(P.s+6.5,P.d-2.6+u*1.2,.7,c.position);c.lookAt(t.at(P.s,P.d,.9+P.h));c.fov=54;'],
  [{ levelId: 'germany', carId: 'sandstomper', color: '#d90f1e' }, .395, 26, [0, 24], 1 / 32, V + 't.at(P.s-9,P.d+2.4-u*3,2.6,c.position);c.lookAt(t.at(P.s+9,P.d,1.8+P.h*.8));c.fov=64;'],
  [{ levelId: 'neon', carId: 'blazewing', color: '#ff5a00' }, .13, 30, [9, 19], 1 / 62, V + ALONE + 'if(!i)M.s6=P.s+40;t.at(M.s6,P.d+.25,.55,c.position);c.lookAt(t.at(Math.min(P.s,M.s6-.5)-1,P.d,.75));c.fov=44-u*8;']];

const b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
async function studio(width, height) {
  const p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', e => console.log('ERR', e.message)); await p.addInitScript(() => localStorage.setItem('sunbolt.ui.v1', JSON.stringify({ settings: { name: 'Speedy', sound: false, music: false } }))); // never the default player's name on signs
  await p.goto(`${url}?fixed&seed=4&q=high`); await p.waitForFunction('window.__game?.mode==="menu"', null, { timeout: 90000 }); return p;
}
async function race(p, o) { await p.evaluate(s => { __game.start(s); }, { mode: 'race', ...o }); await p.waitForFunction('__game.mode==="race"', null, { timeout: 90000 }); await p.evaluate('__game.hold(true);__game.skip(4.2)'); }
const goTo = (p, f) => p.evaluate(f => { const g = __game, L = g.world.track.length; let k = 0; while (g.race.player.s / L < f && k++ < 6000) g.skip(1 / 30); }, f);
/** body runs for every frame with (g, T seconds, u 0..1, i frame, M memory) and places the camera */
async function shot(p, name, n, fps, body, step = 1 / fps) {
  const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', `${RAW}${name}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < n; i++) ff.stdin.write(Buffer.from(await p.evaluate(([body, i, n, fps, step]) => { const g = __game, F = (window.__F ??= {}), f = F[body] ??= new Function('g', 'T', 'u', 'i', 'M', body), M = (window.__M ??= {}); let r = step; while (r > 1e-4) { const q = Math.min(r, 1 / 30); g.skip(q); r -= q; } const c = g.camera; c.up.set(0, 1, 0); f(g, i / fps, n > 1 ? i / (n - 1) : 0, i, M); c.updateProjectionMatrix(); c.updateMatrixWorld(); g.post.speedBlur *= .3; g.post.render(0); return g.renderer.domElement.toDataURL('image/jpeg', .93).slice(23); }, [body, i, n, fps, step]), 'base64'));
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
}
const FF = ['-an', '-c:v', 'libx264', '-preset', 'slower', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-map_metadata', '-1'];
/** the end fades into the beginning, so it loops */
const loop = (raw, [a, z], name) => { X('ffmpeg', ['-y', '-v', 'error', '-i', `${RAW}${raw}.mp4`, '-filter_complex', `[0]trim=start=${a}:end=${z},setpts=PTS-STARTPTS,fps=24,settb=1/24,split[a][b];[a]trim=start=0.4,setpts=PTS-STARTPTS[m];[b]trim=start=0:end=0.4,setpts=PTS-STARTPTS[h];[m][h]xfade=duration=0.375:offset=${(z - a - .8).toFixed(3)}`, ...FF, '-crf', '33', `${OUT}/${name}.mp4`]); console.log(name, (fs.statSync(`${OUT}/${name}.mp4`).size / 1024 | 0) + ' KB'); };
const each = async (list, n, f) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await f(q.shift()); })); };

if (what === 'tracks') await each(which === 'all' ? Object.keys(TRACKS) : which.split(','), 3, async id => {
  const [f, carId, color] = TRACKS[id] ?? (() => { throw Error(`add ${id} to TRACKS in tools/film.mjs`); })(), p = await studio(960, 540); await race(p, { levelId: id, carId, color }); await goTo(p, f);
  await shot(p, 't_' + id, 72, 24, V + 'const a=Math.sin(u*3.1);t.at(P.s-10-a*2,P.d*.7+(u-.5)*5,4.2-a*.8,c.position);c.lookAt(t.at(P.s+12,P.d*.6,1.8+P.h*.6));c.fov=62;'); await p.close(); loop('t_' + id, [0, 3], id);
}); else if (what === 'games') await each(which === 'all' ? Object.keys(GAMES) : which.split(','), 3, async m => {
  const [o, s, n, cut, body] = GAMES[m], p = await studio(960, 540); await race(p, o); await p.evaluate(s => __game.skip(s), s); await shot(p, 'm_' + m, n, 24, body); await p.close(); loop('m_' + m, cut, m);
}); else if (what === 'intro') {
  await Promise.all([(async () => {
    const p = await studio(1280, 720); await p.evaluate(() => { const g = __game, G = g.garage, s = G.scene; g.hold(true); G.set({ carId: 'blazewing', color: '#ff5a00', finish: 'metallic' }); s.background = new g.THREE.Color(0); for (const o of s.children) { if (o.isSpotLight) o.intensity = 0; if (!o.isMesh) continue; if (o.geometry.type.startsWith('Circle')) { const m = o.material; m.envMapIntensity = .1; m.roughness = .6; m.color.set(0x050608); m.opacity = .9; } else o.visible = false; } }); // only the car, in the dark
    const dark = (name, n, cam) => shot(p, name, n, 30, `const G=g.garage,s=G.scene,c=G.cam;G.stands[0].table.rotation.y=G.stands[0].mirror.rotation.y=0;c.clearViewOffset();c.aspect=innerWidth/innerHeight;s.environmentIntensity=.55;${cam};c.updateProjectionMatrix();c.updateMatrixWorld();g.post.rp.scene=s;g.post.rp.camera=c;g.post.setGrade({exposure:1.1,contrast:1.12,vignette:.6,bloom:{strength:.4,radius:.7,threshold:1.1}});g.post.speedBlur=0;`);
    await dark('b1', 42, 's.environmentRotation.set(0,0,-1.5+u*2.4);c.position.set(1.9-u*.5,.72,3.4);c.fov=22;c.lookAt(.55,.55,1.6)'); await dark('b2', 42, 's.environmentRotation.set(-1.2+u*2.2,.4,0);c.position.set(3.3,.42+u*.15,-.6-u*.7);c.fov=24;c.lookAt(.8,.45,-1.2)'); await dark('b3', 46, 's.environmentRotation.set(0,1.2,1.6-u*2.6);c.position.set(-2.6+u*.9,1.0,-5.4);c.fov=30;c.lookAt(0,.62,-1.2)');
    await race(p, { levelId: 'neon', carId: 'blazewing', color: '#ff5a00' }); await goTo(p, .16); await shot(p, 'b4', 52, 30, V + 'for(let k=1;k<g.cars.length;k++)g.cars[k].group.visible=false;if(i===12)g.race.boost();if(!i)M.b=0;M.b=Math.max(0,(i-14)/38);t.at(P.s-5.2-M.b*M.b*26,P.d+.7,.75,c.position);c.lookAt(t.at(P.s+2,P.d,.8));c.fov=50+Math.min(1,M.b*3)*18;', 1 / 45);
  })(), ...[[0, 1, 2], [3, 4, 5]].map(async half => { const p = await studio(1280, 720); for (const k of half) { const [o, f, n, , step, body] = TRAILER[k]; await race(p, o); await goTo(p, f); await p.evaluate('__game.race.boost()'); await goTo(p, f + .006); await shot(p, 'a' + (k + 1), n, 30, body, step); } })]);
  const fire = ':color=0xffb040', parts = [['b1', 0, 36, 'fade=in:st=0:d=0.5,fade=out:st=1.05:d=0.15'], ['b2', 2, 36, 'fade=in:st=0:d=0.2,fade=out:st=0.98:d=0.15'], ['b3', 12, 46, `fade=in:st=0:d=0.25,fade=out:st=1:d=0.13${fire}`], ['b4', 0, 48, `fade=out:st=1.42:d=0.18${fire}`], ...TRAILER.map(([, , , [a, z]], k) => ['a' + (k + 1), a, z, k === 0 ? `fade=in:st=0:d=0.16${fire}` : k === 5 ? `fade=out:st=0.23:d=0.1${fire}` : 'null'])];
  X('ffmpeg', ['-y', '-v', 'error', ...parts.flatMap(q => ['-i', `${RAW}${q[0]}.mp4`]), '-filter_complex', parts.map(([, a, z, f], k) => `[${k}]trim=start_frame=${a}:end_frame=${z},setpts=PTS-STARTPTS,fps=30,settb=1/30,${f}[p${k}]`).join(';') + ';' + parts.map((_, k) => `[p${k}]`).join('') + `concat=n=${parts.length}`, ...FF, '-crf', '28', `${OUT}/intro.mp4`]); console.log('intro', (fs.statSync(`${OUT}/intro.mp4`).size / 1024 | 0) + ' KB');
} else console.log('what to film? tracks, games or intro');
await b.close();
