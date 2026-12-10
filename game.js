import * as THREE from 'three'
import { GLTFLoader } from './lib/loaders/GLTFLoader.js'
import { clone as skClone } from './lib/utils/SkeletonUtils.js'

const $ = id => document.getElementById(id)
const TXT = window.TXT, RANKS = window.RANKS
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} },
}
let lang = store.get('mochi_lang', null) || ((navigator.language || 'ja').toLowerCase().startsWith('ja') ? 'ja' : 'en')
const L = () => TXT[lang]
let muted = store.get('mochi_mute', false)
const TOUCH = matchMedia('(pointer: coarse)').matches
const rnd = (a, b) => a + Math.random() * (b - a)
const rint = (a, b) => Math.floor(rnd(a, b + 1))
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const lerp = (a, b, t) => a + (b - a) * t
const ease = t => t * t * (3 - 2 * t)

// ---------------- 音（録音素材） ----------------
Snd.def({
  wood: ['snd/wood1.mp3', 'snd/wood2.mp3', 'snd/wood3.mp3'], slime: ['snd/slime1.mp3', 'snd/slime2.mp3', 'snd/slime3.mp3'],
  stretch: ['snd/stretch1.mp3', 'snd/stretch2.mp3'], dip: ['snd/dip1.mp3', 'snd/dip2.mp3'], bonk: ['snd/bonk1.mp3', 'snd/bonk2.mp3'],
  squeak: ['snd/squeak1.mp3', 'snd/squeak2.mp3'], grunt: ['snd/grunt1.mp3', 'snd/grunt2.mp3', 'snd/grunt3.mp3', 'snd/grunt4.mp3'],
  order: 'snd/order.mp3', ooh: 'snd/ooh.mp3', roar: 'snd/roar.mp3', don: 'snd/don.mp3', don2: 'snd/don2.mp3', end: 'snd/end.mp3', rank: 'snd/rank.mp3', applause: 'snd/applause.mp3',
  splash: ['snd/splash1.mp3', 'snd/splash2.mp3'], swish: 'snd/swish.mp3', clatter: 'snd/clatter.mp3', step: ['snd/step1.mp3', 'snd/step2.mp3'],
})
Snd.muted = muted

// ---------------- 3D の土台 ----------------
const canvas = $('gl')
const mobile = TOUCH || innerWidth < 700
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: 'high-performance' })
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.75 : 2))
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(34, 0.5, 0.5, 120)

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
scene.background = canvasTex(4, 256, (g) => { const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#6fa3cf'); gr.addColorStop(0.55, '#bcd6e6'); gr.addColorStop(1, '#f2e6cf'); g.fillStyle = gr; g.fillRect(0, 0, 4, 256) })
scene.fog = new THREE.Fog(0xdfe3dc, 18, 60)
scene.add(new THREE.HemisphereLight(0xfff4e2, 0x7a6a4a, 1.5))
const sun = new THREE.DirectionalLight(0xfff0d6, 2.4)
sun.position.set(-4, 9, 6); sun.castShadow = true
sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048)
Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 30 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02
scene.add(sun)

const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o })
function mesh(geo, mat, x = 0, y = 0, z = 0, parent = scene, shadow = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m }

// 地面（砂利）
const groundTex = canvasTex(256, 256, (g) => {
  g.fillStyle = '#cdb58e'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 2600; i++) { const v = 150 + Math.random() * 80 | 0; g.fillStyle = `rgba(${v},${v - 18},${v - 45},.5)`; g.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2, 1 + Math.random() * 2) }
})
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping; groundTex.repeat.set(30, 30)
const ground = mesh(new THREE.PlaneGeometry(120, 120), std(0xffffff, { map: groundTex, roughness: 1 }), 0, 0, 0, scene, false)
ground.rotation.x = -Math.PI / 2
// 奥の山（若草山のような、なだらかな芝の山）と森と塔
{
  const hill = (x, z, sx, sy, col) => { const m = mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std(col, { roughness: 1 }), x, 0, z, scene, false); m.scale.set(sx, sy, sx * 0.5) }
  hill(-6, -34, 20, 7, 0x8fae6a); hill(10, -38, 18, 9, 0x6f8f58); hill(-22, -40, 16, 6, 0x7d9a62); hill(24, -32, 12, 5, 0x86a565)
  const treeMat = [std(0x3f6b3a), std(0x4d7a40), std(0x35603a)], trunk = std(0x5a3a22)
  for (let i = 0; i < 26; i++) {
    const x = rnd(-16, 16), z = rnd(-20, -9); if (Math.abs(x) < 3 && z > -11) continue
    const s = rnd(0.9, 1.8); mesh(new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 1.2 * s, 6), trunk, x, 0.6 * s, z, scene, false)
    mesh(new THREE.SphereGeometry(0.9 * s, 8, 6), treeMat[i % 3], x, 1.6 * s, z, scene, false).scale.y = 1.15
  }
  // 五重の塔（どこの塔でもない形）
  const tower = new THREE.Group(); tower.position.set(7.5, 0, -17); scene.add(tower)
  const roofM = std(0x3a3430), wallM = std(0xa0452c)
  for (let k = 0; k < 5; k++) { const w = 2.2 - k * 0.22, y = 0.9 + k * 1.05; mesh(new THREE.BoxGeometry(w * 0.55, 0.75, w * 0.55), wallM, 0, y, 0, tower, false); mesh(new THREE.CylinderGeometry(w * 0.55, w * 0.78, 0.22, 4, 1), roofM, 0, y + 0.48, 0, tower, false).rotation.y = Math.PI / 4 }
  mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 6), std(0xb09040, { metalness: 0.6 }), 0, 6.8, 0, tower, false)
}

// ---------------- 屋台 ----------------
const STALL_Z = -1.55
const wood = std(0x8a5a32), woodDark = std(0x5e3a1e)
const stall = new THREE.Group(); stall.position.x = 0.95; scene.add(stall)
mesh(new THREE.BoxGeometry(2.4, 0.62, 0.5), wood, 0, 0.31, STALL_Z, stall)            // 台
mesh(new THREE.BoxGeometry(2.5, 0.06, 0.6), woodDark, 0, 0.65, STALL_Z, stall)
for (const x of [-1.15, 1.15]) mesh(new THREE.BoxGeometry(0.1, 2.3, 0.1), woodDark, x, 1.15, STALL_Z - 0.2, stall)
// 紅白の幕と屋根
const awn = canvasTex(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f7f1e6' : '#c8321e'; g.fillRect(i * w / 8, 0, w / 8, h) } })
const roof = mesh(new THREE.BoxGeometry(2.8, 0.08, 1.1), std(0xffffff, { map: awn }), 0, 2.3, STALL_Z + 0.1, stall); roof.rotation.x = 0.18
const valance = mesh(new THREE.PlaneGeometry(2.8, 0.32), new THREE.MeshStandardMaterial({ map: awn, side: THREE.DoubleSide }), 0, 2.1, STALL_Z + 0.66, stall, false)
// 看板（店の名前はオリジナル）
const signTex = canvasTex(512, 160, (g, w, h) => {
  g.fillStyle = '#2a1c14'; g.fillRect(0, 0, w, h); g.fillStyle = '#f3e1b8'; g.fillRect(8, 8, w - 16, h - 16)
  g.fillStyle = '#2a1c14'; g.font = '900 92px "Hiragino Mincho ProN","Yu Mincho",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('高速餅', w / 2, h / 2 + 6)
  g.fillStyle = '#c8321e'; g.beginPath(); g.arc(w - 46, 44, 22, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '900 24px sans-serif'; g.fillText('奈', w - 46, 46)
})
const sign = mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ map: signTex }), 0, 2.72, STALL_Z + 0.45, stall, false); sign.rotation.x = -0.1
// 提灯
const lanternTex = canvasTex(64, 64, (g) => { g.fillStyle = '#d23a22'; g.fillRect(0, 0, 64, 64); g.strokeStyle = 'rgba(80,10,0,.5)'; g.lineWidth = 2; for (let y = 6; y < 64; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke() } })
for (const x of [-1.05, 1.05]) { const l = mesh(new THREE.SphereGeometry(0.17, 12, 10), new THREE.MeshStandardMaterial({ map: lanternTex, emissive: 0x802010, emissiveIntensity: 0.5 }), x, 1.85, STALL_Z + 0.62, stall, false); l.scale.y = 1.3 }
// 受け渡しの盆
const tray = mesh(new THREE.CylinderGeometry(0.26, 0.24, 0.04, 20), std(0xd9b77a, { roughness: 0.6 }), -0.85, 0.7, STALL_Z + 0.05, stall)
const TRAY_POS = new THREE.Vector3(0.1, 0.78, STALL_Z + 0.05)

// ---------------- 臼・餅・桶 ----------------
const USU = new THREE.Vector3(0, 0, 0.15), MOCHI_TOP = 0.66
const usuTex = canvasTex(256, 64, (g) => { g.fillStyle = '#8a5a30'; g.fillRect(0, 0, 256, 64); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(50,25,10,${0.15 + Math.random() * 0.25})`; g.lineWidth = 1 + Math.random() * 2; const x = Math.random() * 256; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 6, 20, x - 6, 44, x + 3, 64); g.stroke() } })
usuTex.wrapS = THREE.RepeatWrapping; usuTex.repeat.set(3, 1)
const usu = new THREE.Group(); usu.position.copy(USU); scene.add(usu)
mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.56, 28, 1, true), std(0xffffff, { map: usuTex, side: THREE.DoubleSide }), 0, 0.28, 0, usu)
mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28), std(0x6a4020), 0, 0.56, 0, usu).rotation.x = Math.PI / 2
mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 28), std(0x5a3418), 0, 0.5, 0, usu)
// 餅のかたまり
const mochiMat = new THREE.MeshPhysicalMaterial({ color: 0xfbf7ee, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4 })
const mochi = mesh(new THREE.SphereGeometry(0.34, 28, 18), mochiMat, 0, 0.53, 0, usu)
mochi.scale.set(1, 0.42, 1)
const mochiBase = mochi.geometry.attributes.position.array.slice()
// 伸びる餅（杵にくっつく糸）
const strand = mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true), mochiMat, 0, 0, 0, scene, false); strand.visible = false
// 手水の桶
const bucket = new THREE.Group(); bucket.position.set(0.95, 0, 0.72); scene.add(bucket)
mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.24, 16, 1, true), std(0x9a6a3a, { side: THREE.DoubleSide }), 0, 0.12, 0, bucket)
const bucketWater = mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.01, 16), new THREE.MeshStandardMaterial({ color: 0x6aa6c8, roughness: 0.1, metalness: 0.1 }), 0, 0.2, 0, bucket, false)
mesh(new THREE.CircleGeometry(0.14, 16), std(0x7a4f2a), 0, 0.005, 0, bucket, false).rotation.x = -Math.PI / 2
const BUCKET_HOME = bucket.position.clone()
// 相方の腰かけ
mesh(new THREE.BoxGeometry(0.36, 0.26, 0.3), woodDark, 0.92, 0.13, 0.02)

// ---------------- 杵 ----------------
const KINE_L = 0.9, HEAD_H = 0.62, HEAD_R = 0.17
const kineMat = std(0xc9a06a, { roughness: 0.6 }), kineHeadMat = std(0xa77a48, { roughness: 0.55 })
function kineModel(m1, m2) {
  const g = new THREE.Group()
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, KINE_L + 0.3, 8), m1); h.rotation.z = Math.PI / 2; h.position.x = (KINE_L - 0.3) / 2; g.add(h)
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(HEAD_R, HEAD_R, HEAD_H, 16), m2); hd.position.x = KINE_L; g.add(hd)
  g.traverse(o => { if (o.isMesh) { o.castShadow = true } })
  return g
}
const kinePivot = new THREE.Group(); scene.add(kinePivot)
const kine = kineModel(kineMat, kineHeadMat); kinePivot.add(kine)
const ghosts = []
for (let i = 0; i < 7; i++) { const m = new THREE.MeshBasicMaterial({ color: 0xfff6e0, transparent: true, opacity: 0, depthWrite: false }); const g = kineModel(m, m); g.traverse(o => { o.castShadow = false }); kinePivot.add(g); ghosts.push({ g, m }) }
const PIV_H = 1.0
// 杵が当たった時に頭の下面が餅の上に来る角度と距離（説明: 柄の角度 A_HIT・柄の長さ KINE_L・頭の半分 HEAD_H/2）
const A_HIT = -0.06, A_UP = 1.5
const PIV_D = KINE_L * Math.cos(A_HIT) + HEAD_H / 2 * Math.sin(A_HIT)
{ const y = PIV_H + KINE_L * Math.sin(A_HIT) - HEAD_H / 2 * Math.cos(A_HIT); kinePivot.userData.hitY = y }
// つき手の位置（臼の左。少し奥）
const POUNDER = new THREE.Vector3(USU.x - PIV_D - 0.3, 0, USU.z - 0.25)
{
  const dir = new THREE.Vector3(USU.x - POUNDER.x, 0, USU.z - POUNDER.z).normalize()
  kinePivot.position.set(USU.x - dir.x * PIV_D, PIV_H, USU.z - dir.z * PIV_D)
  kinePivot.rotation.y = -Math.atan2(dir.z, dir.x)
}
function kineHeadWorld(a, out = new THREE.Vector3()) { out.set(KINE_L * Math.cos(a), KINE_L * Math.sin(a), 0); return kinePivot.localToWorld(out) }

// ---------------- 顔（表情は板に描く） ----------------
const FACES = {}
function drawFace(kind, skin) {
  return canvasTex(128, 112, (g, w, h) => {
    g.fillStyle = skin; g.fillRect(0, 0, w, h)
    g.strokeStyle = g.fillStyle = '#2a1a12'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = 7
    const eye = (x, y, r = 8) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
    const line = (pts, lw = 7) => { g.lineWidth = lw; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke() }
    const L = 40, R = 88, Y = 50
    const blush = () => { g.fillStyle = 'rgba(230,110,90,.45)'; g.beginPath(); g.ellipse(24, 76, 12, 7, 0, 0, 7); g.ellipse(104, 76, 12, 7, 0, 0, 7); g.fill(); g.fillStyle = '#2a1a12' }
    if (kind === 'normal') { eye(L, Y); eye(R, Y); line([50, 82, 64, 88, 78, 82], 6) }
    else if (kind === 'focus') { line([L - 12, Y, L + 10, Y], 8); line([R - 10, Y, R + 12, Y], 8); line([L - 14, 30, L + 10, 36], 6); line([R - 10, 36, R + 14, 30], 6); line([52, 86, 76, 86], 6) }
    else if (kind === 'happy') { line([L - 12, Y + 4, L, Y - 8, L + 12, Y + 4]); line([R - 12, Y + 4, R, Y - 8, R + 12, Y + 4]); g.beginPath(); g.moveTo(46, 76); g.quadraticCurveTo(64, 102, 82, 76); g.closePath(); g.fillStyle = '#6a1e12'; g.fill(); blush() }
    else if (kind === 'panic') { g.fillStyle = '#fff'; g.beginPath(); g.arc(L, Y, 14, 0, 7); g.arc(R, Y, 14, 0, 7); g.fill(); g.fillStyle = '#2a1a12'; eye(L, Y, 5); eye(R, Y, 5); line([44, 88, 52, 82, 60, 88, 68, 82, 76, 88, 84, 82], 5); g.fillStyle = '#7cc4ee'; g.beginPath(); g.moveTo(112, 14); g.quadraticCurveTo(124, 34, 112, 40); g.quadraticCurveTo(100, 34, 112, 14); g.fill() }
    else if (kind === 'surprise') { g.fillStyle = '#fff'; g.beginPath(); g.arc(L, Y, 15, 0, 7); g.arc(R, Y, 15, 0, 7); g.fill(); g.fillStyle = '#2a1a12'; eye(L, Y, 6); eye(R, Y, 6); g.beginPath(); g.ellipse(64, 88, 9, 12, 0, 0, 7); g.fill() }
    else if (kind === 'pain') { line([L - 12, Y - 10, L + 10, Y, L - 12, Y + 10], 7); line([R + 12, Y - 10, R - 10, Y, R + 12, Y + 10], 7); g.beginPath(); g.moveTo(42, 80); g.lineTo(86, 80); g.lineTo(78, 100); g.lineTo(50, 100); g.closePath(); g.fillStyle = '#6a1e12'; g.fill(); g.fillStyle = '#fff'; g.fillRect(46, 80, 36, 6) }
    else if (kind === 'angry') { line([L - 14, 30, L + 12, 42], 8); line([R + 14, 30, R - 12, 42], 8); eye(L, Y + 6, 7); eye(R, Y + 6, 7); g.fillStyle = '#fff'; g.fillRect(46, 80, 36, 14); g.strokeStyle = '#2a1a12'; g.lineWidth = 3; g.strokeRect(46, 80, 36, 14); line([46, 87, 82, 87], 2); line([58, 80, 58, 94, 70, 80, 70, 94], 2); g.strokeStyle = '#d0281a'; line([104, 10, 112, 18, 104, 26], 4); line([120, 10, 112, 18, 120, 26], 4) }
    else if (kind === 'rage') { g.fillStyle = 'rgba(220,60,40,.35)'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1a12'; line([L - 16, 26, L + 14, 44], 10); line([R + 16, 26, R - 14, 44], 10); g.fillStyle = '#fff'; g.beginPath(); g.arc(L, Y + 6, 9, 0, 7); g.arc(R, Y + 6, 9, 0, 7); g.fill(); g.fillStyle = '#2a1a12'; eye(L, Y + 7, 3); eye(R, Y + 7, 3); g.beginPath(); g.moveTo(36, 74); g.lineTo(92, 74); g.lineTo(84, 108); g.lineTo(44, 108); g.closePath(); g.fillStyle = '#5a140c'; g.fill(); g.fillStyle = '#fff'; g.fillRect(40, 74, 48, 7); g.fillRect(46, 101, 36, 6) }
    else if (kind === 'glare') { line([L - 14, 34, L + 12, 42], 7); line([R + 14, 34, R - 12, 42], 7); g.fillRect(L - 12, Y + 2, 24, 7); g.fillRect(R - 12, Y + 2, 24, 7); line([50, 86, 78, 84], 6) }
  })
}
function addFace(model, skinCSS, yFrac = 0.42, hFrac = 0.62) {
  const headBone = model.getObjectByName('head'), headMesh = model.getObjectByName('head-mesh')
  model.updateMatrixWorld(true)
  const bb = new THREE.Box3().setFromObject(headMesh), sz = new THREE.Vector3(); bb.getSize(sz)
  const front = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.min.y + sz.y * yFrac, bb.max.z + 0.004)
  headBone.worldToLocal(front)
  const ws = new THREE.Vector3(); headBone.getWorldScale(ws)
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(sz.x * 0.86 / ws.x, sz.y * hFrac / ws.y), new THREE.MeshStandardMaterial({ roughness: 0.9 }))
  plane.position.copy(front); headBone.add(plane)
  const faces = {}; for (const k of ['normal', 'focus', 'happy', 'panic', 'surprise', 'pain', 'angry', 'glare', 'rage']) faces[k] = drawFace(k, skinCSS)
  let cur = ''
  return { plane, set(k) { if (k === cur) return; cur = k; plane.material.map = faces[k]; plane.material.needsUpdate = true }, get cur() { return cur } }
}

// ---------------- 人物（Kenney Mini Characters・CC0。骨を手で動かす） ----------------
const gl = new GLTFLoader()
let loaded = 0
const prog = () => { loaded++; loading(15 + loaded * 12) }
const loadGLB = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer() }).then(ab => new Promise((ok, ng) => gl.parse(ab, url.replace(/[^/]*$/, ''), g => { prog(); ok(g) }, ng)))
const CH_H = 1.32
function prep(g) {
  const o = g.scene; const bb = new THREE.Box3().setFromObject(o), sz = new THREE.Vector3(); bb.getSize(sz)
  o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false } })
  return { g, sc: CH_H / sz.y, clips: Object.fromEntries(g.animations.map(a => [a.name, a])) }
}
function bones(o) { const b = {}; for (const n of ['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right']) b[n] = o.getObjectByName(n); return b }
function sampleSkin(model) {
  // 頬のあたりに正面から光線を当て、当たった所の UV から肌の色を拾う
  try {
    const hm = model.getObjectByName('head-mesh'); model.updateMatrixWorld(true)
    const bb = new THREE.Box3().setFromObject(hm), sz = new THREE.Vector3(); bb.getSize(sz)
    const ray = new THREE.Raycaster(new THREE.Vector3(bb.min.x + sz.x * 0.72, bb.min.y + sz.y * 0.3, bb.max.z + 1), new THREE.Vector3(0, 0, -1))
    const hit = ray.intersectObject(hm, false)[0]
    const img = hm.material.map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0)
    const uv = hit.uv, p = g.getImageData(Math.floor(uv.x * (img.width - 1)), Math.floor((hm.material.map.flipY ? 1 - uv.y : uv.y) * (img.height - 1)), 1, 1).data
    return `rgb(${p[0]},${p[1]},${p[2]})`
  } catch (e) { return '#f0c8a0' }
}
let pounder, partner, B1, B2, face1, face2
const crowd = []           // 並ぶお客（使い回し）
let PEOPLE = []
let deer = null

// ---------------- カメラ ----------------
const camBase = new THREE.Vector3(), camLook = new THREE.Vector3(0.05, 0.95, -0.9)
let shakeT = 0, shakeA = 0, punch = 0, resK = 0, titleBox = null, viewOff = false
const TITLE_C = new THREE.Vector3(0.05, 0.85, 0)
function placeTitle() {
  // 題名の「字」の下端（行の箱でなく字）とボタンの列の上端を測る。広告が後から入っても測り直す
  const W = canvas.clientWidth, H = canvas.clientHeight
  const r = document.createRange(); r.selectNodeContents($('tS')); const rs = [...r.getClientRects()]
  const y0 = (rs.length ? Math.max(...rs.map(x => x.bottom)) : $('ttl').getBoundingClientRect().bottom) + 6
  const top = [$('bestT'), $('bStart')].map(e => e.getBoundingClientRect()).filter(b => b.height > 0).map(b => b.top)
  const y1 = Math.min(...top) - 6
  titleBox = { y0, y1, W, H }
}
const RES_CAM = new THREE.Vector3(0.15, 2.5, 6.4), RES_LOOK = new THREE.Vector3(0.2, -0.75, 0)
function resize() {
  const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight
  renderer.setSize(w, h, false); camera.aspect = w / h
  // 縦長は幅で、横長は高さで距離を決める（臼・二人・行列が必ず入る）
  const needW = 3.7, needH = 4.6, t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  const dist = Math.max(needW / 2 / (t * camera.aspect), needH / 2 / t)
  camBase.set(0.05, 1.0 + dist * 0.6, 0.15 + dist * 0.82)
  camLook.set(0.05, camera.aspect < 0.8 ? 1.25 : 0.95, -0.9)
  { const d = Math.max(1.6 / (t * camera.aspect), 1.7 / t); RES_CAM.set(0, 1.0 + d * 0.22, 0.1 + d); RES_LOOK.set(0, 0.75 - 0.55 * d * t, 0) }
  camera.updateProjectionMatrix()
}
let lastW = 0, lastH = 0
function placeCam(dt) {
  const w = canvas.clientWidth, h = canvas.clientHeight
  if (w !== lastW || h !== lastH) { lastW = w; lastH = h; resize(); if (state === 'title') placeTitle() }
  const ov = window.mochi && window.mochi.camOv; if (ov) { camera.position.set(...ov.p); camera.lookAt(...ov.l); return }
  if (state === 'title' && titleBox) {
    // タイトル: 題名の字の下端からボタンの上端までの空きに、臼と二人を収める
    const { y0, y1, W, H } = titleBox, h = Math.max(80, y1 - y0), t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    const d = Math.max(1.25 * H / (h * t), 1.75 / (t * camera.aspect * 0.95))
    const dir = tmpV.copy(camBase).sub(camLook).normalize()
    camera.position.copy(TITLE_C).addScaledVector(dir, d); camera.lookAt(TITLE_C)
    camera.setViewOffset(W, H, 0, H / 2 - (y0 + y1) / 2, W, H); viewOff = true
    return
  }
  if (viewOff) { camera.clearViewOffset(); viewOff = false }
  camera.position.copy(camBase)
  if (state === 'res' || state === 'end') { camera.position.lerpVectors(camBase, RES_CAM, ease(resK)) }
  // ブチギレの間だけ相方に少し寄る（振りかぶり→投げまで）。背を向けたら戻す
  let rz = 0
  if (state === 'rage' && PARTNER) { const t = RG.t; rz = t < RT.throw ? ease(clamp((t - 0.4) / 1.2, 0, 1)) : t < RT.turn ? 1 : 1 - ease(clamp((t - RT.turn) / 0.8, 0, 1)); rz *= 0.3; tmpV2.set(PARTNER.x, 1.0, PARTNER.z); camera.position.lerp(tmpV2, rz) }
  if (shakeT > 0) { shakeT -= dt; const a = shakeA * Math.max(0, shakeT) * 3; camera.position.x += (Math.random() - 0.5) * a; camera.position.y += (Math.random() - 0.5) * a }
  punch *= Math.pow(0.001, dt); camera.position.multiplyScalar(1 - punch * 0.012)
  if (state === 'res' || state === 'end') { resK = Math.min(1, resK + dt * 1.5); tmpV.lerpVectors(camLook, RES_LOOK, ease(resK)); camera.lookAt(tmpV) } else if (rz > 0) { tmpV.set(PARTNER.x, 0.95, PARTNER.z); tmpV.lerpVectors(camLook, tmpV, rz * 1.6); camera.lookAt(tmpV) } else { resK = 0; camera.lookAt(camLook) }
}
addEventListener('resize', () => { lastW = 0; if (state === 'title') requestAnimationFrame(placeTitle) })
new MutationObserver(() => { if (state === 'title') requestAnimationFrame(placeTitle) }).observe($('vTitle'), { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] })
if (window.visualViewport) visualViewport.addEventListener('resize', () => { lastW = 0; if (state === 'title') requestAnimationFrame(placeTitle) })
new MutationObserver(() => { if (state === 'title') requestAnimationFrame(placeTitle) }).observe($('vTitle'), { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] })

// ---------------- 粒（打ち粉・水しぶき・餅のかけら・星） ----------------
const parts = []
const partGeo = new THREE.SphereGeometry(1, 6, 4)
const partMats = { flour: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }), water: new THREE.MeshBasicMaterial({ color: 0x9fd4f2, transparent: true }), gold: new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true }) }
for (let i = 0; i < 70; i++) { const m = new THREE.Mesh(partGeo, partMats.flour); m.visible = false; scene.add(m); parts.push({ m, life: 0, v: new THREE.Vector3() }) }
function burst(p, n, kind, speed = 2, size = 0.03) {
  for (let i = 0; i < n; i++) {
    const q = parts.find(q => q.life <= 0); if (!q) return
    q.m.material = partMats[kind]; q.m.visible = true; q.m.position.copy(p); q.m.scale.setScalar(size * rnd(0.6, 1.4))
    const a = Math.random() * Math.PI * 2; q.v.set(Math.cos(a) * speed * rnd(0.3, 1), speed * rnd(0.5, 1.3), Math.sin(a) * speed * rnd(0.3, 1)); q.life = q.max = rnd(0.35, 0.7)
    q.g = kind === 'steam' ? -1.2 : 9
  }
}
// 頭から立つ湯気（本気で怒っている印）と怒りマーク
partMats.steam = new THREE.MeshBasicMaterial({ color: 0xf4f4f4, transparent: true, depthWrite: false })
const veinTex = canvasTex(96, 96, (g) => {
  g.strokeStyle = '#d0281a'; g.lineWidth = 11; g.lineCap = 'round'
  for (const [x, y, sx, sy] of [[30, 30, -1, -1], [66, 30, 1, -1], [30, 66, -1, 1], [66, 66, 1, 1]]) { g.beginPath(); g.moveTo(x + sx * 22, y); g.quadraticCurveTo(x, y, x, y + sy * 22); g.stroke() }
})
const vein = new THREE.Sprite(new THREE.SpriteMaterial({ map: veinTex, depthTest: false })); vein.visible = false; vein.renderOrder = 6; scene.add(vein)
const starTex = canvasTex(64, 64, (g) => { g.fillStyle = '#ffd84a'; g.strokeStyle = '#6a4a00'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 12 : 28, a = i / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r) } g.closePath(); g.fill(); g.stroke() })
const stars = []; for (let i = 0; i < 3; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, depthTest: false })); s.scale.setScalar(0.2); s.visible = false; s.renderOrder = 5; scene.add(s); stars.push(s) }
// 腫れた手（ギャグのたんこぶ。赤く丸くふくらむだけ）
const bump = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ color: 0xff7a6a, roughness: 0.5 })); bump.visible = false; scene.add(bump)
// できあがった丸餅（飛んでいく）
const flyMochi = []
for (let i = 0; i < 8; i++) { const m = mesh(new THREE.SphereGeometry(0.11, 16, 10), mochiMat, 0, -5, 0); m.scale.y = 0.7; m.visible = false; flyMochi.push({ m, t: -1 }) }
const trayMochi = []; for (let i = 0; i < 6; i++) { const m = mesh(new THREE.SphereGeometry(0.09, 14, 8), mochiMat, TRAY_POS.x + (i % 3 - 1) * 0.16, TRAY_POS.y, TRAY_POS.z + (i / 3 | 0) * 0.14 - 0.06); m.scale.y = 0.65; m.visible = false; trayMochi.push(m) }

// ---------------- ゲームの状態 ----------------
const GAME_T = 90
let DOWN = 0.1, HITSTOP = 0.03
let state = 'load', paused = false, stepN = 0
let T = GAME_T, el = 0
const G = {}
function resetGame() {
  Object.assign(G, { served: 0, ordered: 0, sales: 0, combo: 0, maxCombo: 0, slaps: 0, lost: 0, prog: 0, near: 0, stock: 0, made: 0, freeze: 0, nearBonus: 0, rushT: 0, deerT: 0, idleSince: 0, hits: 0 })
  T = GAME_T; el = 0
  P.ph = 'up'; P.t = 0; P.q = false; P.a = A_UP
  Object.assign(Q, { ph: 'idle', t: 0, T: 0, next: 0.45, idleT: 0, feint: false, dbl: false, wary: 0, lastOut: -9, react: null, x: 0, y: 0, spin: 0, mood: 0 })
  for (const c of crowd) hideCust(c)
  leaving.length = 0; if (deer) { deer.on = false; deer.o.visible = false }
  queue.length = 0; spawnT = 2.2
  events = planEvents()
  for (const n of [3, 2, 4, 1]) addCustomer(n, { instant: true })
  for (const f of flyMochi) { f.t = -1; f.m.visible = false }
  for (const m of trayMochi) m.visible = false
  bump.visible = false; for (const s of stars) s.visible = false
  G.home = false; Q.omen = false; RG.t = 0; G.heat = 0.6; G.beatN = 0; G.spd = 0; setTempo()
  bucket.visible = true; bucket.position.copy(BUCKET_HOME); bucket.rotation.set(0, 0, 0); bucketWater.visible = true
  vein.visible = false; hideSplash(); resetBand()
  if (partner) { partner.visible = true; pArm.arm.visible = pArm.hand.visible = true }
  hud(true)
}

// つき手
const P = { ph: 'up', t: 0, q: false, a: A_UP, rise: 0.24 }
function swing() {
  if (state !== 'play' && state !== 'title') return false
  if (state === "play" && G.freeze > 0) return false
  if (P.ph === 'up') { P.ph = 'down'; P.t = 0; P.from = P.a; return true }
  if (P.ph === 'rise' && P.t > P.rise * 0.45) { P.q = true; return true }
  return false
}

// 相方（返し手）
const Q = { ph: 'idle', t: 0 }
// 経過の割合（後半ほど急に上がる）。相方の速さ・お客の間隔はこれで決まる
// 一拍の長さ。出だしは1拍0.64秒とゆっくりめ、25秒かけて元の速さに追いつき、終わりは1秒に3.6回。相方の手の出し入れも、杵の上げ下げも、この拍に合わせて速くなる
const easeIn = e => 1 - clamp(e / 25, 0, 1)
const beatAt = e => lerp(0.5, 0.28, clamp(e / GAME_T, 0, 1)) + 0.14 * easeIn(e)
let BEAT = 0.5
function setTempo() {
  BEAT = state === 'play' || state === 'rage' ? beatAt(el) : 0.5
  DOWN = clamp(BEAT * 0.26, 0.065, 0.11); HITSTOP = clamp(BEAT * 0.07, 0.015, 0.035)
}
const tNow = () => Math.pow(clamp(el / GAME_T, 0, 1), 1.5)
const lvNow = () => clamp(tNow() * 0.85 + Math.min(G.combo || 0, 30) / 30 * 0.15, 0, 1)
function partnerDanger() {
  if (Q.ph === 'in') return true
  if (Q.ph === 'out' && Q.t < Q.T * 0.5) return true
  if (Q.ph === 'tel' && !Q.feint && Q.t > Q.T * 0.93) return true
  return false
}
function startTel() {
  const lv = lvNow(), distracted = G.deerT > 0
  Q.ph = 'tel'; Q.t = 0
  // 叩いた直後と、本気で怒っている間（4回目から）は慎重になる＝予備動作が長い
  Q.T = BEAT * lerp(0.4, 0.24, clamp(el / GAME_T, 0, 1)) * (Q.wary > 0 || Q.omen ? 1.35 : 1) * (distracted ? rnd(0.8, 1.5) : rnd(0.94, 1.06))
  // 4回目の後は「次やったら帰る」ので、0.3秒遅れて見る人でも避けられる長さ（0.45秒）を下回らない
  if (Q.omen) Q.T = Math.max(Q.T, 0.45)
  const pf = state === 'title' ? 0 : (el < 10 ? 0 : lerp(0.08, 0.3, clamp(el / GAME_T, 0, 1))) + (distracted ? 0.3 : 0)
  Q.feint = Math.random() < pf
  Q.dipped = false
}
function partnerAfterStrike() {
  if (Q.ph !== 'idle' || state === 'play') return
  const lv = lvNow()
  if (Math.random() < lerp(0.82, 0.7, lv) || state === 'title') Q.next = rnd(0.04, 0.2) * (G.deerT > 0 ? rnd(1, 3) : 1)
  else Q.next = -1
  Q.idleT = 0
}

// ---------------- お客と行列 ----------------
const queue = []
let spawnT = 4, events = []
const QPOS = i => new THREE.Vector3(0.1 - Math.min(i, 3) * 0.3 + (i > 3 ? Math.sin(i * 1.7) * 0.15 : 0), 0, STALL_Z - 0.55 - i * 0.72)
const ENTRY = new THREE.Vector3(-4.5, 0, -6.5), EXIT = new THREE.Vector3(4.5, 0, -4)
function badgeTex() { const c = document.createElement('canvas'); c.width = 96; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, t } }
function drawBadge(c) {
  const g = c.badge.c.getContext('2d'); g.clearRect(0, 0, 96, 96)
  const left = c.n - c.got, r = clamp(c.pat / c.patMax, 0, 1)
  g.lineWidth = 9; g.strokeStyle = 'rgba(42,28,20,.35)'; g.beginPath(); g.arc(48, 48, 38, 0, 7); g.stroke()
  g.strokeStyle = r > 0.5 ? '#3d9a4a' : r > 0.25 ? '#e0a020' : '#d22a1a'; g.beginPath(); g.arc(48, 48, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * r); g.stroke()
  g.fillStyle = c.vip ? '#f6c945' : '#fbf6ea'; g.beginPath(); g.arc(48, 48, 31, 0, 7); g.fill()
  g.fillStyle = '#2a1c14'; g.font = '900 38px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(left), 48, 51)
  c.badge.t.needsUpdate = true; c.bKey = left + ':' + Math.round(r * 24)
}
function makeCust(i) {
  const P0 = PEOPLE[i % PEOPLE.length]; const o = skClone(P0.g.scene); o.scale.setScalar(P0.sc); o.visible = false; scene.add(o)
  const mixer = new THREE.AnimationMixer(o), acts = {}
  for (const n of ['idle', 'walk', 'emote-yes', 'emote-no', 'jump']) if (P0.clips[n]) acts[n] = mixer.clipAction(P0.clips[n])
  const badge = badgeTex(); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: badge.t, depthTest: false })); sp.scale.setScalar(0.26); sp.renderOrder = 4; sp.position.y = 0.92 / P0.sc; o.add(sp)
  return { o, mixer, acts, cur: null, badge, sp, on: false, play(n) { if (this.cur === n || !this.acts[n]) return; if (this.cur) this.acts[this.cur].fadeOut(0.15); this.acts[n].reset().fadeIn(0.15).play(); this.cur = n } }
}
function hideCust(c) { c.on = false; c.o.visible = false }
function addCustomer(n, o = {}) {
  const c = crowd.find(c => !c.on) || null
  const pat = lerp(17, 10, clamp(el / GAME_T, 0, 1)) * (o.vip ? 0.55 : 1) * rnd(0.9, 1.1)
  const cu = { n, got: 0, pat, patMax: pat, vip: !!o.vip, c, st: 'in', pos: (o.instant ? QPOS(queue.length) : ENTRY.clone().add(new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)))), price: o.vip ? 900 : 300, t: 0 }
  if (c) { c.on = true; c.o.visible = true; c.o.position.copy(cu.pos); c.cu = cu; drawBadge(Object.assign(c, { n, got: 0, pat, patMax: pat, vip: cu.vip })); c.sp.visible = true; c.play('walk') }
  queue.push(cu); G.ordered += n
  return cu
}
function custBadge(cu) { const c = cu.c; if (!c) return; c.n = cu.n; c.got = cu.got; c.pat = cu.pat; c.patMax = cu.patMax; c.vip = cu.vip; const key = (cu.n - cu.got) + ':' + Math.round(cu.pat / cu.patMax * 24); if (key !== c.bKey) drawBadge(c) }
function leave(cu, happy) {
  cu.st = happy ? 'happy' : 'angry'; cu.t = 0
  const i = queue.indexOf(cu); if (i >= 0) queue.splice(i, 1)
  if (!happy) { G.lost++; Snd.play('ooh', { vol: 0.5, offset: 0.4 }); if (cu.c) { cu.c.play('emote-no') } }
  else if (cu.c) cu.c.play('jump')
  leaving.push(cu)
}
const leaving = []
function planEvents() {
  const pool = [['group', rnd(22, 29)], ['deer', rnd(33, 40)], ['vip', rnd(41, 49)], ['rush', rnd(54, 59)], ['bus', rnd(64, 70)], ['vip', rnd(73, 79)], ['rush', rnd(80, 83)]]
  if (Math.random() < 0.6) pool.push(['deer', rnd(68, 77)])
  return pool.sort((a, b) => a[1] - b[1]).map(([k, t]) => ({ k, t }))
}
function fireEvent(k) {
  const T_ = L().ev[k]
  if (k === 'group') { const n = 3; let s = 0; for (let i = 0; i < n; i++) { const m = rint(1, 2); s += m; addCustomer(m) } notify(k, T_[0], '+' + s + T_[1]) }
  else if (k === 'bus') { const n = rint(4, 5); let s = 0; for (let i = 0; i < n; i++) { const m = rint(1, 2); s += m; addCustomer(m) } notify(k, T_[0], '+' + s + T_[1]) }
  else if (k === 'vip') { const m = rint(3, 4); addCustomer(m, { vip: true }); notify(k, T_[0], '+' + m + T_[1]) }
  else if (k === 'rush') { G.rushT = 8; notify(k, T_[0], '') }
  else if (k === 'deer') { startDeer(); notify(k, T_[0], '') }
  Snd.play('order', { vol: 0.7 })
}
function notify(cls, a, b) {
  const box = $('evs'); while (box.children.length > 2) box.firstChild.remove()
  const d = document.createElement('div'); d.className = 'ev ' + cls; d.innerHTML = `<span></span><b></b>`; d.firstChild.textContent = a; d.lastChild.textContent = b
  box.appendChild(d); requestAnimationFrame(() => d.classList.add('on'))
  setTimeout(() => d.classList.add('off'), 2200); setTimeout(() => d.remove(), 2700)
}

// ---------------- 鹿（ふらっと来て相方の気を散らす） ----------------
function startDeer() {
  if (!deer) return
  deer.on = true; deer.t = 0; deer.o.visible = true; deer.o.position.set(3.2, 0, 1.4); G.deerT = 7
}

// ---------------- 判定 ----------------
function impact() {
  const head = kineHeadWorld(A_HIT, new THREE.Vector3())
  head.y = MOCHI_TOP
  if (state === 'title') { squash = 1; burst(head, 4, 'flour', 1.2); return }
  if (partnerDanger()) return slap(head)
  // 成功
  const now = el, sinceOut = now - Q.lastOut
  const close = sinceOut < BEAT * 0.32 || (Q.ph === 'tel' && !Q.feint && Q.T - Q.t < BEAT * 0.3)
  G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo); G.hits++
  let add = G.combo >= 20 ? 0.34 : G.combo >= 8 ? 0.3 : 0.25
  if (close) { add += 0.1; G.near++; G.nearBonus += 80 }
  // 急がないと餅が冷めて固くなる（熱いほどよく伸びる）
  add *= lerp(0.45, 1.1, G.heat); G.heat = Math.min(1, G.heat + 0.3)
  G.prog += add
  squash = 1; punch = close ? 1.6 : 1
  burst(head, close ? 14 : 7, close ? 'gold' : 'flour', close ? 2.4 : 1.6, close ? 0.035 : 0.028)
  Snd.play('wood', { vol: 0.9, rate: 1 + Math.min(G.combo, 30) * 0.004 }); Snd.play('slime', { vol: 0.55 })
  if (close) { Snd.play('don2', { vol: 0.8 }); face2.set('panic'); Q.faceT = 0.5 }
  if (G.combo > 0 && G.combo % 10 === 0) { Snd.play('don', { vol: 0.9 }); Snd.play('roar', { vol: 0.25, offset: 1.2 }) }
  comboPop()
  stretchT = 0.16
  if (G.prog >= 1) { G.prog -= 1; complete() }
  partnerAfterStrike()
}
function complete() {
  G.made++
  const price = 300 * (1 + Math.min(G.combo, 50) * 0.02)
  const f = flyMochi.find(f => f.t < 0); if (f) { f.t = 0; f.m.visible = true; f.price = price + G.nearBonus; f.from = new THREE.Vector3(USU.x, MOCHI_TOP + 0.05, USU.z) }
  else { G.stock++; G.sales += Math.round(price) }
  G.nearBonus = 0
  Snd.play('don', { vol: 0.7, rate: 1.1 })
}
function deliver(price) {
  // 先頭のお客に渡す。誰もいなければ盆に置いておく
  const cu = queue.find(c => c.st === 'wait' && c === queue[0])
  if (!cu) { G.stock++; G.stockPrice = price; return }
  give(cu, price)
}
function give(cu, price) {
  cu.got++; G.served++; G.sales += Math.round(price * (cu.vip ? 3 : 1))
  Snd.play('applause', { vol: 0.25 })
  if (cu.got >= cu.n) leave(cu, true)
}
// この回数目に手を叩くと、相方はブチギレて桶を投げつけて帰る。1つ手前で桶を振り上げて見せる（予兆）
const RAGE_AT = 5, RK = 0.6   // RK: 叩いた時の止まりを短く（流れを止めない）
function slap(head) {
  G.slaps++; G.combo = 0; G.prog = Math.max(0, G.prog - 0.4); comboPop()
  if (G.slaps >= RAGE_AT) return rage(head)
  const kind = G.slaps === 1 ? 'jump' : G.slaps === 2 ? 'hop' : G.slaps === 3 ? 'fly' : G.slaps === RAGE_AT - 1 ? 'warn' : ['jump', 'hop', 'fly', 'fly'][rint(0, 3)]
  const dur = RK * (kind === 'warn' ? 2.5 : kind === 'fly' ? 1.7 : kind === 'hop' ? 1.35 : 1.15)
  if (kind === 'warn') { Q.omen = true; Snd.play('clatter', { vol: 0.9, delay: 1.95 * RK }); Snd.play('slime', { vol: 0.7, delay: 1.97 * RK }); Snd.play('grunt', { vol: 1, delay: 0.75 * RK, rate: 0.82 }) }
  Q.ph = 'react'; Q.t = 0; Q.T = dur; Q.react = kind; Q.feint = false
  G.freeze = dur * 0.78
  P.ph = 'stuck'; P.t = 0
  squash = 0.5; shakeT = 0.4; shakeA = 0.14; punch = 2.5
  const f = $('flash'); f.style.transition = 'none'; f.style.opacity = '0.5'; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = '0' })
  Snd.play('bonk', { vol: 1 }); Snd.play('squeak', { vol: 0.9, delay: 0.05 }); Snd.play('grunt', { vol: 0.9, delay: 0.12, rate: 1.05 })
  Snd.play('ooh', { vol: 0.35, delay: 0.3, offset: 0.4 })
  Snd.duck(0.3, 1.2)
  burst(head, 10, 'flour', 2.5)
  face1.set('surprise'); face2.set('pain')
  bump.visible = true; bumpT = 0
}
// ブチギレ: 痛がる→立つ→桶をつかんで振り上げる→カメラ（つき手）へ投げる→画面に水→背を向けて歩いて帰る
const RG = { t: 0, thrown: false, hit: false, dropped: false, landed: false, stepT: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), sayI: 0 }
const RT = { stand: 0.55, reach: 0.85, lift: 1.25, wind: 1.7, throw: 2.05, fly: 0.42, turn: 3.15, walk: 3.45, end: 6.1 }
const HOME_EXIT = new THREE.Vector3(4.6, 0, -1.4)
function rage(head) {
  state = 'rage'; G.home = true; G.freeze = 1; $('tapHint').hidden = true; $('guide').classList.add('off')
  Object.assign(RG, { t: 0, thrown: false, hit: false, dropped: false, landed: false, stepT: 0, sayI: rint(0, 2) })
  Q.ph = 'rage'; Q.t = 0; Q.omen = true; Q.feint = false
  P.ph = 'stuck'; P.t = 0
  squash = 0.5; shakeT = 0.5; shakeA = 0.18; punch = 2.8
  const f = $('flash'); f.style.transition = 'none'; f.style.opacity = '0.6'; requestAnimationFrame(() => { f.style.transition = 'opacity .35s'; f.style.opacity = '0' })
  Snd.play('bonk', { vol: 1 }); Snd.play('squeak', { vol: 0.9, delay: 0.05 }); Snd.play('grunt', { vol: 1, delay: 0.12, rate: 0.95 })
  Snd.play('grunt', { vol: 1, delay: 0.62, rate: 0.72 }); Snd.play('ooh', { vol: 0.5, delay: 0.9, offset: 0.4 })
  Snd.loop('bgm', null); Snd.duck(0.5, 3)
  burst(head, 12, 'flour', 2.6)
  face1.set('surprise'); face2.set('pain')
  bump.visible = true; bumpT = 0
}
function stepRage(dt) {
  RG.t += dt; const t = RG.t
  if (t > RT.stand && t < RT.walk + 1.5 && (stepN % 8 === 0)) { headTop(tmpV); burst(tmpV, 2, 'steam', 0.6, 0.05) }
  if (!RG.thrown && t >= RT.throw) {
    RG.thrown = true; RG.from.copy(bucket.position)
    // 狙いはカメラの目の前（つき手＝見ている人の顔）
    camera.getWorldDirection(RG.to); RG.to.multiplyScalar(0.85).add(camera.position)
    Snd.play('swish', { vol: 1 }); Snd.play('grunt', { vol: 1, rate: 0.7 })
    face1.set('surprise')
  }
  if (RG.thrown && !RG.hit) {
    const u = clamp((t - RT.throw) / RT.fly, 0, 1)
    bucket.position.lerpVectors(RG.from, RG.to, u * u * 0.5 + u * 0.5); bucket.position.y += Math.sin(u * Math.PI) * 0.5
    bucket.rotation.set(-u * 2.4, u * 1.2, Math.sin(u * 9) * 0.2)
    if (stepN % 2 === 0) burst(bucket.position, 2, 'water', 1, 0.035)
    if (u >= 1) {
      RG.hit = true; bucket.visible = false; splashScreen()
      Snd.play('splash', { vol: 1 }); Snd.play('splash', { vol: 0.8, delay: 0.08 }); Snd.play('clatter', { vol: 1, delay: 0.35 })
      shakeT = 0.6; shakeA = 0.3; punch = 3
      face1.set('panic')
    }
  }
  // 落ちた桶は臼の手前に転がっている（結果の画面にも残る）
  if (RG.hit && !RG.landed && t > RT.throw + RT.fly + 0.35) { RG.landed = true; bucket.visible = true; bucketWater.visible = false; bucket.scale.setScalar(1.5); bucket.position.set(0.55, 0.22, 1.15); bucket.rotation.set(0, 0.6, Math.PI / 2) }
  if (!RG.dropped && t > RT.walk + 0.15) { RG.dropped = true; dropBand() }
  if (t > RT.walk && t < RT.end) { RG.stepT -= dt; if (RG.stepT <= 0) { RG.stepT = 0.3; Snd.play('step', { vol: 0.7 }) } }
  stepBand(dt)
  if (t >= RT.end) finish(true)
}
function headTop(out) { B2.head.getWorldPosition(out); out.y += 0.38; return out }
// はちまきを外して落とす（辞めた印）
let pBand = null
const bandFall = { on: false, v: 0 }
function dropBand() { if (!pBand) return; scene.attach(pBand.m); bandFall.on = true; bandFall.v = 0.6 }
function stepBand(dt) {
  if (!bandFall.on || !pBand) return
  const m = pBand.m; bandFall.v -= 9 * dt; m.position.y += bandFall.v * dt
  if (m.position.y < 0.03) { m.position.y = 0.03; bandFall.on = false; m.rotation.set(0, m.rotation.y, 0); m.scale.y *= 0.5 } else { m.rotation.x += dt * 4 }
}
function resetBand() { if (!pBand) return; bandFall.on = false; pBand.head.add(pBand.m); pBand.m.position.copy(pBand.p); pBand.m.quaternion.identity(); pBand.m.scale.copy(pBand.s) }
// 画面にかかった水（ぶつかった所から広がり、ゆっくり垂れて消える）
function splashScreen() {
  const c = $('splash'), W = c.width = Math.round(innerWidth / 2), H = c.height = Math.round(innerHeight / 2), g = c.getContext('2d')
  g.clearRect(0, 0, W, H)
  const cx = W * rnd(0.4, 0.6), cy = H * rnd(0.35, 0.5), S = Math.min(W, H)
  const blob = (x, y, r, a) => {
    g.save(); g.translate(x, y); g.beginPath()
    for (let i = 0; i <= 16; i++) { const ang = i / 16 * Math.PI * 2, rr = r * (0.75 + Math.random() * 0.4); g[i ? 'lineTo' : 'moveTo'](Math.cos(ang) * rr, Math.sin(ang) * rr) }
    g.closePath(); const gr = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1)
    gr.addColorStop(0, `rgba(235,248,255,${a})`); gr.addColorStop(0.7, `rgba(150,205,235,${a * 0.75})`); gr.addColorStop(1, `rgba(70,130,175,${a})`)
    g.fillStyle = gr; g.fill(); g.lineWidth = Math.max(1, r * 0.06); g.strokeStyle = `rgba(40,90,130,${a * 0.7})`; g.stroke()
    g.beginPath(); g.arc(-r * 0.3, -r * 0.35, r * 0.28, Math.PI * 1.05, Math.PI * 1.6); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = Math.max(1.5, r * 0.09); g.stroke()
    g.restore()
  }
  // 垂れる筋
  for (let i = 0; i < 14; i++) {
    const x = cx + rnd(-0.45, 0.45) * S, y0 = cy + rnd(-0.1, 0.15) * S, len = rnd(0.15, 0.55) * H, w = rnd(3, 9)
    const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, 'rgba(130,190,225,.55)'); gr.addColorStop(1, 'rgba(130,190,225,0)')
    g.fillStyle = gr; g.beginPath(); g.roundRect ? g.roundRect(x - w / 2, y0, w, len, w / 2) : g.rect(x - w / 2, y0, w, len); g.fill()
    blob(x, y0 + len * 0.85, w * 0.9, 0.45)
  }
  blob(cx, cy, S * 0.26, 0.55)
  for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, d = S * rnd(0.22, 0.6); blob(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, S * rnd(0.025, 0.09), 0.5) }
  c.hidden = false; c.style.transition = 'none'; c.style.opacity = '1'; c.style.transform = 'none'
  const f = $('flash'); f.style.background = '#bfe3f7'; f.style.transition = 'none'; f.style.opacity = '0.75'
  requestAnimationFrame(() => requestAnimationFrame(() => {
    f.style.transition = 'opacity .6s'; f.style.opacity = '0'
    c.style.transition = 'transform 3.4s cubic-bezier(.5,0,.9,.6) .5s, opacity 2.6s ease-in 1.3s'; c.style.transform = 'translateY(18%)'; c.style.opacity = '0'
  }))
  setTimeout(() => { f.style.background = '' }, 700)
}
function hideSplash() { const c = $('splash'); if (c) { c.hidden = true; c.style.transition = 'none'; c.style.opacity = '0' } }
let squash = 0, stretchT = 0, bumpT = 0, foldA = 0

// ---------------- 毎コマ ----------------
const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3()
function simStep(dt) {
  stepN++
  const playing = state === 'play'
  setTempo()
  if (playing) {
    G.heat = Math.max(0, G.heat - dt * 0.5)
    const spT = G.idleSince < 0.7 ? clamp((G.combo - 3) / 14, 0, 1) : 0; G.spd += (spT - G.spd) * Math.min(1, dt * (spT > G.spd ? 4 : 2.5))
    if (G.freeze > 0) G.freeze -= dt
    else { T -= dt; el += dt }
    if (T <= 0) { T = 0; if (P.ph !== 'down' && P.ph !== 'hit' && state === 'play') return finish() }
    if (G.rushT > 0) G.rushT -= dt
    if (G.deerT > 0) G.deerT -= dt
    // 新しいお客
    spawnT -= dt * (G.rushT > 0 ? 2.2 : 1)
    if (spawnT <= 0) {
      const n = el < 15 ? rint(1, 2) : rint(1, 3)
      addCustomer(n); if (el > 6) notify('new', L().ev.new[0], '+' + n + L().ev.new[1]); Snd.play('order', { vol: 0.35, rate: 1.2 })
      spawnT = (lerp(3.4, 1.5, clamp(el / GAME_T, 0, 1)) + 0.8 * easeIn(el)) * rnd(0.8, 1.2)
    }
    while (events.length && el >= events[0].t) fireEvent(events.shift().k)
    // 待つお客
    for (let i = 0; i < queue.length; i++) {
      const cu = queue[i]
      if (cu.st === 'wait' || cu.st === 'in') { cu.pat -= dt * (i === 0 ? 0.6 : 1); if (cu.pat <= 0) { leave(cu, false); i-- ; continue } }
    }
    if (G.stock > 0 && queue[0] && queue[0].st === 'wait') { G.stock--; give(queue[0], G.stockPrice || 300) }
    // 長く振らないとコンボが冷める
    G.idleSince += dt; if (G.idleSince > 1.15 && G.combo > 0) { G.combo = 0; comboPop() }
  }
  if (state === 'rage') stepRage(dt)
  stepPounder(dt)
  stepPartner(dt)
  stepCrowd(dt)
  stepFx(dt)
  if (state === 'title') titleBot(dt)
  if (playing && window.mochi.bot) window.mochi.bot(dt)
}
function stepPounder(dt) {
  P.t += dt
  const rise = P.rise = clamp(BEAT * 0.36, 0.1, 0.19)
  if (P.ph === 'up') { P.a = A_UP + Math.sin(stepN * 0.06) * 0.03 }
  else if (P.ph === 'down') {
    const u = clamp(P.t / DOWN, 0, 1); P.a = lerp(P.from, A_HIT, u * u)
    if (u >= 1) { P.ph = 'hit'; P.t = 0; P.a = A_HIT; if (state === 'play') G.idleSince = 0; impact() }
  }
  else if (P.ph === 'hit') { P.a = A_HIT; if (P.t >= HITSTOP) { P.ph = 'rise'; P.t = 0; if (state === 'play') Snd.play('stretch', { vol: 0.35 }) } }
  else if (P.ph === 'rise') {
    const u = clamp(P.t / rise, 0, 1); P.a = lerp(A_HIT, A_UP, 1 - (1 - u) * (1 - u))
    if (u >= 1) { P.ph = 'up'; P.t = 0; if (P.q) { P.q = false; swing() } }
  }
  else if (P.ph === 'stuck') { P.a = A_HIT + Math.min(P.t * 4, 0.5); if (G.freeze <= 0.05) { P.ph = 'rise'; P.t = 0 } }
  // 残像（振り下ろしの間だけ）
  for (let i = 0; i < ghosts.length; i++) {
    const gh = ghosts[i]
    if (P.ph === 'down' || (P.ph === 'hit' && P.t < 0.04)) { const back = (i + 1) * 0.085; gh.g.rotation.z = Math.min(A_UP, P.a + back * (P.ph === 'down' ? 1 + P.t / DOWN : 1)); gh.m.opacity = 0.36 - i * 0.045; gh.g.visible = true }
    else { gh.m.opacity *= 0.7; if (gh.m.opacity < 0.02) gh.g.visible = false }
  }
  kine.rotation.z = P.a
}
function stepPartner(dt) {
  Q.t += dt
  if (Q.wary > 0) Q.wary -= dt
  if (Q.faceT > 0) Q.faceT -= dt
  const lv = lvNow()
  if (Q.ph === 'idle') {
    Q.idleT += dt
    if (Q.next >= 0) { Q.next -= dt; if (Q.next < 0) startTel() }
    else if (Q.idleT > BEAT * 2.2 * (state === 'title' ? 0.6 : 1)) startTel()
  } else if (Q.ph === 'tel') {
    if (!Q.dipped && Q.t > Q.T * 0.4) { Q.dipped = true; tmpV.set(bucket.position.x, 0.24, bucket.position.z); burst(tmpV, 5, 'water', 1.2, 0.022); if (state === 'play') Snd.play('dip', { vol: 0.35 }) }
    if (Q.t >= Q.T) {
      if (Q.feint) { Q.ph = 'feint'; Q.t = 0; Q.T = BEAT * 0.4 }
      else { Q.ph = 'in'; Q.t = 0; Q.T = BEAT * rnd(0.38, 0.46); Q.dbl = false; if (state === 'play') { Snd.play('dip', { vol: 0.3, rate: 1.4 }); if ((G.beatN = (G.beatN || 0) + 1) % 2 === 0) Snd.play('grunt', { vol: 0.3, rate: rnd(1.5, 1.8) }) } }
    }
  } else if (Q.ph === 'in') {
    if (Q.t >= Q.T) {
      if (!Q.dbl && el > 25 && Math.random() < lerp(0.1, 0.22, lv) && state === 'play') { Q.dbl = true; Q.t = 0; Q.T *= 0.8 }
      else { Q.ph = 'out'; Q.t = 0; Q.T = BEAT * 0.15 }
    }
  } else if (Q.ph === 'out') {
    if (Q.t >= Q.T * 0.5 && Q.lastOut < el - BEAT * 0.4) Q.lastOut = el
    if (Q.t >= Q.T) { Q.ph = 'idle'; Q.t = 0; Q.idleT = 0; Q.next = state === 'title' ? rnd(0.04, 0.2) : BEAT * 0.12 * rnd(0.6, 1.4) * (G.deerT > 0 ? rnd(1, 2.5) : 1) }
  } else if (Q.ph === 'feint') {
    if (Q.t >= Q.T) { Q.ph = 'idle'; Q.t = 0; Q.idleT = 0; Q.next = BEAT * rnd(0.15, 0.4) }
  } else if (Q.ph === 'react') {
    if (Q.t >= Q.T) { Q.ph = 'idle'; Q.t = 0; Q.idleT = 0; Q.next = Q.react === 'warn' ? 0.5 : 0.3; Q.wary = 2.5; Q.mood = Q.omen ? 99 : 2 }
  }
  if (Q.mood > 0) Q.mood -= dt
  // 本気で怒っている間（4回目から）: 湯気が立ち続ける
  if (Q.omen && state === 'play' && stepN % 24 === 0 && B2) { headTop(tmpV); burst(tmpV, 2, 'steam', 0.5, 0.045) }
}

// ---------------- 姿勢（骨を手で動かす） ----------------
const P_RIM = new THREE.Vector3(), OVER = new THREE.Vector3(), FLAIL = new THREE.Vector3()
const CAM_YAW = () => Math.atan2(camBase.x - PARTNER.x, camBase.z - PARTNER.z)
// 怒った相方。warn: 4回目（半分立って桶を振り上げ、こちらをにらんで置く） / rage: 5回目（立って振り上げ、投げつけ、背を向けて帰る）
function poseAngry(b, la, ra) {
  const warn = Q.ph === 'react', t = warn ? Q.t / RK : RG.t
  const camYaw = CAM_YAW(), exitYaw = Math.atan2(HOME_EXIT.x - PARTNER.x, HOME_EXIT.z - PARTNER.z)
  let y = 0, legs = -1.45, legSw = 0, lean = 0.2, ry = PARTNER_RY, px = 0, pz = 0, headY = 0, headX = 0, fc = 'pain'
  let raX = -2.4 - Math.sin(t * 30) * 0.4, hold = 0, lift = 0, mode = 'flail', k = 0, wob = 0
  const STAND = -0.2
  if (warn) {
    if (t < 0.5) { y = Math.sin(t / 0.5 * Math.PI) * 0.25 }
    else if (t < 0.8) { k = ease((t - 0.5) / 0.3); mode = 'reach'; y = 0.08 * k; lean = lerp(0.2, 0.45, k); fc = 'rage' }
    else if (t < 1.35) { k = ease((t - 0.8) / 0.55); mode = 'lift'; hold = 1; lift = k; y = lerp(0.08, 0.18, k); legs = lerp(-1.45, -0.6, k); ry = lerp(PARTNER_RY, camYaw, k); lean = lerp(0.45, -0.12, k); raX = -2.8; fc = 'rage' }
    else if (t < 1.85) { mode = 'over'; hold = 1; lift = 1; y = 0.18; legs = -0.6; ry = camYaw; lean = -0.15; raX = -2.8; fc = 'rage'; wob = 0.035 }
    else if (t < 2.05) { k = ease((t - 1.85) / 0.2); mode = 'slam'; hold = k < 1 ? 1 : 0; lift = 1 - k; y = lerp(0.18, 0, k); legs = lerp(-0.6, -1.45, k); ry = lerp(camYaw, PARTNER_RY, k); lean = lerp(-0.15, 0.4, k); raX = lerp(-2.8, -0.45, k); fc = 'rage' }
    else { k = ease(clamp((t - 2.05) / 0.3, 0, 1)); mode = 'rim'; lean = lerp(0.4, 0.15, k); raX = -0.45; fc = 'glare'; headY = (camYaw - PARTNER_RY) * 1.2 * k; headX = -0.25 * k }
  } else {
    if (t < RT.stand) { y = Math.sin(t / RT.stand * Math.PI) * 0.5 }
    else if (t < RT.reach) { k = ease((t - RT.stand) / (RT.reach - RT.stand)); mode = 'flail'; y = lerp(0, STAND, k); legs = lerp(-1.45, 0, k); ry = lerp(PARTNER_RY, camYaw, k); fc = 'rage' }
    else if (t < RT.lift) { k = ease((t - RT.reach) / (RT.lift - RT.reach)); mode = 'reach'; y = STAND; legs = 0; ry = camYaw; lean = lerp(0.2, 0.55, k); fc = 'rage' }
    else if (t < RT.wind) { k = ease((t - RT.lift) / (RT.wind - RT.lift)); mode = 'lift'; hold = 1; lift = k; y = STAND; legs = 0; ry = camYaw; lean = lerp(0.55, -0.1, k); raX = -2.9; fc = 'rage' }
    else if (t < RT.throw) { k = ease((t - RT.wind) / (RT.throw - RT.wind)); mode = 'wind'; hold = 1; lift = 1; y = STAND; legs = 0; ry = camYaw; lean = lerp(-0.1, -0.35, k); raX = -3.0; fc = 'rage'; wob = 0.03 }
    else if (t < RT.throw + 0.3) { k = ease((t - RT.throw) / 0.3); mode = 'throw'; y = STAND; legs = 0; ry = camYaw; lean = lerp(-0.35, 0.5, k); raX = lerp(-3.0, -1.6, k); fc = 'rage' }
    else if (t < RT.turn) { k = ease(clamp((t - RT.throw - 0.3) / 0.4, 0, 1)); mode = 'down'; y = STAND + Math.abs(Math.sin(t * 7)) * 0.02; legs = 0; ry = camYaw; lean = lerp(0.5, 0.05, k) + Math.sin(t * 7) * 0.04; raX = -0.2; fc = t < RT.turn - 0.45 ? 'angry' : 'glare'; headY = t > RT.turn - 0.45 ? -0.5 : 0 }
    else if (t < RT.walk) { k = ease((t - RT.turn) / (RT.walk - RT.turn)); mode = 'down'; y = STAND; legs = 0; ry = lerp(camYaw, exitYaw, k); lean = 0.05; raX = -0.2; fc = 'angry' }
    else {
      mode = 'walk'; const wt = t - RT.walk, d = Math.min(wt * 1.75, PARTNER.distanceTo(HOME_EXIT))
      tmpV2.copy(HOME_EXIT).sub(PARTNER).normalize(); px = tmpV2.x * d; pz = tmpV2.z * d
      y = STAND + Math.abs(Math.sin(wt * 10)) * 0.05; legs = 0; legSw = Math.sin(wt * 10) * 0.7; ry = exitYaw; lean = 0.12; raX = Math.sin(wt * 10) * 0.6; fc = 'angry'
      if (d >= PARTNER.distanceTo(HOME_EXIT) - 0.01) partner.visible = pArm.arm.visible = pArm.hand.visible = false
    }
  }
  partner.position.set(PARTNER.x + px, PARTNER_Y + y, PARTNER.z + pz)
  partner.rotation.set(0, ry, 0)
  b.torso.rotation.x = lean; b.head.rotation.set(headX - lean * 0.6, headY, 0)
  b['leg-left'].rotation.x = legs + legSw; b['leg-right'].rotation.x = legs - legSw
  ra.rotation.set(raX, 0, 0.2)
  face2.set(fc)
  partner.updateMatrixWorld(true)
  la.getWorldPosition(SH)
  headTop(OVER); OVER.y += 0.3
  P_RIM.set(BUCKET_HOME.x, 0.27, BUCKET_HOME.z - 0.13)
  FLAIL.copy(SH); FLAIL.y += 0.45 + Math.sin(t * 30) * 0.08; FLAIL.x += 0.1
  const w = HAND
  // カメラから相方へ向かう向き（振りかぶりは後ろへ、投げは前へ）
  const away = tmpV2.set(PARTNER.x - camBase.x, 0, PARTNER.z - camBase.z).normalize()
  if (mode === 'flail') w.copy(FLAIL)
  else if (mode === 'reach') w.lerpVectors(FLAIL, P_RIM, k)
  else if (mode === 'lift') w.lerpVectors(P_RIM, OVER, k)
  else if (mode === 'over') w.copy(OVER)
  else if (mode === 'slam') w.lerpVectors(OVER, P_RIM, k * k)
  else if (mode === 'rim') w.copy(P_RIM)
  else if (mode === 'wind') { w.copy(OVER).addScaledVector(away, 0.3 * k); w.y += 0.08 * k }
  else if (mode === 'throw') { w.copy(SH).addScaledVector(away, -0.55); w.y += 0.15 }
  else if (mode === 'down') { w.copy(SH); w.y -= 0.42 }
  else if (mode === 'walk') { w.copy(SH).addScaledVector(tmpV.set(Math.sin(ry), 0, Math.cos(ry)), -Math.sin((t - RT.walk) * 10) * 0.22); w.y -= 0.4 }
  if (wob) { w.x += Math.sin(stepN * 2.1) * wob; w.y += Math.sin(stepN * 1.7) * wob }
  setArm(pArm, SH, w, 0.12)
  // 手に持った桶（持ち上げるほど、ふちを持つ→底を支えるに変わる）
  bucket.scale.setScalar(hold ? lerp(1, 1.9, Math.min(1, lift * 2 + (mode === 'reach' ? 0 : 0.5))) : 1)
  if (hold) { bucket.position.copy(w); bucket.position.y += lerp(-0.23, 0.03, lift) * bucket.scale.y; bucket.rotation.set(mode === 'wind' ? -0.35 * k : 0, 0, Math.sin(stepN * 0.9) * 0.05 * lift) }
  else if (warn && t >= 1.85) { bucket.position.copy(BUCKET_HOME); bucket.rotation.set(0, 0, 0) }
}
const Y_AXIS = new THREE.Vector3(0, 1, 0)
// 腕を前へ上げる回転の向き（Kenney の骨は x の正で前）
const ARM_S = -1
function poseChars(dt) {
  if (!pounder) return
  // つき手: 腕は杵の柄にそろえる。振り下ろしで体を前へ
  const a = P.a
  B1['arm-left'].rotation.set(ARM_S * (Math.PI / 2 + a) * 0.95, 0, -0.25)
  B1['arm-right'].rotation.set(ARM_S * (Math.PI / 2 + a) * 0.95, 0, 0.25)
  B1.torso.rotation.x = clamp((A_UP - a) / (A_UP - A_HIT), 0, 1) * 0.35 - 0.08
  B1.head.rotation.set(-0.1, -0.75, 0)
  pounder.position.y = (P.ph === 'up' ? Math.sin(stepN * 0.12) * 0.008 : 0)
  if (state === 'play' || state === 'title') {
    const want = P.ph === 'stuck' ? 'surprise' : G.combo >= 12 ? 'happy' : 'focus'
    if (!(P.ph === 'stuck')) face1.set(state === 'title' ? 'focus' : want); else face1.set('panic')
  }
  // 相方: 腰かけて、桶→臼の上→臼の中
  const b = B2, la = b['arm-left'], ra = b['arm-right']
  let lean = 0.1, armX = -0.5, armZ = 0, headY = 0.7, headX = 0, y = 0, rx = 0, rz = 0, px = 0, pz = 0, spin = 0
  const u = Q.T ? clamp(Q.t / Q.T, 0, 1) : 0
  let fc = Q.mood > 0 ? 'glare' : 'normal'
  if (Q.ph === 'idle') { armX = -0.35 + Math.sin(stepN * 0.05) * 0.05; lean = 0.08; fc = Q.mood > 0 ? 'glare' : (G.deerT > 0 ? 'happy' : 'normal') }
  else if (Q.ph === 'tel') {
    if (u < 0.4) { const k = ease(u / 0.4); armX = lerp(-0.35, 0.35, k); armZ = lerp(0, -0.5, k); lean = lerp(0.08, 0.2, k) }
    else { const k = ease((u - 0.4) / 0.6); armX = lerp(0.35, -1.95, k); armZ = lerp(-0.5, -0.15, k); lean = lerp(0.2, 0.22, k) }
    fc = 'focus'
  }
  else if (Q.ph === 'in') { const w = Math.sin(Q.t / Q.T * Math.PI * (Q.dbl ? 1 : 1)); armX = -1.55 + w * 0.25; armZ = -0.15 + Math.sin(Q.t * 18) * 0.12; lean = 0.25; headY = 0.95; fc = 'focus'; foldA = w }
  else if (Q.ph === 'out') { const k = ease(u); armX = lerp(-1.6, -0.35, k); lean = lerp(0.25, 0.1, k); fc = 'normal' }
  else if (Q.ph === 'feint') { const k = Math.sin(u * Math.PI); armX = lerp(-1.95, -0.6, ease(u)); lean = lerp(0.22, 0.1, ease(u)); headX = k * 0.25; fc = 'focus' }
  else if (Q.ph === 'react') {
    const k = Q.react, t = Q.t / RK
    fc = t < 0.55 ? 'pain' : 'angry'
    armX = -2.6 + Math.sin(t * 30) * 0.4; armZ = -0.3
    if (k === 'jump') { const h = Math.max(0, Math.sin(Math.min(t / 0.7, 1) * Math.PI)); y = h * 0.75; spin = Math.min(t / 0.7, 1) * Math.PI * 2 }
    else if (k === 'hop') { y = Math.abs(Math.sin(t * 9)) * 0.22 * (t < 1.1 ? 1 : 0); px = Math.sin(t * 4.5) * 0.25; pz = Math.cos(t * 4.5) * 0.18 - 0.18; spin = t * 5 }
    else if (k === 'fly') {
      const ft = Math.min(t / 0.75, 1); px = ft * 1.6; y = Math.sin(ft * Math.PI) * 0.9; rz = ft * Math.PI * 2.2
      if (t > 0.75) { const bt = Math.min((t - 0.75) / 0.9, 1); px = lerp(1.6, 0, ease(bt)); y = Math.abs(Math.sin(bt * 9)) * 0.08 * (1 - bt); rz = 0 }
    }
    lean = 0.2; headY = 0.2
  }
  if (G.deerT > 0 && deer && deer.on && Q.ph !== 'react') headY = -0.4
  if (Q.faceT > 0 && Q.ph !== 'react') fc = 'panic'
  la.rotation.set(-ARM_S * armX, 0, armZ); la.scale.setScalar(0.01); ra.rotation.set(-ARM_S * (Q.ph === 'react' ? -2.4 - Math.sin(Q.t / RK * 30) * 0.4 : -0.45), 0, 0.2)
  b.torso.rotation.x = lean; b.head.rotation.set(headX - lean * 0.6, headY, 0)
  b['leg-left'].rotation.x = -1.45; b['leg-right'].rotation.x = -1.45
  partner.position.set(PARTNER.x + px, PARTNER_Y + y, PARTNER.z + pz)
  partner.rotation.set(0, PARTNER_RY + spin, -rz)
  face2.set(fc)
  // 相方の手（桶→臼の上→臼の中→戻す）
  {
    let tgt = P_REST
    const w = HAND
    if (Q.ph === 'idle' && Q.omen) { w.copy(P_RIM); w.y += Math.abs(Math.sin(stepN * 0.7)) * 0.025 }
    else if (Q.ph === 'idle') w.copy(P_REST).y += Math.sin(stepN * 0.05) * 0.02
    else if (Q.ph === 'tel') {
      if (u < 0.4) w.lerpVectors(P_REST, P_BUCKET, ease(u / 0.4))
      else if (u < 0.5) w.copy(P_BUCKET).y += (u - 0.4) * 2
      else w.lerpVectors(tmpV.copy(P_BUCKET).setY(P_BUCKET.y + 0.2), P_HOVER, ease((u - 0.5) / 0.5))
    }
    else if (Q.ph === 'in') { const k = Q.t / Q.T; w.copy(P_IN); w.x += Math.sin(k * Math.PI * 2) * 0.1; w.z += Math.cos(k * Math.PI * 2) * 0.06 - 0.03; w.y += Math.sin(k * Math.PI) * 0.03 }
    else if (Q.ph === 'out') w.lerpVectors(P_IN, P_REST, ease(u))
    else if (Q.ph === 'feint') { const k = Math.sin(u * Math.PI); w.lerpVectors(P_HOVER, P_REST, ease(u)); w.y += k * 0.15 }
    else if (Q.ph === 'react') { la.getWorldPosition(SH); w.copy(SH); w.y += 0.45 + Math.sin(Q.t / RK * 30) * 0.08; w.x += 0.1 }
    if (Q.ph !== 'tel' || u >= 0.4) {} 
    la.getWorldPosition(SH)
    setArm(pArm, SH, w, 0.12)
  }
  // つき手の腕は杵の柄をにぎる
  {
    kine.updateWorldMatrix(true, false)
    B1['arm-left'].scale.setScalar(0.01); B1['arm-right'].scale.setScalar(0.01)
    B1['arm-right'].getWorldPosition(SH); setArm(kArmR, SH, kine.localToWorld(tmpV.copy(GRIP[1])), 0.11)
    B1['arm-left'].getWorldPosition(SH); setArm(kArmL, SH, kine.localToWorld(tmpV.copy(GRIP[0])), 0.11)
  }
  // 4回目の予兆（桶を振り上げて置く）とブチギレ（投げて帰る）は上の姿勢を上書きする
  const angry = Q.ph === 'rage' || (Q.ph === 'react' && Q.react === 'warn')
  if (angry) poseAngry(b, la, ra)
  else if (state === 'play') {
    // 本気で怒っている間: 待つ間は桶のふちをつかんでカタカタ揺らし、こちらをにらむ
    const grip = Q.omen && Q.ph === 'idle'
    bucket.rotation.set(0, 0, grip ? Math.sin(stepN * 0.7) * 0.06 : 0)
    if (grip) { b.head.rotation.set(-0.4, (CAM_YAW() - PARTNER_RY) * 1.2, 0); face2.set('glare') }
  }
  vein.visible = !!Q.omen && (state === 'play' || state === 'rage') && partner.visible
  if (vein.visible) { headTop(vein.position); vein.position.x += 0.3; vein.position.y -= 0.22; const s = 0.26 * (1 + Math.max(0, Math.sin(stepN * 0.22)) * 0.25); vein.scale.setScalar(s) }
  if (window.mochi.poseHook) window.mochi.poseHook(B1, B2)
  // 痛い手のたんこぶと星
  if (bump.visible) {
    bumpT += dt
    tmpV.copy(pArm.hand.position)
    const s = bumpT < 0.15 ? bumpT / 0.15 * 0.11 : 0.11 * (1 + Math.sin(bumpT * 14) * 0.08)
    bump.position.copy(tmpV); bump.scale.setScalar(Math.max(0.001, bumpT > 2.2 ? s * (1 - (bumpT - 2.2) / 0.5) : s))
    for (let i = 0; i < stars.length; i++) { const ang = bumpT * 6 + i * 2.1; stars[i].visible = bumpT < 1.6; stars[i].position.set(tmpV.x + Math.cos(ang) * 0.24, tmpV.y + 0.2 + Math.sin(ang * 2) * 0.04, tmpV.z + Math.sin(ang) * 0.24) }
    if (bumpT > 2.7) { bump.visible = false; for (const s of stars) s.visible = false }
  }
}
let PARTNER, PARTNER_Y, PARTNER_RY
// のびる腕: 肩から手まで箱を伸ばす（Kenney の腕は短すぎて臼に届かないので、ギャグ寄りに描き足す）
const sleeveMat = std(0x2b3f6e), sleeveMat2 = std(0xf1ece2)
let skinMat1, skinMat2
const limbs = []
function makeArm(sleeve, skin) {
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sleeve); arm.castShadow = true; scene.add(arm)
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), skin); hand.castShadow = true; scene.add(hand)
  return { arm, hand }
}
function setArm(A, from, to, w = 0.11) {
  const d = tmpV2.copy(to).sub(from), len = Math.max(0.01, d.length())
  A.arm.position.copy(from).addScaledVector(d, 0.5); A.arm.scale.set(w, len, w)
  A.arm.quaternion.setFromUnitVectors(Y_AXIS, d.normalize())
  A.hand.position.copy(to); A.hand.quaternion.copy(A.arm.quaternion)
}
const HAND = new THREE.Vector3(), SH = new THREE.Vector3(), HAND_PREV = new THREE.Vector3()
const P_REST = new THREE.Vector3(), P_BUCKET = new THREE.Vector3(), P_HOVER = new THREE.Vector3(), P_IN = new THREE.Vector3()
let pArm, kArmL, kArmR
const GRIP = [new THREE.Vector3(-0.05, 0, 0), new THREE.Vector3(0.2, 0, 0)]

function stepFx(dt) {
  // 餅: つかれると平たくつぶれ、返されると折れる
  squash = Math.max(0, squash - dt * 7)
  const s = squash, f = Q.ph === 'in' ? foldA : 0
  mochi.scale.set(1 + s * 0.28, 0.42 * (1 - s * 0.45) + f * 0.06, 1 + s * 0.28)
  mochi.rotation.y += (Q.ph === 'in' ? dt * 2.5 : 0)
  mochi.position.x = f * 0.03
  // 完成度: つくほど米粒の黄みが抜けて白くつややかになり、少しふくらむ
  { const k = clamp(G.prog || 0, 0, 1); mochiMat.color.setRGB(lerp(0.93, 1, k), lerp(0.87, 0.99, k), lerp(0.74, 0.96, k)); mochiMat.clearcoat = 0.15 + k * 0.5; mochi.scale.x *= 1 + k * 0.08; mochi.scale.z *= 1 + k * 0.08 }
  // 杵にくっついて伸びる
  if (stretchT > 0 && (P.ph === 'rise' || P.ph === 'hit')) {
    stretchT -= dt
    const h = kineHeadWorld(kine.rotation.z, tmpV); tmpV2.set(USU.x, MOCHI_TOP - 0.03, USU.z)
    const bot = h.clone(); bot.y -= HEAD_H / 2 * Math.cos(kine.rotation.z) * 0.9
    const d = bot.distanceTo(tmpV2), r = 0.05 * Math.max(0.15, stretchT / 0.16)
    strand.visible = d > 0.02; strand.position.copy(bot).add(tmpV2).multiplyScalar(0.5); strand.scale.set(r, d, r)
    strand.quaternion.setFromUnitVectors(Y_AXIS, tmpV.copy(bot).sub(tmpV2).normalize())
  } else strand.visible = false
  // 粒
  for (const q of parts) {
    if (q.life <= 0) continue
    q.life -= dt; q.v.y -= (q.g ?? 9) * dt; if (q.g < 0) q.v.multiplyScalar(1 - dt * 2); q.m.position.addScaledVector(q.v, dt)
    if (q.m.position.y < 0.02) { q.m.position.y = 0.02; q.v.multiplyScalar(0.3) }
    q.m.material.opacity = clamp(q.life / q.max * 1.5, 0, 1)
    if (q.life <= 0) q.m.visible = false
  }
  // できた丸餅が盆へ飛ぶ
  for (const f of flyMochi) {
    if (f.t < 0) continue
    f.t += dt; const u = Math.min(f.t / 0.55, 1)
    f.m.position.lerpVectors(f.from, TRAY_POS, u); f.m.position.y += Math.sin(u * Math.PI) * 0.9
    f.m.rotation.x += dt * 9
    if (u >= 1) { f.t = -1; f.m.visible = false; if (state === 'play') deliver(f.price) }
  }
  for (let i = 0; i < trayMochi.length; i++) trayMochi[i].visible = i < (G.stock || 0)
}
function stepCrowd(dt) {
  for (let i = 0; i < queue.length; i++) {
    const cu = queue[i], c = cu.c, tgt = QPOS(i)
    const d = tmpV.copy(tgt).sub(cu.pos); const dist = d.length()
    if (dist > 0.03) { cu.pos.addScaledVector(d.normalize(), Math.min(dist, dt * 2.2)); if (cu.st === 'in' && i === 0 && dist < 0.3) cu.st = 'wait'; if (c) { c.play('walk'); c.o.rotation.y = Math.atan2(d.x, d.z) } }
    else { if (cu.st === 'in') cu.st = 'wait'; if (c) { c.play(cu.pat / cu.patMax < 0.3 ? 'emote-no' : 'idle'); c.o.rotation.y = lerp(c.o.rotation.y, i === 0 ? 0.3 : 0.9, dt * 4) } }
    if (c) { c.o.position.copy(cu.pos); c.o.visible = i < 14; custBadge(cu); c.sp.visible = true; c.mixer.update(dt) }
  }
  for (let i = leaving.length - 1; i >= 0; i--) {
    const cu = leaving[i], c = cu.c; cu.t += dt
    if (cu.t > 0.7) { const d = tmpV.copy(EXIT).sub(cu.pos); if (cu.st === 'angry') d.set(-6 - cu.pos.x, 0, -7 - cu.pos.z); const dist = d.length(); cu.pos.addScaledVector(d.normalize(), Math.min(dist, dt * (cu.st === 'angry' ? 3.4 : 2.4))); if (c) { c.play('walk'); c.o.rotation.y = Math.atan2(d.x, d.z) } if (dist < 0.1) { if (c) hideCust(c); leaving.splice(i, 1); continue } }
    if (c) { c.o.position.copy(cu.pos); c.sp.visible = false; c.mixer.update(dt) }
  }
  // 鹿
  if (deer && deer.on) {
    deer.t += dt; const t = deer.t
    let tx = 1.35, tz = 1.25
    if (t > 6.2) { tx = 4.5; tz = 2.5 }
    const d = tmpV.set(tx - deer.o.position.x, 0, tz - deer.o.position.z), dist = d.length()
    if (dist > 0.05) { deer.o.position.addScaledVector(d.normalize(), Math.min(dist, dt * 1.6)); deer.o.rotation.y = Math.atan2(d.x, d.z); deer.play('Walk') }
    else { deer.o.rotation.y = lerp(deer.o.rotation.y, -2.3, dt * 3); deer.play(t % 3 < 1.6 ? 'Eating' : 'Idle') }
    if (t > 6.2 && dist < 0.1) { deer.on = false; deer.o.visible = false }
    deer.mixer.update(dt)
  }
}

// ---------------- タイトルの見せ物（自動でつく） ----------------
let tbT = 0
function titleBot(dt) {
  tbT -= dt; if (tbT > 0) return
  if (P.ph === 'up' && !partnerDangerSoon(DOWN + 0.05)) { swing(); tbT = 0.12 }
}
// これから t 秒の間に手が臼に入っているか（ボットと検査用）
function partnerDangerSoon(t) {
  if (partnerDanger()) return true
  if (Q.ph === 'tel' && !Q.feint && Q.T * 0.93 - Q.t < t) return true
  if (Q.ph === 'idle' && Q.next >= 0 && Q.next + BEAT * 0.3 * 0.93 < t) return true
  return false
}

// ---------------- 画面 ----------------
function show(id) { for (const v of ['vTitle', 'vPlay', 'vRes']) $(v).hidden = v !== id }
let hudKey = ''
function hud(force) {
  if (G.sales == null) return
  const T_ = L(), sec = Math.ceil(T)
  const k = [sec, G.served, G.ordered, G.sales, queue.length, lang].join('|')
  if (k === hudKey && !force) return; hudKey = k
  $('tmN').textContent = sec; $('tm').classList.toggle('hot', sec <= 10 && state === 'play')
  $('ord').innerHTML = `${G.served}<i>/${G.ordered}</i>`
  $('yen').textContent = '¥' + G.sales.toLocaleString('en-US')
  $('waitN').textContent = `${T_.wait} ${queue.length}${T_.ppl}`; $('waitN').classList.toggle('many', queue.length >= 8)
}
let comboShown = -1
function comboPop() {
  const c = G.combo, el_ = $('combo')
  el_.classList.toggle('on', c >= 3)
  if (c !== comboShown) { $('comboN').textContent = c; if (c >= 3) { el_.classList.remove('pop'); void el_.offsetWidth; el_.classList.add('pop') } comboShown = c }
}
function startPlay() {
  Snd.init(); resetGame(); state = 'play'; show('vPlay')
  $('guide').textContent = TOUCH ? L().guideTouch : L().guidePC
  $('guide').classList.remove('off'); $('tapHint').hidden = false
  setTimeout(() => { $('guide').classList.add('off') }, 5000)
  Snd.loop('bgm', 'snd/bgm.mp3', 0.28); Snd.loop('crowd', 'snd/crowd.mp3', 0.07)
  bgmRate(1)
  comboPop()
}
function bgmRate(r) { const l = Snd.loops.bgm; if (l && l.node) l.node.playbackRate.value = r }
function finish(home) {
  if (!home) for (const f of flyMochi) if (f.t >= 0) { f.t = -1; f.m.visible = false; deliver(f.price) }
  state = 'end'; G.freeze = 0
  Snd.play('don', { vol: 1 }); Snd.play('don', { vol: 1, delay: 0.35 }); Snd.play('end', { vol: 0.7, delay: 0.6 })
  Snd.loop('crowd', null); bgmRate(1)
  const e = document.createElement('div'); e.id = 'endBig'; e.textContent = home ? L().endHome : L().end; e.classList.toggle('home', !!home); $('vPlay').appendChild(e)
  setTimeout(() => { e.remove(); showResult() }, 1500)
}
const rankOf = y => { let r = 0; for (let i = 0; i < RANKS.length; i++) if (y >= RANKS[i].min) r = i; return r }
let lastRes = null
function showResult() {
  state = 'res'; show('vRes')
  const T_ = L(), r = rankOf(G.sales), best = store.get('mochi_best', 0), isBest = G.sales > best
  if (isBest) store.set('mochi_best', G.sales)
  // 相方が帰った回はランクのはんこを渡さず、「帰った」のはんこ（桶）を押す
  const home = !!G.home
  if (home) store.set('mochi_home', true)
  else { const got = store.get('mochi_ranks', []); if (!got.includes(r)) { got.push(r); store.set('mochi_ranks', got) } }
  lastRes = { r, sales: G.sales, made: G.served, slaps: G.slaps, combo: G.maxCombo, lost: G.lost, isBest, home, sayI: RG.sayI }
  renderResult()
  if (!G.home) { Snd.play('rank', { vol: 0.8, delay: 0.2 }); if (r >= 2) Snd.play('roar', { vol: 0.35, delay: 0.3 }) } else Snd.play('ooh', { vol: 0.4, delay: 0.2, offset: 0.4 })
  if (!home) face2.set(G.slaps >= 3 ? 'angry' : G.slaps ? 'glare' : 'happy')
  face1.set(home ? 'panic' : face1.cur)
  $('rank').classList.toggle('home', home)
}
function renderResult() {
  if (!lastRes) return
  const T_ = L(), R = lastRes, rk = RANKS[R.r]
  $('resT').textContent = T_.resT; $('resBest').textContent = R.isBest && R.sales > 0 ? T_.newBest : `${T_.best} ¥${Math.max(store.get('mochi_best', 0), R.sales).toLocaleString('en-US')}`
  $('rank').textContent = R.home ? T_.homeT : lang === 'ja' ? rk.ja : rk.en
  $('rSay').textContent = R.home ? T_.homeSay[R.sayI] : T_.say(R.slaps, R.lost)
  $('rYen').innerHTML = `¥${R.sales.toLocaleString('en-US')}` + (R.home ? `<small>${T_.homeCut}</small>` : '')
  const fails = R.slaps + R.lost
  $('ledger').innerHTML = `<span>${T_.made}</span><b>${R.made}${T_.pieces}</b><span>${T_.maxCombo}</span><b>${R.combo}</b><span>${T_.fails}</span><b>${fails}${T_.times}</b><span class="s">${T_.slaps}</span><b class="s">${R.slaps}${T_.times}</b><span class="s">${T_.lost}</span><b class="s">${R.lost}${lang === 'ja' ? '人' : ''}</b>`
  const got = store.get('mochi_ranks', [])
  $('stamps').innerHTML = RANKS.map((x, i) => `<i class="${got.includes(i) ? 'on' : ''}">${lang === 'ja' ? '見一名神伝'[i] : i + 1}</i>`).join('')
    + `<i class="hm${store.get('mochi_home', false) ? ' on' : ''}" title="${T_.homeT}"><svg viewBox="0 0 24 24"><path d="M5 7h14l-2 13H7z"/><path d="M4 7h16"/></svg></i>`
  $('bAgain').textContent = T_.again
}
function toTitle() {
  state = 'title'; show('vTitle'); resetGame(); hud(true); requestAnimationFrame(placeTitle)
  Snd.loop('crowd', null)
}
function applyLang() {
  const T_ = L(); document.documentElement.lang = lang
  $('tK').textContent = lang === 'ja' ? '奈良' : 'NARA'
  $('tT').innerHTML = lang === 'ja' ? '高速餅つき<small>選手権</small>' : 'Speed Mochi<small>Pounding</small>'
  $('tS').textContent = T_.sub; $('bStart').textContent = T_.start; $('bHowT').textContent = T_.how; $('bLang').textContent = T_.lang
  $('tmL').textContent = T_.left; $('ordL').textContent = T_.orders; $('comboL').textContent = T_.combo
  $('howT').textContent = T_.howT; $('howList').innerHTML = [1, 2, 3].map(i => `<li><b>${T_['how' + i]}</b><span>${T_['how' + i + 's']}</span></li>`).join('')
  $('howNote').textContent = T_.howNote; $('howCredit').textContent = T_.howCredit; $('bHowClose').textContent = T_.close
  $('bAgain').textContent = T_.again
  const best = store.get('mochi_best', 0); $('bestT').textContent = best ? `${T_.best} ¥${best.toLocaleString('en-US')}` : ''
  document.title = lang === 'ja' ? '奈良高速餅つき選手権｜餅つきゲーム｜相方の手を叩くな' : 'Nara Speed Mochi Pounding | Free mochi game'
  setSndIcon(); hud(true); renderResult()
}
const SND_ON = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.8v12.4L7.5 14.5H4z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M17.8 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>'
const SND_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9.5h3.5L12 5.8v12.4L7.5 14.5H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'
function setSndIcon() { for (const id of ['bSnd', 'bSnd2']) { $(id).innerHTML = muted ? SND_OFF : SND_ON; $(id).setAttribute('aria-label', muted ? L().muteOn : L().muteOff) } }
function postText() { const T_ = L(), R = lastRes; if (R.home) return T_.shareHome(R.slaps, R.made, R.sales.toLocaleString('en-US')) + '\n' + window.TAG; return T_.shareText(lang === 'ja' ? RANKS[R.r].ja : RANKS[R.r].en, R.made, R.sales.toLocaleString('en-US'), R.slaps) + '\n' + window.TAG }

// ---------------- 入力 ----------------
function onTap(e) {
  if (state !== 'play') return
  if (e.target.closest && e.target.closest('button,a')) return
  if (e.cancelable) e.preventDefault()
  Snd.init(); swing(); $('tapHint').hidden = true
}
canvas.addEventListener('pointerdown', onTap, { passive: false })
$('vPlay').addEventListener('pointerdown', onTap, { passive: false })
addEventListener('keydown', e => {
  if (e.repeat) return
  if (e.code === 'Space' || e.code === 'Enter') {
    if (state === 'play') { e.preventDefault(); Snd.init(); swing(); $('tapHint').hidden = true }
    else if (state === 'title' && $('vHow').hidden) { e.preventDefault(); startPlay() }
  }
})
$('bStart').onclick = () => startPlay()
$('bAgain').onclick = () => startPlay()
$('bHow').onclick = () => { $('vHow').hidden = false }
$('bHowClose').onclick = () => { $('vHow').hidden = true }
$('bLang').onclick = () => { lang = lang === 'ja' ? 'en' : 'ja'; store.set('mochi_lang', lang); applyLang() }
for (const id of ['bSnd', 'bSnd2']) $(id).onclick = e => { e.stopPropagation(); muted = !muted; Snd.init(); Snd.setMute(muted); store.set('mochi_mute', muted); setSndIcon() }
$('bPost').onclick = () => { window.open('https://x.com/intent/post?text=' + encodeURIComponent(postText()) + '&url=' + encodeURIComponent(window.SITE), '_blank', 'noopener') }

// ---------------- 回す ----------------
let prevT = performance.now(), acc = 0
const STEP = 1 / 60
function frame(now) {
  requestAnimationFrame(frame)
  let d = (now - prevT) / 1000; prevT = now
  if (d > 0.25) d = 0.25
  if (!paused) { acc += d; let n = 0; while (acc >= STEP && n < 6) { simStep(STEP); acc -= STEP; n++ } if (n === 6) acc = 0 }
  render(d)
}
function render(d) {
  poseChars(d)
  placeCam(d)
  if (state === 'play') {
    hud()
    // 餅の熱さ（冷めると灰色っぽく・熱いと湯気）と速さの線
    const h = G.heat || 0; mochiMat.color.setRGB(lerp(0.74, 1, h), lerp(0.77, 0.97, h), lerp(0.82, 0.93, h))
    if (h > 0.75 && stepN % 7 === 0) { tmpV.set(USU.x + rnd(-0.15, 0.15), MOCHI_TOP + 0.25, USU.z); burst(tmpV, 1, 'steam', 0.6, 0.05) }
    const sp = $('spd'); if (sp) { sp.style.opacity = (G.spd * 0.9).toFixed(2); sp.style.transform = `rotate(${(stepN * 0.9) % 360}deg) scale(1.6)` }
    const r = Math.max(1, Math.round((1 + (0.5 / BEAT - 1) * 0.3) * 50) / 50); if (r !== bgmRate.last) { bgmRate(r); bgmRate.last = r }
  }
  if (state !== 'play') { const sp = $('spd'); if (sp && sp.style.opacity !== '0') sp.style.opacity = '0'; if (state !== 'rage') mochiMat.color.setRGB(1, 0.97, 0.93) }
  renderer.render(scene, camera)
}
const dbg = {
  pause() { paused = true }, resume() { paused = false; prevT = performance.now() },
  step(n = 1) { for (let i = 0; i < n; i++) simStep(STEP); render(STEP) },
  sim(n = 1) { for (let i = 0; i < n; i++) simStep(STEP) },
}

// ---------------- 起動 ----------------
function loading(p, t) { $('loadBar').firstElementChild.style.width = Math.min(100, p) + '%'; if (t) $('loadT').textContent = t }
async function boot() {
  applyLang(); loading(10, L().ready)
  const [gA, gB] = await Promise.all([loadGLB('assets/character-male-e.glb'), loadGLB('assets/character-male-b.glb')])
  const pa = prep(gA), pb = prep(gB)
  pounder = skClone(gA.scene); pounder.scale.setScalar(pa.sc); scene.add(pounder)
  partner = skClone(gB.scene); partner.scale.setScalar(pb.sc); scene.add(partner)
  B1 = bones(pounder); B2 = bones(partner)
  // はちまき
  for (const [m, col] of [[pounder, 0xf4efe6], [partner, 0xc8321e]]) {
    const head = m.getObjectByName('head'), hm = m.getObjectByName('head-mesh'); m.updateMatrixWorld(true)
    const bb = new THREE.Box3().setFromObject(hm), sz = new THREE.Vector3(), c = new THREE.Vector3(); bb.getSize(sz); bb.getCenter(c)
    const ws = new THREE.Vector3(); head.getWorldScale(ws)
    const band = new THREE.Mesh(new THREE.BoxGeometry(sz.x * 1.04 / ws.x, sz.y * 0.09 / ws.y, sz.z * 1.04 / ws.z), std(col))
    const p = new THREE.Vector3(c.x, bb.min.y + sz.y * 0.74, c.z); head.worldToLocal(p); band.position.copy(p); head.add(band); band.castShadow = true
    if (m === partner) pBand = { m: band, head, p: band.position.clone(), s: band.scale.clone() }
  }
  const skin1 = sampleSkin(pounder), skin2 = sampleSkin(partner)
  face1 = addFace(pounder, skin1); face2 = addFace(partner, skin2)
  pounder.position.copy(POUNDER)
  { const dx = USU.x - POUNDER.x, dz = USU.z - POUNDER.z; pounder.rotation.y = Math.atan2(dx, dz) }
  PARTNER = new THREE.Vector3(USU.x + 1.0, 0, USU.z - 0.2); PARTNER_Y = 0.2
  PARTNER_RY = Math.atan2(USU.x - PARTNER.x, USU.z - PARTNER.z) + 0.35
  face1.set('focus'); face2.set('normal')
  skinMat1 = std(new THREE.Color(skin1)); skinMat2 = std(new THREE.Color(skin2))
  pArm = makeArm(sleeveMat, skinMat2); kArmL = makeArm(sleeveMat2, skinMat1); kArmR = makeArm(sleeveMat2, skinMat1)
  P_REST.set(USU.x + 0.62, 0.5, USU.z + 0.22); P_BUCKET.set(bucket.position.x, 0.28, bucket.position.z); P_HOVER.set(USU.x + 0.2, 1.05, USU.z + 0.08); P_IN.set(USU.x + 0.08, MOCHI_TOP - 0.01, USU.z + 0.04)
  resetGame()
  requestAnimationFrame(frame)
  setTimeout(() => {
    loading(100); $('load').classList.add('off'); setTimeout(() => { $('load').hidden = true }, 600)
    toTitle(); window.__mochiReady = true
  }, 250)
  // お客と鹿は後から読む（届くまでは行列が空）
  const names = ['character-female-a', 'character-male-c', 'character-female-c', 'character-male-a', 'character-female-e', 'character-male-f']
  Promise.all(names.map(n => loadGLB('assets/' + n + '.glb'))).then(gs => {
    PEOPLE = gs.map(prep)
    for (let i = 0; i < 16; i++) crowd.push(makeCust(i))
    // すでに並んでいる分にも人を当てる
    for (const cu of queue) if (!cu.c) { const c = crowd.find(c => !c.on); if (c) { cu.c = c; c.on = true; c.o.visible = true; c.o.position.copy(cu.pos); c.cu = cu; c.bKey = ''; custBadge(cu) } }
    window.__crowdReady = true
  }).catch(e => console.warn('crowd', e))
  loadGLB('assets/deer.glb').then(g => {
    const o = g.scene; const bb = new THREE.Box3().setFromObject(o), sz = new THREE.Vector3(); bb.getSize(sz)
    o.scale.setScalar(0.95 / sz.y); o.visible = false; o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.frustumCulled = false } }); scene.add(o)
    const mixer = new THREE.AnimationMixer(o), acts = {}
    for (const a of g.animations) acts[a.name.replace('AnimalArmature|', '')] = mixer.clipAction(a)
    deer = { o, mixer, acts, on: false, t: 0, cur: null, play(n) { if (this.cur === n || !this.acts[n]) return; if (this.cur) this.acts[this.cur].fadeOut(0.2); this.acts[n].reset().fadeIn(0.2).play(); this.cur = n } }
  }).catch(e => console.warn('deer', e))
}
document.addEventListener('visibilitychange', () => { prevT = performance.now() })
addEventListener('pointerdown', () => { Snd.init(); if (state === 'title' && !Snd.loops.bgm) Snd.loop('bgm', 'snd/bgm.mp3', 0.22, 1.2) }, { capture: true })

window.mochi = {
  get state() { return state }, get G() { return G }, get P() { return P }, get Q() { return Q }, get T() { return T }, set T(v) { T = v }, get el() { return el }, set el(v) { el = v },
  get queue() { return queue }, swing, dbg, partnerDanger, partnerDangerSoon, startPlay, finish, toTitle, scene, camera, renderer, bot: null, get DOWN() { return DOWN }, get BEAT() { return BEAT }, rankOf, get lastRes() { return lastRes },
  toScreen(v) { const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight } },
  usuXY() { return this.toScreen(new THREE.Vector3(USU.x, MOCHI_TOP, USU.z)) },
}
window.__rgT = () => RG.t; window.__bucketY = () => bucket.position.y; window.__veinOn = () => vein.visible
boot().catch(e => { console.error(e); window.__errs && window.__errs.push(String(e)) })
