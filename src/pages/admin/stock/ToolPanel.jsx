import { useState } from 'react'
import { MapPin, Plus, ShieldCheck, ShieldOff } from 'lucide-react'
import { formatVND as $ } from '../../../data/products.js'
import { useStore } from '../../../lib/store.js'
import { TOOL_COND, toolValue, warrantyDays } from '../../../lib/supplies.js'
import { btn2, inp } from '../../../components/ui.jsx'

const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')

/** DỤNG CỤ & THIẾT BỊ: không trừ số lượng; theo dõi ngày mua, giá, bảo hành, tình trạng, vị trí. Bấm nhãn tình trạng để đổi nhanh */
export default function ToolPanel({ tools, Actions, onAdd }) {
  const [, setWs] = useStore('ws'), [q, setQ] = useState(''), [cond, setCond] = useState('all')
  const shown = tools.filter((t) => (cond === 'all' || (t.cond || 'ok') === cond) && (!q.trim() || `${t.name} ${t.group || ''} ${t.loc || ''} ${t.note || ''}`.toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => (a.group || 'zz').localeCompare(b.group || 'zz', 'vi') || a.name.localeCompare(b.name, 'vi'))
  const value = tools.reduce((t, x) => t + toolValue(x), 0), bad = tools.filter((t) => ['fix', 'broken'].includes(t.cond)).length
  const soon = tools.filter((t) => { const d = warrantyDays(t); return d != null && d >= 0 && d <= 30 }).length
  const next = (t) => { const ks = Object.keys(TOOL_COND), k = ks[(ks.indexOf(t.cond || 'ok') + 1) % ks.length]; setWs((c) => c.map((x) => (x.id === t.id ? { ...x, cond: k, condAt: Date.now() } : x))) }
  return (
    <section aria-label="Dụng cụ và thiết bị" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h2 className="mr-2 font-display text-lg font-bold text-white">Dụng cụ & thiết bị</h2>
        <span className="text-xs text-zinc-500">{tools.length} món · giá trị {$(value)}{bad > 0 && <span className="text-amber-300"> · {bad} cần sửa / hỏng</span>}{soon > 0 && <span className="text-amber-300"> · {soon} sắp hết bảo hành</span>}</span>
        <div className="ml-auto w-40"><select value={cond} onChange={(e) => setCond(e.target.value)} aria-label="Lọc tình trạng" className={inp}><option value="all">Mọi tình trạng</option>{Object.entries(TOOL_COND).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="w-44"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên / vị trí…" aria-label="Tìm dụng cụ" className={inp} /></div>
        <button type="button" onClick={onAdd} className={`${btn2} flex items-center gap-1 py-1.5`}><Plus size={15} />Thêm dụng cụ</button>
      </div>
      <p className="px-1 text-xs text-zinc-500">Kìm, dao, máy sấy nhựa, cân, máy in nhiệt, máy hàn… Không trừ kho khi dùng. Ghi chi phí mua vào Thu chi loại "Thiết bị / linh kiện" (Tài chính tính là mua máy móc, không trừ vào lãi). Bấm nhãn tình trạng để đổi nhanh.</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((t) => { const [l, cls] = TOOL_COND[t.cond || 'ok'], d = warrantyDays(t); return (
          <div key={t.id} className={`rounded-xl border bg-ink-800 p-4 ${t.cond === 'broken' ? 'border-red-500/40' : t.cond === 'fix' ? 'border-amber-500/40' : 'border-white/10'}`}>
            {t.group && <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-neon">{t.group}</p>}
            <div className="flex items-start justify-between gap-2"><p className="min-w-0 font-semibold text-white" title={t.name}>{t.name}{(t.qty || 1) > 1 && <span className="font-normal text-zinc-400"> ×{t.qty}</span>}</p>
              <button type="button" onClick={() => next(t)} title="Bấm để đổi tình trạng" className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{l}</button></div>
            <p className="mt-1 text-xs text-zinc-400">{t.buyDate ? `Mua ${dmy(t.buyDate)}` : 'Chưa ghi ngày mua'}{t.price > 0 && ` · ${$(t.price)}`}</p>
            <p className={`mt-0.5 flex items-center gap-1 text-xs ${d == null ? 'text-zinc-500' : d < 0 ? 'text-zinc-500' : d <= 30 ? 'text-amber-300' : 'text-emerald-300'}`}>{d != null && d >= 0 ? <ShieldCheck size={12} /> : <ShieldOff size={12} />}{d == null ? 'Không ghi bảo hành' : d >= 0 ? `Bảo hành còn ${d} ngày (${dmy(t.warranty)})` : `Hết bảo hành ${dmy(t.warranty)}`}</p>
            {t.loc && <p className="mt-0.5 flex items-center gap-1 text-xs text-sky-300"><MapPin size={12} />{t.loc}</p>}
            {t.note && <p className="mt-1 line-clamp-2 text-xs text-zinc-500">{t.note}</p>}
            <Actions s={t} />
          </div>) })}
        {shown.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-zinc-500">{tools.length ? 'Không có món nào khớp bộ lọc.' : 'Chưa có dụng cụ nào. Bấm "Thêm dụng cụ".'}</p>}
      </div>
    </section>
  )
}
