// Xưởng 3D: dựng kệ trung tải, 2 nhân vật chibi (chàng kỹ thuật viên + cô thiết kế ngồi bàn máy tính), góc ăn – ngủ – bếp.
// Chuyển từ bản thiết kế HTML (mo-hinh-goc/3d_print_farm_chibi_operator.html) sang three r169, bỏ bóng đổ cho nhẹ máy.
// Máy in KHÔNG dựng ở đây: dùng lại mô hình 3D riêng (models/*.js) đặt đúng vị trí thật trên kệ.
import * as THREE from 'three'
import { FONT, add, canvasTex, paintTex, rbox } from '../models/common.js'

/* ---------- Kích thước xưởng (m) ---------- */
export const SW = 2.4 // bề rộng 1 ô kệ
export const TH = 1.8 // khoảng cách giữa 2 tầng
export const DEPTH = 2.05 // chiều sâu kệ
export const Y0 = 0.65 // mặt tầng sát đất
/** Bố cục theo cấu hình kệ: chiều rộng, cao độ từng tầng (row 0 = trên cùng), vị trí bàn máy tính & góc sinh hoạt */
export function layoutOf(rack) {
  const w = rack.slots * SW, tierY = (row) => Y0 + (rack.levels - 1 - row) * TH
  return { w, tierY, slotX: (slot) => (slot - (rack.slots - 1) / 2) * SW, postH: Y0 + (rack.levels - 1) * TH + 0.9, GX: w / 2 + 1.75, LX: -(w / 2 + 2.3) }
}

const std = (color, roughness = 0.5, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra })
const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra })
const woodTex = () => paintTex(256, 256, (x) => { x.fillStyle = '#e6c293'; x.fillRect(0, 0, 256, 256); x.fillStyle = 'rgba(160,110,60,0.14)'; for (let i = 0; i < 40; i++) x.fillRect(0, i * 6.4 + Math.sin(i) * 2, 256, 2) })
const spriteOf = (tex, s) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true })); sp.scale.set(s, s, 1); sp.visible = false; return sp }

/** Bong bóng lời thoại (sprite luôn quay về phía camera). say(text) để đổi chữ */
function bubble() {
  const k = canvasTex(512, 150), sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: k.t, transparent: true, depthTest: false }))
  sp.scale.set(1.9, 0.56, 1); sp.renderOrder = 10; sp.visible = false
  sp.userData.say = (text) => {
    const x = k.ctx; x.clearRect(0, 0, 512, 150); x.fillStyle = 'rgba(255,255,255,0.96)'; x.strokeStyle = '#f97316'; x.lineWidth = 6
    x.beginPath(); x.roundRect(8, 8, 496, 108, 30); x.fill(); x.stroke()
    x.beginPath(); x.moveTo(236, 114); x.lineTo(256, 144); x.lineTo(276, 114); x.closePath(); x.fill()
    x.fillStyle = '#0f172a'; x.textAlign = 'center'; x.textBaseline = 'middle'
    let size = 40; do { x.font = `800 ${size}px ${FONT}`; size -= 2 } while (x.measureText(text).width > 460 && size > 20)
    x.fillText(text, 256, 63); k.t.needsUpdate = true
  }
  return sp
}

/* ---------- Kệ trung tải: cột thép đục lỗ, dầm cam, mặt gỗ ---------- */
export function buildRackFrame(rack) {
  const L = layoutOf(rack), g = new THREE.Group(), mPost = std(0xaeb6c2, 0.35, 0.62), mHole = std(0x475569, 0.8), mOrange = std(0xea580c, 0.38, 0.2), mWood = std(0xffffff, 0.72, 0.04, { map: woodTex() })
  const seg = Math.ceil(rack.slots / 3), xs = [...Array(seg + 1).keys()].map((i) => -L.w / 2 + (i * L.w) / seg), zs = [-DEPTH / 2, DEPTH / 2]
  const postGeo = new THREE.BoxGeometry(0.18, L.postH, 0.18), holeGeo = new THREE.BoxGeometry(0.06, 0.14, 0.2)
  for (const x of xs) for (const z of zs) { add(g, postGeo, mPost, [x, L.postH / 2, z]); for (let h = 0.5; h < L.postH - 0.3; h += 0.42) add(g, holeGeo, mHole, [x, h, z]) }
  const shelfGeo = new THREE.BoxGeometry(L.w - 0.08, 0.12, DEPTH - 0.08), beamGeo = new THREE.BoxGeometry(L.w + 0.06, 0.18, 0.12), sideGeo = new THREE.BoxGeometry(0.12, 0.18, DEPTH)
  for (let r = 0; r < rack.levels; r++) {
    const y = L.tierY(r); add(g, shelfGeo, mWood, [0, y, 0])
    for (const z of zs) add(g, beamGeo, mOrange, [0, y - 0.04, z])
    for (const x of xs) add(g, sideGeo, mOrange, [x, y - 0.04, 0])
  }
  return g
}

/* ---------- Cuộn nhựa trong kho (màu thật, cuộn sắp hết thì mờ) ---------- */
const flangeGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.03, 20)
/** spool = {hex, fill 0..1, low}. Lõi nhựa to/nhỏ theo phần còn lại */
export function buildStockSpool({ hex, fill, low }) {
  const sp = new THREE.Group(), fade = low ? { transparent: true, opacity: 0.35 } : {}
  const fm = std(0x1e293b, 0.45, 0, fade), r = 0.11 + 0.14 * Math.max(0, Math.min(1, fill))
  add(sp, flangeGeo, fm, [0, -0.11, 0]); add(sp, flangeGeo, fm, [0, 0.11, 0])
  add(sp, new THREE.CylinderGeometry(r, r, 0.2, 20), std(hex || 0x6b7280, 0.32, 0, fade))
  add(sp, new THREE.CylinderGeometry(0.07, 0.07, 0.21, 12), std(0xcbd5e1, 0.4, 0, fade))
  return sp
}

/* ---------- Chàng kỹ thuật viên chibi ---------- */
export function buildBoy() {
  const root = new THREE.Group(), mSkin = std(0xfcd5b5, 0.55), mHair = std(0x1e293b, 0.65), mShirt = std(0xf8fafc, 0.5), mApron = std(0x2563eb, 0.58), mJeans = std(0x1e3a5f, 0.72), mShoe = std(0xf97316, 0.45), mEye = basic(0x0f172a), mCheek = basic(0xfda4af, { transparent: true, opacity: 0.65 })
  const leg = (x) => { const l = new THREE.Group(); l.position.set(x, 0.55, 0); add(l, rbox(0.24, 0.52, 0.24, 0.08), mJeans, [0, -0.22, 0]); add(l, rbox(0.26, 0.16, 0.36, 0.06), mShoe, [0, -0.46, 0.06]); root.add(l); return l }
  const leftLeg = leg(-0.18), rightLeg = leg(0.18)
  const torso = new THREE.Group(); torso.position.set(0, 0.92, 0); root.add(torso)
  add(torso, rbox(0.68, 0.72, 0.44, 0.16, 4), mShirt); add(torso, rbox(0.5, 0.56, 0.06, 0.03, 2), mApron, [0, -0.05, 0.21]); add(torso, new THREE.BoxGeometry(0.26, 0.16, 0.05), mShirt, [0, -0.14, 0.24])
  const arm = (x) => { const a = new THREE.Group(); a.position.set(x, 0.18, 0); add(a, rbox(0.2, 0.52, 0.2, 0.08), mShirt, [0, -0.18, 0]); add(a, new THREE.SphereGeometry(0.11, 14, 14), mSkin, [0, -0.42, 0]); torso.add(a); return a }
  const leftArm = arm(-0.44), rightArm = arm(0.44)
  // Cuộn nhựa đang bê (thêm / đổi nhựa)
  const carriedSpool = new THREE.Group(); carriedSpool.position.set(0, 0.02, 0.58); carriedSpool.visible = false; torso.add(carriedSpool)
  const cCoilMat = std(0x0ea5e9, 0.28, 0, { emissive: 0x0ea5e9, emissiveIntensity: 0.4 })
  add(carriedSpool, new THREE.CylinderGeometry(0.24, 0.24, 0.18, 24), cCoilMat, null, [0, 0, Math.PI / 2])
  for (const fx of [-0.1, 0.1]) add(carriedSpool, new THREE.CylinderGeometry(0.29, 0.29, 0.03, 24), std(0x1e293b), [fx, 0, 0], [0, 0, Math.PI / 2])
  // Mẫu in cầm lên kiểm tra
  const printMat = std(0x22c55e, 0.3), carriedPrint = add(torso, new THREE.CylinderGeometry(0.1, 0.14, 0.28, 16), printMat, [0, 0.16, 0.52]); carriedPrint.visible = false
  const phone = add(torso, new THREE.BoxGeometry(0.14, 0.24, 0.03), basic(0x38bdf8), [0, 0.05, 0.42]); phone.visible = false
  // Đầu to dễ thương
  const head = new THREE.Group(); head.position.set(0, 0.72, 0.02); torso.add(head)
  add(head, new THREE.SphereGeometry(0.56, 32, 32), mSkin, null, null, [1.06, 0.96, 0.98])
  add(head, new THREE.SphereGeometry(0.585, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.58), mHair, [0, 0.06, 0], [-0.18, 0, 0])
  add(head, rbox(0.76, 0.22, 0.28, 0.09), mHair, [0, 0.28, 0.44], [0.25, 0, 0])
  const eye = (x) => add(head, new THREE.SphereGeometry(0.082, 16, 16), mEye, [x, 0, 0.51], null, [0.9, 1.15, 0.5]), leftEye = eye(-0.2), rightEye = eye(0.2)
  for (const sx of [-0.22, 0.18]) add(head, new THREE.SphereGeometry(0.024, 8, 8), basic(0xffffff), [sx, 0.04, 0.55])
  for (const cx of [-0.31, 0.31]) add(head, new THREE.CircleGeometry(0.085, 16), mCheek, [cx, -0.09, 0.48], [0, cx < 0 ? -0.35 : 0.35, 0])
  const bump = add(head, new THREE.SphereGeometry(0.18, 16, 16), std(0xef4444, 0.35, 0, { emissive: 0x991b1b, emissiveIntensity: 0.25 }), [0.18, 0.52, 0.08], null, [1, 0.85, 1]); bump.visible = false
  const tears = new THREE.Group(), tearMat = basic(0x38bdf8, { transparent: true, opacity: 0.88 }); for (const tx of [-0.2, 0.2]) add(tears, new THREE.BoxGeometry(0.09, 0.32, 0.04), tearMat, [tx, -0.18, 0.52]); tears.visible = false; head.add(tears)
  const heart = spriteOf(paintTex(128, 128, (x) => { x.fillStyle = '#ec4899'; x.font = '800 92px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('❤', 64, 68) }), 0.65); heart.position.set(0, 0.92, 0.15); head.add(heart)
  const talk = bubble(); talk.position.set(0, 1.25, 0); head.add(talk)
  root.position.set(0, 0, 2.2); root.rotation.y = Math.PI
  return { root, torso, head, leftArm, rightArm, leftLeg, rightLeg, leftEye, rightEye, carriedSpool, cCoilMat, carriedPrint, printMat, phone, bump, tears, heart, talk, targetPos: new THREE.Vector3(0, 0, 2.2), targetRotY: Math.PI }
}

/* ---------- Bàn máy tính + cô thiết kế chibi ---------- */
const monitorTex = (type) => paintTex(256, 160, (x) => {
  x.fillStyle = '#0f172a'; x.fillRect(0, 0, 256, 160); x.font = `700 14px ${FONT}`
  if (type === 'cad') {
    x.strokeStyle = 'rgba(56,189,248,0.35)'; x.lineWidth = 1
    for (let i = 0; i < 256; i += 24) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 160); x.stroke() }
    for (let i = 0; i < 160; i += 24) { x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke() }
    x.fillStyle = '#38bdf8'; x.beginPath(); x.arc(128, 82, 28, 0, Math.PI * 2); x.fill(); x.fillStyle = '#e0f2fe'; x.fillText('CAD 3D STUDIO', 14, 22)
  } else {
    x.fillStyle = '#ff6a13'; x.fillText('LAYERLAB 3D', 14, 22); x.fillStyle = '#64748b'; x.font = `600 12px ${FONT}`; x.fillText('Trung tâm máy in', 14, 40)
    for (let i = 0; i < 4; i++) { x.fillStyle = '#1e293b'; x.fillRect(14, 52 + i * 26, 228, 18) }
  }
})
export function buildGirlStation() {
  const station = new THREE.Group(), mWood = std(0xffffff, 0.65, 0.05, { map: woodTex() }), mMetal = std(0x334155, 0.35, 0.6), mWhite = std(0xf8fafc, 0.3), mPink = std(0xf472b6, 0.48)
  const mHair = std(0x451a03, 0.62), mSkin = std(0xfdd8c4, 0.55), mSkirt = std(0x6366f1, 0.62), mEye = basic(0x0f172a), mCheek = basic(0xfda4af, { transparent: true, opacity: 0.7 })
  add(station, rbox(2.8, 0.12, 1.55, 0.04), mWood, [0, 1.55, 0])
  for (const [lx, lz] of [[-1.22, -0.62], [1.22, -0.62], [-1.22, 0.62], [1.22, 0.62]]) add(station, new THREE.BoxGeometry(0.1, 1.5, 0.1), mMetal, [lx, 0.75, lz])
  const monitor = (mx, rotY, type) => {
    const m = new THREE.Group(); m.position.set(mx, 1.61, -0.34); m.rotation.y = rotY; station.add(m)
    add(m, new THREE.BoxGeometry(0.36, 0.04, 0.28), mMetal, [0, 0.02, 0]); add(m, new THREE.BoxGeometry(0.08, 0.42, 0.06), mMetal, [0, 0.23, -0.06])
    add(m, rbox(1.16, 0.72, 0.07, 0.03, 2), mMetal, [0, 0.56, 0]); add(m, new THREE.PlaneGeometry(1.06, 0.62), basic(0xffffff, { map: monitorTex(type) }), [0, 0.56, 0.038])
  }
  monitor(-0.56, 0.22, 'cad'); monitor(0.58, -0.22, 'farm')
  add(station, rbox(0.88, 0.045, 0.28, 0.015, 2), mWhite, [-0.08, 1.635, 0.28]); add(station, rbox(0.14, 0.05, 0.22, 0.03, 2), mPink, [0.54, 1.635, 0.3]); add(station, new THREE.CylinderGeometry(0.09, 0.08, 0.19, 16), mPink, [-0.98, 1.7, 0.26])
  const chair = new THREE.Group(); chair.position.set(0, 0, 1.15); station.add(chair)
  add(chair, new THREE.CylinderGeometry(0.06, 0.08, 0.85, 12), mMetal, [0, 0.46, 0]); add(chair, new THREE.CylinderGeometry(0.46, 0.46, 0.06, 16), mMetal, [0, 0.06, 0])
  add(chair, rbox(0.88, 0.12, 0.82, 0.05), mPink, [0, 0.9, 0]); add(chair, rbox(0.82, 0.88, 0.12, 0.05), mPink, [0, 1.4, 0.36])
  // Cô gái (ngồi quay về màn hình)
  const girl = new THREE.Group(); girl.position.set(0, 0.96, 1.05); girl.rotation.y = Math.PI; station.add(girl)
  const leg = (x) => { const l = new THREE.Group(); l.position.set(x, 0.08, 0); add(l, rbox(0.2, 0.5, 0.2, 0.07), mSkin, [0, -0.22, 0]); add(l, rbox(0.22, 0.14, 0.3, 0.05, 2), mPink, [0, -0.46, 0.06]); l.rotation.x = -Math.PI / 2 + 0.15; girl.add(l); return l }
  const leftLeg = leg(-0.17), rightLeg = leg(0.17)
  add(girl, new THREE.CylinderGeometry(0.28, 0.44, 0.34, 20), mSkirt, [0, 0.22, 0])
  const torso = new THREE.Group(); torso.position.set(0, 0.58, 0); girl.add(torso); add(torso, rbox(0.58, 0.58, 0.38, 0.14, 4), mWhite)
  const arm = (x) => { const a = new THREE.Group(); a.position.set(x, 0.14, 0.06); add(a, rbox(0.16, 0.46, 0.16, 0.06), mWhite, [0, -0.18, 0]); add(a, new THREE.SphereGeometry(0.09, 12, 12), mSkin, [0, -0.4, 0]); a.rotation.x = -1.25; torso.add(a); return a }
  const leftArm = arm(-0.38), rightArm = arm(0.38)
  const head = new THREE.Group(); head.position.set(0, 0.68, 0.02); torso.add(head)
  add(head, new THREE.SphereGeometry(0.5, 30, 30), mSkin, null, null, [1.06, 0.96, 0.98])
  add(head, new THREE.SphereGeometry(0.525, 30, 22, 0, Math.PI * 2, 0, Math.PI * 0.62), mHair, [0, 0.05, 0], [-0.2, 0, 0])
  add(head, new THREE.SphereGeometry(0.24, 18, 18), mHair, [0, 0.08, -0.52], null, [0.85, 1.35, 0.95]); add(head, new THREE.BoxGeometry(0.26, 0.1, 0.12), mPink, [0, 0.22, -0.44])
  add(head, rbox(0.68, 0.2, 0.24, 0.08), mHair, [0, 0.26, 0.4], [0.24, 0, 0])
  const eye = (x) => add(head, new THREE.SphereGeometry(0.074, 14, 14), mEye, [x, 0, 0.46], null, [0.9, 1.15, 0.5]), leftEye = eye(-0.18), rightEye = eye(0.18)
  for (const cx of [-0.28, 0.28]) add(head, new THREE.CircleGeometry(0.075, 14), mCheek, [cx, -0.09, 0.44], [0, cx < 0 ? -0.35 : 0.35, 0])
  const anger = spriteOf(paintTex(128, 128, (x) => { x.strokeStyle = '#ef4444'; x.lineWidth = 14; x.lineCap = 'round'; for (const [cx, cy, a] of [[36, 36, 0], [92, 36, Math.PI / 2], [36, 92, -Math.PI / 2], [92, 92, Math.PI]]) { x.beginPath(); x.arc(cx, cy, 22, a, a + Math.PI / 2); x.stroke() } }), 0.55)
  anger.position.set(0.38, 0.52, 0.2); head.add(anger)
  const phone = add(torso, new THREE.BoxGeometry(0.13, 0.22, 0.03), basic(0xf472b6), [0, 0.06, 0.4]); phone.visible = false
  const talk = bubble(); talk.position.set(0, 1.15, 0); head.add(talk)
  return { station, girl, torso, head, leftArm, rightArm, leftLeg, rightLeg, leftEye, rightEye, anger, phone, talk }
}

/* ---------- Góc sinh hoạt: bàn ăn, giường, bếp (bên trái kệ) ---------- */
export function buildLiving() {
  const zone = new THREE.Group(), mWood = std(0xffffff, 0.65, 0, { map: woodTex() }), mMetal = std(0x334155, 0.4, 0.5), mWhite = std(0xf8fafc, 0.35)
  const dining = new THREE.Group(); dining.position.set(0, 0, 1.6); zone.add(dining)
  add(dining, rbox(2.6, 0.14, 1.6, 0.06), mWood, [0, 1.38, 0])
  for (const [lx, lz] of [[-1.08, -0.62], [1.08, -0.62], [-1.08, 0.62], [1.08, 0.62]]) add(dining, new THREE.BoxGeometry(0.11, 1.35, 0.11), mMetal, [lx, 0.675, lz])
  for (const cx of [-1.72, 1.72]) { add(dining, rbox(0.68, 0.1, 0.68, 0.04, 2), mWood, [cx, 0.78, 0]); add(dining, new THREE.BoxGeometry(0.12, 0.76, 0.12), mMetal, [cx, 0.38, 0]); add(dining, new THREE.BoxGeometry(0.54, 0.07, 0.54), mMetal, [cx, 0.035, 0]) }
  for (const bx of [-0.68, 0.68]) { add(dining, new THREE.CylinderGeometry(0.18, 0.11, 0.14, 16), mWhite, [bx, 1.52, 0]); add(dining, new THREE.SphereGeometry(0.16, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0xffffff, 0.8), [bx, 1.55, 0]) }
  add(dining, new THREE.CylinderGeometry(0.28, 0.24, 0.05, 18), mWhite, [0, 1.48, 0]); add(dining, new THREE.SphereGeometry(0.14, 12, 10), std(0xf97316, 0.6), [0, 1.54, 0])
  const bed = new THREE.Group(); bed.position.set(0, 0, -1.6); zone.add(bed)
  add(bed, rbox(3.2, 0.48, 2.75, 0.08), mWood, [0, 0.28, 0]); add(bed, rbox(3.24, 1.45, 0.18, 0.06), mWood, [0, 0.9, -1.32])
  add(bed, rbox(3.0, 0.34, 2.52, 0.09), std(0xfef3c7, 0.7), [0, 0.64, 0.02]); add(bed, rbox(3.04, 0.16, 1.65, 0.07), std(0x60a5fa, 0.75), [0, 0.82, 0.44])
  for (const px of [-0.74, 0.74]) add(bed, rbox(0.95, 0.18, 0.56, 0.08), std(0xf9a8d4, 0.8), [px, 0.88, -0.82])
  const zzz = spriteOf(paintTex(128, 128, (x) => { x.fillStyle = '#38bdf8'; x.font = `800 72px ${FONT}`; x.textAlign = 'center'; x.fillText('Zzz', 64, 86) }), 0.95); zzz.position.set(0, 1.85, -0.5); bed.add(zzz)
  const kitchen = new THREE.Group(); kitchen.position.set(0, 0, 4.1); zone.add(kitchen)
  add(kitchen, rbox(3.2, 0.92, 1.35, 0.06), mWhite, [0, 0.46, 0]); add(kitchen, rbox(3.3, 0.08, 1.44, 0.04, 2), std(0x334155, 0.4), [0, 0.94, 0])
  add(kitchen, new THREE.CylinderGeometry(0.42, 0.42, 0.03, 24), basic(0x0f172a), [0.75, 0.99, 0])
  const pan = new THREE.Group(); pan.position.set(0.75, 1.05, 0); kitchen.add(pan); const panMat = std(0x1e293b, 0.35, 0.65)
  add(pan, new THREE.CylinderGeometry(0.42, 0.34, 0.12, 24), panMat); add(pan, rbox(0.12, 0.06, 0.56, 0.02, 2), panMat, [0, 0.03, 0.52])
  const fire = new THREE.Group(); fire.position.set(0, 0.12, 0); fire.visible = false; pan.add(fire)
  add(fire, new THREE.ConeGeometry(0.32, 0.85, 12), basic(0xf97316, { transparent: true, opacity: 0.9 }), [0, 0.35, 0]); add(fire, new THREE.ConeGeometry(0.2, 0.58, 12), basic(0xfde047, { transparent: true, opacity: 0.95 }), [0, 0.24, 0])
  add(kitchen, rbox(0.82, 0.05, 0.56, 0.02, 2), mWood, [-0.75, 1.0, 0.05])
  const veg = std(0x22c55e, 0.65); for (let i = 0; i < 4; i++) add(kitchen, new THREE.SphereGeometry(0.11, 10, 10), veg, [-0.89 + (i % 2) * 0.28, 1.11, -0.03 + Math.floor(i / 2) * 0.18], null, [1.2, 0.6, 0.9])
  return { zone, zzz, pan, fire }
}

/** Giải phóng bộ nhớ card đồ hoạ khi rời trang */
export function disposeTree(obj) {
  const seen = new Set()
  obj.traverse((o) => {
    if (o.geometry && !seen.has(o.geometry) && o.geometry !== flangeGeo) { seen.add(o.geometry); o.geometry.dispose() }
    for (const m of [].concat(o.material || [])) { if (seen.has(m)) continue; seen.add(m); m.map?.dispose(); m.dispose() }
  })
}
