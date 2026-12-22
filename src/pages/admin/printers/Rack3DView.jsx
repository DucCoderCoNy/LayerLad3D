import { Component, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Bounds, Html, OrbitControls, useBounds } from '@react-three/drei'
import { RotateCcw } from 'lucide-react'
import { STATE, levelLabel, posOf, spoolHex } from '../../../lib/printerFleet.js'
import { modelFor } from './models/registry.js'
import PrinterModel from './models/PrinterModel.jsx'

// Kệ 3D (kệ trung tải): cột thép xám, thanh dầm cam, mặt sàn gỗ – cùng dữ liệu tầng/ô với Kệ mặt trước.
// Chỉ tải khi bạn bấm nút "3D" (tách file riêng) để trang Máy in vẫn nhẹ. Vẽ theo yêu cầu (frameloop="demand") nên không tốn CPU khi đứng yên.
const W = 1.05, D = 0.75, H = 1.0, POST = 0.06, BEAM = 0.08, DECK = 0.03 // kích thước 1 ô (m)
const ORANGE = '#f26a1b', STEEL = '#9ca3af', WOOD = '#cfa56d'

/** Một máy in giản lược: đế, bàn in, khung đứng, đầu in, cuộn nhựa, đèn trạng thái. Máy đang chọn có viền sáng. */
function Printer({ f, colors, selected, hovered, onHover, onSelect, rack }) {
  const s = STATE[f.state], hexSpool = spoolHex(f.run?.o, colors), spool = hexSpool || '#a1a1aa', model = modelFor(f.p), printing = f.state === 'printing', pct = f.prog?.pct || 0
  const glow = selected || hovered, body = f.state === 'offline' ? '#3f3f46' : '#1f1f23', pos = posOf(f.p, rack)
  return (
    <group onClick={(e) => { e.stopPropagation(); onSelect(f.p.id) }} onPointerOver={(e) => { e.stopPropagation(); onHover(f.p.id); document.body.style.cursor = 'pointer' }} onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}>
      {model ? <PrinterModel id={model.id} state={f.state} pct={pct} hex={s.hex} spool={hexSpool} live={f.conn.t} size={[0.96, 0.84, 0.7]} /> : <>
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.62, 0.08, 0.5]} /><meshStandardMaterial color={body} roughness={0.6} /></mesh>
      <mesh position={[0, 0.1, 0.02]}><boxGeometry args={[0.42, 0.02, 0.4]} /><meshStandardMaterial color="#52525b" metalness={0.4} roughness={0.4} /></mesh>
      {(printing || f.state === 'paused') && <mesh position={[0, 0.11 + 0.1 * Math.max(pct, 0.08) / 2, 0.02]}><boxGeometry args={[0.1, 0.1 * Math.max(pct, 0.08), 0.1]} /><meshStandardMaterial color={spool} /></mesh>}
      {[-0.29, 0.29].map((x) => <mesh key={x} position={[x, 0.3, -0.18]}><boxGeometry args={[0.04, 0.5, 0.04]} /><meshStandardMaterial color={body} /></mesh>)}
      <mesh position={[0, 0.56, -0.18]}><boxGeometry args={[0.62, 0.05, 0.05]} /><meshStandardMaterial color={body} /></mesh>
      <mesh position={[0, printing ? 0.22 + 0.1 * pct : 0.36, -0.18]}><boxGeometry args={[0.58, 0.03, 0.03]} /><meshStandardMaterial color="#27272a" /></mesh>
      <mesh position={[printing ? 0 : -0.15, printing ? 0.24 + 0.1 * pct : 0.38, -0.12]}><boxGeometry args={[0.1, 0.1, 0.09]} /><meshStandardMaterial color="#27272a" /></mesh>
      <mesh position={[0.36, 0.42, -0.12]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.09, 0.09, 0.06, 24]} /><meshStandardMaterial color={spool} roughness={0.5} /></mesh>
      <mesh position={[-0.22, 0.05, 0.255]}><boxGeometry args={[0.12, 0.05, 0.01]} /><meshStandardMaterial color={s.hex} emissive={s.hex} emissiveIntensity={1.2} /></mesh>
      <mesh position={[0.27, 0.6, -0.18]}><sphereGeometry args={[0.03, 16, 16]} /><meshStandardMaterial color={s.hex} emissive={s.hex} emissiveIntensity={2} /></mesh>
      </>}
      {glow && <mesh position={[0, model ? 0.43 : 0.32, 0]}><boxGeometry args={model ? [1.0, 0.88, 0.74] : [0.78, 0.66, 0.62]} /><meshBasicMaterial color={selected ? '#ff6a13' : '#ffffff'} wireframe transparent opacity={selected ? 0.9 : 0.4} /></mesh>}
      <Html position={[0, -0.02, D / 2 + 0.03]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className="whitespace-nowrap rounded-lg border border-white/10 bg-ink-950/85 px-1.5 py-0.5 text-center text-[10px] leading-tight shadow-lg">
          <p className="font-semibold text-white">{f.p.name}</p>
          <p className={s.text}>● {s.label}{printing && ` · ${Math.round(pct * 100)}%`}{pos && <span className="text-zinc-500"> · T{levelLabel(pos.row, rack)}</span>}</p>
        </div>
      </Html>
    </group>
  )
}

/** Khung kệ: 4 cột đục lỗ, mỗi tầng 2 thanh dầm cam (trước/sau) + mặt gỗ */
function RackFrame({ rack }) {
  const w = rack.slots * W, h = rack.levels * H + 0.1
  return (
    <group>
      {[[-w / 2, -D / 2], [w / 2, -D / 2], [-w / 2, D / 2], [w / 2, D / 2]].map(([x, z], i) => (
        <mesh key={i} position={[x, h / 2, z]}><boxGeometry args={[POST, h, POST]} /><meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} /></mesh>))}
      {[...Array(rack.levels).keys()].map((i) => { const y = 0.1 + i * H
        return (
          <group key={i}>
            {[-D / 2, D / 2].map((z) => <mesh key={z} position={[0, y, z]}><boxGeometry args={[w, BEAM, BEAM / 2]} /><meshStandardMaterial color={ORANGE} roughness={0.5} /></mesh>)}
            <mesh position={[0, y + BEAM / 2 + DECK / 2, 0]}><boxGeometry args={[w - POST, DECK, D]} /><meshStandardMaterial color={WOOD} roughness={0.85} /></mesh>
            {[-w / 2, w / 2].map((x) => <mesh key={x} position={[x, y, 0]}><boxGeometry args={[POST * 0.6, POST * 0.6, D]} /><meshStandardMaterial color={STEEL} metalness={0.6} roughness={0.35} /></mesh>)}
          </group>) })}
    </group>
  )
}

/** Nút "Góc nhìn ban đầu": canh lại cho thấy trọn kệ */
function FitApi({ apiRef }) { apiRef.current = useBounds(); return null }

class GLGuard extends Component {
  state = { err: null }
  static getDerivedStateFromError(err) { return { err } }
  render() { return this.state.err ? <p className="rounded-2xl border border-white/10 bg-ink-800/60 p-6 text-sm text-zinc-400">Trình duyệt / máy này không hiển thị được 3D (WebGL bị tắt hoặc card đồ hoạ không hỗ trợ). Hãy dùng chế độ “Kệ máy”.</p> : this.props.children }
}

/** Kệ 3D: kéo chuột để xoay, lăn chuột để phóng to/thu nhỏ, chuột phải để dời; bấm vào máy để mở panel chi tiết */
export default function Rack3DView({ fleet, rack, colors, selectedId, onSelect }) {
  const [hover, setHover] = useState(null), fitApi = useRef()
  useEffect(() => () => { document.body.style.cursor = '' }, [])
  const w = rack.slots * W, h = rack.levels * H
  const items = useMemo(() => fleet.map((f) => ({ f, pos: posOf(f.p, rack) })).filter((x) => x.pos), [fleet, rack])
  const yOf = (row) => 0.1 + (rack.levels - 1 - row) * H + BEAM / 2 + DECK // row 0 = tầng trên cùng
  return (
    <GLGuard>
      <div className="relative h-[calc(100vh-360px)] min-h-[440px] max-h-[860px] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-zinc-800/70 to-ink-950">
        <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [w * 0.45, h * 0.75, Math.max(w, h) * 1.6], fov: 38 }} onPointerMissed={() => setHover(null)} onCreated={({ gl }) => { gl.localClippingEnabled = true }}>
          <ambientLight intensity={0.55} />
          <directionalLight position={[3, 6, 4]} intensity={1.1} />
          <directionalLight position={[-4, 3, -2]} intensity={0.35} />
          <Bounds fit clip observe margin={1.16}>
          <FitApi apiRef={fitApi} />
          <RackFrame rack={rack} />
          {items.map(({ f, pos }) => (
            <group key={f.p.id} position={[(pos.slot - (rack.slots - 1) / 2) * W, yOf(pos.row), 0]}>
              <Printer f={f} colors={colors} rack={rack} selected={f.p.id === selectedId} hovered={f.p.id === hover} onHover={setHover} onSelect={onSelect} />
            </group>))}
          </Bounds>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}><planeGeometry args={[w + 4, 6]} /><meshStandardMaterial color="#18181b" roughness={1} /></mesh>
          <gridHelper args={[Math.max(w + 4, 6), 12, '#3f3f46', '#27272a']} position={[0, 0.002, 0]} />
          <OrbitControls enableDamping makeDefault minDistance={0.8} maxDistance={Math.max(w, h) * 4 + 4} maxPolarAngle={Math.PI / 2 - 0.05} />
        </Canvas>
        <div className="pointer-events-none absolute left-3 top-3 rounded-lg bg-ink-950/70 px-3 py-1.5 text-[11px] text-zinc-400">Tự canh vừa khung khi mở · Kéo chuột: xoay · Lăn chuột: phóng to/thu nhỏ · Chuột phải: dời · Bấm vào máy: xem chi tiết</div>
        <button type="button" onClick={() => fitApi.current?.refresh().clip().fit()} className="absolute right-3 top-3 flex items-center gap-1 rounded-lg bg-ink-950/80 px-3 py-1.5 text-xs text-zinc-300 hover:text-white"><RotateCcw size={13} />Góc nhìn ban đầu</button>
        {fleet.length > items.length && <p className="absolute bottom-3 left-3 rounded-lg bg-ink-950/70 px-3 py-1.5 text-[11px] text-amber-300">{fleet.length - items.length} máy chưa đặt lên kệ – xếp ở chế độ “Kệ máy” → “Sắp xếp kệ”.</p>}
      </div>
    </GLGuard>
  )
}
