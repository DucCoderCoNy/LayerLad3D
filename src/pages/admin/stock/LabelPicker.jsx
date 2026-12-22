import { useState } from 'react'
import { printLabels } from '../../../lib/labels.js'
import { SUP_CAT, catOf } from '../../../lib/supplies.js'
import { Modal, btn, btn2 } from '../../../components/ui.jsx'

const GROUPS = [['filament', 'Cuộn nhựa'], ['pack', SUP_CAT.pack], ['use', SUP_CAT.use], ['tool', 'Dụng cụ & thiết bị']]
const gOf = (s) => (s.kind === 'supply' ? catOf(s) : s.kind)

/** Chọn nhiều món để in tem QR 1 lần (mặc định: các món chưa in tem) */
export default function LabelPicker({ stock, onClose }) {
  const items = stock.filter((s) => s.kind !== 'filament' || s.qty > 0)
  const [sel, setSel] = useState(() => items.filter((s) => !s.labeled).map((s) => s.id))
  const toggle = (id) => setSel((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const go = () => { printLabels(items.filter((s) => sel.includes(s.id))); onClose(true, sel) }
  return (
    <Modal title="In tem QR cho kho" onClose={() => onClose(false)} wide>
      <p className="mb-3 text-sm text-zinc-400">Dán tem lên cuộn nhựa, hộp / ngăn vật tư, dụng cụ. Quét bằng camera điện thoại (đã đăng nhập tài khoản quản trị) để mở ngay món đó: cân lại cuộn, lắp vào máy, lấy dùng, đổi tình trạng. Mặc định đã chọn các món <b>chưa in tem</b>.</p>
      <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
        {GROUPS.map(([g, l]) => { const list = items.filter((s) => gOf(s) === g); if (!list.length) return null; const all = list.every((s) => sel.includes(s.id)); return (
          <div key={g}>
            <label className="mb-1 flex items-center gap-2 text-sm font-semibold text-white"><input type="checkbox" checked={all} onChange={() => setSel((c) => (all ? c.filter((x) => !list.some((s) => s.id === x)) : [...new Set([...c, ...list.map((s) => s.id)])]))} className="accent-orange-500" />{l} ({list.length})</label>
            <div className="grid gap-1 pl-6 sm:grid-cols-2">{list.map((s) => <label key={s.id} className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={sel.includes(s.id)} onChange={() => toggle(s.id)} className="accent-orange-500" /><span className="truncate">{[s.brand, s.name].filter(Boolean).join(' ')}{s.kind === 'filament' && <span className="text-zinc-500"> · {s.color} · {Math.round(s.qty)}g</span>}</span>{s.labeled && <span className="text-[10px] text-zinc-500">(đã in)</span>}</label>)}</div>
          </div>) })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2"><button type="button" disabled={!sel.length} onClick={go} className={`${btn} disabled:opacity-40`}>In {sel.length} tem</button><button type="button" onClick={() => onClose(false)} className={btn2}>Đóng</button><span className="text-xs text-zinc-500">Khổ tem chọn trong cửa sổ in (50×30, 40×30, 76×130, A7).</span></div>
    </Modal>
  )
}
