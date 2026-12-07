import './mute-auto.mjs'
import { MUTE_LAUNCH, muteContext } from './mute.mjs'
// 奈良高速餅つき選手権（nara-mochitsuki）の検査。node verify.mjs   （FULL=1 で60秒の通しも実時間で回す）
import { chromium, webkit } from 'playwright'
import { spawn } from 'node:child_process'
import { readFileSync, mkdirSync } from 'node:fs'
const ROOT = import.meta.dirname
mkdirSync(ROOT + '/shots', { recursive: true })
const PORT = Number(process.env.VPORT || 5896)
const server = spawn(process.execPath, ['server.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT) } })
await new Promise(r => setTimeout(r, 500))
const URL0 = `http://localhost:${PORT}/`
let pass = 0, fail = 0; const results = []
async function t(name, fn) { process.stdout.write('.. ' + name + '\n'); try { const r = await fn(); if (r === false) throw new Error('false'); pass++; results.push(`ok   ${name}${r && r !== true ? '  ' + JSON.stringify(r) : ''}`) } catch (e) { fail++; results.push(`FAIL ${name}  ${String(e.message).split('\n')[0]}`) } }
const expect = (c, m) => { if (!c) throw new Error(m) }
const GL = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
async function open(browser, opts = {}, q = '') {
  const ctx = await browser.newContext({ locale: 'ja-JP', viewport: { width: 390, height: 844 }, ...opts })
  await muteContext(ctx)
  await ctx.addInitScript(() => { try { localStorage.clear() } catch (e) {} })
  const p = await ctx.newPage(); p.errs = []
  p.on('pageerror', e => p.errs.push('pageerror ' + e.message))
  p.on('console', m => { if (m.type() === 'error') p.errs.push('console ' + m.text()) })
  p.on('requestfailed', r => { if (!/ofuse|tom3games\.com/.test(r.url())) p.errs.push('reqfail ' + r.url()) })
  await p.goto(URL0 + q); await p.waitForFunction(() => window.__mochiReady, null, { timeout: 30000 })
  await p.waitForFunction(() => window.__crowdReady, null, { timeout: 30000 })
  return p
}
const fit = p => p.evaluate(() => {
  const H = innerHeight, W = innerWidth, de = document.documentElement, bad = []
  if (de.scrollHeight > H + 1) bad.push('page:' + de.scrollHeight)
  if (de.scrollWidth > W + 1) bad.push('pageW:' + de.scrollWidth)
  for (const el of document.querySelectorAll('.view:not([hidden]) button,.view:not([hidden]) a,.sheet:not([hidden]) button,#hud,#book,#ttl .ban')) {
    const r = el.getBoundingClientRect(); if (!r.width) continue
    if (r.bottom > H + 1 || r.top < -1 || r.right > W + 1 || r.left < -1) bad.push((el.id || el.className || el.tagName) + ':' + [r.left, r.top, r.right, r.bottom].map(Math.round))
  }
  return bad
})
const toRes = async p => { await p.evaluate(() => { window.mochi.T = 0.02 }); await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 8000 }) }
const waitPh = (p, ph, ms = 8000) => p.waitForFunction(ph => window.mochi.Q.ph === ph, ph, { timeout: ms })

const cb = await chromium.launch({ ...MUTE_LAUNCH, args: [...MUTE_LAUNCH.args, ...GL] })

await t('静的: 後読みの正規表現が無い・OGP・拡大止め', () => {
  const all = ['game.js', 'data.js', 'index.html', 'support.js', 'sfx.js'].map(f => readFileSync(ROOT + '/' + f, 'utf8')).join('\n')
  expect(!/\(\?<[=!]/.test(all), '後読みあり')
  const html = readFileSync(ROOT + '/index.html', 'utf8')
  for (const k of ['og:image', 'og:title', 'twitter:card', 'maximum-scale=1', 'user-scalable=no', 'canonical', 'ghMove']) expect(html.includes(k), k)
  expect(!/createOscillator/.test(readFileSync(ROOT + '/game.js', 'utf8')), '合成音')
})

for (const [w, h] of [[360, 640], [390, 844], [430, 932], [375, 667]]) {
  await t(`一画面に収まる ${w}x${h}（タイトル・遊ぶ・結果・遊び方）`, async () => {
    const p = await open(cb, { viewport: { width: w, height: h }, hasTouch: true, isMobile: true })
    const bad = []
    bad.push(...(await fit(p)).map(x => 'title ' + x))
    await p.click('#bHow'); bad.push(...(await fit(p)).map(x => 'how ' + x)); await p.click('#bHowClose')
    await p.click('#bStart'); await p.waitForTimeout(300); bad.push(...(await fit(p)).map(x => 'play ' + x))
    await toRes(p); await p.waitForTimeout(500); bad.push(...(await fit(p)).map(x => 'res ' + x))
    await p.screenshot({ path: `${ROOT}/shots/v-res-${w}x${h}.png` })
    expect(!p.errs.length, p.errs.join(' | ')); expect(!bad.length, bad.join(' ; '))
    await p.context().close()
  })
}

await t('本物の指でタップ: 手が無い時は成功・手が臼にある時は叩く', async () => {
  const p = await open(cb, { hasTouch: true, isMobile: true })
  await p.click('#bStart'); await p.waitForTimeout(200)
  // 相方が待っている間にタップ（餅の上でも画面の端でもよい）
  await waitPh(p, 'idle'); await p.waitForFunction(() => window.mochi.P.ph === 'up' && !window.mochi.partnerDangerSoon(0.3))
  const u = await p.evaluate(() => window.mochi.usuXY())
  await p.touchscreen.tap(u.x, u.y)
  await p.waitForFunction(() => window.mochi.G.hits >= 1, null, { timeout: 3000 })
  // 手が臼に入っている時にタップ
  await waitPh(p, 'in'); await p.touchscreen.tap(30, 600)
  await p.waitForFunction(() => window.mochi.G.slaps >= 1, null, { timeout: 3000 })
  const r = await p.evaluate(() => ({ hits: window.mochi.G.hits, slaps: window.mochi.G.slaps, combo: window.mochi.G.combo, freeze: window.mochi.G.freeze > 0 }))
  expect(r.combo === 0 && r.freeze, 'コンボが切れて止まる')
  // 止まっている間のタップは効かない
  const before = await p.evaluate(() => window.mochi.P.ph); await p.touchscreen.tap(200, 500)
  const after = await p.evaluate(() => window.mochi.P.ph); expect(after === before || after !== 'down', '反応中に振れた')
  await p.screenshot({ path: `${ROOT}/shots/v-slap.png` })
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return r
})

await t('PC: スペースとクリックで振れる・音のボタンでは振らない', async () => {
  const p = await open(cb, { viewport: { width: 1280, height: 800 } })
  await p.keyboard.press('Space'); await p.waitForFunction(() => window.mochi.state === 'play')
  await waitPh(p, 'idle'); await p.waitForFunction(() => window.mochi.P.ph === 'up' && !window.mochi.partnerDangerSoon(0.3))
  await p.keyboard.press('Space'); await p.waitForFunction(() => window.mochi.G.hits >= 1, null, { timeout: 3000 })
  await p.waitForFunction(() => window.mochi.P.ph === 'up' && !window.mochi.partnerDangerSoon(0.3))
  await p.mouse.click(640, 500); await p.waitForFunction(() => window.mochi.G.hits + window.mochi.G.slaps >= 2, null, { timeout: 3000 })
  await p.waitForFunction(() => window.mochi.P.ph === 'up')
  const n0 = await p.evaluate(() => window.mochi.G.hits + window.mochi.G.slaps)
  await p.click('#bSnd2'); await p.waitForTimeout(400)
  const n1 = await p.evaluate(() => window.mochi.G.hits + window.mochi.G.slaps)
  expect(n0 === n1, '音のボタンで振った')
  expect(await p.evaluate(() => window.__muteOk()), '無音でない')
  await p.screenshot({ path: `${ROOT}/shots/v-pc.png` })
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close()
})

await t('何もしないと見習い・失敗の数・もう一回で最初から', async () => {
  const p = await open(cb)
  await p.click('#bStart')
  await p.evaluate(() => { const m = window.mochi; m.dbg.pause(); while (m.state === 'play') m.dbg.sim(1); m.dbg.resume() })
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 8000 })
  const r = await p.evaluate(() => ({ rank: document.getElementById('rank').textContent, sales: window.mochi.G.sales, lost: window.mochi.G.lost, ledger: document.getElementById('ledger').textContent }))
  expect(r.rank === '見習い職人' && r.sales === 0 && r.lost > 0, JSON.stringify(r))
  expect(await p.locator('#bPost').isVisible(), 'X ボタン'); expect(await p.locator('#tmSupport').count() === 1, '支援リンク')
  await p.click('#bAgain'); await p.waitForTimeout(200)
  const s = await p.evaluate(() => ({ st: window.mochi.state, T: window.mochi.T, sales: window.mochi.G.sales, q: window.mochi.queue.length }))
  expect(s.st === 'play' && s.T > 89 && s.sales === 0 && s.q === 4, JSON.stringify(s))
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return r
})

await t('叩き続けると: 4回目で桶を振り上げて予兆→5回目で桶を投げつけて帰る→「相方が帰った」の結果', async () => {
  const p = await open(cb, { hasTouch: true, isMobile: true })
  await p.click('#bStart'); await p.waitForTimeout(200)
  const seen = []
  for (let n = 1; n <= 5; n++) {
    await p.waitForFunction(() => window.mochi.state === 'play' && window.mochi.G.freeze <= 0, null, { timeout: 8000 })
    await waitPh(p, 'in', 15000); await p.touchscreen.tap(60, 620)
    await p.waitForFunction(n => window.mochi.G.slaps >= n, n, { timeout: 3000 })
    seen.push(await p.evaluate(() => ({ st: window.mochi.state, react: window.mochi.Q.react, omen: !!window.mochi.Q.omen })))
    if (n === 4) {
      // 予兆: 桶を手に持って頭の上へ上げる。その後は怒りマークが出たまま、こちらをにらむ
      await p.waitForFunction(() => window.mochi.Q.ph === 'react' && window.mochi.Q.t > 1.5, null, { timeout: 4000 })
      const up = await p.evaluate(() => window.__bucketY())
      expect(up > 1.2, '桶が上がっていない ' + up)
      await p.waitForFunction(() => window.mochi.Q.ph !== 'react', null, { timeout: 4000 })
      const after = await p.evaluate(() => ({ y: window.__bucketY(), vein: window.__veinOn(), st: window.mochi.state }))
      expect(after.y < 0.2 && after.vein && after.st === 'play', '予兆の後 ' + JSON.stringify(after))
      await p.screenshot({ path: `${ROOT}/shots/v-omen.png` })
    }
  }
  expect(seen[3].react === 'warn' && seen[3].omen && seen[3].st === 'play', '4回目 ' + JSON.stringify(seen[3]))
  expect(seen[4].st === 'rage', '5回目 ' + JSON.stringify(seen[4]))
  // ブチギレ中はタップしても振れない・時間が止まる
  const T0 = await p.evaluate(() => window.mochi.T)
  await p.touchscreen.tap(200, 500); await p.waitForTimeout(300)
  expect(await p.evaluate(() => window.mochi.P.ph) === 'stuck', '怒っている間に振れた')
  await p.waitForFunction(() => !document.getElementById('splash').hidden, null, { timeout: 5000 })
  await p.screenshot({ path: `${ROOT}/shots/v-splash.png` })
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 12000 }); await p.waitForTimeout(500)
  const r = await p.evaluate(() => ({ T: window.mochi.T, home: window.mochi.lastRes.home, rank: document.getElementById('rank').textContent, say: document.getElementById('rSay').textContent, hm: !!document.querySelector('#stamps i.hm.on'), ranksGot: JSON.parse(localStorage.getItem('mochi_ranks') || '[]').length }))
  expect(Math.abs(r.T - T0) < 0.01, '時間が進んだ'); expect(r.home && r.rank === '相方が帰った' && /相方「/.test(r.say) && r.hm && r.ranksGot === 0, JSON.stringify(r))
  const share = await p.evaluate(() => { let u = ''; window.open = x => { u = x }; document.getElementById('bPost').click(); return decodeURIComponent(u) })
  expect(/桶を投げつけられた/.test(share) && /相方は帰った/.test(share) && share.includes('#高速餅つき遊戯'), share)
  const bad = await fit(p); expect(!bad.length, '結果がはみ出す ' + bad.join())
  await p.screenshot({ path: `${ROOT}/shots/v-home-res.png` })
  // もう一回で相方が戻る
  await p.click('#bAgain'); await p.waitForTimeout(300)
  const s = await p.evaluate(() => ({ st: window.mochi.state, slaps: window.mochi.G.slaps, omen: !!window.mochi.Q.omen, vein: window.__veinOn(), by: window.__bucketY(), splash: document.getElementById('splash').hidden }))
  expect(s.st === 'play' && s.slaps === 0 && !s.omen && !s.vein && s.by < 0.2 && s.splash, 'もう一回 ' + JSON.stringify(s))
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return { seen: seen.map(x => x.react || x.st), ...r }
})

await t('4回で止めれば帰らない（最後まで遊べてランクが付く）', async () => {
  const p = await open(cb)
  await p.click('#bStart')
  const r = await p.evaluate(() => {
    const m = window.mochi; m.dbg.pause(); let k = 0
    while (m.G.slaps < 4 && k++ < 30000) { if (m.Q.ph === 'in' && m.P.ph === 'up') m.swing(); m.dbg.sim(1) }
    // あとは手が無い時だけ振る
    while (m.state === 'play' && k++ < 60000) { if (m.P.ph === 'up' && !m.partnerDangerSoon(m.DOWN + 0.05)) m.swing(); m.dbg.sim(1) }
    m.dbg.resume(); return { st: m.state, slaps: m.G.slaps, home: !!m.G.home }
  })
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 8000 })
  const q = await p.evaluate(() => ({ rank: document.getElementById('rank').textContent, home: window.mochi.lastRes.home }))
  expect(r.slaps === 4 && !r.home && !q.home && q.rank !== '相方が帰った', JSON.stringify({ r, q }))
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return { ...r, ...q }
})

await t('残り0.05秒で振っても当たってから終わる・飛んでいる餅は渡してから終わる', async () => {
  const p = await open(cb)
  await p.click('#bStart')
  const r = await p.evaluate(() => {
    const m = window.mochi; m.dbg.pause(); let k = 0
    // 手が無い時だけ振り、餅が飛んでいる最中に残りを0.05秒にする
    while (k++ < 20000 && !(m.G.made > 0 && m.queue.length)) { if (m.P.ph === 'up' && !m.partnerDangerSoon(m.DOWN + 0.05)) m.swing(); m.dbg.sim(1) }
    const sales0 = m.G.sales
    while (m.P.ph !== 'up' || m.partnerDangerSoon(m.DOWN + 0.1)) m.dbg.sim(1)
    const hits0 = m.G.hits + m.G.slaps; m.T = 0.05; m.swing()
    while (m.state === 'play' && k++ < 40000) m.dbg.sim(1)
    m.dbg.resume(); return { hit: m.G.hits + m.G.slaps - hits0, st: m.state, sales0, sales: m.G.sales }
  })
  expect(r.hit === 1 && (r.st === 'end' || r.st === 'rage'), JSON.stringify(r))
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 12000 })
  // 飛んでいる最中に終わっても、先頭のお客に渡って売上に入る
  await p.click('#bAgain')
  const f = await p.evaluate(() => {
    const m = window.mochi; m.dbg.pause(); let k = 0
    while (m.G.made < 1 && k++ < 20000) { if (m.P.ph === 'up' && !m.partnerDangerSoon(m.DOWN + 0.05)) m.swing(); m.dbg.sim(1) }
    const s0 = m.G.served; m.finish(); m.dbg.resume(); return { s0, s1: m.G.served, sales: m.G.sales }
  })
  expect(f.s1 === f.s0 + 1 && f.sales > 0, JSON.stringify(f))
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 12000 })
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return { ...r, fly: f }
})

await t('英語: 帰った終わり方の見出しと共有文', async () => {
  const p = await open(cb)
  await p.click('#bLang'); await p.click('#bStart')
  await p.evaluate(() => { const m = window.mochi; m.dbg.pause(); let k = 0; while (m.state === 'play' && k++ < 40000) { if (m.Q.ph === 'in' && m.P.ph === 'up') m.swing(); m.dbg.sim(1) } m.dbg.resume() })
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 15000 }); await p.waitForTimeout(400)
  const r = await p.evaluate(() => ({ rank: document.getElementById('rank').textContent, w: document.getElementById('rank').scrollWidth, cw: document.getElementById('rank').clientWidth }))
  const share = await p.evaluate(() => { let u = ''; window.open = x => { u = x }; document.getElementById('bPost').click(); return decodeURIComponent(u) })
  expect(r.rank === 'Partner went home' && r.w <= r.cw + 1 && /went home/.test(share), JSON.stringify(r) + share)
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return r
})

await t('英語に切り替わる（タイトルと結果）', async () => {
  const p = await open(cb)
  await p.click('#bLang')
  const a = await p.evaluate(() => [document.getElementById('bStart').textContent, document.getElementById('tT').textContent])
  expect(a[0] === 'Start', a.join()); await p.click('#bStart'); await toRes(p)
  const r = await p.evaluate(() => document.getElementById('rank').textContent)
  expect(/[A-Za-z]/.test(r) && !/[ぁ-ん]/.test(r), r)
  await p.context().close(); return a
})

await t('X のアプリの中: 下52pxに押す物が無い', async () => {
  const p = await open(cb, { hasTouch: true, isMobile: true }, '?inapp=x')
  const bad = []
  for (const step of ['title', 'res']) {
    if (step === 'res') { await p.click('#bStart'); await toRes(p); await p.waitForTimeout(400) }
    bad.push(...await p.evaluate(() => { const H = innerHeight, out = []; for (const el of document.querySelectorAll('.view:not([hidden]) button,.view:not([hidden]) a')) { const r = el.getBoundingClientRect(); if (r.width && r.bottom > H - 52) out.push(el.id + ':' + Math.round(r.bottom)) } return out }))
  }
  expect(!bad.length, bad.join(',')); await p.context().close()
})

if (process.env.FULL) await t('実時間で60秒遊んで結果まで（人の速さのボット・成功と失敗の両方）', async () => {
  const p = await open(cb, { hasTouch: true, isMobile: true })
  await p.click('#bStart')
  await p.evaluate(() => {
    const m = window.mochi, hist = []; let wait = 0, did = 0
    m.bot = () => { if (m.Q.ph === 'in' && m.el > 20 + did * 15 && did < 2 && m.P.ph === 'up') { did++; m.swing(); return } hist.push(m.partnerDangerSoon(m.DOWN + 0.05) || m.Q.ph !== 'idle'); if (m.P.ph !== 'up') return; if (wait > 0) { wait--; return } const old = hist.length > 13 ? hist[hist.length - 14] : true; if (!old || Math.random() < 0.004) { m.swing(); wait = 4 + Math.floor(Math.random() * 8) } }
  })
  let frames = 0
  const fps = await p.evaluate(() => new Promise(ok => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else ok(n / 3) }; requestAnimationFrame(f) }))
  await p.waitForFunction(() => window.mochi.state === 'res', null, { timeout: 75000 })
  await p.waitForTimeout(800)
  const r = await p.evaluate(() => ({ ...window.mochi.lastRes, rank: document.getElementById('rank').textContent }))
  await p.screenshot({ path: `${ROOT}/shots/v-full-res.png` })
  expect(r.made > 3 && r.slaps >= 1, JSON.stringify(r))
  expect(!p.errs.length, p.errs.join(' | ')); await p.context().close(); return { ...r, fps: Math.round(fps) }
})

await cb.close()
await t('WebKit: 起動・タップ・無音', async () => {
  const wb = await webkit.launch()
  const p = await open(wb, { hasTouch: true, isMobile: true })
  await p.tap('#bStart'); await p.waitForTimeout(300)
  await p.waitForFunction(() => window.mochi.P.ph === 'up' && !window.mochi.partnerDangerSoon(0.3), null, { timeout: 8000 })
  await p.touchscreen.tap(200, 560); await p.waitForFunction(() => window.mochi.G.hits + window.mochi.G.slaps >= 1, null, { timeout: 3000 })
  expect(await p.evaluate(() => window.__muteOk()), '無音でない')
  expect(!p.errs.length, p.errs.join(' | ')); await wb.close()
})

server.kill()
console.log(results.join('\n')); console.log(`\n${pass} ok / ${fail} fail`)
process.exit(fail ? 1 : 0)
