import { useState } from 'react'
import { MapPin, Minus, PackageCheck, Plus, Trash2 } from 'lucide-react'
import { formatVND as $ } from '../../../data/products.js'
import { useStore } from '../../../lib/store.js'
import { SUP_CAT, catOf, packRules, takeSupply } from '../../../lib/supplies.js'
import { Field, Modal, btn, btn2, inp } from '../../../components/ui.jsx'

const isLow = (s) => s.min > 0 && s.qty <= s.min

/** TỦ VẬT TƯ: 2 tab Đóng gói đơn / Tiêu hao xưởng, lọc theo nhóm, tìm; mỗi món có nút "Lấy 1" trừ nhanh. Actions = nút Nhập thêm / Sửa / Xoá / In tem của trang Kho */
export default function SupplyPanel({ sup, Actions, onAdd }) {
  const [tab, setTab] = useState('pack'), [grp, setGrp] = useState('all'), [q, setQ] = useState(''), [rules, setRules] = useState(false), [msg, setMsg] = useState('')
  const inTab = sup.filter((s) => catOf(s) === tab), groups = [...new Set(inTab.map((s) => s.group || '').filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
  const shown = inTab.filter((s) => (grp === 'all' || (s.group || '') === grp) && (!q.trim() || `${s.name} ${s.group || ''} ${s.loc || ''}`.toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => (a.group || 'zz').localeCompare(b.group || 'zz', 'vi') || a.name.localeCompare(b.name, 'vi'))
  const take1 = (s) => { const r = takeSupply(s.id, -1, 'Lấy dùng nhanh', tab === 'pack' ? 'Đóng gói đơn' : 'Dùng cho xưởng'); if (r) { setMsg(`Đã lấy 1 ${s.unit || 'cái'} "${s.name}" · còn ${r.qty}`); setTimeout(() => setMsg(''), 3000) } }
  return (
    <section aria-label="Vật tư" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h2 className="mr-2 font-display text-lg font-bold text-white">Tủ vật tư</h2>
        <div className="flex overflow-hidden rounded-lg border border-white/10 text-sm" role="group" aria-label="Loại vật tư">{Object.entries(SUP_CAT).map(([k, l]) => <button key={k} type="button" onClick={() => { setTab(k); setGrp('all') }} className={`px-3 py-1.5 ${tab === k ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-300 hover:bg-white/10'}`}>{l} ({sup.filter((s) => catOf(s) === k).length})</button>)}</div>
        {tab === 'pack' && <button type="button" onClick={() => setRules(true)} className={`${btn2} flex items-center gap-1 py-1.5`}><PackageCheck size={15} />Quy tắc đóng gói</button>}
        <div className="ml-auto w-52"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên / nhóm / vị trí…" aria-label="Tìm vật tư" className={inp} /></div>
        <button type="button" onClick={() => onAdd(tab)} className={`${btn2} flex items-center gap-1 py-1.5`}><Plus size={15} />Thêm</button>
      </div>
      <p className="px-1 text-xs text-zinc-500">{tab === 'pack' ? 'Hộp, túi zip, băng keo, tem, thiệp… Tự trừ khi đơn chuyển sang "Đang giao" theo Quy tắc đóng gói (hủy đơn / quay lại thì hoàn lại).' : 'Keo dán bàn, cồn, giấy nhám, đầu phun, ốc, nam châm… Bấm "Lấy 1" khi lấy dùng, hoặc quét tem QR trên hộp. Đầu phun / linh kiện thay khi bảo dưỡng máy thì chọn ngay trong phần ghi bảo dưỡng.'}</p>
      {groups.length > 0 && <div className="flex flex-wrap gap-2 px-1">{[['all', 'Tất cả'], ...groups.map((g) => [g, g])].map(([k, l]) => <button key={k} type="button" onClick={() => setGrp(k)} className={`rounded-full px-3 py-1 text-xs ${grp === k ? 'bg-neon/90 font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`}>{l}</button>)}</div>}
      {msg && <p className="rounded-lg bg-emerald-500/15 px-3 py-2 text-sm text-emerald-300">{msg}</p>}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {shown.map((s) => { const pct = Math.min(1, s.qty / (s.min > 0 ? s.min * 3 : Math.max(s.qty, 1))); return (
          <div key={s.id} className={`rounded-xl border bg-ink-800 p-4 ${isLow(s) ? 'border-amber-500/40' : 'border-white/10'}`}>
            {s.group && <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-neon">{s.group}</p>}
            <p className="truncate font-semibold text-white" title={s.name}>{s.name} {s.qty <= 0 ? <b className="rounded bg-red-500/20 px-1.5 text-[10px] text-red-300">HẾT</b> : isLow(s) && <b className="rounded bg-amber-500/20 px-1.5 text-[10px] text-amber-300">SẮP HẾT</b>}</p>
            <div className="mt-1 flex items-end justify-between gap-2">
              <p className="font-display text-2xl font-bold text-white">{s.qty} <span className="text-sm font-normal text-zinc-500">{s.unit}</span></p>
              <button type="button" disabled={s.qty <= 0} onClick={() => take1(s)} title="Lấy ra 1 để dùng" className="flex items-center gap-1 rounded-lg bg-accent/15 px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent/25 disabled:opacity-40"><Minus size={13} />Lấy 1</button>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${s.qty <= 0 ? 'bg-red-500' : isLow(s) ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${Math.round(pct * 100)}%` }} /></div>
            <p className="mt-1 text-xs text-zinc-500">{$(s.price)}/{s.unit}{s.min > 0 && ` · cảnh báo ≤ ${s.min}`}</p>
            {s.loc && <p className="mt-0.5 flex items-center gap-1 text-xs text-sky-300"><MapPin size={12} />{s.loc}</p>}
            <Actions s={s} />
          </div>) })}
        {shown.length === 0 && <p className="col-span-full rounded-xl border border-dashed border-white/15 p-6 text-center text-sm text-zinc-500">{inTab.length ? 'Không có món nào khớp bộ lọc.' : `Chưa có ${SUP_CAT[tab].toLowerCase()} nào. Bấm "Thêm".`}</p>}
      </div>
      {rules && <PackRules sup={sup.filter((s) => catOf(s) === 'pack')} onClose={() => setRules(false)} />}
    </section>
  )
}

/** Danh sách món: [{ id, qty }] chọn từ đồ đóng gói */
function ItemList({ list, sup, onChange }) {
  const set = (i, k, v) => onChange(list.map((x, n) => (n === i ? { ...x, [k]: v } : x)))
  return (
    <div className="space-y-2">
      {list.map((x, i) => (
        <div key={i} className="flex items-center gap-2">
          <select value={x.id} onChange={(e) => set(i, 'id', e.target.value)} className={inp} aria-label="Món đóng gói"><option value="">— chọn món —</option>{sup.map((s) => <option key={s.id} value={s.id}>{s.name} (còn {s.qty} {s.unit})</option>)}</select>
          <input type="number" min="0" step="1" value={x.qty} onChange={(e) => set(i, 'qty', Number(e.target.value) || 0)} className={`${inp} w-20`} aria-label="Số lượng" />
          <button type="button" onClick={() => onChange(list.filter((_, n) => n !== i))} aria-label="Bỏ dòng" className="rounded-lg p-2 text-zinc-500 hover:bg-white/10 hover:text-red-400"><Trash2 size={15} /></button>
        </div>))}
      <button type="button" disabled={!sup.length} onClick={() => onChange([...list, { id: '', qty: 1 }])} className="flex items-center gap-1 text-sm text-accent disabled:opacity-40"><Plus size={14} />Thêm món</button>
    </div>
  )
}

/** QUY TẮC ĐÓNG GÓI: mỗi đơn dùng gì + mỗi sản phẩm dùng thêm gì. Lưu ở wset.pack */
function PackRules({ sup, onClose }) {
  const [wset, setWset] = useStore('wset'), [products] = useStore('products')
  const [r, setR] = useState(() => { const x = packRules(wset); return { order: x.order.map((y) => ({ ...y })), prod: Object.fromEntries(Object.entries(x.prod).map(([k, v]) => [k, v.map((y) => ({ ...y }))])) } })
  const [pick, setPick] = useState('')
  const clean = (l) => l.filter((x) => x.id && x.qty > 0)
  const save = () => { const prod = Object.fromEntries(Object.entries(r.prod).map(([k, v]) => [k, clean(v)]).filter(([, v]) => v.length)); setWset({ ...wset, pack: { order: clean(r.order), prod } }); onClose() }
  const listed = Object.keys(r.prod), pName = (id) => products.find((p) => p.id === id)?.name || '(sản phẩm đã xoá)'
  return (
    <Modal title="Quy tắc đóng gói" onClose={onClose} wide>
      {!sup.length ? <p className="text-sm text-amber-200">Chưa có đồ đóng gói nào trong kho. Thêm hộp, túi zip, băng keo… ở tab "Đóng gói đơn" trước.</p> : <div className="space-y-5 text-sm">
        <div><p className="mb-2 font-semibold text-white">Mỗi đơn dùng</p><p className="mb-2 text-xs text-zinc-500">VD: 1 hộp carton, 0 hoặc 1 cuộn băng keo (để 0 nếu không muốn trừ), 1 thiệp cảm ơn.</p><ItemList list={r.order} sup={sup} onChange={(order) => setR({ ...r, order })} /></div>
        <div><p className="mb-2 font-semibold text-white">Mỗi 1 sản phẩm dùng thêm</p><p className="mb-2 text-xs text-zinc-500">VD: móc khoá → 1 túi zip. Đơn mua 3 móc khoá sẽ trừ 3 túi zip.</p>
          <div className="space-y-3">{listed.map((pid) => (
            <div key={pid} className="rounded-xl border border-white/10 p-3"><div className="mb-2 flex items-center justify-between"><b className="text-white">{pName(pid)}</b><button type="button" onClick={() => { const prod = { ...r.prod }; delete prod[pid]; setR({ ...r, prod }) }} className="text-xs text-zinc-500 hover:text-red-400">Bỏ sản phẩm</button></div>
              <ItemList list={r.prod[pid]} sup={sup} onChange={(l) => setR({ ...r, prod: { ...r.prod, [pid]: l } })} /></div>))}</div>
          <div className="mt-3 flex gap-2"><select value={pick} onChange={(e) => setPick(e.target.value)} className={inp} aria-label="Chọn sản phẩm"><option value="">— chọn sản phẩm để thêm quy tắc —</option>{products.filter((p) => !listed.includes(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <button type="button" disabled={!pick} onClick={() => { setR({ ...r, prod: { ...r.prod, [pick]: [{ id: '', qty: 1 }] } }); setPick('') }} className={`${btn2} whitespace-nowrap disabled:opacity-40`}>Thêm</button></div></div>
        <p className="text-xs text-zinc-500">Trừ kho khi đơn (web hoặc đơn ngoài web) chuyển sang <b>Đang giao</b> hoặc <b>Hoàn thành</b>, mỗi đơn 1 lần. Hủy đơn / chuyển ngược lại / xoá đơn thì hoàn lại. Sản phẩm in theo yêu cầu chỉ tính phần "mỗi đơn".</p>
      </div>}
      <div className="mt-4 flex gap-2"><button type="button" onClick={save} className={btn}>Lưu quy tắc</button><button type="button" onClick={onClose} className={btn2}>Đóng</button></div>
    </Modal>
  )
}

