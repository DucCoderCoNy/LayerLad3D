import { Thermometer } from 'lucide-react'
import { MST } from '../../../lib/printerAdapters.js'
import { fmtLeft } from '../../../lib/printerFleet.js'

// Hiển thị SỐ THẬT đọc từ máy qua cầu nối LAN (f.conn.t). Không có số → "—".
export const deg = (v, tg) => (v == null ? '—' : `${v}°${tg ? `/${tg}°` : ''}`)
export const isBusy = (t) => !!t && ['printing', 'preparing', 'paused'].includes(t.st)

/** Dòng nhiệt độ ngắn: Đầu phun 220°/220° · Bàn 60°/60° */
export function LiveTemps({ t, className = '' }) {
  return <p className={`flex items-center gap-1 ${className}`} title="Số đọc trực tiếp từ máy"><Thermometer size={11} className="text-emerald-400" />Đầu phun {deg(t.nz, t.nzT)} · Bàn {deg(t.bed, t.bedT)}{t.ch != null && ` · Buồng ${t.ch}°`}</p>
}

/** Khối lệnh in đang chạy trên máy (tiến độ thật). name = tên đơn xưởng nếu có, không thì tên file máy đang in */
export function LiveJob({ t, name, big = false }) {
  const pct = t.pct ?? 0
  return <>
    <p className={`truncate ${big ? 'font-semibold text-white' : 'text-zinc-300'}`} title={t.file}>{t.st === 'paused' ? '⏸' : '▶'} {name || t.file || MST[t.st]}</p>
    <div className={`${big ? 'h-2' : 'h-1.5'} overflow-hidden rounded-full bg-white/10`}><div className={`h-full ${t.st === 'paused' ? 'bg-sky-400' : 'bg-emerald-400'}`} style={{ width: `${pct}%` }} /></div>
    <p className="text-zinc-400">{t.st === 'preparing' ? 'Đang chuẩn bị (làm nóng / cân bàn)…' : <>{pct}%{t.left != null && ` · còn ${fmtLeft(t.left * 6e4)}`}{t.layers ? ` · lớp ${t.layer ?? '—'}/${t.layers}` : ''}</>} <span className="text-emerald-500/80">(từ máy)</span></p>
    {name && t.file && <p className="truncate text-[11px] text-zinc-600">File trên máy: {t.file}</p>}
  </>
}
