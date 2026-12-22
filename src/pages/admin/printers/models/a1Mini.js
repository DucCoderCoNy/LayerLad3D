// Mô hình 3D Bambu Lab A1 Mini (trụ Z một bên, bàn in đen, đầu in có vòng LED) – chuyển từ bản dựng của bạn (mo-hinh-goc/bambu_lab_a1_mini_3d_interactive.html).
// Đã bỏ số giả; đã làm nhẹ (không đổ bóng, không đèn thật ở đầu phun). Chuyển động: models/common.js
import * as THREE from 'three'
import { FONT, add, canvasTex, clipMat, clipPlane, drawStatusScreen, makeKit, paintTex, rbox } from './common.js'

/** Rồng chibi xanh ngọc – mẫu in */
function chibi(clip) {
  const g = new THREE.Group(), m = clipMat(clip)
  const teal = m(0x0d9488), cream = m(0xfde68a), coral = m(0xf97316), eyeM = m(0x0f172a), white = new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: [clip] })
  add(g, new THREE.SphereGeometry(0.45, 20, 20), teal, [0, 0.44, 0], null, [0.95, 1.05, 0.9])
  for (let i = 0; i < 5; i++) add(g, new THREE.SphereGeometry(0.24, 14, 10), cream, [0, 0.22 + i * 0.095, 0.29], null, [0.85, 0.34, 0.55])
  const head = new THREE.Group(); head.position.set(0, 0.96, 0.06); g.add(head)
  add(head, new THREE.SphereGeometry(0.46, 20, 20), teal, null, null, [1.06, 0.95, 0.96])
  add(head, new THREE.SphereGeometry(0.24, 16, 14), cream, [0, -0.06, 0.35], null, [1.1, 0.68, 0.85])
  ;[-0.2, 0.2].forEach((ex) => { add(head, new THREE.SphereGeometry(0.135, 14, 14), eyeM, [ex, 0.08, 0.39], null, [0.95, 1.15, 0.72]); add(head, new THREE.SphereGeometry(0.04, 8, 8), white, [ex - 0.035, 0.13, 0.48]) })
  ;[-0.24, 0.24].forEach((hx, i) => add(head, new THREE.ConeGeometry(0.1, 0.32, 12), coral, [hx, 0.4, -0.04], [0, 0, i ? -0.36 : 0.36]))
  ;[-0.32, 0.32].forEach((fx) => add(g, new THREE.SphereGeometry(0.18, 12, 12), coral, [fx, 0.15, 0.14], null, [0.9, 0.72, 1.16]))
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.32), new THREE.Vector3(0.28, 0.16, -0.56), new THREE.Vector3(0.52, 0.24, -0.34), new THREE.Vector3(0.48, 0.4, -0.08)])
  add(g, new THREE.TubeGeometry(tail, 16, 0.1, 8, false), teal)
  return g
}

export function buildA1Mini() {
  const root = new THREE.Group(), clip = clipPlane()
  const light = new THREE.MeshStandardMaterial({ color: 0xd8dce2, roughness: 0.34, metalness: 0.08 })
  const alu = new THREE.MeshStandardMaterial({ color: 0xc2c8d1, roughness: 0.24, metalness: 0.62 })
  const mid = new THREE.MeshStandardMaterial({ color: 0x8d95a0, roughness: 0.4, metalness: 0.22 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.48, metalness: 0.2 })
  const screen = canvasTex(512, 300)

  // Đế: khối bàn in bên trái + cánh phải chứa điện tử, màn hình, chân trụ Z
  add(root, rbox(2.65, 0.56, 2.7, 0.14, 3), light, [-0.62, 0.34, 0])
  add(root, rbox(1.75, 0.62, 2.55, 0.14, 3), light, [1.22, 0.37, 0.04])
  add(root, rbox(4.0, 0.1, 2.55, 0.05, 2), dark, [0.25, 0.05, 0.02])
  add(root, new THREE.PlaneGeometry(1.48, 0.52), new THREE.MeshBasicMaterial({ map: paintTex(512, 200, (x) => {
    x.fillStyle = '#cbd0d6'; x.fillRect(0, 0, 512, 200); x.fillStyle = '#334155'
    for (let r = 0; r < 4; r++) for (let c = 0; c < 14; c++) x.fillRect(36 + c * 18, 42 + r * 28, 9, 18)
    x.fillStyle = '#1e293b'; x.fillRect(320, 74, 34, 48); x.fillRect(374, 72, 32, 54); x.fillRect(424, 72, 32, 54)
  }) }), [2.105, 0.37, 0.16], [0, Math.PI / 2, 0])
  add(root, rbox(1.38, 0.72, 0.24, 0.08, 3), light, [0.95, 0.45, 1.32], [-0.68, 0, 0])
  add(root, new THREE.PlaneGeometry(1.2, 0.58), dark, [0.95, 0.52, 1.41], [-0.68, 0, 0])
  add(root, new THREE.PlaneGeometry(1.12, 0.52), new THREE.MeshBasicMaterial({ map: screen.t }), [0.95, 0.525, 1.416], [-0.68, 0, 0])

  // Bàn in (ray Y + tấm PEI đen) + mẫu in + vòng sáng lớp in
  ;[-1.08, -0.18].forEach((rx) => add(root, rbox(0.14, 0.14, 2.25, 0.03, 2), alu, [rx, 0.68, 0]))
  const bed = new THREE.Group(); bed.position.set(-0.62, 0.92, 0); root.add(bed)
  add(bed, rbox(1.75, 0.12, 1.68, 0.04, 2), dark, [0, -0.07, 0])
  add(bed, rbox(2.38, 0.08, 2.38, 0.05, 2), new THREE.MeshStandardMaterial({ color: 0x1d232b, roughness: 0.72, metalness: 0.25 }), [0, 0.04, 0])
  add(bed, rbox(1.85, 0.03, 0.14, 0.015, 2), mid, [0, 0.045, 1.18])
  const fig = chibi(clip); fig.position.set(0, 0.08, 0); bed.add(fig)
  const ring = add(bed, new THREE.TorusGeometry(0.58, 0.016, 8, 40), new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.8 }), [0, 0.35, 0], [Math.PI / 2, 0, 0])

  // Trụ Z bên phải + nắp + ray + ốc + giá treo nhựa
  add(root, rbox(0.88, 3.85, 0.92, 0.14, 3), alu, [1.42, 2.52, -0.15])
  add(root, rbox(0.92, 0.28, 0.96, 0.1, 2), dark, [1.42, 4.46, -0.15])
  add(root, new THREE.BoxGeometry(0.24, 3.55, 0.08), mid, [1.18, 2.48, 0.33])
  const boltG = new THREE.CylinderGeometry(0.036, 0.036, 0.04, 10)
  for (let i = 0; i < 7; i++) add(root, boltG, dark, [1.18, 1.05 + i * 0.48, 0.37], [Math.PI / 2, 0, 0])
  add(root, rbox(0.68, 0.14, 0.16, 0.05, 2), light, [0.84, 3.92, 0.22])

  // Trục X (cả cụm chạy lên xuống) + nhãn + gạt mũi
  const xg = new THREE.Group(); xg.position.set(0, 2.15, 0); root.add(xg)
  add(xg, rbox(1.42, 0.86, 0.72, 0.12, 3), light, [1.52, 0, 0.24])
  add(xg, new THREE.PlaneGeometry(1.16, 0.5), new THREE.MeshBasicMaterial({ map: paintTex(512, 220, (x) => {
    x.fillStyle = '#d4d8de'; x.fillRect(0, 0, 512, 220); x.fillStyle = '#334155'; x.font = `700 42px ${FONT}`; x.fillText('Bambu', 38, 92); x.fillText('Lab', 38, 138)
    x.fillStyle = '#1e293b'; x.font = `800 108px ${FONT}`; x.fillText('A1', 218, 136)
    x.strokeStyle = '#64748b'; x.lineWidth = 4; x.strokeRect(365, 92, 108, 44); x.fillStyle = '#475569'; x.font = `800 28px ${FONT}`; x.textAlign = 'center'; x.fillText('MINI', 419, 124)
  }) }), [1.52, 0, 0.605])
  add(xg, rbox(3.48, 0.38, 0.32, 0.06, 2), alu, [-0.72, 0, 0.28])
  const xbG = new THREE.CylinderGeometry(0.032, 0.032, 0.04, 8)
  for (let i = 0; i < 6; i++) add(xg, xbG, mid, [-2.1 + i * 0.58, 0, 0.44], [Math.PI / 2, 0, 0])
  add(xg, rbox(0.28, 0.44, 0.38, 0.06, 2), mid, [-2.46, 0, 0.28])
  add(xg, rbox(0.14, 0.56, 0.16, 0.03, 2), mid, [-2.54, -0.34, 0.28], [0, 0, -0.36])
  add(xg, rbox(0.76, 0.22, 0.42, 0.05, 2), dark, [-2.46, -0.62, 0.3])
  add(xg, new THREE.BoxGeometry(0.14, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0xf59e0b }), [-2.62, -0.62, 0.515])

  // Đầu in: vỏ xám, mặt trước, vòng LED (đèn trạng thái), cụm tản nhiệt "CAUTION HOT", vòi đồng, tháp nạp nhựa, dây cáp
  const th = new THREE.Group(); th.position.set(-0.62, 0, 0.56); xg.add(th)
  add(th, rbox(0.84, 1.08, 0.62, 0.14, 3), light)
  add(th, new THREE.PlaneGeometry(0.72, 0.96), new THREE.MeshBasicMaterial({ map: paintTex(320, 420, (x) => {
    x.fillStyle = '#d8dce2'; x.fillRect(0, 0, 320, 420); x.fillStyle = '#1f2937'; x.beginPath(); x.arc(160, 178, 66, 0, Math.PI * 2); x.fill()
    x.fillStyle = '#64748b'; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.beginPath(); x.arc(248 + c * 12, 290 + r * 12, 3.2, 0, Math.PI * 2); x.fill() }
    x.fillStyle = '#334155'; x.font = `800 32px ${FONT}`; x.textAlign = 'center'; x.fillText('Bambu Lab', 160, 326)
  }) }), [0, 0.02, 0.315])
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 })
  add(th, new THREE.TorusGeometry(0.155, 0.026, 10, 28), ledMat, [0, 0.08, 0.326])
  add(th, rbox(0.76, 0.3, 0.52, 0.08, 2), dark, [0, -0.62, -0.02])
  add(th, new THREE.PlaneGeometry(0.38, 0.19), new THREE.MeshBasicMaterial({ map: paintTex(256, 128, (x) => {
    x.fillStyle = '#1e293b'; x.fillRect(0, 0, 256, 128); x.strokeStyle = '#f59e0b'; x.lineWidth = 6; x.lineCap = 'round'
    for (let i = -1; i <= 1; i++) { const cx = 128 + i * 24; x.beginPath(); x.moveTo(cx, 62); x.quadraticCurveTo(cx - 10, 44, cx, 28); x.stroke() }
    x.fillStyle = '#f59e0b'; x.font = `800 24px ${FONT}`; x.textAlign = 'center'; x.fillText('CAUTION HOT', 128, 102)
  }) }), [0, -0.62, 0.245])
  add(th, new THREE.ConeGeometry(0.068, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }), [0, -0.84, -0.06], [Math.PI, 0, 0])
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 }), glow = add(th, new THREE.SphereGeometry(0.055, 10, 10), glowMat, [0, -0.92, -0.06])
  add(th, new THREE.CylinderGeometry(0.11, 0.12, 0.48, 14), alu, [-0.16, 0.74, 0.02])
  add(th, new THREE.CylinderGeometry(0.125, 0.125, 0.08, 14), dark, [-0.16, 0.99, 0.02])
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.08, 0.54, -0.05), new THREE.Vector3(0.18, 2.15, -0.1), new THREE.Vector3(1.18, 2.38, -0.12), new THREE.Vector3(1.88, 1.25, -0.16), new THREE.Vector3(2.15, -0.95, -0.25)])
  add(th, new THREE.TubeGeometry(cable, 32, 0.042, 8, false), new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.72 }))

  const kit = makeKit({ root, clip, bed, fig, ring, glow, glowMat, headX: th, headY: [xg], bedTop: 1.01, figH: 1.38, leds: [ledMat],
    draw: (st, pct, info) => drawStatusScreen(screen, { st, pct, hex: info.hex, live: info.live, brand: 'A1 mini' }),
    m: { cx: -0.62, amp: 0.46, lift: 0.9, parkX: -2.18, parkLift: 1.45, maxY: 3.45, idleY: 3.3, bedAmp: 0.18 } })
  kit.setStatus('idle')
  return kit
}
