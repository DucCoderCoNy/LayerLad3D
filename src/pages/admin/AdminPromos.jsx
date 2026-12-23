import { useMemo, useState } from 'react'
import { BadgePercent, Copy, Megaphone, Pencil, Plus, Trash2, Truck, Zap } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { uid, useStore } from '../../lib/store.js'
import { KINDS, STATE, condText, normCode, offText, promoState, promoStats, slotOf, todayVN } from '../../lib/promo.js'
import { DataTable, Field, Modal, btn, btn2, inp, td } from '../../components/ui.jsx'
import { Kpi } from './wui.jsx'

const BLANK = { code: '', name: '', desc: '', kind: 'percent', value: 10, maxOff: '', minOrder: '', start: '', end: '', limit: '', perUser: 1, cats: [], prods: [], public: true, ticker: true, auto: false, active: true }
const TEMPLATES = [
  ['Giảm 10% đơn từ 200k', { code: 'GIAM10', name: 'Giảm 10% cho đơn từ 200k', kind: 'percent', value: 10, maxOff: 50000, minOrder: 200000 }],
  ['Freeship đơn từ 150k', { code: 'FREESHIP', name: 'Miễn phí giao hàng', kind: 'ship', value: 0, minOrder: 150000 }],
  ['Giảm 30k khách mới', { code: 'CHAOBAN', name: 'Quà chào bạn mới', kind: 'amount', value: 30000, minOrder: 150000, perUser: 1 }],
  ['Giảm tự động theo dịp', { code: 'DIPLE', name: 'Ưu đãi dịp lễ', kind: 'percent', value: 5, auto: true, public: true }],
]
const n0 = (v) => (v === '' || v == null ? '' : Math.max(0, Math.round(+v || 0)))

/** Bán hàng → Khuyến mãi: tạo mã giảm %, giảm tiền, miễn phí ship; hạn dùng, giới hạn lượt, phạm vi sản phẩm; hiện trên dòng chữ chạy / trang chủ */
export default function AdminPromos() {
  const [promos, setPromos] = useStore('promos'), [orders] = useStore('orders'), [cats] = useStore('categories'), [products] = useStore('products')
  const [edit, setEdit] = useState(null), [filter, setFilter] = useState('all'), [q, setQ] = useState(''), [msg, setMsg] = useState('')
  const stats = useMemo(() => promoStats(orders), [orders]), d = todayVN()
  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 2500) }
  const save = (p) => { setPromos(promos.some((x) => x.id === p.id) ? promos.map((x) => (x.id === p.id ? p : x)) : [p, ...promos]); setEdit(null); flash(`Đã lưu mã ${p.code}`) }
  const toggle = (p) => setPromos(promos.map((x) => (x.id === p.id ? { ...x, active: x.active === false } : x)))
  const dup = (p) => setEdit({ ...p, id: null, code: p.code + '2', name: p.name ? p.name + ' (bản sao)' : '' })
  const del = (p) => { if (confirm(`Xóa mã ${p.code}? Đơn đã dùng mã vẫn giữ nguyên số tiền giảm.`)) setPromos(promos.filter((x) => x.id !== p.id)) }
  const counts = { all: promos.length, live: 0, soon: 0, ended: 0, off: 0 }
  promos.forEach((p) => counts[promoState(p, d)]++)
  const total = Object.values(stats).reduce((a, s) => ({ uses: a.uses + s.uses, off: a.off + s.off, revenue: a.revenue + s.revenue }), { uses: 0, off: 0, revenue: 0 })
  const shown = promos.filter((p) => (filter === 'all' || promoState(p, d) === filter) && (!q.trim() || `${p.code} ${p.name}`.toLowerCase().includes(q.trim().toLowerCase())))
  const F = [['all', 'Tất cả'], ['live', 'Đang chạy'], ['soon', 'Sắp diễn ra'], ['ended', 'Hết hạn'], ['off', 'Đã tắt']]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-white">Khuyến mãi</h1>
        <div className="flex gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã / tên" className={`${inp} w-44`} />
          <button className={`${btn} flex shrink-0 items-center gap-1.5 whitespace-nowrap`} onClick={() => setEdit({ ...BLANK })}><Plus size={16} />Tạo mã</button></div>
      </div>
      {msg && <p role="status" className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">{msg}</p>}
      <div className="grid gap-3 sm:grid-cols-4">
        <Kpi l="Đang chạy" v={counts.live} big />
        <Kpi l="Lượt dùng (đơn chưa hủy)" v={total.uses} />
        <Kpi l="Tổng tiền đã giảm" v={formatVND(total.off)} cls="text-emerald-300" />
        <Kpi l="Doanh thu đơn có mã" v={formatVND(total.revenue)} />
      </div>
      <p className="rounded-lg bg-ink-800 p-3 text-sm text-zinc-400">Mã <b className="text-zinc-200">công khai</b> hiện ở dòng chữ chạy đầu trang, khung “Ưu đãi đang có” ở trang chủ và ví mã lúc thanh toán; mã <b className="text-zinc-200">bí mật</b> chỉ ai biết mã mới dùng được (gửi riêng qua Zalo). Mã <b className="text-zinc-200">tự động</b> được trừ luôn khi đủ điều kiện, khách không cần nhập. Mỗi đơn dùng tối đa 1 mã giảm giá + 1 mã miễn phí ship; đơn bị hủy được trả lại lượt.</p>
      <div className="flex flex-wrap gap-2">{F.map(([k, l]) => <button key={k} onClick={() => setFilter(k)} className={`rounded-full px-3 py-1.5 text-xs ${filter === k ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`}>{l} ({counts[k]})</button>)}</div>
      <DataTable heads={['Mã', 'Ưu đãi', 'Thời gian', 'Lượt dùng', 'Đã giảm / doanh thu', 'Trạng thái', '']} empty="Chưa có mã khuyến mãi nào – bấm “Tạo mã” để bắt đầu.">
        {shown.map((p) => {
          const s = stats[p.code] || { uses: 0, off: 0, revenue: 0 }, stt = promoState(p, d), Icon = slotOf(p) === 'ship' ? Truck : BadgePercent
          return (
            <tr key={p.id}>
              <td className={td}><p className="flex items-center gap-1.5 font-bold tracking-wider text-white"><Icon size={15} className="text-accent" />{p.code}</p><p className="text-xs text-zinc-400">{p.name}</p>
                <p className="mt-1 flex flex-wrap gap-1 text-[11px]">{p.public ? <span className="rounded bg-sky-500/15 px-1.5 text-sky-300">Công khai</span> : <span className="rounded bg-zinc-500/20 px-1.5 text-zinc-400">Bí mật</span>}{p.auto && <span className="rounded bg-accent/15 px-1.5 text-accent">Tự động</span>}{p.public && p.ticker !== false && <span className="rounded bg-white/10 px-1.5 text-zinc-300">Chữ chạy</span>}</p></td>
              <td className={td}><p className="text-white">{offText(p)}</p><p className="text-xs text-zinc-400">{condText(p)}</p></td>
              <td className={`${td} whitespace-nowrap text-xs text-zinc-300`}>{p.start ? p.start.split('-').reverse().join('/') : 'Ngay'} → {p.end ? p.end.split('-').reverse().join('/') : 'Không hạn'}</td>
              <td className={`${td} whitespace-nowrap`}>{s.uses}{+p.limit > 0 && <span className="text-zinc-500"> / {p.limit}</span>}<p className="text-xs text-zinc-500">{+p.perUser > 0 || p.perUser == null ? `${p.perUser ?? 1} lượt / khách` : 'Không giới hạn / khách'}</p></td>
              <td className={`${td} whitespace-nowrap`}><p className="text-emerald-300">−{formatVND(s.off)}</p><p className="text-xs text-zinc-500">{formatVND(s.revenue)}</p></td>
              <td className={td}><button onClick={() => toggle(p)} title={p.active === false ? 'Bật lại' : 'Tạm tắt'} className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATE[stt][1]}`}>{STATE[stt][0]}</button></td>
              <td className={`${td} whitespace-nowrap`}>
                <button onClick={() => setEdit({ ...BLANK, ...p })} aria-label="Sửa" className="p-1.5 text-zinc-400 hover:text-accent"><Pencil size={16} /></button>
                <button onClick={() => dup(p)} aria-label="Nhân bản" className="p-1.5 text-zinc-400 hover:text-accent"><Copy size={16} /></button>
                <button onClick={() => del(p)} aria-label="Xóa" className="p-1.5 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button>
              </td>
            </tr>
          )
        })}
      </DataTable>
      {edit && <PromoForm init={edit} promos={promos} cats={cats} products={products} onClose={() => setEdit(null)} onSave={save} />}
    </div>
  )
}

function PromoForm({ init, promos, cats, products, onClose, onSave }) {
  const [f, setF] = useState(init), [err, setErr] = useState(''), [pq, setPq] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const tog = (k, v) => setF({ ...f, [k]: (f[k] || []).includes(v) ? f[k].filter((x) => x !== v) : [...(f[k] || []), v] })
  const isNew = !init.id
  const submit = (e) => {
    e.preventDefault()
    const code = normCode(f.code), v = n0(f.value) || 0
    if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return setErr('Mã gồm 3–20 ký tự: chữ không dấu, số, gạch ngang')
    if (promos.some((x) => x.id !== f.id && normCode(x.code) === code)) return setErr(`Mã ${code} đã có`)
    if (f.kind === 'percent' && (v <= 0 || v > 100)) return setErr('Phần trăm giảm phải từ 1 đến 100')
    if (f.kind === 'amount' && v <= 0) return setErr('Nhập số tiền giảm')
    if (f.start && f.end && f.end < f.start) return setErr('Ngày kết thúc phải sau ngày bắt đầu')
    onSave({ ...f, id: f.id || uid('km'), code, value: v, maxOff: f.kind === 'percent' ? n0(f.maxOff) : '', minOrder: n0(f.minOrder), limit: n0(f.limit), perUser: f.perUser === '' ? 0 : n0(f.perUser),
      name: f.name.trim().slice(0, 80), desc: f.desc.trim().slice(0, 200), ticker: !!f.public && f.ticker !== false, createdAt: f.createdAt || Date.now() })
  }
  const pList = products.filter((p) => !pq.trim() || p.name.toLowerCase().includes(pq.trim().toLowerCase())).slice(0, 30)
  const preview = { ...f, value: n0(f.value), maxOff: n0(f.maxOff), minOrder: n0(f.minOrder) }
  return (
    <Modal title={isNew ? 'Tạo mã khuyến mãi' : `Sửa mã ${init.code}`} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        {isNew && <div><p className="mb-2 text-xs text-zinc-500">Mẫu nhanh</p><div className="flex flex-wrap gap-2">{TEMPLATES.map(([l, t]) => <button type="button" key={l} onClick={() => setF({ ...BLANK, ...t })} className="flex items-center gap-1 rounded-full bg-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/20"><Zap size={12} />{l}</button>)}</div></div>}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Mã (khách nhập)"><input required value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/\s/g, '') })} className={`${inp} font-bold uppercase tracking-wider`} placeholder="GIAM10" /></Field>
          <Field label="Tên chương trình (hiện cho khách)"><input value={f.name} onChange={set('name')} className={inp} placeholder="Giảm 10% mừng khai trương" /></Field>
        </div>
        <Field label="Mô tả ngắn (không bắt buộc)"><input value={f.desc} onChange={set('desc')} className={inp} placeholder="Áp dụng cho mọi sản phẩm in sẵn" /></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Loại ưu đãi"><select value={f.kind} onChange={set('kind')} className={inp}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
          <Field label={f.kind === 'percent' ? 'Giảm (%)' : f.kind === 'ship' ? 'Giảm ship tối đa (₫, 0 = miễn phí hết)' : 'Số tiền giảm (₫)'}><input type="number" min="0" step={f.kind === 'percent' ? 1 : 1000} value={f.value} onChange={set('value')} className={inp} /></Field>
          {f.kind === 'percent' && <Field label="Giảm tối đa (₫, trống = không giới hạn)"><input type="number" min="0" step="1000" value={f.maxOff} onChange={set('maxOff')} className={inp} /></Field>}
          <Field label="Đơn tối thiểu (₫)"><input type="number" min="0" step="1000" value={f.minOrder} onChange={set('minOrder')} className={inp} placeholder="0" /></Field>
          <Field label="Bắt đầu"><input type="date" value={f.start} onChange={set('start')} className={inp} /></Field>
          <Field label="Kết thúc (hết ngày)"><input type="date" value={f.end} onChange={set('end')} className={inp} /></Field>
          <Field label="Tổng số lượt (trống = không giới hạn)"><input type="number" min="0" value={f.limit} onChange={set('limit')} className={inp} /></Field>
          <Field label="Lượt mỗi khách (theo SĐT, 0 = không giới hạn)"><input type="number" min="0" value={f.perUser} onChange={set('perUser')} className={inp} /></Field>
        </div>
        <details className="rounded-xl border border-white/10 p-3" open={!!(f.cats?.length || f.prods?.length)}>
          <summary className="cursor-pointer text-sm text-zinc-300">Phạm vi áp dụng: {f.cats?.length || f.prods?.length ? `${f.cats.length} danh mục, ${f.prods.length} sản phẩm` : 'mọi sản phẩm'}</summary>
          <p className="mt-2 text-xs text-zinc-500">Để trống = áp dụng cho cả giỏ. Chọn danh mục / sản phẩm thì chỉ tính tiền của những món đó (đơn tối thiểu cũng tính theo những món này).</p>
          <div className="mt-2 flex flex-wrap gap-2">{cats.map((c) => <button type="button" key={c.id} onClick={() => tog('cats', c.id)} className={`rounded-full px-3 py-1 text-xs ${f.cats?.includes(c.id) ? 'bg-accent text-onaccent' : 'bg-white/10 text-zinc-300'}`}>{c.name || c.label || c.id}</button>)}</div>
          <input value={pq} onChange={(e) => setPq(e.target.value)} placeholder="Tìm sản phẩm…" className={`${inp} mt-3`} />
          <div className="mt-2 flex max-h-40 flex-wrap gap-2 overflow-y-auto">{pList.map((p) => <button type="button" key={p.id} onClick={() => tog('prods', p.id)} className={`rounded-full px-3 py-1 text-xs ${f.prods?.includes(p.id) ? 'bg-accent text-onaccent' : 'bg-white/10 text-zinc-300'}`}>{p.name}</button>)}</div>
        </details>
        <div className="grid gap-2 text-sm text-zinc-300 sm:grid-cols-2">
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!f.public} onChange={set('public')} className="accent-orange-500" />Công khai (hiện trên web, ví mã)</label>
          <label className={`flex items-center gap-2 ${f.public ? '' : 'opacity-40'}`}><input type="checkbox" disabled={!f.public} checked={!!f.public && f.ticker !== false} onChange={set('ticker')} className="accent-orange-500" /><Megaphone size={14} />Hiện trên dòng chữ chạy</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={!!f.auto} onChange={set('auto')} className="accent-orange-500" />Tự động áp dụng (không cần nhập mã)</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={f.active !== false} onChange={(e) => setF({ ...f, active: e.target.checked })} className="accent-orange-500" />Đang bật</label>
        </div>
        <div className="rounded-xl border border-dashed border-accent/50 bg-accent/5 p-3 text-sm"><span className="text-xs text-zinc-500">Khách sẽ thấy:</span><p className="font-semibold text-white">{f.name || offText(preview)} · <span className="tracking-wider text-accent">{normCode(f.code) || 'MÃ'}</span></p><p className="text-accent">{offText(preview)}</p><p className="text-xs text-zinc-400">{condText(preview)}</p></div>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={btn2}>Hủy</button><button className={btn}>Lưu mã</button></div>
      </form>
    </Modal>
  )
}
