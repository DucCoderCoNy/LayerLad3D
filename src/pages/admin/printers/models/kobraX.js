// Mô hình 3D Anycubic Kobra X (đầu in ACE Gen 2, 4 cuộn nhựa) – chuyển từ bản dựng của bạn (mo-hinh-goc/anycubic_kobra_x_chibi_3d_showcase.html).
// Đã bỏ số giả: không còn nhiệt độ cố định, không tự tăng %. Tiến độ (độ cao con rồng) = tiến độ ƯỚC TÍNH của đơn đang in; nhiệt độ hiện "—".
// Đã làm nhẹ để đặt nhiều máy trên kệ: không đổ bóng, không dùng đèn thật ở đầu phun (thay bằng điểm phát sáng).
import * as THREE from 'three'

const SPOOLS = [{ id: 1, color: 0x6d28d9, x: -1.78 }, { id: 2, color: 0x38bdf8, x: -0.78 }, { id: 3, color: 0xdb2777, x: 0.78 }, { id: 4, color: 0xf97316, x: 1.78 }]
const BED_TOP_Y = 0.79, MODEL_HEIGHT = 1.42
const FONT = '"Be Vietnam Pro", system-ui, sans-serif'

function rbox(w, h, d, radius = 0.08, smooth = 3) {
  const s = new THREE.Shape(), hw = w / 2 - radius, hh = h / 2 - radius
  s.absarc(hw, hh, radius, 0, Math.PI / 2, false); s.absarc(-hw, hh, radius, Math.PI / 2, Math.PI, false)
  s.absarc(-hw, -hh, radius, Math.PI, Math.PI * 1.5, false); s.absarc(hw, -hh, radius, Math.PI * 1.5, Math.PI * 2, false)
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - radius * 2), bevelEnabled: true, bevelSegments: smooth, steps: 1, bevelSize: radius, bevelThickness: radius })
  g.center(); return g
}
const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, ctx: c.getContext('2d'), t } }
function textTex(text, bg, fg, size) {
  const k = canvasTex(512, 128); k.ctx.fillStyle = bg; k.ctx.fillRect(0, 0, 512, 128); k.ctx.fillStyle = fg
  k.ctx.font = `800 ${size}px ${FONT}`; k.ctx.textAlign = 'center'; k.ctx.textBaseline = 'middle'; k.ctx.fillText(text, 256, 66); return k.t
}
function endcapTex() {
  const k = canvasTex(256, 256), x = k.ctx; x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 256)
  x.fillStyle = '#334155'; x.font = `700 22px ${FONT}`; x.fillText('ANYCUBIC', 26, 118); x.font = `600 18px ${FONT}`; x.fillText('KOBRA', 26, 144)
  x.fillStyle = '#ea580c'; x.font = `800 96px ${FONT}`; x.textAlign = 'right'; x.fillText('X', 232, 152); return k.t
}

/** Con rồng chibi 4 màu – "vật đang in", bị cắt theo mặt phẳng clip để hiện in dần từng lớp */
function dragon(clip) {
  const g = new THREE.Group(), planes = [clip]
  const m = (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32, metalness: 0.05, clippingPlanes: planes, side: THREE.DoubleSide })
  const purple = m(0x6d28d9), blue = m(0x38bdf8), pink = m(0xdb2777), orange = m(0xf97316), eyeM = m(0x0f172a), white = new THREE.MeshBasicMaterial({ color: 0xffffff, clippingPlanes: planes })
  const add = (parent, geo, mat, p, s, r) => { const x = new THREE.Mesh(geo, mat); if (p) x.position.set(...p); if (s) x.scale.set(...s); if (r) x.rotation.set(...r); parent.add(x); return x }
  add(g, new THREE.SphereGeometry(0.46, 20, 20), purple, [0, 0.44, 0], [0.95, 1.05, 0.88])
  for (let i = 0; i < 6; i++) { const t = i / 5; add(g, new THREE.SphereGeometry(0.25, 14, 10), i % 2 ? orange : blue, [0, 0.2 + i * 0.085, 0.28 + Math.sin(t * Math.PI) * 0.06], [0.84 + Math.sin(t * Math.PI) * 0.3, 0.34, 0.55]) }
  const head = new THREE.Group(); head.position.set(0, 0.96, 0.08); g.add(head)
  add(head, new THREE.SphereGeometry(0.48, 20, 20), purple, null, [1.06, 0.96, 0.98])
  add(head, new THREE.SphereGeometry(0.26, 16, 16), pink, [0, -0.06, 0.35], [1.1, 0.7, 0.9])
  ;[-0.22, 0.22].forEach((ex) => { add(head, new THREE.SphereGeometry(0.145, 14, 14), eyeM, [ex, 0.08, 0.4], [0.95, 1.15, 0.75]); add(head, new THREE.SphereGeometry(0.044, 8, 8), white, [ex - 0.04, 0.14, 0.5]) })
  ;[-0.26, 0.26].forEach((hx, i) => add(head, new THREE.ConeGeometry(0.11, 0.34, 12), orange, [hx, 0.42, -0.04], null, [-0.18, 0, i ? -0.38 : 0.38]))
  ;[-0.36, 0.36].forEach((fx) => { add(g, new THREE.SphereGeometry(0.19, 12, 12), blue, [fx, 0.16, 0.16], [0.9, 0.78, 1.18]); add(g, new THREE.SphereGeometry(0.055, 8, 8), orange, [fx, 0.08, 0.36]) })
  ;[-0.38, 0.38].forEach((wx, i) => add(g, new THREE.SphereGeometry(0.24, 12, 12), pink, [wx, 0.56, -0.28], [0.32, 1.05, 0.72], [-0.25, 0, i ? -0.45 : 0.45]))
  const tail = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.32), new THREE.Vector3(0.28, 0.16, -0.58), new THREE.Vector3(0.55, 0.22, -0.35), new THREE.Vector3(0.52, 0.38, -0.08)])
  add(g, new THREE.TubeGeometry(tail, 16, 0.11, 8, false), blue)
  add(g, new THREE.ConeGeometry(0.08, 0.18, 10), orange, [0.52, 0.44, -0.02], null, [0.5, 0, 0])
  return g
}

/** Dựng máy. Trả về { object, setStatus(state, pct, info), tick(dt, t) → còn đang chuyển động?, dispose() } */
export function buildKobraX() {
  const root = new THREE.Group(), clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.04 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.16 })
  const alu = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.25, metalness: 0.68 })
  const grey = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.36, metalness: 0.24 })
  const add = (parent, geo, mat, p, r) => { const x = new THREE.Mesh(geo, mat); if (p) x.position.set(...p); if (r) x.rotation.set(...r); parent.add(x); return x }
  const mini = canvasTex(512, 280), ace = canvasTex(256, 384)

  // Đế trắng bo tròn + khe gió + nút nguồn (đèn trạng thái)
  add(root, rbox(3.28, 0.56, 2.86, 0.22, 4), white, [0, 0.38, 0])
  add(root, rbox(3.1, 0.18, 2.68, 0.08, 2), dark, [0, 0.11, 0])
  for (let i = -2; i <= 2; i++) if (i) add(root, new THREE.BoxGeometry(0.18, 0.04, 0.06), grey, [i * 0.38, 0.52, 1.41])
  const powerMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x38bdf8, emissiveIntensity: 0.8 })
  add(root, rbox(0.28, 0.1, 0.1, 0.04, 2), powerMat, [0, 0.42, 1.42])
  // Màn hình cảm ứng trước-phải (hiển thị trạng thái thật)
  add(root, rbox(0.36, 0.2, 0.42, 0.06, 2), alu, [1.56, 0.45, 0.88])
  add(root, rbox(1.16, 0.68, 0.12, 0.06, 3), grey, [1.94, 0.66, 1.18], [-0.36, -0.22, 0])
  add(root, new THREE.PlaneGeometry(1.04, 0.56), new THREE.MeshBasicMaterial({ map: mini.t }), [1.955, 0.68, 1.245], [-0.36, -0.22, 0])

  // Bàn in + con rồng + vòng sáng lớp đang in
  const bed = new THREE.Group(); bed.position.set(0, 0.72, 0); root.add(bed)
  add(bed, rbox(2.42, 0.09, 2.28, 0.05, 2), white)
  add(bed, rbox(2.3, 0.035, 2.16, 0.03, 2), new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.72, metalness: 0.28 }), [0, 0.052, 0])
  ;[-0.68, 0.68].forEach((bx) => add(bed, rbox(0.22, 0.22, 1.45, 0.04, 2), dark, [bx, -0.1, 0]))
  const drg = dragon(clip); drg.position.set(0, 0.07, 0); bed.add(drg)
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
  add(xr, new THREE.PlaneGeometry(0.46, 0.42), new THREE.MeshBasicMaterial({ map: endcapTex() }), [2.05, 0, 0.295])
  const cable = new THREE.CatmullRomCurve3([new THREE.Vector3(2.14, -0.25, 0.04), new THREE.Vector3(2.26, -1.05, -0.08), new THREE.Vector3(2.02, -1.78, -0.2), new THREE.Vector3(1.42, -1.9, -0.14)])
  add(xr, new THREE.TubeGeometry(cable, 20, 0.065, 8, false), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72 }))

  // Đầu in ACE Gen 2
  const head = new THREE.Group(); head.position.set(0, 2.38, 0.26); root.add(head)
  add(head, rbox(0.76, 1.05, 0.64, 0.14, 3), white)
  add(head, new THREE.PlaneGeometry(0.56, 0.68), new THREE.MeshBasicMaterial({ map: ace.t }), [0, 0.08, 0.326])
  add(head, new THREE.PlaneGeometry(0.6, 0.14), new THREE.MeshBasicMaterial({ map: textTex('ANYCUBIC', '#f8fafc', '#475569', 58) }), [0, -0.37, 0.326])
  add(head, rbox(0.36, 0.16, 0.28, 0.05, 2), grey, [0, 0.56, 0.02])
  add(head, new THREE.ConeGeometry(0.075, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 }), [0, -0.62, -0.05], [Math.PI, 0, 0])
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047 }), glow = add(head, new THREE.SphereGeometry(0.06, 10, 10), glowMat, [0, -0.72, -0.05])

  // 4 cuộn nhựa + giá + ống dẫn nhựa
  ;[-1.28, 1.28].forEach((hx) => {
    add(root, rbox(0.24, 1.55, 0.24, 0.06, 2), grey, [hx, 4.82, -0.05])
    add(root, rbox(1.42, 0.14, 0.16, 0.04, 2), grey, [hx, 5.15, -0.05])
    add(root, rbox(1.38, 0.08, 0.12, 0.03, 2), grey, [hx, 5.95, 0.08])
  })
  const flangeG = new THREE.CylinderGeometry(0.76, 0.76, 0.05, 28), flangeM = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.18 })
  const ribG = new THREE.BoxGeometry(0.56, 0.075, 0.12), ribM = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.5 })
  const tubeM = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.64, roughness: 0.15 })
  const spools = SPOOLS.map((cfg) => {
    const s = new THREE.Group(); s.position.set(cfg.x, 5.15, -0.05); root.add(s)
    add(s, flangeG, flangeM, [-0.27, 0, 0], [0, 0, Math.PI / 2]); add(s, flangeG, flangeM, [0.27, 0, 0], [0, 0, Math.PI / 2])
    const coil = add(s, new THREE.CylinderGeometry(0.68, 0.68, 0.48, 28), new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.34, metalness: 0.06 }), null, [0, 0, Math.PI / 2])
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; add(s, ribG, ribM, [0, Math.sin(a) * 0.44, Math.cos(a) * 0.44], [-a, 0, 0]) }
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(cfg.x, 5.95, 0.12), new THREE.Vector3(cfg.x * 0.55, 5.2, 0.46), new THREE.Vector3(cfg.x * 0.16, 3.85, 0.36), new THREE.Vector3(cfg.x * 0.05, 2.95, 0.3)])
    add(root, new THREE.TubeGeometry(curve, 20, 0.032, 6, false), tubeM)
    return { s, coil, base: cfg.color }
  })

  // ---- Trạng thái & chuyển động ----
  let st = 'idle', pct = 0, info = {}
  const tgt = { x: 0, y: 3.2, bz: 0 }, v = new THREE.Vector3()
  const ST_TEXT = { printing: 'ĐANG IN', paused: 'TẠM DỪNG', error: 'LỖI', idle: 'SẴN SÀNG', maintenance: 'BẢO TRÌ', offline: 'TẮT' }

  function drawScreens() {
    const x = mini.ctx, w = 512, col = info.hex || '#10b981', p = Math.round(pct * 100), work = st === 'printing' || st === 'paused' || st === 'error'
    x.fillStyle = '#090d16'; x.fillRect(0, 0, w, 280); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(0, 0, w, 58)
    x.fillStyle = col; x.beginPath(); x.arc(36, 29, 9, 0, Math.PI * 2); x.fill()
    x.font = `800 28px ${FONT}`; x.textAlign = 'left'; x.fillText(ST_TEXT[st] || '', 58, 39)
    x.fillStyle = '#ffffff'; x.font = `800 ${work ? 84 : 56}px ${FONT}`; x.fillText(work ? `~${p}%` : '—', 30, 150)
    x.fillStyle = '#94a3b8'; x.font = `700 22px ${FONT}`; x.textAlign = 'right'; x.fillText('Vòi: —', w - 26, 112); x.fillText('Bàn: —', w - 26, 146)
    x.fillStyle = '#1e293b'; x.fillRect(30, 188, w - 60, 26); if (work) { x.fillStyle = col; x.fillRect(30, 188, (w - 60) * pct, 26) }
    x.fillStyle = '#64748b'; x.font = `600 20px ${FONT}`; x.textAlign = 'left'; x.fillText(work ? 'Tiến độ ước tính · chưa kết nối máy' : 'Chưa kết nối máy', 30, 250)
    x.textAlign = 'right'; x.fillText('KOBRA X', w - 26, 250); mini.t.needsUpdate = true
    const a = ace.ctx, spHex = '#' + spools[0].coil.material.color.getHexString()
    a.fillStyle = '#090b10'; a.fillRect(0, 0, 256, 384)
    const gr = a.createLinearGradient(0, 0, 0, 140); gr.addColorStop(0, spHex + '55'); gr.addColorStop(1, 'rgba(9,11,16,0)'); a.fillStyle = gr; a.fillRect(0, 0, 256, 140)
    a.fillStyle = '#e2e8f0'; a.font = `800 28px ${FONT}`; a.textAlign = 'center'; a.fillText('ACE GEN 2', 128, 70)
    a.strokeStyle = 'rgba(255,255,255,0.2)'; a.lineWidth = 2; a.beginPath(); a.moveTo(38, 94); a.lineTo(218, 94); a.stroke()
    a.fillStyle = '#ffffff'; a.font = `italic 800 175px ${FONT}`; a.fillText('1', 128, 258)
    a.fillStyle = spHex; a.beginPath(); a.arc(70, 324, 10, 0, Math.PI * 2); a.fill()
    a.fillStyle = '#cbd5e1'; a.font = `700 18px ${FONT}`; a.textAlign = 'left'; a.fillText(st === 'printing' ? 'PRINTING' : st === 'paused' ? 'PAUSED' : st === 'error' ? 'ERROR' : 'READY', 90, 331)
    ace.t.needsUpdate = true
  }

  /** state: printing|paused|error|idle|maintenance|offline · p: 0..1 (ước tính) · i: { hex màu trạng thái, spool màu nhựa đơn đang in } */
  function setStatus(state, p = 0, i = {}) {
    st = state; pct = Math.max(0, Math.min(1, p || 0)); info = i
    spools[0].coil.material.color.set(i.spool || spools[0].base)
    powerMat.emissive.set(i.hex || '#38bdf8'); powerMat.emissiveIntensity = state === 'offline' ? 0.15 : 1.4
    const work = state === 'printing' || state === 'paused' || state === 'error'
    drg.visible = work; ring.visible = state === 'printing' && pct > 0.01 && pct < 1
    ring.material.color.set(i.spool || '#f97316'); glow.visible = state === 'printing'
    drawScreens()
  }

  /** Gọi mỗi khung hình. Trả về true nếu cần vẽ tiếp (đang in hoặc đầu in còn đang di chuyển) */
  function tick(dt, t) {
    const cut = BED_TOP_Y + MODEL_HEIGHT * pct
    v.set(0, cut, 0); root.localToWorld(v); clip.constant = v.y // mặt cắt theo toạ độ thế giới (máy đã được thu nhỏ, đặt lên kệ)
    ring.position.y = Math.max(0.08, cut - BED_TOP_Y + 0.06)
    if (st === 'printing') {
      tgt.x = Math.sin(t * 2.85) * 0.52; tgt.y = cut + 0.72; tgt.bz = Math.sin(t * 2) * 0.16
      spools[0].s.rotation.x += dt * 1.35
      const pulse = 0.5 + 0.5 * Math.sin(t * 9); glowMat.color.setHex(pulse > 0.5 ? 0xf97316 : 0xfde047); glow.scale.setScalar(0.8 + pulse * 0.5)
    } else if (st === 'paused' || st === 'error') { tgt.x = -1.42; tgt.y = Math.min(3.35, cut + 1.35); tgt.bz = 0.05 }
    else { tgt.x = 0; tgt.y = 3.2; tgt.bz = 0 }
    const k = Math.min(1, dt * 8.4), kb = Math.min(1, dt * 4.8)
    head.position.x += (tgt.x - head.position.x) * k; head.position.y += (tgt.y - head.position.y) * k; xr.position.y = head.position.y
    bed.position.z += (tgt.bz - bed.position.z) * kb
    return st === 'printing' || Math.abs(tgt.x - head.position.x) + Math.abs(tgt.y - head.position.y) + Math.abs(tgt.bz - bed.position.z) > 0.002
  }

  function dispose() {
    root.traverse((o) => { o.geometry?.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach((m) => { m.map?.dispose(); m.dispose() }) })
  }
  setStatus('idle')
  return { object: root, setStatus, tick, dispose }
}
