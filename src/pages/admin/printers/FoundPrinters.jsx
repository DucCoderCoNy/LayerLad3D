import { useState } from 'react'
import { Plus, Radar, X } from 'lucide-react'
import { KIND, guessPrinter } from '../../../lib/printerAdapters.js'

const LABEL = { bambu: 'Bambu Lab', anycubic: 'Anycubic', moonraker: 'Klipper', creality: 'Creality' }

/** Danh sách "Máy in tìm thấy trong mạng" do cầu nối tự dò (bản ghi ptel '_scan'). Bấm Thêm / Gán → mở hồ sơ máy đã điền sẵn IP, khỏi gõ tay.
 *  onOpen(printerId | null, preset) */
export default function FoundPrinters({ scan, printers, ptel, onOpen }) {
  const [hide, setHide] = useState(() => JSON.parse(localStorage.getItem('ll3d:ui:hideFound') || '[]'))
  const list = scan.fresh.filter((d) => !hide.includes(d.ip))
  if (!list.length) return null
  const dismiss = (ip) => { const n = [...hide, ip]; setHide(n); localStorage.setItem('ll3d:ui:hideFound', JSON.stringify(n)) }
  const presetOf = (d) => ({ ip: d.ip, ...(d.brand && { brand: d.brand }), ...(d.model && { model: d.model }), ...(d.sn && { serial: d.sn }) })
  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
      <p className="mb-1 flex items-center gap-1.5 text-sm font-semibold text-emerald-300"><Radar size={16} />Máy in tìm thấy trong mạng xưởng ({list.length})</p>
      <p className="mb-3 text-xs text-zinc-500">Cầu nối tự dò mạng {scan.nets.join(', ')} lúc {new Date(scan.at).toLocaleTimeString('vi-VN')} (3 phút / lần). Bấm <b>Thêm máy mới</b>, hoặc <b>Gán</b> cho máy đã có trên web – IP được điền sẵn.</p>
      <div className="grid gap-2 lg:grid-cols-2">{list.map((d) => {
        const g = guessPrinter(d, printers, ptel)
        return (
          <div key={d.ip} className="flex flex-wrap items-center gap-2 rounded-xl border border-white/10 bg-ink-900 p-3 text-sm">
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-white">{[d.brand || LABEL[d.kind], d.model].filter(Boolean).join(' ')}{d.name && d.name !== d.model && <span className="font-normal text-zinc-500"> · {d.name}</span>}</p>
              <p className="text-xs text-zinc-400">IP <b className="text-zinc-200">{d.ip}</b> · {KIND[d.kind] || d.kind}{d.needCode && ' · cần nhập Access Code'}{d.kind === 'anycubic' && d.lan === false && <span className="text-amber-300"> · chưa bật LAN Mode</span>}</p>
            </div>
            <select defaultValue="" onChange={(e) => { if (e.target.value) onOpen(e.target.value, { ip: d.ip }); e.target.value = '' }} className="rounded-lg border border-white/15 bg-ink-800 px-2 py-1.5 text-xs text-zinc-300" aria-label="Gán cho máy đã có">
              <option value="">{g ? `Gán cho “${g.name}”…` : 'Gán cho máy đã có…'}</option>
              {g && <option value={g.id}>✓ {g.name} (gợi ý)</option>}
              {printers.filter((p) => p.id !== g?.id).map((p) => <option key={p.id} value={p.id}>{p.name}{p.ip ? ` (đang ghi IP ${p.ip})` : ''}</option>)}
            </select>
            <button type="button" onClick={() => onOpen(null, { ...presetOf(d), name: [d.brand, d.model].filter(Boolean).join(' ') || d.name || `Máy ${d.ip}` })} className="flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1.5 text-xs font-semibold text-onaccent"><Plus size={14} />Thêm máy mới</button>
            <button type="button" onClick={() => dismiss(d.ip)} title="Ẩn thiết bị này" aria-label="Ẩn" className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/10 hover:text-white"><X size={14} /></button>
          </div>)
      })}</div>
    </div>
  )
}
