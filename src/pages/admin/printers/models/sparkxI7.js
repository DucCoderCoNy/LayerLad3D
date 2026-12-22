// Mô hình 3D SparkX i7 (khung nhôm 2 trụ, bàn in vàng đồng, cuộn nhựa trên nóc, dải đèn LED 7 màu ở đế) – chuyển từ bản dựng của bạn (mo-hinh-goc/sparkx_i7_3d_interactive.html).
// Đã bỏ số giả; đã làm nhẹ (không đổ bóng, không đèn thật ở đầu phun). Chuyển động: models/common.js
// Dải LED: đang in = 7 màu chạy; tạm dừng/lỗi = nhấp nháy theo màu trạng thái; khác = sáng đứng theo màu trạng thái (tắt máy = rất mờ).
import * as THREE from 'three'
import { FONT, add, canvasTex, clipMat, clipPlane, drawStatusScreen, makeKit, paintTex, rbox } from './common.js'

/** Chibi xanh lá – mẫu in */
function chibi(clip) {
  const g = new THREE.Group(), m = clipMat(clip)
  const lime = m(0x68d028), lightLime = m(0xd9f99d), emerald = m(0x059669), eyeM = m(0x0f172a), white = new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: [clip] })
  add(g, new THREE.SphereGeometry(0.45, 20, 20), lime, [0, 0.44, 0], null, [0.95, 1.04, 0.88])
  add(g, new THREE.SphereGeometry(0.28, 16, 16), lightLime, [0, 0.4, 0.31], null, [0.95, 1.05, 0.45])
  const head = new THREE.Group(); head.position.set(0, 0.98, 0.06); g.add(head)
  add(head, new THREE.SphereGeometry(0.48, 20, 20), lime, null, null, [1.06, 0.94, 0.96])
  ;[-0.3, 0.3].forEach((ex, i) => add(head, new THREE.ConeGeometry(0.14, 0.36, 12), emerald, [ex, 0.4, 0], [0, 0, i ? -0.34 : 0.34]))
  ;[-0.2, 0.2].forEach((ex) => { add(head, new THREE.SphereGeometry(0.135, 14, 14), eyeM, [ex, 0.06, 0.4], null, [0.95, 1.15, 0.72]); add(head, new THREE.SphereGeometry(0.042, 8, 8), white, [ex - 0.035, 0.12, 0.49]) })
  ;[-0.3, 0.3].forEach((fx) => add(g, new THREE.SphereGeometry(0.18, 12, 12), emerald, [fx, 0.15, 0.14], null, [0.92, 0.72, 1.16]))
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.32), new THREE.Vector3(0.28, 0.16, -0.56), new THREE.Vector3(0.52, 0.24, -0.34), new THREE.Vector3(0.48, 0.4, -0.08)])
  add(g, new THREE.TubeGeometry(tail, 16, 0.1, 8, false), lime)
  return g
}

export function buildSparkxI7() {
  const root = new THREE.Group(), clip = clipPlane()
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.05 })
  const alu = new THREE.MeshStandardMaterial({ color: 0xcfd6df, roughness: 0.24, metalness: 0.68 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.45, metalness: 0.22 })
  const mid = new THREE.MeshStandardMaterial({ color: 0x7c8694, roughness: 0.38, metalness: 0.2 })
  const screen = canvasTex(512, 300), rgb = canvasTex(512, 32)

  // Đế trắng + dải LED + màn hình trước-phải
  add(root, rbox(3.38, 0.54, 2.9, 0.2, 4), white, [0, 0.36, 0])
  add(root, rbox(3.15, 0.12, 2.68, 0.08, 2), dark, [0, 0.08, 0])
  add(root, new THREE.PlaneGeometry(2.58, 0.095), new THREE.MeshBasicMaterial({ map: rgb.t }), [0, 0.24, 1.455])
  add(root, rbox(0.42, 0.22, 0.44, 0.06, 2), white, [1.52, 0.46, 0.92])
  add(root, rbox(1.18, 0.68, 0.14, 0.06, 3), white, [1.88, 0.62, 1.24], [-0.52, -0.2, 0])
  add(root, new THREE.PlaneGeometry(1.06, 0.56), new THREE.MeshBasicMaterial({ map: screen.t }), [1.895, 0.65, 1.305], [-0.52, -0.2, 0])

  // Bàn in vàng đồng + nhãn "CAUTION HOT" + mẫu in + vòng sáng lớp in
  const bed = new THREE.Group(); bed.position.set(0, 0.8, 0); root.add(bed)
  add(bed, rbox(2.44, 0.1, 2.34, 0.05, 2), white)
  add(bed, new THREE.PlaneGeometry(2.1, 0.16), new THREE.MeshBasicMaterial({ map: paintTex(512, 72, (x) => {
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 512, 72); x.fillStyle = '#1e293b'; x.font = `800 28px ${FONT}`; x.fillText('▲ CAUTION HOT', 32, 46)
    x.fillStyle = '#64748b'; x.font = `700 22px ${FONT}`; x.textAlign = 'right'; x.fillText('260x260x255mm³', 480, 44)
  }) }), [0, 0, 1.176])
  add(bed, rbox(2.38, 0.04, 2.28, 0.03, 2), new THREE.MeshStandardMaterial({ color: 0xb59b57, roughness: 0.42, metalness: 0.58 }), [0, 0.068, 0])
  const fig = chibi(clip); fig.position.set(0, 0.088, 0); bed.add(fig)
  const ring = add(bed, new THREE.TorusGeometry(0.56, 0.016, 8, 40), new THREE.MeshBasicMaterial({ color: 0x68d028, transparent: true, opacity: 0.85 }), [0, 0.4, 0], [Math.PI / 2, 0, 0])

  // 2 trụ nhôm + nắp + chân + thanh ngang trên
  const pillar = rbox(0.4, 3.65, 0.42, 0.08, 2)
  ;[-1.72, 1.72].forEach((px) => {
    add(root, pillar, alu, [px, 2.24, -0.06]); add(root, rbox(0.44, 0.24, 0.46, 0.08, 2), dark, [px, 4.12, -0.06]); add(root, rbox(0.48, 0.56, 0.58, 0.09, 2), dark, [px, 0.42, -0.06])
  })
  add(root, rbox(3.48, 0.28, 0.34, 0.06, 2), alu, [0, 4.02, -0.06])

  // Giá treo + cuộn nhựa (quay khi in, đổi màu theo đơn) + ống nạp nhựa
  add(root, rbox(0.28, 1.65, 0.26, 0.06, 2), white, [0, 4.88, -0.06])
  add(root, rbox(0.9, 0.14, 0.22, 0.05, 2), white, [0.32, 5.56, -0.06])
  const sp = new THREE.Group(); sp.position.set(0.36, 5.05, 0.1); root.add(sp)
  const flangeG = new THREE.CylinderGeometry(0.84, 0.84, 0.05, 28), flangeM = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.52, roughness: 0.18, metalness: 0.1 })
  add(sp, flangeG, flangeM, [-0.32, 0, 0], [0, 0, Math.PI / 2]); add(sp, flangeG, flangeM, [0.32, 0, 0], [0, 0, Math.PI / 2])
  const coilMat = new THREE.MeshStandardMaterial({ color: 0x68d028, roughness: 0.32, metalness: 0.06 })
  add(sp, new THREE.CylinderGeometry(0.75, 0.75, 0.56, 28), coilMat, null, [0, 0, Math.PI / 2])
  const ribG = new THREE.BoxGeometry(0.68, 0.08, 0.12)
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; add(sp, ribG, mid, [0, Math.sin(a) * 0.44, Math.cos(a) * 0.44], [-a, 0, 0]) }
  const feed = new THREE.CatmullRomCurve3([new THREE.Vector3(0.36, 5.75, 0.14), new THREE.Vector3(0.18, 4.95, 0.36), new THREE.Vector3(0.06, 3.85, 0.32), new THREE.Vector3(0, 2.95, 0.28)])
  add(root, new THREE.TubeGeometry(feed, 20, 0.032, 6, false), new THREE.MeshStandardMaterial({ color: 0x86efac, transparent: true, opacity: 0.75 }))

  // Trục X (cả cụm chạy lên xuống) + gạt mũi bên phải + hộp "I7 SPARKX" bên trái + dây cáp
  const xg = new THREE.Group(); xg.position.set(0, 2.38, 0.02); root.add(xg)
  add(xg, rbox(3.46, 0.34, 0.28, 0.06, 2), alu)
  add(xg, new THREE.BoxGeometry(3.38, 0.12, 0.05), dark, [0, 0, 0.145])
  add(xg, rbox(0.42, 0.36, 0.38, 0.08, 2), white, [1.86, 0, 0.06])
  add(xg, rbox(0.2, 0.48, 0.2, 0.04, 2), mid, [1.72, -0.38, 0.18])
  add(xg, rbox(0.56, 0.16, 0.3, 0.04, 2), dark, [1.52, -0.58, 0.22])
  add(xg, rbox(0.68, 0.86, 0.56, 0.12, 3), white, [-1.98, 0.02, 0.1])
  add(xg, new THREE.PlaneGeometry(0.58, 0.72), new THREE.MeshBasicMaterial({ map: paintTex(256, 320, (x) => {
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 320); x.fillStyle = '#1e293b'; x.font = `800 92px ${FONT}`; x.textAlign = 'center'; x.fillText('I7', 128, 146)
    x.fillStyle = '#475569'; x.font = `800 38px ${FONT}`; x.fillText('SPARKX', 128, 206)
  }) }), [-1.98, 0.02, 0.386])
  const cableM = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.7 })
  add(xg, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.98, 0.45, 0.05), new THREE.Vector3(-1.82, 1.92, 0.02), new THREE.Vector3(-0.78, 2.02, 0.14), new THREE.Vector3(-0.08, 0.58, 0.18)]), 28, 0.036, 8, false), cableM)
  add(xg, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-2.06, -0.4, 0.06), new THREE.Vector3(-2.14, -1.25, -0.06), new THREE.Vector3(-1.82, -1.96, -0.18), new THREE.Vector3(-1.25, -2.02, -0.12)]), 20, 0.038, 8, false), cableM)

  // Đầu in trắng: mặt trước "SPARKX", khe gió 2 bên, đèn trạng thái, quạt, vòi đồng
  const th = new THREE.Group(); th.position.set(0, 0, 0.32); xg.add(th)
  add(th, rbox(0.76, 1.02, 0.58, 0.14, 3), white)
  add(th, new THREE.PlaneGeometry(0.66, 0.9), new THREE.MeshBasicMaterial({ map: paintTex(256, 360, (x) => {
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 360); x.fillStyle = '#181f2a'; x.beginPath(); x.arc(128, 145, 42, 0, Math.PI * 2); x.fill()
    x.fillStyle = '#1e293b'; x.font = `800 34px ${FONT}`; x.textAlign = 'center'; x.fillText('SPARKX', 128, 304)
  }) }), [0, 0.02, 0.296])
  const louver = new THREE.MeshBasicMaterial({ map: paintTex(256, 320, (x) => {
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 320); x.strokeStyle = '#334155'; x.lineWidth = 10; x.lineCap = 'round'
    for (let i = 0; i < 6; i++) { const y = 70 + i * 32; x.beginPath(); x.moveTo(46, y + 26); x.lineTo(132, y - 6); x.stroke() }
  }) })
  add(th, new THREE.PlaneGeometry(0.46, 0.74), louver, [0.386, 0.02, 0], [0, Math.PI / 2, 0]); add(th, new THREE.PlaneGeometry(0.46, 0.74), louver, [-0.386, 0.02, 0], [0, -Math.PI / 2, 0])
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x68d028 })
  add(th, new THREE.CircleGeometry(0.088, 20), ledMat, [0, 0.09, 0.305])
  add(th, rbox(0.68, 0.24, 0.48, 0.06, 2), dark, [0, -0.58, -0.02])
  add(th, new THREE.ConeGeometry(0.068, 0.18, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }), [0, -0.76, -0.04], [Math.PI, 0, 0])
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xd9f99d }), glow = add(th, new THREE.SphereGeometry(0.055, 10, 10), glowMat, [0, -0.84, -0.04])

  // Dải LED ở đế
  let hex = '#38bdf8', last = -1
  const paintRgb = (t, st) => {
    const x = rgb.ctx, w = 512, h = 32
    if (st === 'printing') { const g = x.createLinearGradient(0, 0, w, 0), sh = (t * 90) % 360; for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${(sh + i * 60) % 360}, 95%, 58%)`); x.fillStyle = g; x.fillRect(0, 0, w, h) }
    else { x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, h); x.globalAlpha = st === 'offline' ? 0.15 : st === 'paused' || st === 'error' ? 0.55 + 0.45 * Math.sin(t * 3.5) : 0.9; x.fillStyle = hex; x.fillRect(0, 0, w, h); x.globalAlpha = 1 }
    rgb.t.needsUpdate = true
  }
  const kit = makeKit({ root, clip, bed, fig, ring, glow, glowMat, headX: th, headY: [xg], bedTop: 0.88, figH: 1.44, leds: [ledMat],
    spool: { group: sp, mat: coilMat, base: 0x68d028 },
    draw: (st, pct, info) => { hex = info.hex || hex; drawStatusScreen(screen, { st, pct, hex: info.hex, live: info.live, brand: 'SPARKX i7', brandColor: '#68d028' }); paintRgb(0, st) },
    frame: (t, st) => { if (st !== 'printing' && st !== 'paused' && st !== 'error') return false; if (t - last > 0.05) { last = t; paintRgb(t, st) } return true },
    m: { cx: 0, amp: 0.48, lift: 0.82, parkX: 1.38, parkLift: 1.35, maxY: 3.45, idleY: 3.3, bedAmp: 0.18 } })
  kit.setStatus('idle')
  return kit
}
