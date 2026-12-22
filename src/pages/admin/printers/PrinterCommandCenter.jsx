import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowDownUp, Bell, Boxes, Droplets, Factory, LayoutGrid, List, Plus, Thermometer, Wand2, Wifi, WifiOff, Zap } from 'lucide-react'
import { useStore } from '../../../lib/store.js'
import { fmtDT } from '../../../lib/workshop.js'
import { attention } from '../../../lib/workshopTools.js'
import { bridgeOf, scanOf } from '../../../lib/printerAdapters.js'
import { STATE, countStates, fleetOf, levelLabel, posOf, powerEstimate, rackOf, rowOfLevel, suggestPlacement } from '../../../lib/printerFleet.js'
import { DataTable, btn, btn2, inp, td } from '../../../components/ui.jsx'
import { useWset } from '../wui.jsx'
import PrinterProfile from '../PrinterProfile.jsx'
import { FinishModal, WasteModal } from '../workshopModals.jsx'
import PrinterDetailPanel from './PrinterDetailPanel.jsx'
import PrinterStatusCard from './PrinterStatusCard.jsx'
import RackFrontView from './RackFrontView.jsx'
import FoundPrinters from './FoundPrinters.jsx'
import PrintJobsPanel from './PrintJobsPanel.jsx'

const Rack3DView = lazy(() => import('./Rack3DView.jsx')) // chỉ tải thư viện 3D khi bấm nút "3D"
const Workshop3DView = lazy(() => import('./Workshop3DView.jsx')) // xưởng 3D có nhân vật chibi

const LV = { high: 'text-red-300', mid: 'text-amber-300', low: 'text-zinc-400' }
const box = 'rounded-2xl border border-white/10 bg-ink-800/60 p-4'

/** TRUNG TÂM ĐIỀU HÀNH MÁY IN: kệ máy (mặt trước), ô KPI, khu IoT, danh sách, panel chi tiết 6 tab.
 *  Máy đã nhập IP + cầu nối ở xưởng đang chạy → số thật từ máy (bộ sưu tập ptel). Máy chưa nhập IP: trạng thái từ đơn xưởng + bạn chọn tay. */
export default function PrinterCommandCenter() {
  const [printers, setPrinters] = useStore('printers'), [wo, setWo] = useStore('wo'), [wlog] = useStore('wlog'), [stock] = useStore('ws'), [colors] = useStore('colors'), [wsetRaw, setWset] = useStore('wset'), [ptel] = useStore('ptel'), S = useWset()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t) }, [])
  const rack = rackOf(wsetRaw), fleet = useMemo(() => fleetOf({ printers, wo, wlog, ptel, S, now }), [printers, wo, wlog, ptel, S.buf, now]) // eslint-disable-line
  const counts = countStates(fleet), power = powerEstimate(fleet)
  const scan = useMemo(() => scanOf(ptel, printers), [ptel, printers])
  const bridge = bridgeOf(ptel, now), lanN = fleet.filter((f) => f.conn.mode === 'lan').length, liveN = fleet.filter((f) => f.conn.online).length
  const alerts = useMemo(() => attention({ orders: wo, printers, wlog, stock, wset: S }, now), [wo, printers, wlog, stock, now]) // eslint-disable-line

  const [view, setView] = useState(() => localStorage.getItem('ll3d:ui:printerView') || 'rack')
  const pickView = (v) => { setView(v); localStorage.setItem('ll3d:ui:printerView', v) }
  const [sel, setSel] = useState(null), [arrange, setArrange] = useState(false), [picked, setPicked] = useState(null), [bell, setBell] = useState(false)
  const [modal, setModal] = useState(null) // {kind:'finish'|'waste'|'profile', ...}
  const selF = fleet.find((f) => f.p.id === sel) || null
  const closePanel = useCallback(() => setSel(null), [])

  /* ---- Kệ ---- */
  const saveRack = (patch) => setWset({ ...wsetRaw, rack: { ...rack, ...patch } })
  const placed = fleet.filter((f) => posOf(f.p, rack)), unplaced = fleet.filter((f) => !posOf(f.p, rack))
  const drop = (id, to) => {
    const from = printers.find((p) => p.id === id)?.rack, other = printers.find((p) => p.id !== id && posOf(p, rack) && p.rack.row === to.row && p.rack.slot === to.slot)
    setPrinters((c) => c.map((p) => (p.id === id ? { ...p, rack: to } : other && p.id === other.id ? { ...p, rack: from && posOf({ rack: from }, rack) ? from : null } : p)))
    setPicked(null)
  }
  /** Đổi cách đếm sang "tầng 1 = sát đất" mà GIỮ NGUYÊN số tầng đang ghi của từng máy (Kobra X vẫn là tầng 2…): lật hàng trên kệ */
  const toBottomUp = () => {
    if (!confirm('Đổi cách đếm tầng: tầng 1 = tầng sát đất.\nMáy nào đang ghi "tầng N" vẫn giữ là tầng N (ví dụ Kobra X, i7 vẫn tầng 2; A1 Mini vẫn tầng 3) nhưng được dời về đúng vị trí tính từ dưới lên. Đồng ý?')) return
    setPrinters((c) => c.map((p) => (posOf(p, rack) ? { ...p, rack: { ...p.rack, row: rack.levels - 1 - p.rack.row } } : p)))
    saveRack({ countFrom: 'bottom' })
  }
  const autoPlace = () => {
    const sug = suggestPlacement(printers, rack), n = Object.keys(sug).length
    if (!n) return alert('Không nhận ra máy nào theo tên (Kobra X, i7, A1 Mini). Hãy bật "Sắp xếp kệ" rồi xếp tay.')
    setPrinters((c) => c.map((p) => (sug[p.id] ? { ...p, rack: sug[p.id] } : p)))
  }

  /* ---- Thao tác từ panel ---- */
  const actions = {
    setState: (st) => setPrinters((c) => c.map((p) => (p.id === sel ? { ...p, status: st } : p))),
    startNext: (o) => {
      if (selF?.run && !confirm(`Máy đang in "${selF.run.o.name}". Vẫn bắt đầu đơn này?`)) return
      setWo((c) => c.map((x) => (x.id === o.id ? { ...x, status: 'Đang in', startedAt: Date.now(), printer: sel, history: [...(x.history || []), { t: Date.now(), text: `Trạng thái: ${x.status} → Đang in (máy ${selF?.p.name || ''})` }].slice(-60) } : x)))
      setPrinters((c) => c.map((p) => (p.id === sel && ['paused', 'error', 'maintenance'].includes(p.status) ? { ...p, status: 'idle' } : p)))
    },
    finish: (o) => setModal({ kind: 'finish', order: o }),
    waste: (preset) => setModal({ kind: 'waste', preset }),
    setImage: (image) => setPrinters((c) => c.map((p) => (p.id === sel ? { ...p, image } : p))),
    openProfile: (tab, hours = false) => setModal({ kind: 'profile', id: sel, tab, hours }),
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-3xl font-bold text-white">Trung tâm máy in</h1>
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500">{lanN ? <>{bridge.alive ? <Wifi size={13} className="text-emerald-400" /> : <WifiOff size={13} className="text-amber-400" />}
            {bridge.alive ? <span className="text-emerald-300">Cầu nối ở xưởng đang chạy ({bridge.host}) · {liveN}/{lanN} máy đang gửi số liệu thật</span> : <span className="text-amber-300">Cầu nối ở xưởng đang tắt{bridge.at ? ` – tin cuối ${new Date(bridge.at).toLocaleString('vi-VN')}` : ' – chưa chạy lần nào'}. Số liệu thật tạm dừng</span>}
            {lanN < fleet.length && <span>· {fleet.length - lanN} máy chưa nhập IP (thủ công)</span>}</>
            : <><WifiOff size={13} />Chế độ thủ công – chưa máy nào nhập IP. Mở máy → “Sửa thông số” → mục “Kết nối LAN” để nhập IP.</>}</p></div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button type="button" onClick={() => setBell((v) => !v)} aria-label="Cảnh báo" className="relative rounded-xl border border-white/15 p-2.5 text-zinc-300 hover:text-white"><Bell size={18} />
              {alerts.length > 0 && <span className={`absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] font-bold text-paper ${alerts.some((a) => a.level === 'high') ? 'bg-red-500' : 'bg-amber-500'}`}>{alerts.length}</span>}</button>
            {bell && <div className="absolute right-0 top-12 z-30 w-80 rounded-xl border border-white/10 bg-ink-900 p-3 shadow-2xl">
              <p className="mb-2 text-xs font-semibold text-zinc-300">Cần chú ý</p>
              {alerts.length ? <ul className="space-y-2 text-xs">{alerts.map((a, i) => <li key={i}><Link to={a.to} className={`${LV[a.level]} hover:underline`}>{a.level === 'high' ? '⚠ ' : '• '}{a.text}</Link></li>)}</ul> : <p className="text-xs text-zinc-500">Không có gì cần chú ý.</p>}</div>}
          </div>
          <button type="button" onClick={() => setModal({ kind: 'profile', id: null, tab: 'spec' })} className={`${btn} flex items-center gap-1`}><Plus size={16} />Thêm máy</button>
        </div>
      </div>

      <FoundPrinters scan={scan} printers={printers} ptel={ptel} onOpen={(id, preset) => setModal({ kind: 'profile', id, tab: 'spec', preset })} />
      {lanN > 0 && <PrintJobsPanel />}

      {/* KPI */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        <div className={box}><p className="text-xs text-zinc-500">Tổng số máy</p><b className="font-display text-3xl text-white">{fleet.length}</b></div>
        {Object.entries(STATE).map(([k, s]) => <div key={k} className={box}><p className="flex items-center gap-1.5 text-xs text-zinc-500"><span className={`h-2 w-2 rounded-full ${s.dot}`} />{s.label}</p><b className={`font-display text-3xl ${counts[k] ? s.text : 'text-zinc-600'}`}>{counts[k]}</b></div>)}
      </div>

      <div className={`grid gap-5 ${view === 'ws3d' ? '' : '2xl:grid-cols-[1fr_300px]'}`}>
        <div className="space-y-4">
          {/* Thanh công cụ */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-white/10 p-1">{[['rack', 'Kệ máy', LayoutGrid], ['3d', 'Kệ 3D', Boxes], ['ws3d', 'Xưởng 3D', Factory], ['list', 'Danh sách', List]].map(([k, l, I]) => (
              <button key={k} type="button" onClick={() => pickView(k)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${view === k ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-400 hover:text-white'}`}><I size={15} />{l}</button>))}</div>
            {view === 'rack' && <button type="button" onClick={() => { setArrange((v) => !v); setPicked(null) }} className={arrange ? `${btn} py-2` : `${btn2} py-2`}>{arrange ? 'Xong sắp xếp' : 'Sắp xếp kệ'}</button>}
            {view !== 'list' && rack.countFrom !== 'bottom' && placed.length > 0 && <button type="button" onClick={toBottomUp} className={`${btn2} flex items-center gap-1.5 py-2`}><ArrowDownUp size={15} />Đổi sang tầng 1 = sát đất</button>}
            {view === 'rack' && !placed.length && fleet.length > 0 && <button type="button" onClick={autoPlace} className={`${btn2} flex items-center gap-1.5 py-2`}><Wand2 size={15} />Xếp theo vị trí đã báo (Kobra X, i7 → tầng 2 · A1 Mini → tầng 3)</button>}
          </div>

          {view === 'rack' && <>
            {arrange && <div className={`${box} space-y-3 text-sm`}>
              <p className="text-zinc-300">{picked ? <>Đã chọn <b className="text-accent">{printers.find((p) => p.id === picked)?.name}</b> – bấm vào ô muốn đặt (ô đang có máy thì 2 máy đổi chỗ). <button type="button" onClick={() => setPicked(null)} className="text-zinc-500 underline">Bỏ chọn</button></> : 'Bấm vào một máy (trên kệ hoặc ở khay bên dưới) để chọn, rồi bấm vào ô muốn đặt.'}</p>
              <div className="flex flex-wrap items-end gap-3">
                <label className="text-xs text-zinc-500">Số tầng<input type="number" min="1" max="8" value={rack.levels} onChange={(e) => saveRack({ levels: Math.min(8, Math.max(1, +e.target.value || 1)) })} className={`${inp} mt-1 w-24`} /></label>
                <label className="text-xs text-zinc-500">Số ô mỗi tầng<input type="number" min="1" max="6" value={rack.slots} onChange={(e) => saveRack({ slots: Math.min(6, Math.max(1, +e.target.value || 1)) })} className={`${inp} mt-1 w-24`} /></label>
                <label className="text-xs text-zinc-500">Đếm tầng<select value={rack.countFrom} onChange={(e) => saveRack({ countFrom: e.target.value })} className={`${inp} mt-1 w-44`}><option value="top">Từ trên xuống (tầng 1 = trên cùng)</option><option value="bottom">Từ dưới lên (tầng 1 = sát đất)</option></select></label>
              </div>
            </div>}
            {fleet.length ? <RackFrontView fleet={fleet} rack={rack} colors={colors} selectedId={sel} onSelect={setSel} arrange={arrange} picked={picked} onPick={setPicked} onDrop={drop} />
              : <p className={`${box} text-zinc-400`}>Chưa có máy in. Bấm “Thêm máy” để bắt đầu.</p>}
            {unplaced.length > 0 && <div className={box}>
              <p className="mb-3 text-xs font-semibold text-zinc-300">Chưa đặt lên kệ ({unplaced.length}){!arrange && <span className="font-normal text-zinc-500"> – bấm “Sắp xếp kệ” để đặt máy vào đúng tầng</span>}</p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{unplaced.map((f) => (
                <button key={f.p.id} type="button" onClick={() => (arrange ? setPicked(picked === f.p.id ? null : f.p.id) : setSel(f.p.id))} className={`rounded-xl text-left ${picked === f.p.id ? 'ring-2 ring-accent' : ''}`}><PrinterStatusCard f={f} compact /></button>))}</div>
            </div>}
            {placed.length > 0 && <p className="text-xs text-zinc-600">Tầng đang đếm {rack.countFrom === 'bottom' ? 'từ dưới lên' : 'từ trên xuống'} (đổi trong “Sắp xếp kệ”). Bấm vào máy để xem chi tiết, camera, điều khiển, lịch sử, bảo dưỡng.</p>}
          </>}

          {view === '3d' && <Suspense fallback={<div className={`${box} grid h-[620px] place-items-center text-sm text-zinc-500`}>Đang tải kệ 3D…</div>}>
            <Rack3DView fleet={fleet} rack={rack} colors={colors} selectedId={sel} onSelect={setSel} /></Suspense>}

          {view === 'ws3d' && <Suspense fallback={<div className={`${box} grid h-[620px] place-items-center text-sm text-zinc-500`}>Đang tải xưởng 3D…</div>}>
            <Workshop3DView fleet={fleet} rack={rack} colors={colors} stock={stock} selectedId={sel} onSelect={setSel} /></Suspense>}

          {view === 'list' && <DataTable heads={['Máy', 'Vị trí', 'Trạng thái', 'Đơn đang in', 'Hàng đợi', 'Tổng giờ', 'Bảo dưỡng']} empty="Chưa có máy in">
            {fleet.map((f) => { const { p, run, queue, hours, maint } = f, s = STATE[f.state], pos = posOf(p, rack)
              return (
                <tr key={p.id} onClick={() => setSel(p.id)} className={`cursor-pointer hover:bg-white/5 ${p.active ? '' : 'opacity-50'}`}>
                  <td className={`${td} text-white`}><div className="flex items-center gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg bg-ink-900 text-xs text-zinc-600">{p.image ? <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" /> : '3D'}</span>
                    <span><b>{p.name}</b>{(p.brand || p.model) && <span className="block text-xs text-zinc-500">{[p.brand, p.model].filter(Boolean).join(' · ')}</span>}</span></div></td>
                  <td className={td}>{pos ? `Tầng ${levelLabel(pos.row, rack)} · ô ${pos.slot + 1}` : <span className="text-zinc-600">Chưa xếp</span>}</td>
                  <td className={td}><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.chip}`}>{s.label}</span></td>
                  <td className={td}>{run ? <>{run.o.cust} · {run.o.name}<br /><small className="text-zinc-500">đến {fmtDT(run.e)}</small></> : '—'}</td>
                  <td className={td}>{queue.length} đơn</td>
                  <td className={td}><b className="text-white">{hours.toFixed(0)} giờ</b></td>
                  <td className={td}>{maint.due ? <span className="font-semibold text-red-300">⚠ Đến hạn</span> : maint.soon ? <span className="text-amber-300">Sắp đến hạn</span> : <span className="text-zinc-400">Ổn</span>}</td>
                </tr>) })}
          </DataTable>}
        </div>

        {/* Khu IoT */}
        <aside className={view === 'ws3d' ? 'grid gap-3 sm:grid-cols-2 xl:grid-cols-4' : 'space-y-3'}>
          <div className={box}><p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-300"><Zap size={14} className="text-accent" />Điện năng (ước tính)</p>
            <b className="font-display text-3xl text-white">{power.watts ? `${power.watts} W` : '—'}</b>
            <p className="mt-1 text-xs text-zinc-500">{power.on ? `Cộng công suất ghi trong hồ sơ của ${power.on} máy đang in${power.missing ? ` (${power.missing} máy chưa khai công suất)` : ''}.` : 'Không có máy nào đang in.'} Không phải số đo thật.</p></div>
          {[[Thermometer, 'Nhiệt độ phòng'], [Droplets, 'Độ ẩm phòng'], [Wifi, 'Cảm biến ESP32']].map(([I, l]) => (
            <div key={l} className={`${box} flex items-center gap-3`}><I size={18} className="text-zinc-500" /><div className="flex-1"><p className="text-xs text-zinc-400">{l}</p><b className="text-zinc-500">—</b></div><span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] text-zinc-500">Chưa kết nối</span></div>))}
          <p className="px-1 text-[11px] leading-relaxed text-zinc-600 sm:col-span-full">Nhiệt độ đầu phun/bàn, tiến độ thật: nhập IP máy + chạy “cầu nối” trên máy tính ở xưởng (thư mục cau-noi-may-in, xem HUONG-DAN.md). Camera, điều khiển từ xa và cảm biến phòng làm ở đợt sau.</p>
        </aside>
      </div>

      {selF && <PrinterDetailPanel f={selF} rack={rack} colors={colors} modalOpen={!!modal} onClose={closePanel} actions={actions} />}
      {modal?.kind === 'finish' && <FinishModal order={modal.order} onClose={() => setModal(null)} />}
      {modal?.kind === 'waste' && <WasteModal preset={modal.preset} onClose={() => setModal(null)} />}
      {modal?.kind === 'profile' && <PrinterProfile key={`${modal.id}${modal.tab}${modal.hours}${modal.preset?.ip || ''}`} printerId={modal.id} initialTab={modal.tab} openHours={modal.hours} preset={modal.preset} onClose={() => setModal(null)} />}
    </div>
  )
}
