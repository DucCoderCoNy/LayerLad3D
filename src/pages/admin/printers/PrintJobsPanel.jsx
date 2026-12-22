import { useState } from 'react'
import { Check, ChevronDown, ChevronUp, Droplets, X } from 'lucide-react'
import { useStore } from '../../../lib/store.js'
import { JOB_ST, RESULT, applyJob, autoFilOn, skipJob, spoolName } from '../../../lib/printJobs.js'

const ST_CLS = { applied: 'text-emerald-300', done: 'text-emerald-300', pending: 'text-amber-300', skipped: 'text-zinc-500', off: 'text-zinc-500' }
const when = (t) => (t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—')

/** 1 lần in chờ xác nhận: chọn cuộn + sửa số gram cho từng loại nhựa → Trừ kho / Bỏ qua */
function PendingJob({ j, spools, wo }) {
  const linked = j.woId && wo.find((o) => o.id === j.woId), already = linked?.deducted && linked.autoJob !== j.id
  const [picks, setPicks] = useState(() => (j.uses || []).map((u) => ({ spool: u.spool || '', grams: u.grams })))
  const set = (i, k, v) => setPicks((c) => c.map((x, n) => (n === i ? { ...x, [k]: v } : x)))
  const ok = picks.some((x) => x.spool && Number(x.grams) > 0)
  return (
    <div className="rounded-xl border border-amber-500/30 bg-ink-900 p-3 text-sm">
      <p className="font-semibold text-white">{j.printerName} · <span className={j.result === 'finished' ? 'text-emerald-300' : 'text-red-300'}>{RESULT[j.result] || j.result}{j.result !== 'finished' && ` ở ${j.pct ?? 0}%`}</span> <span className="font-normal text-zinc-500">· {when(j.endAt)}</span></p>
      <p className="truncate text-xs text-zinc-500">{j.file || 'không rõ tên file'}{j.woName && <> · đơn <b className="text-zinc-300">{j.woName}</b></>}</p>
      <p className="mt-1 text-xs text-zinc-400">Cách tính: {j.how}</p>
      {already && <p className="mt-2 rounded-lg bg-red-500/10 p-2 text-xs text-red-300">⚠ Đơn xưởng này đã được trừ kho khi bấm “In xong”. Bấm <b>Bỏ qua</b> để khỏi trừ 2 lần.</p>}
      {!j.uses?.length && <p className="mt-2 text-xs text-amber-200">Máy không báo được số gram – bấm Bỏ qua, hoặc trừ tay ở Kho nhựa.</p>}
      <div className="mt-2 space-y-2">{(j.uses || []).map((u, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2">
          <span className="flex w-28 items-center gap-1.5 text-xs text-zinc-300"><span className="h-3 w-3 shrink-0 rounded-full ring-1 ring-white/20" style={{ background: u.hex || '#555' }} />{u.type || '?'}{u.slot && ` · ô ${u.slot}`}</span>
          <input type="number" min="0" step="0.1" value={picks[i].grams} onChange={(e) => set(i, 'grams', e.target.value)} className="w-20 rounded-lg border border-white/15 bg-ink-800 px-2 py-1 text-xs text-white" aria-label="Số gram" /><span className="text-xs text-zinc-500">g từ</span>
          <select value={picks[i].spool} onChange={(e) => set(i, 'spool', e.target.value)} className="min-w-0 flex-1 rounded-lg border border-white/15 bg-ink-800 px-2 py-1 text-xs text-zinc-200" aria-label="Cuộn nhựa">
            <option value="">— không trừ —</option>
            {spools.map((s) => <option key={s.id} value={s.id}>{spoolName(s)} · {s.material} {s.color} · còn {Math.round(s.qty)}g</option>)}
          </select>
          {u.why && <span className="w-full text-[11px] text-zinc-500">{u.why}</span>}
        </div>))}</div>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={!ok} onClick={() => { const g = applyJob(j, picks); if (g) alert(`Đã trừ ${g}g nhựa khỏi kho.`) }} className="flex items-center gap-1 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-onaccent disabled:opacity-40"><Check size={14} />Trừ kho</button>
        <button type="button" onClick={() => confirm('Bỏ qua lần in này, không trừ kho?') && skipJob(j)} className="flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:text-white"><X size={14} />Bỏ qua</button>
      </div>
    </div>
  )
}

/** Khung "Nhựa đã dùng theo máy": lần in chờ xác nhận + lịch sử tự trừ kho + công tắc bật/tắt tự trừ */
export default function PrintJobsPanel() {
  const [jobs] = useStore('pjobs'), [stock] = useStore('ws'), [wo] = useStore('wo'), [wset, setWset] = useStore('wset'), [open, setOpen] = useState(false)
  const on = autoFilOn(wset), spools = stock.filter((s) => s.kind === 'filament').sort((a, b) => String(a.material).localeCompare(String(b.material)) || a.qty - b.qty)
  const sorted = [...jobs].sort((a, b) => (b.endAt || 0) - (a.endAt || 0)), pending = sorted.filter((j) => j.status === 'pending'), recent = sorted.filter((j) => j.status !== 'pending').slice(0, 15)
  const toggle = () => { if (confirm(on ? 'Tắt tự trừ kho theo máy in?\nKhi tắt: máy in xong sẽ không trừ kho nữa; đơn web lại trừ kho khi bấm Hoàn thành như cũ.' : 'Bật tự trừ kho theo máy in?\nMáy kết nối LAN in xong sẽ tự trừ nhựa; đơn web không trừ khi bấm Hoàn thành nữa (để khỏi trừ 2 lần).')) setWset({ ...wset, autoFil: !on }) }
  return (
    <div className={`rounded-2xl border p-4 ${pending.length ? 'border-amber-500/40 bg-amber-500/5' : 'border-white/10 bg-ink-800/60'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-white"><Droplets size={16} className="text-accent" />Nhựa đã dùng theo máy{pending.length > 0 && <span className="rounded-full bg-amber-500 px-2 text-xs text-onaccent">{pending.length} chờ xác nhận</span>}</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={toggle} className={`rounded-full px-3 py-1 text-xs font-semibold ${on ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-400'}`}>{on ? '● Tự trừ kho: BẬT' : '○ Tự trừ kho: TẮT'}</button>
          {recent.length > 0 && <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-xs text-zinc-400 hover:text-white">Lịch sử{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</button>}
        </div>
      </div>
      <p className="mt-1 text-xs text-zinc-500">Máy nối LAN in xong (hoặc hủy / lỗi) → cầu nối tính số gram từng loại, từng màu. Khớp chắc cuộn trong kho thì tự trừ (in hủy chỉ trừ phần đã in, ghi “In lỗi”); không chắc thì hiện ở đây để bạn chọn cuộn.</p>
      {pending.length > 0 && <div className="mt-3 grid gap-2 lg:grid-cols-2">{pending.map((j) => <PendingJob key={j.id} j={j} spools={spools} wo={wo} />)}</div>}
      {open && <ul className="mt-3 divide-y divide-white/5 text-xs">{recent.map((j) => (
        <li key={j.id} className="flex flex-wrap gap-x-2 py-1.5"><span className="text-zinc-500">{when(j.endAt)}</span><b className="text-zinc-200">{j.printerName}</b><span className="text-zinc-400">{RESULT[j.result]}{j.result !== 'finished' && ` ${j.pct ?? 0}%`}</span>
          <span className={ST_CLS[j.status]}>{JOB_ST[j.status] || j.status}</span>
          <span className="text-zinc-400">{(j.log?.length ? j.log.map((l) => `${l.name} −${l.g}g`) : (j.uses || []).map((u) => `${u.type} ${u.grams}g`)).join(', ')}</span>
          <span className="w-full truncate text-zinc-600">{j.file}</span></li>))}</ul>}
    </div>
  )
}
