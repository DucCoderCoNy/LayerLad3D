// Mô hình 3D Anycubic Kobra X (đầu in ACE Gen 2, 4 cuộn nhựa) – chuyển từ bản dựng của bạn (mo-hinh-goc/anycubic_kobra_x_chibi_3d_showcase.html).
// Đã bỏ số giả; đã làm nhẹ (không đổ bóng, không đèn thật ở đầu phun). Chuyển động: models/common.js
import * as THREE from 'three'
import { FONT, add, canvasTex, clipMat, clipPlane, drawStatusScreen, makeKit, paintTex, rbox } from './common.js'

const SPOOLS = [{ color: 0x6d28d9, x: -1.78 }, { color: 0x38bdf8, x: -0.78 }, { color: 0xdb2777, x: 0.78 }, { color: 0xf97316, x: 1.78 }]

/** Con rồng chibi 4 màu – mẫu in, bị cắt để hiện in dần từng lớp */
function dragon(clip) {
  const g = new THREE.Group(), m = clipMat(clip)
  const purple = m(0x6d28d9), blue = m(0x38bdf8), pink = m(0xdb2777), orange = m(0xf97316), eyeM = m(0x0f172a), white = new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: [clip] })
  add(g, new THREE.SphereGeometry(0.46, 20, 20), purple, [0, 0.44, 0], null, [0.95, 1.05, 0.88])
  for (let i = 0; i < 6; i++) { const t = i / 5; add(g, new THREE.SphereGeometry(0.25, 14, 10), i % 2 ? orange : blue, [0, 0.2 + i * 0.085, 0.28 + Math.sin(t * Math.PI) * 0.06], null, [0.84 + Math.sin(t * Math.PI) * 0.3, 0.34, 0.55]) }
  const head = new THREE.Group(); head.position.set(0, 0.96, 0.08); g.add(head)
  add(head, new THREE.SphereGeometry(0.48, 20, 20), purple, null, null, [1.06, 0.96, 0.98])
  add(head, new THREE.SphereGeometry(0.26, 16, 16), pink, [0, -0.06, 0.35], null, [1.1, 0.7, 0.9])
  ;[-0.22, 0.22].forEach((ex) => { add(head, new THREE.SphereGeometry(0.145, 14, 14), eyeM, [ex, 0.08, 0.4], null, [0.95, 1.15, 0.75]); add(head, new THREE.SphereGeometry(0.044, 8, 8), white, [ex - 0.04, 0.14, 0.5]) })
  ;[-0.26, 0.26].forEach((hx, i) => add(head, new THREE.ConeGeometry(0.11, 0.34, 12), orange, [hx, 0.42, -0.04], [-0.18, 0, i ? -0.38 : 0.38]))
  ;[-0.36, 0.36].forEach((fx) => { add(g, new THREE.SphereGeometry(0.19, 12, 12), blue, [fx, 0.16, 0.16], null, [0.9, 0.78, 1.18]); add(g, new THREE.SphereGeometry(0.055, 8, 8), orange, [fx, 0.08, 0.36]) })
  ;[-0.38, 0.38].forEach((wx, i) => add(g, new THREE.SphereGeometry(0.24, 12, 12), pink, [wx, 0.56, -0.28], [-0.25, 0, i ? -0.45 : 0.45], [0.32, 1.05, 0.72]))
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.32), new THREE.Vector3(0.28, 0.16, -0.58), new THREE.Vector3(0.55, 0.22, -0.35), new THREE.Vector3(0.52, 0.38, -0.08)])
  add(g, new THREE.TubeGeometry(tail, 16, 0.11, 8, false), blue)
  add(g, new THREE.ConeGeometry(0.08, 0.18, 10), orange, [0.52, 0.44, -0.02], [0.5, 0, 0])
  return g
}

export function buildKobraX() {
  const root = new THREE.Group(), clip = clipPlane()
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.04 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.16 })
  const alu = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.25, metalness: 0.68 })
  const grey = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.24 })
  const mini = canvasTex(512, 280), ace = canvasTex(256, 384)

  // Đế trắng + khe gió + nút nguồn (đèn trạng thái) + màn hình trước-phải
  add(root, rbox(3.28, 0.56, 2.86, 0.22, 4), white, [0, 0.38, 0])
  add(root, rbox(3.1, 0.18, 2.68, 0.08, 2), dark, [0, 0.11, 0])
  for (let i = -2; i <= 2; i++) if (i) add(root, new THREE.BoxGeometry(0.18, 0.04, 0.06), grey, [i * 0.38, 0.52, 1.41])
  const powerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x38bdf8, emissiveIntensity: 0.8 })
  add(root, rbox(0.28, 0.1, 0.1, 0.04, 2), powerMat, [0, 0.42, 1.42])
  add(root, rbox(0.36, 0.2, 0.42, 0.06, 2), alu, [1.56, 0.45, 0.88])
  add(root, rbox(1.16, 0.68, 0.12, 0.06, 3), grey, [1.94, 0.66, 1.18], [-0.36, -0.22, 0])
  add(root, new THREE.PlaneGeometry(1.04, 0.56), new THREE.MeshBasicMaterial({ map: mini.t }), [1.955, 0.68, 1.245], [-0.36, -0.22, 0])

  // Bàn in + con rồng + vòng sáng lớp in
  const bed = new THREE.Group(); bed.position.set(0, 0.72, 0); root.add(bed)
  add(bed, rbox(2.42, 0.09, 2.28, 0.05, 2), white)
  add(bed, rbox(2.3, 0.035, 2.16, 0.03, 2), new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.72, metalness: 0.28 }), [0, 0.052, 0])
  ;[-0.68, 0.68].forEach((bx) => add(bed, rbox(0.22, 0.22, 1.45, 0.04, 2), dark, [bx, -0.1, 0]))
  const fig = dragon(clip); fig.position.set(0, 0.07, 0); bed.add(fig)
  const ring = add(bed, new THREE.TorusGeometry(0.56, 0.018, 8, 40), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 }), [0, 0.45, 0], [Math.PI / 2, 0, 0])

  // Khung nhôm chữ U
  const pillar = rbox(0.36, 3.65, 0.42, 0.08, 2)
  ;[-1.72, 1.72].forEach((px) => {
    add(root, pillar, alu, [px, 2.25, -0.05]); add(root, new THREE.BoxGeometry(0.06, 3.45, 0.44), grey, [px, 2.25, -0.05])
    add(root, rbox(0.42, 0.22, 0.48, 0.07, 2), grey, [px, 4.12, -0.05]); add(root, rbox(0.44, 0.65, 0.62, 0.08, 2), grey, [px, 0.45, -0.05])
  })
  add(root, rbox(3.76, 0.28, 0.36, 0.07, 2), alu, [0, 4.02, -0.05])

  // Trục X + chỗ đỗ gạt mũi + nắp logo "X" + dây cáp
  const xr = new THREE.Group(); xr.position.set(0, 2.38, 0.02); root.add(xr)
  add(xr, rbox(3.46, 0.32, 0.26, 0.06, 2), alu)
  add(xr, rbox(0.32, 0.38, 0.34, 0.08, 2), grey, [-1.74, 0, 0])
  add(xr, rbox(0.46, 0.14, 0.32, 0.04, 2), dark, [-1.46, -0.34, 0.14])
  add(xr, rbox(0.62, 0.56, 0.46, 0.12, 3), white, [2.05, 0, 0.06])
  add(xr, new THREE.PlaneGeometry(0.46, 0.42), new THREE.MeshBasicMaterial({ map: paintTex(256, 256, (x) => {
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#334155'; x.font = `700 22px ${FONT}`; x.fillText('ANYCUBIC', 26, 118); x.font = `600 18px ${FONT}`; x.fillText('KOBRA', 26, 144)
    x.fillStyle = '#ea580c'; x.font = `800 96px ${FONT}`; x.textAlign = 'right'; x.fillText('X', 232, 152)
  }) }), [2.05, 0, 0.295])
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(2.14, -0.25, 0.04), new THREE.Vector3(2.26, -1.05, -0.08), new THREE.Vector3(2.02, -1.78, -0.2), new THREE.Vector3(1.42, -1.9, -0.14)])
  add(xr, new THREE.TubeGeometry(cable, 20, 0.065, 8, false), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }))

  // Đầu in ACE Gen 2
  const head = new THREE.Group(); head.position.set(0, 2.38, 0.26); root.add(head)
  add(head, rbox(0.76, 1.05, 0.64, 0.14, 3), white)
  add(head, new THREE.PlaneGeometry(0.56, 0.68), new THREE.MeshBasicMaterial({ map: ace.t }), [0, 0.08, 0.326])
  add(head, new THREE.PlaneGeometry(0.6, 0.14), new THREE.MeshBasicMaterial({ map: paintTex(512, 128, (x) => { x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 512, 128); x.fillStyle = '#475569'; x.font = `800 58px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ANYCUBIC', 256, 66) }) }), [0, -0.37, 0.326])
  add(head, rbox(0.36, 0.16, 0.28, 0.05, 2), grey, [0, 0.56, 0.02])
  add(head, new THREE.ConeGeometry(0.075, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }), [0, -0.62, -0.05], [Math.PI, 0, 0])
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 }), glow = add(head, new THREE.SphereGeometry(0.06, 10, 10), glowMat, [0, -0.72, -0.05])

  // 4 cuộn nhựa + giá + ống dẫn
  ;[-1.28, 1.28].forEach((hx) => {
    add(root, rbox(0.24, 1.55, 0.24, 0.06, 2), grey, [hx, 4.82, -0.05]); add(root, rbox(1.42, 0.14, 0.16, 0.04, 2), grey, [hx, 5.15, -0.05]); add(root, rbox(1.38, 0.08, 0.12, 0.03, 2), grey, [hx, 5.95, 0.08])
  })
  const flangeG = new THREE.CylinderGeometry(0.76, 0.76, 0.05, 28), flangeM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.18 })
  const ribG = new THREE.BoxGeometry(0.56, 0.075, 0.12), ribM = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 })
  const tubeM = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.64, roughness: 0.15 })
  const spools = SPOOLS.map((cfg) => {
    const s = new THREE.Group(); s.position.set(cfg.x, 5.15, -0.05); root.add(s)
    add(s, flangeG, flangeM, [-0.27, 0, 0], [0, 0, Math.PI / 2]); add(s, flangeG, flangeM, [0.27, 0, 0], [0, 0, Math.PI / 2])
    const mat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.34, metalness: 0.06 }); add(s, new THREE.CylinderGeometry(0.68, 0.68, 0.48, 28), mat, null, [0, 0, Math.PI / 2])
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; add(s, ribG, ribM, [0, Math.sin(a) * 0.44, Math.cos(a) * 0.44], [-a, 0, 0]) }
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(cfg.x, 5.95, 0.12), new THREE.Vector3(cfg.x * 0.55, 5.2, 0.46), new THREE.Vector3(cfg.x * 0.16, 3.85, 0.36), new THREE.Vector3(cfg.x * 0.05, 2.95, 0.3)])
    add(root, new THREE.TubeGeometry(curve, 20, 0.032, 6, false), tubeM)
    return { group: s, mat, base: cfg.color }
  })

  const draw = (st, pct, info) => {
    drawStatusScreen(mini, { st, pct, hex: info.hex, live: info.live, brand: 'KOBRA X' })
    const a = ace.ctx, spHex = '#' + spools[0].mat.color.getHexString()
    a.fillStyle = '#090b10'; a.fillRect(0, 0, 256, 384)
    const gr = a.createLinearGradient(0, 0, 0, 140); gr.addColorStop(0, spHex + '55'); gr.addColorStop(1, 'rgba(9,11,16,0)'); a.fillStyle = gr; a.fillRect(0, 0, 256, 140)
    a.fillStyle = '#e2e8f0'; a.font = `800 28px ${FONT}`; a.textAlign = 'center'; a.fillText('ACE GEN 2', 128, 70)
    a.strokeStyle = 'rgba(255,255,255,0.2)'; a.lineWidth = 2; a.beginPath(); a.moveTo(38, 94); a.lineTo(218, 94); a.stroke()
    a.fillStyle = '#ffffff'; a.font = `italic 800 175px ${FONT}`; a.fillText('1', 128, 258)
    a.fillStyle = spHex; a.beginPath(); a.arc(70, 324, 10, 0, Math.PI * 2); a.fill()
    a.fillStyle = '#cbd5e1'; a.font = `700 18px ${FONT}`; a.textAlign = 'left'; a.fillText(st === 'printing' ? 'PRINTING' : st === 'paused' ? 'PAUSED' : st === 'error' ? 'ERROR' : 'READY', 90, 331)
    ace.t.needsUpdate = true
  }
  const kit = makeKit({ root, clip, bed, fig, ring, glow, glowMat, headX: head, headY: [head, xr], spool: spools[0], bedTop: 0.79, figH: 1.42, leds: [powerMat], draw,
    m: { cx: 0, amp: 0.52, lift: 0.72, parkX: -1.42, parkLift: 1.35, maxY: 3.35, idleY: 3.2, bedAmp: 0.16 } })
  kit.setStatus('idle')
  return kit
}
