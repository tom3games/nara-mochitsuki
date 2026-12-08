import '../mute-auto.mjs'
// テンポ測定: node tools/tempo.mjs  perfect bot の1回つく間隔・1秒あたり回数・待ち時間
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname
const PORT = 5897
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage()
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__mochiReady && window.__crowdReady, null, { timeout: 30000 })
const r = await p.evaluate(() => {
  const m = window.mochi; m.dbg.pause(); m.startPlay()
  let last = -1, hits = []; let waitSteps = 0, upSteps = 0, tot = 0
  m.bot = () => {
    tot++
    if (m.G.hits !== last) { if (last >= 0) hits.push(m.el); last = m.G.hits }
    if (m.P.ph !== 'up') return
    upSteps++
    if (!m.partnerDangerSoon(m.DOWN + 0.05)) m.swing(); else waitSteps++
  }
  let n = 0; while (m.state === 'play' && n < 9000) { m.dbg.sim(1); n++ }
  m.bot = null
  const seg = (a, b2) => { const h = hits.filter(t => t >= a && t < b2); const iv = h.slice(1).map((t, i) => t - h[i]); return { n: h.length, perSec: +(h.length / (b2 - a)).toFixed(2), avgIv: +(iv.reduce((x, y) => x + y, 0) / Math.max(1, iv.length)).toFixed(3), maxIv: +Math.max(0, ...iv).toFixed(2) } }
  return { early: seg(0, 20), mid: seg(30, 60), late: seg(70, 90), all: seg(0, 90), perMin: Math.round(hits.length / 90 * 60), waitFrac: +(waitSteps / Math.max(1, upSteps)).toFixed(2), sales: m.G.sales, served: m.G.served, ordered: m.G.ordered, lost: m.G.lost, slaps: m.G.slaps }
})
console.log(JSON.stringify(r, null, 1))
await b.close(); srv.kill()
