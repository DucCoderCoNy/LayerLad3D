import { memo } from 'react'
import { Thermometer, Wifi, WifiOff } from 'lucide-react'
import { STATE, fmtLeft } from '../../../lib/printerFleet.js'
import { LiveJob, LiveTemps, isBusy } from './PrinterLive.jsx'

/** Thẻ trạng thái ngắn gọn của 1 máy: tên/model, trạng thái, kết nối LAN, đơn đang in, tiến độ, nhiệt độ.
 *  Có kết nối LAN (conn.t) → số thật từ máy; không có → tiến độ ước tính theo lịch, nhiệt độ "—". */
function PrinterStatusCard({ f, now, compact = false }) {
  const { p, state, run, prog, conn, queue } = f, s = STATE[state], t = conn.t
  const pct = prog ? Math.round(prog.pct * 100) : 0
  return (
    <div className="space-y-1.5 text-left text-[11px] leading-tight">
      <div className="flex items-start justify-between gap-1">
        <div className="min-w-0"><p className="truncate text-xs font-semibold text-white" title={p.name}>{p.name}</p>{!compact && <p className="truncate text-zinc-500">{[p.brand, p.model].filter(Boolean).join(' · ') || '—'}</p>}</div>
        <span className={`shrink-0 rounded-full px-1.5 py-0.5 font-medium ${s.chip}`}><span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${s.dot} ${state === 'printing' ? 'animate-pulse' : ''}`} />{s.label}</span>
      </div>
      <div className="flex items-center gap-1 text-zinc-500" title={conn.note}>{conn.online ? <Wifi size={11} className="text-emerald-400" /> : <WifiOff size={11} className={conn.mode === 'lan' ? 'text-amber-400' : ''} />}<span className="truncate">LAN: {conn.online ? 'đã kết nối' : conn.mode === 'lan' ? conn.note : 'chưa kết nối'}</span><span className="ml-auto shrink-0 rounded bg-white/5 px-1 text-zinc-400">{conn.label}</span></div>
      {isBusy(t) ? <LiveJob t={t} name={run?.o.name} />
        : run ? <>
          <p className="truncate text-zinc-300" title={`${run.o.name} · ${run.o.cust}`}>▶ {run.o.name}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10" title="Ước tính theo lịch, không phải số đọc từ máy"><div className={`h-full ${prog.over ? 'bg-red-400' : 'bg-accent'}`} style={{ width: `${pct}%` }} /></div>
          <p className={prog.over ? 'text-red-300' : 'text-zinc-400'}>{pct}% · {prog.over ? 'quá giờ dự kiến' : `còn khoảng ${fmtLeft(prog.left)}`} <span className="text-zinc-600">(ước tính{t ? ' – máy báo đang rảnh' : ''})</span></p>
        </> : <p className="text-zinc-500">{queue.length ? `Chờ in: ${queue.length} đơn` : 'Không có đơn chờ'}</p>}
      {t?.code && <p className="truncate text-red-300" title={t.code}>⚠ {t.code}</p>}
      {!compact && (t ? <LiveTemps t={t} className="text-zinc-400" />
        : <p className="flex items-center gap-1 text-zinc-600" title="Cần kết nối LAN để đọc nhiệt độ"><Thermometer size={11} />Đầu phun — · Bàn — <span className="ml-auto">chưa kết nối</span></p>)}
    </div>
  )
}
export default memo(PrinterStatusCard)
