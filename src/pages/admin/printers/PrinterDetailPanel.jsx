import { Suspense, lazy, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ImagePlus, Trash2, Wifi, WifiOff, X } from 'lucide-react'
import { formatVND } from '../../../data/products.js'
import { fmtDT, num } from '../../../lib/workshop.js'
import { STATE, fmtLeft, levelLabel, posOf, spoolHex } from '../../../lib/printerFleet.js'
import { btn2 } from '../../../components/ui.jsx'
import StorageErrorHelp from '../../../components/StorageErrorHelp.jsx'
import { removeImage, uploadImage } from '../../../lib/upload.js'
import PrinterArt from './PrinterArt.jsx'
import { modelFor } from './models/registry.js'

const PrinterModel3D = lazy(() => import('./PrinterModel3D.jsx')) // chỉ tải thư viện 3D khi máy có mô hình riêng
import PrinterCamera from './PrinterCamera.jsx'
import PrinterControlPanel from './PrinterControlPanel.jsx'
import PrinterTelemetry from './PrinterTelemetry.jsx'
import { LiveJob, LiveTemps, isBusy } from './PrinterLive.jsx'

const TABS = [['overview', 'Tổng quan'], ['camera', 'Camera'], ['control', 'Điều khiển'], ['telemetry', 'Thông số'], ['history', 'Lịch sử'], ['maint', 'Bảo dưỡng']]
const box = 'rounded-xl border border-white/10 bg-ink-900 p-3'
const dmy = (t) => (t ? new Date(t).toLocaleDateString('vi-VN') : '—')

/** Panel chi tiết trượt từ bên phải (6 tab). Đóng: nút X, bấm ra ngoài, phím Esc (khi không có hộp thoại nào đang mở). Chọn máy khác → nội dung tự đổi. */
export default function PrinterDetailPanel({ f, rack, colors, modalOpen, onClose, actions }) {
  const [tab, setTab] = useState('overview'), [shown, setShown] = useState(false)
  useEffect(() => { const t = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(t) }, [])
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape' && !modalOpen) onClose() }
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k)
  }, [onClose, modalOpen])
  if (!f) return null
  const { p, state, run, prog, queue, conn, hours, maint, history, waste } = f, s = STATE[state], pos = posOf(p, rack)

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={`Máy ${p.name}`}>
      <div className={`absolute inset-0 bg-black/50 transition-opacity ${shown ? 'opacity-100' : 'opacity-0'}`} onMouseDown={onClose} />
      <aside className={`relative flex h-full w-full max-w-[540px] flex-col border-l border-white/10 bg-ink-900 shadow-2xl transition-transform duration-200 ${shown ? 'translate-x-0' : 'translate-x-full'}`}>
        <header className="flex items-start gap-3 border-b border-white/10 p-4">
          <div className="h-14 w-16 shrink-0"><PrinterArt image={p.image} state={state} spool={spoolHex(run?.o, colors)} pct={prog?.pct} /></div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-xl font-bold text-white">{p.name}</h2>
            <p className="truncate text-xs text-zinc-500">{[p.brand, p.model].filter(Boolean).join(' · ') || 'Chưa ghi hãng / model'}{pos && ` · Tầng ${levelLabel(pos.row, rack)}, ô ${pos.slot + 1}`}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px]"><span className={`rounded-full px-2 py-0.5 font-medium ${s.chip}`}>● {s.label}</span>
              <span className="flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-zinc-400" title={conn.note}>{conn.online ? <Wifi size={11} className="text-emerald-400" /> : <WifiOff size={11} />}{conn.label} · {conn.online ? 'đã kết nối' : conn.mode === 'lan' ? 'chưa có số liệu' : 'chưa nhập IP'}</span></div>
          </div>
          <button type="button" onClick={onClose} aria-label="Đóng" className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white"><X size={20} /></button>
        </header>
        <nav className="grid grid-cols-6 border-b border-white/10 px-2" role="tablist">{TABS.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap px-1 py-2.5 text-center text-[13px] ${tab === k ? 'border-b-2 border-accent font-semibold text-white' : 'text-zinc-400 hover:text-white'}`}>{l}</button>))}</nav>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
          {tab === 'overview' && <>
            <Photo p={p} state={state} spool={spoolHex(run?.o, colors)} pct={prog?.pct} live={conn.t} onChange={actions.setImage} />
            {conn.t && <div className={`${box} space-y-1.5 border-emerald-500/30 text-xs`}>
              <p className="flex justify-between gap-2 text-[11px] font-semibold text-emerald-300"><span>● Số liệu thật từ máy</span><span className="font-normal text-zinc-500">{new Date(conn.t.at).toLocaleTimeString('vi-VN')}</span></p>
              {isBusy(conn.t) ? <LiveJob t={conn.t} name={run?.o.name} big /> : <p className="text-zinc-400">Máy báo: {conn.t.st === 'finished' ? 'in xong, đang rảnh' : conn.t.st === 'error' ? 'lỗi' : 'đang rảnh'}</p>}
              {conn.t.code && <p className="text-red-300">⚠ {conn.t.code}</p>}
              <LiveTemps t={conn.t} className="text-zinc-300" />
            </div>}
            {!conn.t && conn.mode === 'lan' && <p className={`${box} text-xs text-amber-200`}>Đã nhập IP {p.ip} nhưng chưa có số liệu: {conn.note}</p>}
            {run ? <div className={`${box} space-y-2`}>
              <div className="flex justify-between gap-2"><b className="text-white">▶ {run.o.name}</b><Link to={`/admin/workshop?open=${run.o.id}`} className="shrink-0 text-xs text-accent">Mở đơn</Link></div>
              <p className="text-xs text-zinc-400">{run.o.cust}{run.o.colors && ` · ${run.o.colors}`} · {run.o.g}g · {run.o.h} giờ</p>
              {!prog.live && <><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full ${prog.over ? 'bg-red-400' : 'bg-accent'}`} style={{ width: `${Math.round(prog.pct * 100)}%` }} /></div>
              <p className={`text-xs ${prog.over ? 'text-red-300' : 'text-zinc-400'}`}>{Math.round(prog.pct * 100)}% · bắt đầu {fmtDT(run.s)} · {prog.over ? 'đã quá giờ dự kiến – kiểm tra máy hoặc bấm "In xong"' : `dự kiến xong ${fmtDT(run.e)} (còn khoảng ${fmtLeft(prog.left)})`}</p>
              <p className="text-[11px] text-zinc-600">Ước tính theo lịch (giờ bấm “Đang in” + số giờ in của đơn), không phải số đọc từ máy.</p></>}
              {prog.live && <p className="text-xs text-zinc-400">Bắt đầu {fmtDT(run.s)} · tiến độ thật xem ở khung phía trên</p>}
            </div> : <p className={`${box} text-zinc-400`}>Không có đơn đang in.</p>}
            <div className={box}><p className="mb-2 text-xs font-semibold text-zinc-300">Hàng đợi ({queue.length})</p>
              {queue.length ? <ul className="space-y-1 text-xs">{queue.slice(0, 5).map((x) => <li key={x.o.id} className="flex justify-between gap-2"><span className="truncate text-zinc-300">{x.o.name} · {x.o.cust}</span><span className={`shrink-0 ${x.late ? 'text-red-300' : 'text-zinc-500'}`}>{fmtDT(x.s)}{x.late && ' · trễ hạn'}</span></li>)}</ul> : <p className="text-xs text-zinc-500">Trống</p>}</div>
            <div className="grid grid-cols-3 gap-2 text-center">{[['Tổng giờ chạy', `${hours.toFixed(0)} giờ`], ['Đơn đã in', history.length], ['In lỗi', waste.length]].map(([l, v]) => <div key={l} className={box}><p className="text-[11px] text-zinc-500">{l}</p><b className="text-lg text-white">{v}</b></div>)}</div>
            <dl className={`${box} grid grid-cols-2 gap-x-3 gap-y-1 text-xs`}>{[['Vùng in', [p.buildX, p.buildY, p.buildZ].every(Boolean) ? `${p.buildX}×${p.buildY}×${p.buildZ} mm` : '—'], ['Đầu phun', p.nozzle ? `${p.nozzle} mm` : '—'], ['Vật liệu', (p.materials || []).join(', ') || '—'], ['Buồng kín', p.enclosed ? 'Có' : 'Không'], ['Nơi đặt', p.location || '—'], ['Bảo dưỡng', maint.due ? 'Đến hạn' : maint.soon ? 'Sắp đến hạn' : 'Ổn']].map(([k, v]) => <div key={k} className="contents"><dt className="text-zinc-500">{k}</dt><dd className="text-right text-zinc-200">{v}</dd></div>)}</dl>
            <button type="button" onClick={() => actions.openProfile('spec')} className={btn2}>Sửa thông số / ảnh máy</button>
          </>}
          {tab === 'camera' && <PrinterCamera f={f} />}
          {tab === 'control' && <PrinterControlPanel f={f} onSetState={actions.setState} onStartNext={actions.startNext} onFinish={actions.finish} onWaste={actions.waste} />}
          {tab === 'telemetry' && <PrinterTelemetry f={f} onEdit={() => actions.openProfile('spec')} />}
          {tab === 'history' && <History history={history} waste={waste} />}
          {tab === 'maint' && <>
            <div className={`${box} space-y-2`}>
              <div className="flex items-baseline justify-between"><span className="text-zinc-400">Tổng giờ chạy</span><b className="font-display text-2xl text-white">{hours.toFixed(1)} giờ</b></div>
              {maint.every > 0 && <><div className="h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full ${maint.due ? 'bg-red-400' : maint.soon ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${Math.round(maint.pct * 100)}%` }} /></div>
                <p className="text-xs text-zinc-400">Đã in {Math.round(maint.since)} / {maint.every} giờ kể từ lần bảo dưỡng cuối{maint.days > 0 && ` · nhắc mỗi ${maint.days} ngày`}</p></>}
              <p className={`text-xs ${maint.due ? 'text-red-300' : maint.soon ? 'text-amber-300' : 'text-emerald-300'}`}>{maint.due ? `⚠ Đến hạn bảo dưỡng: ${maint.reason}` : maint.soon ? 'Sắp đến hạn bảo dưỡng' : 'Chưa đến hạn bảo dưỡng'}</p>
              {maint.last?.nextDate && <p className="text-xs text-zinc-400">Hẹn lần sau: <b className="text-zinc-200">{maint.last.nextDate.split('-').reverse().join('/')}</b></p>}
            </div>
            <div className={box}><p className="mb-2 text-xs font-semibold text-zinc-300">Lịch sử bảo dưỡng</p>
              {p.maint?.length ? <ul className="space-y-2 text-xs">{[...p.maint].sort((a, b) => (b.t || 0) - (a.t || 0)).slice(0, 8).map((m) => (
                <li key={m.id || m.t} className="border-b border-white/5 pb-2"><div className="flex justify-between gap-2"><b className="text-zinc-200">{m.title || m.type}</b><span className="text-zinc-500">{m.date ? m.date.split('-').reverse().join('/') : dmy(m.t)}</span></div>
                  <p className="text-zinc-500">{[m.type, m.parts && `thay: ${m.parts}`, m.atHours != null && m.atHours !== '' && `lúc ${m.atHours} giờ`, num(m.cost) > 0 && formatVND(m.cost), m.by].filter(Boolean).join(' · ')}</p></li>))}</ul> : <p className="text-xs text-zinc-500">Chưa ghi lần bảo dưỡng nào.</p>}</div>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => actions.openProfile('maint')} className={btn2}>Ghi bảo dưỡng / mở hồ sơ</button><button type="button" onClick={() => actions.openProfile('maint', true)} className={btn2}>Cập nhật tổng giờ</button></div>
          </>}
        </div>
      </aside>
    </div>
  )
}

/** Ảnh máy: đổi ảnh (JPG/PNG/WebP, tự thu nhỏ) hoặc xoá ảnh để quay về hình vẽ. Ảnh này dùng cho thẻ máy, kệ và panel. */
function Photo({ p, state, spool, pct, live, onChange }) {
  const model = modelFor(p), [show3d, setShow3d] = useState(true), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const pick = async (e) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return
    setBusy(true); setErr('')
    try { const old = p.image, url = await uploadImage(file, 'printers'); onChange(url); if (old) removeImage(old, 'printers') } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const del = () => { if (!confirm(`Xoá ảnh của máy "${p.name}"? Máy sẽ hiện hình vẽ mặc định.`)) return; const old = p.image; onChange(''); removeImage(old, 'printers') }
  return (
    <div className="space-y-2">
      {model && <div className="flex justify-center gap-1 text-xs">{[[true, 'Mô hình 3D'], [false, 'Ảnh máy']].map(([v, l]) => (
        <button key={l} type="button" onClick={() => setShow3d(v)} className={`rounded-lg px-3 py-1 ${show3d === v ? 'bg-white/10 font-semibold text-white' : 'text-zinc-500 hover:text-white'}`}>{l}</button>))}</div>}
      {model && show3d ? <div className="h-72 overflow-hidden rounded-xl border border-white/10 bg-gradient-to-b from-zinc-700/40 to-ink-950">
        <Suspense fallback={<p className="grid h-full place-items-center text-xs text-zinc-500">Đang tải mô hình 3D…</p>}>
          <PrinterModel3D id={model.id} state={state} pct={pct || 0} hex={STATE[state].hex} spool={spool} live={live} /></Suspense></div>
      : <div className="relative mx-auto h-44 w-60">
        <PrinterArt image={p.image} state={state} spool={spool} pct={pct} />
        {busy && <div className="absolute inset-0 grid place-items-center rounded-xl bg-ink-950/70 text-xs text-zinc-300">Đang tải ảnh…</div>}
      </div>}
      {model && show3d && <p className="text-center text-[11px] text-zinc-600">Mô hình {model.label} · chuyển động theo trạng thái, {live ? 'tiến độ và nhiệt độ là số thật từ máy' : 'tiến độ là ước tính'}</p>}
      <div className="flex justify-center gap-2">
        <label className={`${btn2} flex cursor-pointer items-center gap-1.5 py-1.5 text-xs ${busy ? 'pointer-events-none opacity-50' : ''}`}><ImagePlus size={14} />{p.image ? 'Đổi ảnh' : 'Thêm ảnh máy'}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} className="hidden" disabled={busy} /></label>
        {p.image && <button type="button" onClick={del} disabled={busy} className="flex items-center gap-1.5 rounded-xl border border-red-500/40 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"><Trash2 size={14} />Xoá ảnh</button>}
      </div>
      {!p.image && !(model && show3d) && <p className="text-center text-[11px] text-zinc-600">Chưa có ảnh – đang dùng hình vẽ mặc định. Nên dùng ảnh nền trơn, chụp thẳng máy.</p>}
      {err && <div className="space-y-2 text-xs"><p className="text-red-400">{err}</p><StorageErrorHelp message={err} /></div>}
    </div>
  )
}

/** Lịch sử in: đơn đã in xong + các lần in lỗi, mới nhất trước */
function History({ history, waste }) {
  const rows = [
    ...history.map((o) => ({ key: o.id, t: o.finishedAt || (o.date ? new Date(o.date + 'T12:00:00').getTime() : 0), ok: true, name: o.name, sub: o.cust, g: num(o.gReal) || num(o.g), h: num(o.hReal) || num(o.h), note: o.status })),
    ...waste.map((w) => ({ key: w.id, t: w.t, ok: false, name: w.orderName || 'In thử / canh máy', sub: w.reason, g: num(w.g), h: num(w.h), note: 'In lỗi' })),
  ].sort((a, b) => b.t - a.t)
  const g30 = rows.filter((r) => Date.now() - r.t < 30 * 864e5).reduce((t, r) => t + r.g, 0)
  if (!rows.length) return <p className="text-zinc-500">Máy này chưa có lịch sử in.</p>
  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-400">30 ngày qua dùng khoảng <b className="text-white">{Math.round(g30)}g</b> nhựa (gồm in lỗi).</p>
      <ul className="space-y-2">{rows.slice(0, 40).map((r) => (
        <li key={r.key} className={`${box} flex items-start gap-3`}>
          <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${r.ok ? 'bg-emerald-400' : 'bg-red-400'}`} />
          <div className="min-w-0 flex-1"><p className="truncate text-zinc-200">{r.name}</p><p className="truncate text-xs text-zinc-500">{r.sub}</p></div>
          <div className="shrink-0 text-right text-xs"><p className={r.ok ? 'text-emerald-300' : 'text-red-300'}>{r.note}</p><p className="text-zinc-500">{dmy(r.t)} · {Math.round(r.g)}g · {r.h}h</p></div>
        </li>))}</ul>
    </div>
  )
}
