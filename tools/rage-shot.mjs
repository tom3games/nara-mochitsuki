import '../mute-auto.mjs'
// 相方がブチギレて帰る流れを止めながら撮る。node tools/rage-shot.mjs [幅x高さ]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { MUTE_LAUNCH, muteContext } from '../mute.mjs'
const ROOT = new URL('..', import.meta.url).pathname
const PORT = 5897, [W, H] = (process.argv[2] || '390x844').split('x').map(Number)
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ ...MUTE_LAUNCH, args: [...MUTE_LAUNCH.args, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: W, height: H }, hasTouch: W < 700, isMobile: W < 700 }); await muteContext(ctx)
await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__mochiReady && window.__crowdReady, null, { timeout: 30000 })
await p.click('#bStart'); await p.waitForTimeout(200)
const tag = `${W}x${H}`
// n 回目まで手を叩く（手が臼に入った瞬間に振る）
const slapTo = n => p.evaluate(n => { const m = window.mochi; m.dbg.pause(); let k = 0
  while (m.G.slaps < n && k++ < 20000) { if (m.state === 'play' && m.Q.ph === 'in' && m.P.ph === 'up') m.swing(); m.dbg.sim(1) }
  m.dbg.step(1); return { slaps: m.G.slaps, state: m.state, ph: m.Q.ph, react: m.Q.react } }, n)
const stepTo = (cond) => p.evaluate(c => { const m = window.mochi, f = new Function('m', 'return ' + c); let k = 0; while (!f(m) && k++ < 2000) m.dbg.sim(1); m.dbg.step(1); return k }, cond)
const shot = async name => { await p.waitForTimeout(80); await p.screenshot({ path: `${ROOT}/shots/r-${tag}-${name}.png` }) }
console.log(await slapTo(3))
await stepTo('m.G.freeze <= 0'); 
console.log(await slapTo(4))
for (const tt of [0.65, 1.1, 1.6, 2.3]) { await stepTo(`m.Q.ph !== 'react' || m.Q.t >= ${tt}`); await shot('warn' + tt) }
await stepTo(`m.Q.ph === 'idle' && m.Q.t > 0.3`); await shot('omen-idle')
console.log(await slapTo(5))
for (const tt of [0.4, 0.8, 1.5, 1.95, 2.25, 2.4]) { await stepTo(`m.state !== 'rage' || window.__rgT() >= ${tt}`); await shot('rage' + tt) }
await p.evaluate(() => window.mochi.dbg.resume())
await p.waitForTimeout(250); await shot('rage-splash')
await p.waitForTimeout(1200); await shot('rage-walk')
await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 15000 }); await p.waitForTimeout(900); await shot('res')
console.log(await p.evaluate(() => ({ res: window.mochi.lastRes, rank: document.getElementById('rank').textContent, say: document.getElementById('rSay').textContent, stamps: document.getElementById('stamps').innerHTML.length })))
console.log('errs', errs)
await b.close(); srv.kill()
