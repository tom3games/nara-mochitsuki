import '../mute-auto.mjs'
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
const ROOT = new URL('..', import.meta.url).pathname
const PORT = 5894
const srv = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage()
await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => window.__mochiReady, null, { timeout: 20000 })
console.log(await p.evaluate(process.argv[2] || '1')); if (process.env.SHOT) { await p.waitForTimeout(300); await p.screenshot({ path: ROOT + 'shots/probe.png', clip: process.env.CLIP ? (([x,y,w,h]) => ({x,y,width:w,height:h}))(process.env.CLIP.split(',').map(Number)) : undefined }) }
await b.close(); srv.kill()
