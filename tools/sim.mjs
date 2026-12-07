import '../mute-auto.mjs'
// 遊び方ごとの分布。node tools/sim.mjs [回数]
// perfect: 全部見えている / rough: 0.3秒遅れ・焦りが多い / human: 0.22秒遅れて見る・たまに焦って振る / careful: 手が戻って0.25秒待つ / spam: 連打 / idle: 何もしない
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname
const PORT = 5895, N = Number(process.argv[2] || 5)
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage()
const errs = []; p.on('pageerror', e => errs.push(e.message))
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__mochiReady && window.__crowdReady, null, { timeout: 30000 })
const out = {}
for (const kind of (process.env.KINDS || 'perfect,human,rough,careful,spam,idle').split(',')) {
  const rows = []
  for (let i = 0; i < N; i++) {
    rows.push(await p.evaluate(kind => {
      const m = window.mochi; m.dbg.pause(); m.startPlay()
      const hist = []; let wait = 0, lastIn = -9
      m.bot = () => {
        const soon = m.partnerDangerSoon(m.DOWN + 0.05); hist.push(soon || m.Q.ph !== 'idle')
        if (m.Q.ph === 'in' || m.Q.ph === 'out') lastIn = m.el
        if (m.P.ph !== 'up') return
        if (kind === 'perfect') { if (!soon) m.swing() }
        else if (kind === 'spam') m.swing()
        else if (kind === 'careful') { if (!soon && m.Q.ph === 'idle' && m.el - lastIn > 0.25) m.swing() }
        else if (kind === 'rough') {
          // 慣れていない人: 0.3秒遅れて見る・焦って振ることが多い
          const old = hist.length > 18 ? hist[hist.length - 19] : true
          if (wait > 0) { wait--; return }
          if (!old || Math.random() < 0.003) { m.swing(); wait = 6 + Math.floor(Math.random() * 10) }
        }
        else if (kind === 'human') {
          const old = hist.length > 13 ? hist[hist.length - 14] : true
          if (wait > 0) { wait--; return }
          if (!old || Math.random() < 0.0008) { m.swing(); wait = 6 + Math.floor(Math.random() * 10) }
        }
      }
      let n = 0; while (m.state === 'play' && n < 8000) { m.dbg.sim(1); n++ }
      m.bot = null
      const G = m.G; const r = { home: !!G.home, sales: G.sales, served: G.served, ordered: G.ordered, slaps: G.slaps, lost: G.lost, combo: G.maxCombo, near: G.near, rank: m.rankOf(G.sales) }
      return r
    }, kind))
    await p.evaluate(() => { const m = window.mochi; for (let i = 0; i < 700 && m.state !== "res"; i++) m.dbg.step(1) })
    await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 5000 }).catch(() => {})
  }
  const avg = k => Math.round(rows.reduce((a, r) => a + r[k], 0) / rows.length)
  out[kind] = { sales: avg('sales'), min: Math.min(...rows.map(r => r.sales)), max: Math.max(...rows.map(r => r.sales)), served: avg('served'), ordered: avg('ordered'), slaps: avg('slaps'), lost: avg('lost'), combo: avg('combo'), ranks: rows.map(r => r.rank).join(''), slapList: rows.map(r => r.slaps).join(','), homeN: rows.filter(r => r.home).length }
  console.log(kind, JSON.stringify(out[kind]))
}
console.log('errs', errs.length, errs.slice(0, 3))
await b.close(); srv.kill()
