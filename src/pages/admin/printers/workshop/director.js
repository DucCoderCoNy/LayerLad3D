// "Đạo diễn" của Xưởng 3D: 11 hành động của 2 nhân vật chibi (giữ như bản thiết kế gốc) + phản ứng khi bấm vào nhân vật.
// CHỈ LÀ HOẠT ẢNH: không đổi trạng thái máy, không đổi màu nhựa, không có nhiệt độ giả. Máy đi tới là máy thật trên kệ.

export const ACTIONS = {
  auto: { icon: '✨', label: 'Tự động', badge: 'TỰ ĐỘNG', desc: 'Chàng kỹ thuật viên lần lượt đi tới từng máy thật trên kệ: thêm nhựa → đổi nhựa → bấm màn hình → kiểm tra mẫu.' },
  load: { icon: '🧵', label: 'Thêm nhựa', badge: 'THÊM NHỰA', desc: 'Bê cuộn nhựa tới máy {p}.' },
  swap: { icon: '🔁', label: 'Đổi nhựa', badge: 'ĐỔI NHỰA', desc: 'Mang cuộn màu khác tới thay cho máy {p} (chỉ minh hoạ, màu máy không đổi).' },
  power: { icon: '⚡', label: 'Bật máy', badge: 'BẬT MÁY', desc: 'Bấm màn hình máy {p} (chỉ minh hoạ, không đổi trạng thái máy).' },
  inspect: { icon: '🔍', label: 'Kiểm mẫu', badge: 'KIỂM TRA MẪU', desc: 'Cầm mẫu in của máy {p} lên kiểm tra và vui mừng.' },
  eat: { icon: '🍚', label: 'Ăn cơm', badge: 'ĂN CƠM', desc: 'Hai bạn chibi ngồi bàn ăn cơm vui vẻ.' },
  rest: { icon: '🛏️', label: 'Nghỉ ngơi', badge: 'NGHỈ NGƠI', desc: 'Hai bạn nằm trên giường lướt điện thoại rồi ngủ say.' },
  stress: { icon: '💢', label: 'Xả stress', badge: 'XẢ STRESS', desc: 'Cô gái quát mắng rồi cốc 1 cái vào đầu chàng trai!' },
  flirt: { icon: '💖', label: 'Tán tỉnh', badge: 'TÁN TỈNH', desc: 'Chàng trai tới gần bàn máy tính thả tim tán tỉnh cô gái!' },
  tease: { icon: '😜', label: 'Trêu ghẹo', badge: 'TRÊU GHẸO', desc: 'Chàng trai chạy tới trêu ghẹo khiến cô gái bực mình!' },
  cook: { icon: '🍳', label: 'Nấu ăn', badge: 'NẤU ĂN', desc: 'Chàng trai nhặt rau, cô gái đảo chảo… rồi chảo bốc cháy!' },
}
export const AUTO_SEQ = ['load', 'swap', 'power', 'inspect']
export const TASK_LEN = 5.5
const AT_PRINTER = ['load', 'swap', 'power', 'inspect']
const GIRL_AWAY = ['eat', 'rest', 'stress', 'cook'] // các việc cô gái rời bàn máy tính
const FIXED = ['eat', 'rest', 'stress', 'cook'] // các việc đặt thẳng nhân vật vào chỗ (không đi bộ)
const SEAT = -Math.PI / 2 + 0.15

/** boy, gs (bàn + cô gái), lv (góc sinh hoạt), world (group chứa tất cả), L (bố cục kệ) */
export function createDirector({ boy, gs, lv, world, L }) {
  const st = { mode: 'auto', task: 'load', timer: 0, autoIdx: 0, idx: -1, targets: [], palette: [], onTask: null, poke: null, swapDone: false }
  const target = () => st.targets[st.idx] || null
  const girl = gs.girl
  const home = () => { if (girl.parent !== gs.station) gs.station.add(girl); girl.position.set(0, 0.96, 1.05); girl.rotation.set(0, Math.PI, 0) }
  const away = (x, y, z, rx, ry) => { if (girl.parent !== world) world.add(girl); girl.position.set(x, y, z); girl.rotation.set(rx, ry, 0); gs.leftLeg.rotation.x = 0; gs.rightLeg.rotation.x = 0 }
  const place = (x, y, z, rx, ry) => { boy.root.position.set(x, y, z); boy.root.rotation.set(rx, ry, 0); boy.targetPos.set(x, y, z); boy.targetRotY = ry; boy.leftLeg.rotation.x = 0; boy.rightLeg.rotation.x = 0 }
  const tint = (hex) => { boy.cCoilMat.color.set(hex); boy.cCoilMat.emissive.set(hex) }

  function start(task) {
    st.task = task; st.timer = 0; st.swapDone = false
    if (AT_PRINTER.includes(task) && st.targets.length && (task === 'load' || st.mode !== 'auto' || st.idx < 0)) st.idx = (st.idx + 1) % st.targets.length
    const p = target(), px = p ? p.x : 0
    for (const o of [boy.carriedSpool, boy.carriedPrint, boy.phone, boy.bump, boy.tears, boy.heart, gs.phone, gs.anger, lv.zzz, lv.fire]) o.visible = false
    boy.head.rotation.set(0, 0, 0); gs.head.rotation.set(0, 0, 0); lv.pan.rotation.x = 0
    if (!GIRL_AWAY.includes(task)) home()
    if (task === 'load' || task === 'swap') {
      boy.targetPos.set(px, 0, 1.95); boy.targetRotY = Math.PI; boy.carriedSpool.visible = true
      const own = p?.hex || st.palette[0] || '#22d3ee'
      tint(task === 'load' ? own : st.palette.find((h) => h !== own) || '#f97316')
    } else if (task === 'power') { boy.targetPos.set(px, 0, 1.95); boy.targetRotY = Math.PI }
    else if (task === 'inspect') { boy.targetPos.set(px, 0, 2.55); boy.targetRotY = 0; boy.carriedPrint.visible = true; boy.printMat.color.set(p?.hex || '#22c55e') }
    else if (task === 'eat') { place(L.LX - 1.72, 0.42, 1.6, 0, Math.PI / 2); away(L.LX + 1.72, 0.78, 1.6, 0, -Math.PI / 2) }
    else if (task === 'rest') { place(L.LX - 0.74, 1.02, -0.78, -Math.PI / 2, 0); boy.targetRotY = 0; boy.phone.visible = true; away(L.LX + 0.74, 1.02, -1.06, -Math.PI / 2, 0); gs.phone.visible = true }
    else if (task === 'stress') { place(-0.85, 0, 2.55, 0, Math.PI / 2); away(0.85, 0.45, 2.55, 0, -Math.PI / 2); gs.anger.visible = true }
    else if (task === 'flirt') { boy.targetPos.set(L.GX - 1.35, 0, 1.65); boy.targetRotY = Math.PI * 0.65; boy.heart.visible = true }
    else if (task === 'tease') { boy.targetPos.set(L.GX - 1.2, 0, 1.55); boy.targetRotY = Math.PI * 0.6; gs.anger.visible = true }
    else if (task === 'cook') { place(L.LX - 0.75, 0, 5.15, 0, Math.PI); away(L.LX + 0.75, 0.45, 5.15, 0, Math.PI) }
    st.onTask?.(task, AT_PRINTER.includes(task) ? p : null)
  }

  function setMode(m) { st.mode = m; if (m === 'auto') { st.autoIdx = 0; start(AUTO_SEQ[0]) } else start(m) }

  /** Bấm vào nhân vật: nhảy lên, vẫy tay, nói 1 câu */
  function poke(who, line, t) { const c = who === 'boy' ? boy : gs; c.talk.userData.say(line); c.talk.visible = true; st.poke = { who, t0: t } }

  function update(dt, t, real) {
    st.timer += dt
    if (st.mode === 'auto' && st.timer >= TASK_LEN) { st.autoIdx = (st.autoIdx + 1) % AUTO_SEQ.length; start(AUTO_SEQ[st.autoIdx]) }
    const task = st.task, timer = st.timer, p = target()
    const walking = boy.root.position.distanceTo(boy.targetPos) > 0.08 && !FIXED.includes(task)
    if (walking) {
      boy.root.position.lerp(boy.targetPos, Math.min(1, dt * 3.2))
      const sw = Math.sin(t * 10) * 0.45; boy.leftLeg.rotation.x = sw; boy.rightLeg.rotation.x = -sw; boy.torso.position.y = 0.92 + Math.abs(Math.sin(t * 10)) * 0.06
    } else if (task !== 'rest') { boy.leftLeg.rotation.x *= 0.8; boy.rightLeg.rotation.x *= 0.8; boy.torso.position.y = 0.92 }
    if (task !== 'rest') {
      boy.root.rotation.x = 0
      let d = boy.targetRotY - boy.root.rotation.y; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2
      boy.root.rotation.y += d * Math.min(1, dt * 5)
    }
    const eyeY = Math.sin(real * 1.6) > 0.96 ? 0.1 : 1.15; boy.leftEye.scale.y = eyeY; boy.rightEye.scale.y = eyeY
    const lookUp = p ? -Math.min(0.45, Math.max(0.15, (p.y - 0.4) * 0.12)) : -0.2 // máy ở tầng cao thì ngước lên

    /* ---- Chàng trai ---- */
    const B = boy
    if (task === 'load') { const s = Math.sin(t * 4); B.leftArm.rotation.x = B.rightArm.rotation.x = -1.15 - s * 0.25; B.carriedSpool.position.y = 0.12 + s * 0.12; B.head.rotation.x = lookUp }
    else if (task === 'swap') {
      B.leftArm.rotation.x = -1.25 + Math.sin(t * 5) * 0.2; B.rightArm.rotation.x = -1.25 - Math.sin(t * 5) * 0.2; B.head.rotation.x = lookUp
      if (!walking && !st.swapDone && timer > 2.2) { st.swapDone = true; B.carriedSpool.visible = false }
    } else if (task === 'power') { B.leftArm.rotation.x = 0; B.rightArm.rotation.x = -1.1 + Math.sin(t * 6) * 0.22; B.head.rotation.x = lookUp }
    else if (task === 'inspect') { B.torso.position.y = 0.92 + Math.abs(Math.sin(t * 6)) * 0.14; B.head.rotation.x = Math.sin(t * 3) * 0.2 - 0.1; B.leftArm.rotation.x = B.rightArm.rotation.x = -0.95 }
    else if (task === 'eat') { const b = Math.sin(t * 7); B.rightArm.rotation.x = -1.15 - b * 0.35; B.leftArm.rotation.x = -0.85; B.head.rotation.x = 0.12 + b * 0.14; B.leftLeg.rotation.x = B.rightLeg.rotation.x = SEAT }
    else if (task === 'rest') {
      B.leftLeg.rotation.x = B.rightLeg.rotation.x = 0
      if (timer < 4.5) { B.phone.visible = gs.phone.visible = true; lv.zzz.visible = false; B.leftArm.rotation.x = -1.15 + Math.sin(t * 8) * 0.08; B.rightArm.rotation.x = -1.15 + Math.cos(t * 8) * 0.08; B.head.rotation.x = 0.25 }
      else { B.phone.visible = gs.phone.visible = false; lv.zzz.visible = true; lv.zzz.position.y = 1.85 + Math.sin(t * 2.5) * 0.25; B.leftEye.scale.y = B.rightEye.scale.y = 0.1; B.leftArm.rotation.x = B.rightArm.rotation.x = -0.2; B.head.rotation.x = 0.05 }
    } else if (task === 'stress') {
      if (timer < 1.6) { B.head.rotation.x = 0.18; B.torso.position.y = 0.92 + Math.sin(t * 28) * 0.02; B.leftArm.rotation.x = B.rightArm.rotation.x = -0.45 }
      else if (timer < 2.2) { B.bump.visible = true; B.head.rotation.x = -0.28; B.torso.position.y = 0.86; B.leftArm.rotation.x = B.rightArm.rotation.x = -1.6 }
      else {
        B.bump.visible = true; B.tears.visible = true; B.tears.position.y = -Math.abs(Math.sin(t * 10)) * 0.12; B.leftEye.scale.y = B.rightEye.scale.y = 0.2
        B.head.rotation.x = 0.15 + Math.sin(t * 14) * 0.12; B.torso.position.y = 0.9 + Math.abs(Math.sin(t * 12)) * 0.05; B.leftArm.rotation.x = -1.45 + Math.sin(t * 14) * 0.18; B.rightArm.rotation.x = -1.45 - Math.sin(t * 14) * 0.18
      }
    } else if (task === 'flirt') {
      B.torso.position.y = 0.92 + Math.abs(Math.sin(t * 4)) * 0.07; B.leftArm.rotation.x = -1.05 + Math.sin(t * 4) * 0.15; B.rightArm.rotation.x = -1.05 + Math.cos(t * 4) * 0.15
      B.head.rotation.y = Math.sin(t * 2.5) * 0.18; B.head.rotation.x = -0.06; B.heart.visible = true; B.heart.position.y = 0.95 + Math.sin(t * 4) * 0.16; const hs = 0.62 + Math.sin(t * 6) * 0.1; B.heart.scale.set(hs, hs, 1)
    } else if (task === 'tease') { B.torso.position.y = 0.92 + Math.abs(Math.sin(t * 10)) * 0.1; B.leftArm.rotation.x = -1.35 + Math.sin(t * 12) * 0.35; B.rightArm.rotation.x = -1.35 - Math.sin(t * 12) * 0.35; B.head.rotation.y = Math.sin(t * 8) * 0.28; B.head.rotation.x = 0.05 }
    else if (task === 'cook') {
      B.leftLeg.rotation.x = B.rightLeg.rotation.x = 0
      if (timer < 3) { B.leftArm.rotation.x = -0.95 + Math.sin(t * 8) * 0.14; B.rightArm.rotation.x = -0.95 - Math.sin(t * 8) * 0.14; B.head.rotation.x = 0.2; lv.fire.visible = false }
      else { lv.fire.visible = true; const f = 0.95 + Math.sin(t * 24) * 0.28; lv.fire.scale.set(f, 1 + Math.cos(t * 20) * 0.35, f); B.leftArm.rotation.x = -2.4 + Math.sin(t * 16) * 0.35; B.rightArm.rotation.x = -2.4 - Math.sin(t * 16) * 0.35; B.torso.position.y = 0.92 + Math.abs(Math.sin(t * 12)) * 0.08 }
    }

    /* ---- Cô gái ---- */
    const G = gs
    if (task === 'eat') { const b = Math.sin(t * 7 + 1.2); G.rightArm.rotation.x = -1.15 - b * 0.35; G.leftArm.rotation.x = -0.85; G.head.rotation.x = 0.12 + b * 0.14; G.head.rotation.y = 0 }
    else if (task === 'rest') {
      G.leftLeg.rotation.x = G.rightLeg.rotation.x = 0
      if (timer < 4.5) { G.leftArm.rotation.x = -1.15 + Math.cos(t * 8) * 0.08; G.rightArm.rotation.x = -1.15 + Math.sin(t * 8) * 0.08; G.head.rotation.x = 0.25 }
      else { G.leftEye.scale.y = G.rightEye.scale.y = 0.1; G.leftArm.rotation.x = G.rightArm.rotation.x = -0.2; G.head.rotation.x = 0.05 }
    } else if (task === 'stress') {
      G.leftLeg.rotation.x = G.rightLeg.rotation.x = 0; G.anger.visible = true; const pu = 0.5 + 0.12 * Math.sin(t * 12); G.anger.scale.set(pu, pu, 1)
      if (timer < 1.6) { G.rightArm.rotation.x = -1.1 + Math.sin(t * 18) * 0.35; G.leftArm.rotation.x = -0.3; G.head.rotation.x = Math.sin(t * 20) * 0.15; girl.position.x = 0.85 }
      else if (timer < 2.15) { girl.position.x = 0.25; G.rightArm.rotation.x = -1.75; G.leftArm.rotation.x = 0.2; G.head.rotation.x = 0.1 }
      else { girl.position.x = 0.85; G.rightArm.rotation.x = G.leftArm.rotation.x = -0.25; G.head.rotation.x = -0.1 + Math.sin(t * 6) * 0.05 }
    } else if (task === 'flirt') { G.leftLeg.rotation.x = G.rightLeg.rotation.x = SEAT; G.leftArm.rotation.x = G.rightArm.rotation.x = -0.9; G.head.rotation.y = -0.55 + Math.sin(t * 2.5) * 0.12; G.head.rotation.x = 0.1 + Math.sin(t * 3) * 0.05 }
    else if (task === 'tease') {
      G.leftLeg.rotation.x = G.rightLeg.rotation.x = SEAT; G.leftArm.rotation.x = -1.1 + Math.sin(t * 10) * 0.18; G.rightArm.rotation.x = -1.1 - Math.sin(t * 10) * 0.18; G.head.rotation.y = -0.65; G.head.rotation.x = Math.sin(t * 12) * 0.1
      G.anger.visible = true; const pu = 0.48 + 0.1 * Math.sin(t * 10); G.anger.scale.set(pu, pu, 1)
    } else if (task === 'cook') {
      G.leftLeg.rotation.x = G.rightLeg.rotation.x = 0
      if (timer < 3) { G.rightArm.rotation.x = -1.05 + Math.sin(t * 10) * 0.2; G.leftArm.rotation.x = -0.7; G.head.rotation.x = 0.15; lv.pan.rotation.x = Math.sin(t * 10) * 0.18 }
      else { lv.pan.rotation.x = 0; G.rightArm.rotation.x = -2.5 + Math.sin(t * 18) * 0.3; G.leftArm.rotation.x = -2.5 - Math.sin(t * 18) * 0.3; G.head.rotation.x = -0.15; G.anger.visible = true; const pu = 0.5 + 0.12 * Math.sin(t * 14); G.anger.scale.set(pu, pu, 1) }
    } else {
      // Ngồi gõ máy tính, liếc qua lại 2 màn hình
      G.leftLeg.rotation.x = G.rightLeg.rotation.x = SEAT; G.leftArm.rotation.x = -1.25 + Math.sin(t * 14) * 0.14; G.rightArm.rotation.x = -1.25 + Math.cos(t * 14) * 0.14
      G.head.rotation.y = Math.sin(t * 1.1) * 0.28; G.head.rotation.x = 0.06 + Math.sin(t * 2.4) * 0.04
      const ge = Math.sin(real * 1.9 + 1.2) > 0.96 ? 0.1 : 1.15; G.leftEye.scale.y = G.rightEye.scale.y = ge
    }

    /* ---- Phản ứng khi bị bấm (đè lên tư thế đang làm) ---- */
    if (st.poke) {
      const k = (t - st.poke.t0) / 2.4, c = st.poke.who === 'boy' ? B : G
      if (k >= 1 || k < 0) { c.talk.visible = false; st.poke = null }
      else {
        const hop = k < 0.5 ? Math.abs(Math.sin(k * Math.PI * 4)) * 0.28 : 0
        c.torso.position.y = (c === B ? 0.92 : 0.58) + hop
        c.rightArm.rotation.x = -2.7; c.rightArm.rotation.z = Math.sin(t * 16) * 0.35 // vẫy tay
        c.head.rotation.z = Math.sin(t * 5) * 0.12
        if (task === 'rest' && timer >= 4.5) c.leftEye.scale.y = c.rightEye.scale.y = 1.15 // đang ngủ thì mở mắt
      }
    } else { B.rightArm.rotation.z = G.rightArm.rotation.z = 0; B.head.rotation.z = G.head.rotation.z = 0 }
  }

  return {
    st, start, setMode, poke, update,
    setTargets(list) { st.targets = list; if (st.idx >= list.length) st.idx = list.length - 1 },
    setPalette(list) { st.palette = list },
    onTask(fn) { st.onTask = fn },
  }
}
