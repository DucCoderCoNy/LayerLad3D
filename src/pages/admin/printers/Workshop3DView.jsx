import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import { Fog, Vector3 } from 'three'
import { ChevronDown, ChevronUp, Moon, RotateCcw, RefreshCw, Sun } from 'lucide-react'
import { STATE, levelLabel, posOf, spoolHex } from '../../../lib/printerFleet.js'
import { modelFor } from './models/registry.js'
import PrinterModel from './models/PrinterModel.jsx'
import { DEPTH, buildBoy, buildGirlStation, buildLiving, buildRackFrame, buildStockSpool, disposeTree, layoutOf } from './workshop/parts.js'
import { ACTIONS, createDirector } from './workshop/director.js'

// XƯỞNG 3D: kệ trung tải + máy in thật (đúng tầng/ô, trạng thái, tiến độ ước tính) + cuộn nhựa thật trong kho + 2 nhân vật chibi.
// Nhân vật chỉ là hoạt ảnh vui: không đổi dữ liệu máy, không có số đo giả. Chỉ tải khi bấm nút "Xưởng 3D"; rời khỏi chế độ này là ngừng vẽ.

const THEMES = {
  dark: { bg: '#0b1120', floor: '#0f172a', grid: ['#334155', '#1e293b'], hemi: 0.55, dir: 0.8, fill: ['#38bdf8', 0.9], rim: ['#f97316', 1.1] },
  light: { bg: '#e8edf3', floor: '#e2e8f0', grid: ['#cbd5e1', '#d8dee6'], hemi: 0.95, dir: 1.05, fill: ['#e0f2fe', 0.55], rim: ['#fef3c7', 0.42] },
}
const PSIZE = [1.9, 1.5, 1.3] // khung mô hình máy trong 1 ô kệ (rộng, cao, sâu)
const capOf = (s) => Math.max(+s.cap || 1000, s.qty)
const pick = (a) => a[Math.floor(Math.random() * a.length)]

/** Máy in trên kệ xưởng: mô hình riêng nếu có, không thì khối đơn giản; nhãn tên + trạng thái ở mép kệ */
function WsPrinter({ f, colors, rack, selected, hovered, onHover, onSelect }) {
  const s = STATE[f.state], model = modelFor(f.p), printing = f.state === 'printing', pct = f.prog?.pct || 0, pos = posOf(f.p, rack), glow = selected || hovered
  return (
    <group onClick={(e) => { e.stopPropagation(); onSelect(f.p.id) }} onPointerOver={(e) => { e.stopPropagation(); onHover(f.p.id); document.body.style.cursor = 'pointer' }} onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}>
      {model ? <PrinterModel id={model.id} state={f.state} pct={pct} hex={s.hex} spool={spoolHex(f.run?.o, colors)} live={f.conn.t} size={PSIZE} /> : <>
        <mesh position={[0, 0.1, 0]}><boxGeometry args={[1.5, 0.2, 1.2]} /><meshStandardMaterial color="#e5e7eb" roughness={0.4} /></mesh>
        {[-0.68, 0.68].map((x) => <mesh key={x} position={[x, 0.75, -0.3]}><boxGeometry args={[0.12, 1.3, 0.12]} /><meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.3} /></mesh>)}
        <mesh position={[0, 1.4, -0.3]}><boxGeometry args={[1.48, 0.1, 0.14]} /><meshStandardMaterial color="#cbd5e1" metalness={0.5} roughness={0.3} /></mesh>
        <mesh position={[0, 0.16, 0.61]}><boxGeometry args={[0.4, 0.06, 0.01]} /><meshStandardMaterial color={s.hex} emissive={s.hex} emissiveIntensity={1.2} /></mesh>
      </>}
      {glow && <mesh position={[0, PSIZE[1] / 2, 0]}><boxGeometry args={[PSIZE[0] + 0.06, PSIZE[1] + 0.06, PSIZE[2] + 0.06]} /><meshBasicMaterial color={selected ? '#ff6a13' : '#ffffff'} wireframe transparent opacity={selected ? 0.9 : 0.4} /></mesh>}
      <Html position={[0, -0.12, DEPTH / 2 - 0.05]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="whitespace-nowrap rounded-lg border border-white/10 bg-ink-950/85 px-1.5 py-0.5 text-center text-[10px] leading-tight shadow-lg">
          <p className="font-semibold text-white">{f.p.name}</p>
          <p className={s.text}>● {s.label}{printing && ` · ~${Math.round(pct * 100)}%`}{pos && <span className="text-zinc-500"> · T{levelLabel(pos.row, rack)}</span>}</p>
        </div>
      </Html>
    </group>
  )
}

/** Cuộn nhựa thật xếp ở tầng sát đất (ô không có máy). Rê chuột để xem tên & số gram còn lại */
function StockSpools({ spools, L, rack, busy }) {
  const [hover, setHover] = useState(null)
  const row = rack.levels - 1, y = L.tierY(row) + 0.06 + 0.125
  const spots = useMemo(() => {
    const out = [], free = [...Array(rack.slots).keys()].filter((s) => !busy.has(s))
    for (const layer of [0, 1]) for (const z of [0.42, -0.36]) for (const s of free) for (const dx of [-0.7, 0, 0.7]) out.push([L.slotX(s) + dx, y + layer * 0.25, z])
    return out.sort((a, b) => a[1] - b[1] || b[2] - a[2] || a[0] - b[0])
  }, [rack.slots, rack.levels, busy, L, y])
  const shown = spools.slice(0, spots.length), more = spools.length - shown.length
  const objs = useMemo(() => shown.map((s) => buildStockSpool(s)), [shown.map((s) => `${s.hex}${s.fill.toFixed(2)}${s.low}`).join('|')]) // eslint-disable-line
  useEffect(() => () => objs.forEach(disposeTree), [objs])
  if (!spots.length) return null
  return (
    <group>
      {objs.map((o, i) => (
        <group key={i} position={spots[i]} onPointerOver={(e) => { e.stopPropagation(); setHover(i) }} onPointerOut={() => setHover(null)}>
          <primitive object={o} />
          {hover === i && <Html position={[0, 0.35, 0]} center zIndexRange={[30, 0]} style={{ pointerEvents: 'none' }}>
            <div className="whitespace-nowrap rounded-lg border border-white/10 bg-ink-950/90 px-2 py-1 text-[11px] text-white shadow-lg">{shown[i].name} · còn {Math.round(shown[i].qty)} g{shown[i].low && <span className="text-amber-300"> · sắp hết</span>}</div></Html>}
        </group>))}
      <Html position={[L.slotX([...Array(rack.slots).keys()].find((s) => !busy.has(s)) ?? 0), y - 0.36, DEPTH / 2 - 0.05]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="whitespace-nowrap rounded-lg bg-ink-950/80 px-1.5 py-0.5 text-[10px] text-zinc-300">Kho nhựa: {spools.length} cuộn{more > 0 && ` (hiện ${shown.length})`}</div>
      </Html>
    </group>
  )
}

/** Đặt camera nhìn trọn xưởng theo kích thước khung, chừa chỗ bên trái cho bảng nhân vật (padRef = số px bị che).
 *  Chỉ chạy khi mở và khi bấm "Góc nhìn ban đầu" – không giật camera khi bạn đang xoay. */
function CamRig({ L, reset, bg, padRef }) {
  const { camera, size, controls, scene } = useThree()
  const fit = useMemo(() => {
    const W = Math.max(1, size.width), pad = Math.min(padRef.current, W * 0.45), f = (W - pad) / W
    const spanW = L.GX + 1.6 - (L.LX - 2), spanH = L.postH + 0.6, v = (camera.fov * Math.PI) / 180, th = Math.tan(Math.atan(Math.tan(v / 2) * (W / Math.max(1, size.height))))
    const dist = Math.max(spanH / 2 / Math.tan(v / 2), spanW / f / 2 / th) + 2
    return { dist, shift: (pad / 2) * ((2 * (dist - 2) * th) / W) }
  }, [L, reset]) // eslint-disable-line
  useEffect(() => {
    if (!controls) return
    const tgt = new Vector3((L.GX + 1.6 + L.LX - 2) / 2 - fit.shift, (L.postH + 0.6) * 0.4, 0.6)
    camera.position.copy(tgt).add(new Vector3(0.2, 0.24, 0.95).normalize().multiplyScalar(fit.dist))
    controls.target.copy(tgt); controls.maxDistance = fit.dist * 2.2; controls.update()
  }, [controls, fit]) // eslint-disable-line
  useEffect(() => { scene.fog = new Fog(bg, fit.dist * 1.3, fit.dist * 3.2); return () => { scene.fog = null } }, [scene, bg, fit])
  return null
}

/** Khung kệ + nhân vật + góc sinh hoạt (dựng 1 lần theo số tầng/ô) và vòng hoạt ảnh */
function Stage({ rack, L, mode, speed, targets, palette, lines, onTask }) {
  const kit = useMemo(() => {
    const world = buildRackFrame(rack), boy = buildBoy(), gs = buildGirlStation(), lv = buildLiving()
    gs.station.position.set(L.GX, 0, 0.2); lv.zone.position.set(L.LX, 0, 0); world.add(boy.root, gs.station, lv.zone)
    return { world, boy, gs, lv, d: createDirector({ boy, gs, lv, world, L }) }
  }, [rack.levels, rack.slots]) // eslint-disable-line
  useEffect(() => () => disposeTree(kit.world), [kit])
  const clock = useRef({ t: 0 }), onTaskRef = useRef(onTask); onTaskRef.current = onTask
  useEffect(() => { kit.d.onTask((task, p) => onTaskRef.current(task, p)) }, [kit])
  useEffect(() => { kit.d.setTargets(targets) }, [kit, targets])
  useEffect(() => { kit.d.setPalette(palette) }, [kit, palette])
  useEffect(() => { kit.d.setMode(mode) }, [kit, mode])
  useFrame((s, dt) => { const d = Math.min(dt, 0.05) * speed; clock.current.t += d; kit.d.update(d, clock.current.t, s.clock.elapsedTime) })
  const who = (o) => { for (let x = o; x; x = x.parent) { if (x === kit.boy.root) return 'boy'; if (x === kit.gs.girl) return 'girl' } return null }
  return <primitive object={kit.world}
    onClick={(e) => { const w = who(e.object); if (!w) return; e.stopPropagation(); kit.d.poke(w, pick(lines()[w]), clock.current.t) }}
    onPointerMove={(e) => { const w = who(e.object); document.body.style.cursor = w ? 'pointer' : '' }}
    onPointerOut={() => { document.body.style.cursor = '' }} />
}

class GLGuard extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  render() { return this.state.err ? <p className="rounded-2xl border border-white/10 bg-ink-800/60 p-6 text-sm text-zinc-400">Trình duyệt / máy này không hiển thị được 3D (WebGL bị tắt hoặc card đồ hoạ không hỗ trợ). Hãy dùng chế độ “Kệ máy”.</p> : this.props.children }
}

const chip = 'flex items-center gap-1.5 rounded-xl border border-white/10 bg-ink-950/80 px-3 py-2 text-xs font-semibold text-zinc-300 backdrop-blur hover:text-white'

export default function Workshop3DView({ fleet, rack, colors, stock = [], selectedId, onSelect }) {
  const L = useMemo(() => layoutOf(rack), [rack.levels, rack.slots]) // eslint-disable-line
  const [hover, setHover] = useState(null), [mode, setMode] = useState('auto'), [speed, setSpeed] = useState(1), [rotate, setRotate] = useState(false), [reset, setReset] = useState(0), [open, setOpen] = useState(true)
  const [theme, setTheme] = useState(() => localStorage.getItem('ll3d:ui:ws3dTheme') || 'dark'), T = THEMES[theme] || THEMES.dark
  const [info, setInfo] = useState({ task: 'load', p: null })
  const padRef = useRef(0); padRef.current = open && typeof window !== 'undefined' && window.innerWidth >= 640 ? 350 : 0 // bảng nhân vật che bên trái
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  const toggleTheme = () => { const v = theme === 'dark' ? 'light' : 'dark'; setTheme(v); localStorage.setItem('ll3d:ui:ws3dTheme', v) }

  const items = useMemo(() => fleet.map((f) => ({ f, pos: posOf(f.p, rack) })).filter((x) => x.pos), [fleet, rack])
  const targets = useMemo(() => [...items].sort((a, b) => b.pos.row - a.pos.row || a.pos.slot - b.pos.slot)
    .map(({ f, pos }) => ({ id: f.p.id, name: f.p.name, x: L.slotX(pos.slot), y: L.tierY(pos.row), hex: spoolHex(f.run?.o, colors) })), [items, L, colors])
  const spools = useMemo(() => stock.filter((s) => s.kind === 'filament' && s.qty > 0).map((s) => {
    const fill = s.qty / capOf(s); return { id: s.id, name: s.name || [s.brand, s.material, s.color].filter(Boolean).join(' '), qty: s.qty, hex: colors.find((c) => c.name === s.color)?.hex || null, fill, low: (s.min > 0 && s.qty <= s.min) || fill < 0.15, color: s.color || '' }
  }).sort((a, b) => a.color.localeCompare(b.color) || b.qty - a.qty), [stock, colors])
  const palette = useMemo(() => [...new Set(spools.map((s) => s.hex).filter(Boolean))], [spools])
  const busy = useMemo(() => new Set(items.filter((x) => x.pos.row === rack.levels - 1).map((x) => x.pos.slot)), [items, rack.levels])
  const live = useRef(); live.current = { fleet, spools }
  const lines = () => {
    const { fleet: fl, spools: sp } = live.current, n = fl.filter((f) => f.state === 'printing').length, q = fl.reduce((t, f) => t + f.queue.length, 0)
    return {
      boy: ['Chào chủ xưởng! 👋', n ? `Đang có ${n} máy in chạy, em trông cho!` : 'Chưa máy nào in, rảnh quá nè!', sp.length ? `Kho còn ${sp.length} cuộn nhựa đó!` : 'Kho nhựa trống trơn rồi!', 'Hết nhựa thì gọi em nha!'],
      girl: ['Xin chào! 💕', 'Đang vẽ mẫu mới nè! ✏️', q ? `Còn ${q} đơn chờ in đó nha!` : 'Hết đơn chờ rồi, nghỉ xíu!', 'Đừng làm phiền, đang tập trung!'],
    }
  }
  const A = ACTIONS[mode], sub = ACTIONS[info.task], desc = (mode === 'auto' ? ACTIONS.auto.desc : A.desc).replace('{p}', info.p?.name || 'trên kệ')

  return (
    <GLGuard>
      <div className="relative h-[calc(100vh-300px)] min-h-[560px] max-h-[920px] overflow-hidden rounded-2xl border border-white/10" style={{ background: T.bg }}>
        <Canvas dpr={[1, 1.75]} camera={{ position: [3, 6, 16], fov: 40, near: 0.1, far: 200 }} onCreated={({ gl }) => { gl.localClippingEnabled = true }} onPointerMissed={() => setHover(null)}>
          <color attach="background" args={[T.bg]} />
          <hemisphereLight args={['#ffffff', '#cbd5e1', T.hemi]} position={[0, 16, 0]} />
          <directionalLight position={[8, 14, 10]} intensity={T.dir} />
          <directionalLight position={[-9, 6, 5]} color={T.fill[0]} intensity={T.fill[1]} />
          <directionalLight position={[0, 8, -10]} color={T.rim[0]} intensity={T.rim[1]} />
          <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[30, 64]} /><meshStandardMaterial color={T.floor} roughness={0.4} metalness={0.1} /></mesh>
          <gridHelper key={theme} args={[30, 34, T.grid[0], T.grid[1]]} position={[0, 0.004, 0]} />
          <Stage rack={rack} L={L} mode={mode} speed={speed} targets={targets} palette={palette} lines={lines} onTask={(task, p) => setInfo({ task, p })} />
          {items.map(({ f, pos }) => (
            <group key={f.p.id} position={[L.slotX(pos.slot), L.tierY(pos.row) + 0.06, 0.08]}>
              <WsPrinter f={f} colors={colors} rack={rack} selected={f.p.id === selectedId} hovered={f.p.id === hover} onHover={setHover} onSelect={onSelect} />
            </group>))}
          <StockSpools spools={spools} L={L} rack={rack} busy={busy} />
          {[...Array(rack.levels).keys()].map((r) => (
            <Html key={r} position={[-L.w / 2 - 0.35, L.tierY(r) + 0.05, DEPTH / 2]} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
              <span className="whitespace-nowrap rounded-md bg-accent px-1.5 py-0.5 text-[10px] font-bold text-onaccent">Tầng {levelLabel(r, rack)}</span></Html>))}
          <CamRig L={L} reset={reset} bg={T.bg} padRef={padRef} />
          <OrbitControls makeDefault enableDamping dampingFactor={0.07} minDistance={3} maxPolarAngle={Math.PI / 2 - 0.02} autoRotate={rotate} autoRotateSpeed={1.4} />
        </Canvas>

        {/* Góc trên: nhãn + tiện ích */}
        <div className="pointer-events-none absolute left-3 top-3 rounded-xl border border-white/10 bg-ink-950/80 px-3 py-2 backdrop-blur">
          <p className="text-sm font-bold text-white">Xưởng in 3D <span className="ml-1 rounded-md bg-accent/20 px-1.5 py-0.5 text-[10px] text-accent">{items.length} máy trên kệ</span></p>
          <p className="mt-0.5 text-[11px] text-zinc-400">Kéo: xoay 360° · Lăn chuột: phóng to · Bấm máy: chi tiết · Bấm nhân vật: chào bạn</p>
        </div>
        <div className="absolute right-3 top-3 flex gap-2">
          <button type="button" onClick={() => setRotate((v) => !v)} className={`${chip} ${rotate ? 'ring-2 ring-accent' : ''}`} title="Tự động xoay camera"><RefreshCw size={14} /><span className="hidden sm:inline">Tự xoay</span></button>
          <button type="button" onClick={toggleTheme} className={chip} title="Đổi ánh sáng">{theme === 'dark' ? <Moon size={14} /> : <Sun size={14} />}<span className="hidden sm:inline">{theme === 'dark' ? 'Tối neon' : 'Studio sáng'}</span></button>
          <button type="button" onClick={() => setReset((n) => n + 1)} className={chip} title="Góc nhìn ban đầu"><RotateCcw size={14} /><span className="hidden sm:inline">Góc nhìn ban đầu</span></button>
        </div>

        {/* Bảng hành động của nhân vật */}
        <div className="absolute bottom-3 left-3 right-3 rounded-2xl border border-white/10 bg-ink-950/85 p-3 text-white shadow-2xl backdrop-blur sm:right-auto sm:w-[330px]">
          <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Nhân vật chibi</span>
            <span className="flex items-center gap-2"><span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-accent/20 px-2.5 py-0.5 text-[11px] font-bold text-accent"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" />{mode === 'auto' && sub ? `TỰ ĐỘNG · ${sub.label}` : A.badge}</span>{open ? <ChevronDown size={16} className="text-zinc-500" /> : <ChevronUp size={16} className="text-zinc-500" />}</span>
          </button>
          {open && <>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5">{Object.entries(ACTIONS).map(([k, a]) => (
              <button key={k} type="button" onClick={() => setMode(k)} className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1.5 text-[11px] font-bold transition ${k === 'auto' ? 'col-span-3' : ''} ${mode === k ? 'border-transparent bg-accent text-onaccent shadow-lg shadow-accent/30' : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'}`}>
                <span>{a.icon}</span><span>{a.label}</span></button>))}</div>
            <p className="mt-2.5 text-[11px] leading-snug text-zinc-400">{desc}{mode === 'auto' && info.p && <> Đang ở máy <b className="text-white">{info.p.name}</b>.</>}</p>
            <p className="mt-1 text-[10px] text-zinc-600">Chỉ là hoạt ảnh minh hoạ – không thay đổi dữ liệu máy in hay kho nhựa.</p>
            <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2.5">
              <span className="text-[10px] font-bold uppercase text-zinc-500">Tốc độ hoạt ảnh</span>
              <div className="flex gap-1.5">{[1, 2].map((v) => <button key={v} type="button" onClick={() => setSpeed(v)} className={`rounded-lg px-3 py-1 text-[11px] font-bold ${speed === v ? 'bg-sky-500 text-paper' : 'bg-white/5 text-zinc-300 hover:text-white'}`}>{v}x</button>)}</div>
            </div>
          </>}
        </div>
        {fleet.length > items.length && <p className="absolute bottom-3 right-3 hidden rounded-lg bg-ink-950/80 px-3 py-1.5 text-[11px] text-amber-300 sm:block">{fleet.length - items.length} máy chưa đặt lên kệ – xếp ở “Kệ máy” → “Sắp xếp kệ”.</p>}
      </div>
    </GLGuard>
  )
}
