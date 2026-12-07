import '../mute-auto.mjs'
// 実画面を撮る。node tools/shot.mjs [名前] [幅x高さ] [遊ぶ秒]
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
const ROOT = new URL('..', import.meta.url).pathname
mkdirSync(ROOT + 'shots', { recursive: true })
const PORT = 5893
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const name = process.argv[2] || 'a', [W, H] = (process.argv[3] || '390x844').split('x').map(Number), playS = Number(process.argv[4] || 3)
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'ja-JP', hasTouch: W < 600 })
const p = await ctx.newPage(); const errs = []
p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.type() + ' ' + m.text()) })
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__mochiReady, null, { timeout: 20000 }).catch(async () => { console.log("NOT READY", errs, await p.evaluate(() => window.__errs)); process.exit(1) })
await p.waitForFunction(() => window.__crowdReady, null, { timeout: 30000 }).catch(() => errs.push('crowd not ready'))
await p.waitForTimeout(1200)
await p.screenshot({ path: `${ROOT}shots/${name}-title.png` })
await p.click('#bStart')
if (process.env.BOT) await p.evaluate(k => { const m = window.mochi; m.bot = () => { if (m.P.ph === 'up' && (k === 'spam' || !m.partnerDangerSoon(m.DOWN + 0.04))) m.swing() } }, process.env.BOT)
if (process.env.DEER) await p.evaluate(() => { window.mochi.el = 22; }); await p.waitForTimeout(playS * 1000)
await p.screenshot({ path: `${ROOT}shots/${name}-play.png` })
if (process.env.TELE) { await p.evaluate(() => window.mochi.dbg.pause()); for (const ph of ['tel', 'in']) { await p.evaluate(ph => { window.mochi.dbg.resume() }, ph); await p.waitForFunction(ph => window.mochi.Q.ph === ph && window.mochi.Q.t > 0.15, ph, { timeout: 8000 }).catch(() => {}); await p.evaluate(() => window.mochi.dbg.pause()); await p.screenshot({ path: `${ROOT}shots/${name}-${ph}.png` }) } await p.evaluate(() => window.mochi.dbg.resume()) }
if (process.env.SLAP) { await p.waitForFunction(() => window.mochi.Q.ph === 'in', null, { timeout: 8000 }); await p.evaluate(() => { window.mochi.bot = null; window.mochi.swing() }); await p.waitForTimeout(450); await p.screenshot({ path: `${ROOT}shots/${name}-slap.png` }) }
if (process.env.RES) { await p.evaluate(() => { window.mochi.T = 0.05 }); await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 8000 }); await p.waitForTimeout(600); await p.screenshot({ path: `${ROOT}shots/${name}-res.png` }) }
const info = await p.evaluate(() => ({ st: window.mochi.state, G: window.mochi.G, q: window.mochi.queue.length, errs: window.__errs, sh: document.documentElement.scrollHeight, ih: innerHeight }))
console.log(JSON.stringify(info)); console.log(errs.slice(0, 10).join('\n'))
await b.close(); srv.kill()
