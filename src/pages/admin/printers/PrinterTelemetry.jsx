import { Fan, Gauge, Thermometer, Zap } from 'lucide-react'
import { adapterFor } from '../../../lib/printerAdapters.js'

/** Tab Thông số vận hành. Số đo trực tiếp (nhiệt độ, tốc độ, quạt) cần kết nối LAN → hiện "—" + "Chưa kết nối".
 *  Giới hạn của máy (lấy từ hồ sơ máy) là dữ liệu thật nên vẫn hiện để tham khảo. */
export default function PrinterTelemetry({ f }) {
  const { p } = f, live = adapterFor(p).caps.telemetry && f.conn.online
  const rows = [
    [Thermometer, 'Nhiệt độ đầu phun', p.maxNozzle ? `tối đa ${p.maxNozzle}°C` : ''],
    [Thermometer, 'Nhiệt độ bàn in', p.maxBed ? `tối đa ${p.maxBed}°C` : ''],
    [Gauge, 'Tốc độ in', p.maxSpeed ? `tối đa ${p.maxSpeed} mm/s` : ''],
    [Fan, 'Quạt làm mát', ''],
    [Zap, 'Công suất tiêu thụ', p.power ? `định mức ${p.power} W` : ''],
    [Gauge, 'Lưu lượng nhựa (flow)', ''],
  ]
  return (
    <div className="space-y-4">
      {!live && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">Chưa kết nối LAN nên chưa có số đo trực tiếp. Ô “giới hạn” bên dưới lấy từ hồ sơ máy để tham khảo.</p>}
      <div className="grid grid-cols-2 gap-3">
        {rows.map(([I, l, lim]) => (
          <div key={l} className="rounded-xl border border-white/10 bg-ink-900 p-3">
            <p className="flex items-center gap-1.5 text-xs text-zinc-500"><I size={13} />{l}</p>
            <p className="mt-1 font-display text-2xl font-bold text-zinc-600">—</p>
            <p className="text-[11px] text-zinc-500">{live ? '' : 'Chưa kết nối'}{lim && <span className="block text-zinc-400">{lim}</span>}</p>
          </div>))}
      </div>
      <p className="text-xs text-zinc-500">Vùng in {[p.buildX, p.buildY, p.buildZ].every(Boolean) ? `${p.buildX}×${p.buildY}×${p.buildZ} mm` : '—'} · đầu phun {p.nozzle || '—'} mm · firmware {p.firmware || '—'}{p.enclosed ? ' · buồng kín' : ''}</p>
    </div>
  )
}
