import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// 公開URLの確認。node live.mjs（ログインしていないブラウザで見る）。SKIPGH=1 で GitHub ページの確認を省く
// nara-mochitsuki __NS__ を置き換え、「遊びの通し」をゲームに合わせて書く
import { chromium, webkit } from 'playwright'
import { execSync } from 'node:child_process'
// 個人のアカウント名は公開リポジトリに書かない。実行時に gh から取る（2026-11-02 live.mjs に名前が文字で入ったまま5本公開していた）
const OWNER = (() => { try { return execSync('gh api user -q .login', { encoding: 'utf8' }).trim().toLowerCase() } catch { return '' } })()
// 横丁に載る前は NOMOVE=1 で github.io を転送なしで見る
const URL0 = process.env.NOMOVE ? 'https://tom3games.github.io/nara-mochitsuki/' : 'https://tom3games.com/play/nara-mochitsuki/'
const out = []
for (const [name, bt, opts] of [['chromium', chromium, {}], ['webkit', webkit, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }]]) {
  const b = await bt.launch(bt === chromium ? MUTE_LAUNCH : {}), ctx = await b.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  if (process.env.NOMOVE) await ctx.route('**/nara-mochitsuki/?t=*', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace(/<script id="ghMove">[^<]*<\/script>/, '') }) })
  const p = await ctx.newPage()
  const errs = []
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()) })
  p.on('requestfailed', r => errs.push('fail ' + r.url()))
  await p.goto(URL0 + '?t=' + Date.now(), { waitUntil: 'networkidle' })
  await p.waitForFunction(() => window.__mochiReady, null, { timeout: 15000 })
  await p.waitForFunction(() => window.__crowdReady, null, { timeout: 20000 })
  await p.click('#bStart'); await p.waitForFunction(() => window.mochi.P.ph === 'up' && !window.mochi.partnerDangerSoon(0.3), null, { timeout: 8000 })
  await p.mouse.click(200, 560); await p.waitForFunction(() => window.mochi.G.hits + window.mochi.G.slaps >= 1, null, { timeout: 3000 })
  await p.evaluate(() => { window.mochi.T = 0.02 }); await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 8000 })
  out.push(name + ': muteOk=' + await p.evaluate(() => window.__muteOk()) + ' v=' + await p.evaluate(() => [...document.scripts].map(s => s.src).filter(s => /game\.js/.test(s)).join()))
  await p.screenshot({ path: `shots/live-${name}.png` })
  const og = await p.evaluate(async () => { const r = await fetch(document.querySelector('meta[property="og:image"]').content); return r.status + ' ' + r.headers.get('content-type') })
  out.push(`${name}: og=${og} errors=${errs.length ? errs.join(' | ') : 'none'}`)
  await b.close()
}
if (process.env.SKIPGH) { console.log(out.join('\n')); process.exit(0) }
// ログアウト状態でリポジトリ・更新履歴に個人のIDが出ていないか
const b = await chromium.launch(MUTE_LAUNCH), p = await b.newPage()
for (const u of ['https://github.com/tom3games/nara-mochitsuki', 'https://github.com/tom3games/nara-mochitsuki/commits/main']) {
  const res = await p.goto(u, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500)
  out.push(`${u} status=${res.status()} owner=${OWNER && (await p.content()).toLowerCase().includes(OWNER) ? 'FOUND' : 'none'}`)
}
await b.close()
console.log(out.join('\n'))
