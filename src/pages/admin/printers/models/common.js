// Phần dùng chung cho các mô hình máy in 3D (Kobra X, A1 Mini, SparkX i7):
// hộp bo góc, ảnh vẽ bằng canvas, màn hình trạng thái, và "bộ chuyển động" theo trạng thái máy.
// Quy tắc chung (không có số giả): tiến độ = tiến độ ƯỚC TÍNH của đơn; nhiệt độ hiện "—" vì chưa kết nối máy.
import * as THREE from 'three'

export const FONT = '"Be Vietnam Pro", system-ui, sans-serif'
export const ST_TEXT = { printing: 'ĐANG IN', paused: 'TẠM DỪNG', error: 'LỖI', idle: 'SẴN SÀNG', maintenance: 'BẢO TRÌ', offline: 'TẮT' }
export const isWork = (st) => st === 'printing' || st === 'paused' || st === 'error'

/** Hộp bo góc (giống bản gốc) */
export function rbox(w, h, d, radius = 0.08, smooth = 3) {
  const s = new THREE.Shape(), hw = w / 2 - radius, hh = h / 2 - radius
  s.absarc(hw, hh, radius, 0, Math.PI / 2, false); s.absarc(-hw, hh, radius, Math.PI / 2, Math.PI, false)
  s.absarc(-hw, -hh, radius, Math.PI, Math.PI * 1.5, false); s.absarc(hw, -hh, radius, Math.PI * 1.5, Math.PI * 2, false)
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - radius * 2), bevelEnabled: true, bevelSegments: smooth, steps: 1, bevelSize: radius, bevelThickness: radius })
  g.center(); return g
}
/** Canvas + texture để vẽ chữ / hình */
export const canvasTex = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { c, ctx: c.getContext('2d'), t } }
/** Ảnh tĩnh vẽ 1 lần: draw(ctx, w, h) */
export const paintTex = (w, h, draw) => { const k = canvasTex(w, h); draw(k.ctx, w, h); k.t.needsUpdate = true; return k.t }
/** Hàm thêm khối nhanh: add(cha, hình, vật liệu, [x,y,z], [xoay x,y,z], [scale]) */
export const add = (parent, geo, mat, p, r, s) => { const x = new THREE.Mesh(geo, mat); if (p) x.position.set(...p); if (r) x.rotation.set(...r); if (s) x.scale.set(...s); parent.add(x); return x }

/** Màn hình cảm ứng chính: trạng thái + % (ước tính theo lịch, hoặc số thật khi có live = số liệu từ cầu nối LAN), nhiệt độ thật hoặc "—" */
export function drawStatusScreen(k, { st, pct, hex, brand, brandColor = '#94a3b8', live }) {
  const x = k.ctx, w = k.c.width, h = k.c.height, col = hex || '#10b981', p = Math.round(pct * 100), work = isWork(st)
  x.fillStyle = '#090d16'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,0.06)'; x.fillRect(0, 0, w, 56)
  x.fillStyle = col; x.beginPath(); x.arc(34, 28, 9, 0, Math.PI * 2); x.fill()
  x.font = `800 27px ${FONT}`; x.textAlign = 'left'; x.fillText(ST_TEXT[st] || '', 54, 38)
  x.fillStyle = brandColor; x.font = `800 24px ${FONT}`; x.textAlign = 'right'; x.fillText(brand, w - 26, 37)
  x.fillStyle = '#ffffff'; x.font = `800 ${work ? 84 : 56}px ${FONT}`; x.textAlign = 'left'; x.fillText(work ? `${live ? '' : '~'}${p}%` : '—', 28, 150)
  x.fillStyle = '#94a3b8'; x.font = `700 22px ${FONT}`; x.textAlign = 'right'; x.fillText(`Vòi: ${live?.nz ?? '—'}${live?.nz != null ? '°' : ''}`, w - 26, 112); x.fillText(`Bàn: ${live?.bed ?? '—'}${live?.bed != null ? '°' : ''}`, w - 26, 146)
  x.fillStyle = '#1e293b'; x.fillRect(28, h - 108, w - 56, 26); if (work) { x.fillStyle = col; x.fillRect(28, h - 108, (w - 56) * pct, 26) }
  x.fillStyle = '#64748b'; x.font = `600 20px ${FONT}`; x.textAlign = 'left'; x.fillText(live ? 'Số liệu thật từ máy (LAN)' : work ? 'Tiến độ ước tính · chưa kết nối máy' : 'Chưa kết nối máy', 28, h - 40)
  k.t.needsUpdate = true
}

/** Mặt phẳng cắt để "in dần" mẫu in + vật liệu có cắt */
export const clipPlane = () => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
export const clipMat = (clip) => (hex) => new THREE.MeshStandardMaterial({ color: hex, roughness: 0.32, metalness: 0.05, clippingPlanes: [clip], side: THREE.DoubleSide })

/** Bộ chuyển động chung. cfg:
 *  root, clip, bed (nhóm bàn in trượt trước/sau), fig (mẫu in), ring (vòng sáng lớp in), glow/glowMat (điểm sáng đầu phun),
 *  headX (nhóm chạy ngang), headY: [các nhóm chạy lên xuống cùng đầu in], spool: { group, mat, base } (cuộn quay, đổi màu theo đơn),
 *  bedTop, figH (cao mẫu in), m: { cx, amp, lift, parkX, parkLift, maxY, idleY, bedAmp }, leds: [vật liệu đèn trạng thái],
 *  draw(st, pct, info) vẽ màn hình, frame(t, st) hiệu ứng riêng mỗi khung hình (trả về true nếu cần vẽ tiếp) */
export function makeKit(cfg) {
  const { root, clip, bed, fig, ring, glow, glowMat, headX, headY, spool, bedTop, figH, m, leds = [], draw, frame } = cfg
  let st = 'idle', pct = 0, info = {}
  const tgt = { x: m.cx, y: m.idleY, bz: 0 }, v = new THREE.Vector3()

  function setStatus(state, p = 0, i = {}) {
    st = state; pct = Math.max(0, Math.min(1, p || 0)); info = i
    if (spool) spool.mat.color.set(i.spool || spool.base)
    leds.forEach((mt) => { const c = new THREE.Color(i.hex || '#38bdf8'); if (st === 'offline') c.multiplyScalar(0.25); if (mt.emissive) { mt.emissive.copy(c); mt.emissiveIntensity = 1.4 } else mt.color.copy(c) })
    fig.visible = isWork(st); ring.visible = st === 'printing' && pct > 0.01 && pct < 1
    ring.material.color.set(i.spool || i.hex || '#f97316'); if (glow) glow.visible = st === 'printing'
    draw?.(st, pct, info)
  }

  /** Mỗi khung hình. Trả về true nếu cần vẽ tiếp (đang in, hoặc đầu in còn đang di chuyển) */
  function tick(dt, t) {
    const cut = bedTop + figH * pct
    v.set(0, cut, 0); root.localToWorld(v); clip.constant = v.y // cắt theo toạ độ thế giới (máy đã thu nhỏ, đặt lên kệ)
    ring.position.y = Math.max(0.08, cut - bedTop + 0.06)
    if (st === 'printing') {
      tgt.x = m.cx + Math.sin(t * 2.85) * m.amp; tgt.y = cut + m.lift; tgt.bz = Math.sin(t * 2) * m.bedAmp
      if (spool) spool.group.rotation.x += dt * 1.35
      if (glow) { const pulse = 0.5 + 0.5 * Math.sin(t * 9); glowMat.color.setHex(pulse > 0.5 ? 0xf97316 : 0xfde047); glow.scale.setScalar(0.8 + pulse * 0.5) }
    } else if (st === 'paused' || st === 'error') { tgt.x = m.parkX; tgt.y = Math.min(m.maxY, cut + m.parkLift); tgt.bz = 0 }
    else { tgt.x = m.cx; tgt.y = m.idleY; tgt.bz = 0 }
    const k = Math.min(1, dt * 8.4), kb = Math.min(1, dt * 4.8)
    headX.position.x += (tgt.x - headX.position.x) * k
    const y = headY[0].position.y + (tgt.y - headY[0].position.y) * k; headY.forEach((g) => { g.position.y = y })
    bed.position.z += (tgt.bz - bed.position.z) * kb
    const more = frame ? frame(t, st, dt) : false
    return more || st === 'printing' || Math.abs(tgt.x - headX.position.x) + Math.abs(tgt.y - y) + Math.abs(tgt.bz - bed.position.z) > 0.002
  }

  function dispose() {
    root.traverse((o) => { o.geometry?.dispose(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach((mt) => { mt.map?.dispose(); mt.dispose() }) })
  }
  return { object: root, setStatus, tick, dispose }
}
