import { Box, Fan, Gauge, Layers, Thermometer, Timer } from 'lucide-react'
import { useStore } from '../../../lib/store.js'
import { MST, adapterFor } from '../../../lib/printerAdapters.js'
import { spoolName } from '../../../lib/printJobs.js'
import { fmtLeft } from '../../../lib/printerFleet.js'
import { deg } from './PrinterLive.jsx'

/** Tab Thông số vận hành. Có kết nối LAN qua cầu nối → số thật từ máy; chưa có → "—" + hướng dẫn nhập IP.
 *  Giới hạn của máy (lấy từ hồ sơ máy) là dữ liệu thật nên vẫn hiện để tham khảo. */
export default function PrinterTelemetry({ f, onEdit }) {
  const { p, conn } = f, t = conn.t, a = adapterFor(p)
  const rows = [
    [Thermometer, 'Nhiệt độ đầu phun', t && deg(t.nz, t.nzT), p.maxNozzle ? `tối đa ${p.maxNozzle}°C` : ''],
    [Thermometer, 'Nhiệt độ bàn in', t && deg(t.bed, t.bedT), p.maxBed ? `tối đa ${p.maxBed}°C` : ''],
    [Box, 'Nhiệt độ buồng in', t && t.ch != null ? `${t.ch}°` : null, p.enclosed ? 'buồng kín' : ''],
    [Fan, 'Quạt làm mát chi tiết', t && t.fan != null ? `${t.fan}%` : null, ''],
    [Gauge, 'Chế độ tốc độ', t?.spd || null, p.maxSpeed ? `tối đa ${p.maxSpeed} mm/s` : ''],
    [Layers, 'Lớp đang in', t && t.layers ? `${t.layer ?? '—'}/${t.layers}` : null, ''],
    [Timer, 'Thời gian còn lại', t && t.left != null && t.st !== 'idle' ? fmtLeft(t.left * 6e4) : null, ''],
  ]
  return (
    <div className="space-y-4">
      {t ? <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">● Đang nhận số liệu thật từ máy ({conn.label}) · máy báo: <b>{MST[t.st] || '—'}</b> · cập nhật {new Date(t.at).toLocaleTimeString('vi-VN')}{t.code && <span className="block text-red-300">⚠ {t.code}</span>}</p>
        : conn.mode === 'lan' ? <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Đã nhập IP {p.ip} nhưng chưa có số liệu: {conn.note}</p>
          : <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Chưa kết nối LAN. Muốn thấy số đo thật: nhập <b>IP máy</b> trong hồ sơ máy (mục “Kết nối LAN”). {a.how}
            {onEdit && <button type="button" onClick={onEdit} className="ml-2 font-semibold text-accent underline">Nhập IP ngay</button>}</div>}
      <div className="grid grid-cols-2 gap-3">
        {rows.map(([I, l, v, lim]) => (
          <div key={l} className="rounded-xl border border-white/10 bg-ink-900 p-3">
            <p className="flex items-center gap-1.5 text-xs text-zinc-500"><I size={13} />{l}</p>
            <p className={`mt-1 font-display text-2xl font-bold ${v ? 'text-white' : 'text-zinc-600'}`}>{v || '—'}</p>
            <p className="text-[11px] text-zinc-500">{t ? '' : 'Chưa kết nối'}{lim && <span className="block text-zinc-400">{lim}</span>}</p>
          </div>))}
      </div>
      {t?.slots?.length > 0 && <div className="rounded-xl border border-white/10 bg-ink-900 p-3">
        <p className="mb-2 text-xs text-zinc-500">Nhựa đang lắp trên máy</p>
        <div className="flex flex-wrap gap-2">{t.slots.map((s, i) => <span key={i} className="flex items-center gap-1.5 rounded-full bg-white/5 px-2 py-1 text-xs text-zinc-300"><span className="h-3 w-3 rounded-full ring-1 ring-white/20" style={{ background: s.hex || '#555' }} />{s.type || 'Nhựa'}{s.slot && ` · ô ${s.slot}`}{s.pct != null && ` · ${s.pct}%`}{s.ext && ' (ngoài)'}</span>)}</div>
      </div>}
      {conn.mode === 'lan' && <LoadedSpool p={p} slots={t?.slots} />}
      <p className="text-xs text-zinc-500">Vùng in {[p.buildX, p.buildY, p.buildZ].every(Boolean) ? `${p.buildX}×${p.buildY}×${p.buildZ} mm` : '—'} · đầu phun {p.nozzle || '—'} mm · firmware {p.firmware || '—'}{p.enclosed ? ' · buồng kín' : ''}{p.ip && ` · IP ${p.ip}`}</p>
    </div>
  )
}

/** Cuộn đang lắp trên máy (chọn 1 lần khi thay cuộn) → cầu nối biết chắc cuộn nào để tự trừ kho.
 *  Cần cho máy không báo màu nhựa (SparkX i7 / Klipper). Máy Bambu, Anycubic ACE nhiều màu: để trống, cầu nối tự khớp theo loại + màu. */
function LoadedSpool({ p, slots }) {
  const [stock] = useStore('ws'), [, setPrinters] = useStore('printers')
  const spools = stock.filter((s) => s.kind === 'filament' && (s.qty > 0 || s.id === p.loadedSpool))
  const set = (v) => setPrinters((c) => c.map((x) => (x.id === p.id ? { ...x, loadedSpool: v } : x)))
  return (
    <div className="rounded-xl border border-white/10 bg-ink-900 p-3">
      <label className="text-xs text-zinc-500" htmlFor={`ls-${p.id}`}>Cuộn đang lắp trên máy (để tự trừ kho đúng cuộn)</label>
      <select id={`ls-${p.id}`} value={p.loadedSpool || ''} onChange={(e) => set(e.target.value)} className="mt-1 w-full rounded-lg border border-white/15 bg-ink-800 px-2 py-1.5 text-sm text-zinc-200">
        <option value="">— Để cầu nối tự khớp theo loại + màu nhựa máy báo —</option>
        {spools.map((s) => <option key={s.id} value={s.id}>{spoolName(s)} · {s.material} {s.color} · còn {Math.round(s.qty)}g</option>)}
      </select>
      <p className="mt-1 text-[11px] text-zinc-500">{p.loadedSpool ? 'Nhớ đổi lại khi thay cuộn khác.' : (slots || []).some((s) => s.hex) ? 'Máy có báo màu nhựa nên thường không cần chọn.' : 'Máy này không báo màu nhựa – nên chọn cuộn đang lắp, nếu không mỗi lần in xong sẽ phải xác nhận tay.'}</p>
    </div>
  )
}
