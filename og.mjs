import './mute-auto.mjs'
// og.png（1200x630）: 相方の手を叩いて飛び上がる瞬間＋題名。node og.mjs
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = import.meta.dirname, PORT = 5897
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await b.newContext({ viewport: { width: 1200, height: 630 }, locale: 'ja-JP' })).newPage()
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__mochiReady && window.__crowdReady, null, { timeout: 30000 })
await p.click('#bStart')
await p.evaluate(() => { const m = window.mochi; m.dbg.pause(); m.el = 30; for (let i = 0; i < 6; i++) m.queue.length < 9 && 0; })
await p.evaluate(() => { const m = window.mochi; m.dbg.resume() })
await p.waitForFunction(() => window.mochi.Q.ph === 'in', null, { timeout: 10000 })
await p.evaluate(() => { const m = window.mochi; m.dbg.pause(); m.camOv = { p: [0.35, 2.0, 4.9], l: [0.55, 1.2, 0] }; m.swing(); m.dbg.step(Math.round(60 * (m.DOWN + 0.33))) })
await p.evaluate(() => {
  for (const id of ['hud', 'evs', 'combo', 'guide', 'tapHint']) { const e = document.getElementById(id); if (e) e.style.display = 'none' }
  document.getElementById('flash').style.opacity = '0'
  const d = document.createElement('div')
  d.innerHTML = '<div style="position:fixed;left:40px;top:44px;text-align:center;z-index:30;font-family:Hiragino Kaku Gothic StdN,sans-serif"><div style="display:inline-block;background:#f6efe0;border:4px solid #2a1c14;padding:14px 26px 18px;transform:rotate(-2deg);box-shadow:8px 8px 0 rgba(42,28,20,.35)"><div style="font-size:22px;font-weight:900;letter-spacing:.6em;color:#c8321e">奈良</div><div style="font-size:64px;font-weight:900;line-height:1.05;color:#2a1c14">高速餅つき</div><div style="font-size:40px;font-weight:900;letter-spacing:.15em;color:#2a1c14">選手権</div></div><div style="margin-top:20px;display:inline-block;background:#2a1c14;color:#fff;font-size:26px;font-weight:900;padding:8px 16px;letter-spacing:.12em;transform:rotate(1.5deg)">相方の手だけは、つくな</div></div>'
  document.body.appendChild(d)
})
await p.waitForTimeout(300)
await p.screenshot({ path: ROOT + '/og.png' })
await b.close(); srv.kill(); console.log('og.png')
