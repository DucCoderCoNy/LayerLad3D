import { useState } from 'react'
import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { slugify } from '../../lib/seo.js'
import { GROUP_STATES, groupOf, groupsOf, sortCats } from '../../lib/catalog.js'
import { DataTable, Field, Modal, btn, btn2, inp, td } from '../../components/ui.jsx'

/** Nhóm lớn (lưu settings.catGroups): tên, biểu tượng, mô tả, cách hiện khi chưa có hàng. Lưu bằng nút riêng. */
function GroupsBox({ cats, products }) {
  const [st, setSt] = useStore('settings'), saved = groupsOf(st)
  const [gs, setGs] = useState(saved), [msg, setMsg] = useState('')
  const dirty = JSON.stringify(gs) !== JSON.stringify(saved)
  const set = (i, k, v) => setGs((x) => x.map((g, j) => (j === i ? { ...g, [k]: v } : g)))
  const nCats = (id) => cats.filter((c) => groupOf(c, gs) === id).length
  const nProd = (id) => products.filter((p) => p.active && groupOf(cats.find((c) => c.id === p.category), gs) === id).length
  const save = () => {
    const clean = gs.map((g) => ({ ...g, label: g.label.trim(), icon: g.icon.trim(), desc: (g.desc || '').trim() }))
    if (clean.some((g) => !g.label)) return setMsg('Nhóm nào cũng cần có tên')
    setSt({ ...st, catGroups: clean }); setGs(clean); setMsg('Đã lưu nhóm ✓')
  }
  const del = (i) => (nCats(gs[i].id) ? alert(`Nhóm "${gs[i].label}" còn ${nCats(gs[i].id)} danh mục. Hãy chuyển các danh mục sang nhóm khác trước.`) : setGs((x) => x.filter((_, j) => j !== i)))
  const move = (i, d) => setGs((x) => { const y = [...x]; [y[i], y[i + d]] = [y[i + d], y[i]]; return y })
  return (
    <section className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h2 className="font-semibold text-accent">Nhóm lớn ở Cửa hàng</h2><p className="text-xs text-zinc-500">Khách thấy các nhóm này thành thẻ to ở đầu trang Cửa hàng (chỉ hiện khi có từ 2 nhóm trở lên). Nhóm đầu tiên là nhóm mặc định của danh mục cũ.</p></div>
        <div className="flex items-center gap-2">{msg && <span className="text-sm text-emerald-400">{msg}</span>}
          <button type="button" onClick={() => { setGs((x) => [...x, { id: 'g-' + Date.now().toString(36), label: 'Nhóm mới', icon: '📦', desc: '', state: 'hide' }]); setMsg('') }} className={`${btn2} flex items-center gap-1`}><Plus size={15} />Thêm nhóm</button>
          <button type="button" disabled={!dirty} onClick={save} className={`${btn} disabled:opacity-40`}>Lưu nhóm</button></div>
      </div>
      <div className="space-y-2">{gs.map((g, i) => (
        <div key={g.id} className="grid items-center gap-2 rounded-xl bg-ink-900 p-3 md:grid-cols-[auto_4rem_minmax(9rem,1fr)_minmax(12rem,2fr)_14rem_auto]">
          <div className="flex gap-0.5"><button type="button" disabled={!i} onClick={() => move(i, -1)} aria-label="Lên" className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"><ArrowUp size={15} /></button><button type="button" disabled={i === gs.length - 1} onClick={() => move(i, 1)} aria-label="Xuống" className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"><ArrowDown size={15} /></button></div>
          <input value={g.icon} maxLength={4} onChange={(e) => set(i, 'icon', e.target.value)} aria-label="Biểu tượng" className={`${inp} text-center text-lg`} />
          <input value={g.label} maxLength={40} onChange={(e) => set(i, 'label', e.target.value)} aria-label="Tên nhóm" className={inp} />
          <input value={g.desc || ''} maxLength={140} onChange={(e) => set(i, 'desc', e.target.value)} placeholder="Mô tả ngắn (hiện dưới tiêu đề)" aria-label="Mô tả" className={inp} />
          <select value={g.state || 'hide'} onChange={(e) => set(i, 'state', e.target.value)} aria-label="Khi chưa có hàng" className={inp} title="Khi nhóm chưa có sản phẩm nào">{GROUP_STATES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <div className="flex items-center gap-2 text-xs text-zinc-500"><span className="whitespace-nowrap">{nCats(g.id)} danh mục · {nProd(g.id)} SP</span>{gs.length > 1 && <button type="button" onClick={() => del(i)} aria-label="Xóa nhóm" className="p-1 hover:text-red-400"><Trash2 size={15} /></button>}</div>
        </div>))}</div>
    </section>
  )
}

/** Danh mục sản phẩm: thêm / sửa (tên, nhóm, biểu tượng, mô tả) / sắp thứ tự / xóa (không xóa được danh mục còn sản phẩm) */
export default function AdminCategories() {
  const [rawCats, setCats] = useStore('categories'), [products] = useStore('products'), [st] = useStore('settings')
  const [edit, setEdit] = useState(null), [err, setErr] = useState('')
  const groups = groupsOf(st), cats = sortCats(rawCats)
  const count = (id) => products.filter((p) => p.category === id).length
  const save = (e) => {
    e.preventDefault()
    const label = edit.label.trim(), id = edit.isNew ? slugify(edit.id || label) : edit.id
    if (!label || !id) return setErr('Nhập tên danh mục')
    if (id === 'all') return setErr('Mã "all" đã được hệ thống dùng')
    if (edit.isNew && rawCats.some((c) => c.id === id)) return setErr('Danh mục này đã tồn tại')
    const data = { label, group: edit.group || groups[0].id, icon: (edit.icon || '').trim(), desc: (edit.desc || '').trim() }
    setCats((c) => (edit.isNew ? [...c, { id, ...data, sort: c.length }] : c.map((x) => (x.id === id ? { ...x, ...data } : x)))); setEdit(null); setErr('')
  }
  const del = (c) => (count(c.id) ? alert(`Còn ${count(c.id)} sản phẩm thuộc danh mục này. Hãy chuyển chúng sang danh mục khác trước.`) : confirm(`Xóa danh mục "${c.label}"?`) && setCats((x) => x.filter((y) => y.id !== c.id)))
  // Đổi chỗ trong cùng nhóm: đánh lại số thứ tự cho mọi danh mục theo thứ tự đang hiện
  const move = (c, d) => {
    const same = cats.filter((x) => groupOf(x, groups) === groupOf(c, groups)), i = same.indexOf(c), o = same[i + d]
    if (!o) return
    const order = cats.map((x) => x.id), a = order.indexOf(c.id), b = order.indexOf(o.id);
    [order[a], order[b]] = [order[b], order[a]]
    setCats((x) => x.map((y) => ({ ...y, sort: order.indexOf(y.id) })))
  }
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between"><h1 className="font-display text-3xl font-bold text-white">Danh mục sản phẩm</h1>
        <button onClick={() => { setEdit({ isNew: true, id: '', label: '', group: groups[0].id, icon: '', desc: '' }); setErr('') }} className={`${btn} flex items-center gap-1`}><Plus size={16} />Thêm danh mục</button></div>
      <GroupsBox cats={rawCats} products={products} />
      <p className="text-sm text-zinc-500">Mẹo: ở mỗi sản phẩm, điền phần <b className="text-zinc-300">Thông số</b> cùng tên (vd “Chất liệu: PETG”, “Đường kính: 1.75mm”, “Trọng lượng: 1kg”) → Cửa hàng tự có bộ lọc theo các thông số đó, và thẻ sản phẩm nhựa / phụ kiện / linh kiện hiện dòng thông số ngắn.</p>
      {groups.map((g) => {
        const list = cats.filter((c) => groupOf(c, groups) === g.id)
        return (
          <section key={g.id}>
            <h2 className="mb-2 font-semibold text-white">{g.icon} {g.label} <span className="text-sm font-normal text-zinc-500">({list.length})</span></h2>
            <DataTable heads={['', 'Tên', 'Mô tả', 'Mã', 'Số sản phẩm', '']} empty="Chưa có danh mục trong nhóm này">
              {list.map((c, i) => (
                <tr key={c.id}>
                  <td className={`${td} w-16`}><button disabled={!i} onClick={() => move(c, -1)} aria-label="Lên" className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"><ArrowUp size={15} /></button><button disabled={i === list.length - 1} onClick={() => move(c, 1)} aria-label="Xuống" className="p-1 text-zinc-500 hover:text-white disabled:opacity-30"><ArrowDown size={15} /></button></td>
                  <td className={`${td} font-medium text-white`}>{c.icon && `${c.icon} `}{c.label}</td><td className={`${td} max-w-xs truncate text-zinc-500`}>{c.desc}</td><td className={`${td} text-zinc-500`}>{c.id}</td><td className={td}>{count(c.id)}</td>
                  <td className={`${td} text-right`}><button onClick={() => { setEdit({ ...c, group: groupOf(c, groups) }); setErr('') }} className="p-2 text-zinc-400 hover:text-white"><Pencil size={16} /></button>
                    <button onClick={() => del(c)} className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button></td></tr>))}
            </DataTable>
          </section>)
      })}
      {edit && (
        <Modal title={edit.isNew ? 'Thêm danh mục' : 'Sửa danh mục'} onClose={() => setEdit(null)}>
          <form onSubmit={save} className="space-y-4">
            <div className="grid grid-cols-[5rem_1fr] gap-3">
              <Field label="Biểu tượng"><input value={edit.icon || ''} maxLength={4} onChange={(e) => setEdit({ ...edit, icon: e.target.value })} placeholder="🧵" className={`${inp} text-center`} /></Field>
              <Field label="Tên hiển thị"><input autoFocus required value={edit.label} onChange={(e) => setEdit({ ...edit, label: e.target.value })} className={inp} /></Field>
            </div>
            <Field label="Thuộc nhóm"><select value={edit.group} onChange={(e) => setEdit({ ...edit, group: e.target.value })} className={inp}>{groups.map((g) => <option key={g.id} value={g.id}>{g.icon} {g.label}</option>)}</select></Field>
            <Field label="Mô tả ngắn (hiện dưới tiêu đề ở Cửa hàng, tùy chọn)"><input value={edit.desc || ''} maxLength={140} onChange={(e) => setEdit({ ...edit, desc: e.target.value })} className={inp} /></Field>
            {edit.isNew && <Field label="Mã (không dấu, để trống sẽ tự tạo từ tên)"><input value={edit.id} onChange={(e) => setEdit({ ...edit, id: e.target.value })} className={inp} /></Field>}
            {err && <p className="text-sm text-red-400">{err}</p>}
            <div className="flex gap-2"><button className={btn}>Lưu</button><button type="button" onClick={() => setEdit(null)} className={btn2}>Hủy</button></div>
          </form>
        </Modal>)}
    </div>
  )
}
