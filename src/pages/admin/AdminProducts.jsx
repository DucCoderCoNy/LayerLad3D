import { useState } from 'react'
import { ArrowLeft, ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { uid, useStore } from '../../lib/store.js'
import { uploadImage } from '../../lib/upload.js'
import { slugify } from '../../lib/seo.js'
import StorageErrorHelp from '../../components/StorageErrorHelp.jsx'
import ProductImport, { HEADERS } from './ProductImport.jsx'
import { logMoves, prodMove } from '../../lib/warehouse.js'
import { downloadCSV } from '../../lib/export.js'
import { DataTable, Field, Modal, Thumb, btn, btn2, inp, td } from '../../components/ui.jsx'

const EMPTY = { name: '', slug: '', category: '', price: 39000, stock: 20, hot: false, active: true, desc: '', details: '', specs: [], varLabel: '', variants: [], image: '', images: [], colorIds: [], grams: 0, material: 'PLA', hue: 'from-accent to-amber-400' }
const MAX_IMAGES = 8
const PAGE = 15
const SPEC_HINT = ['Chất liệu', 'Kích thước', 'Trọng lượng', 'Bảo hành']

export default function AdminProducts() {
  const [products, setProducts] = useStore('products'), [CATEGORIES] = useStore('categories'), [colors] = useStore('colors')
  const [imp, setImp] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [edit, setEdit] = useState(null), [q, setQ] = useState(''), [page, setPage] = useState(1)
  const set = (k, v) => setEdit((c) => ({ ...c, [k]: v }))
  const imgs = edit ? (edit.images?.length ? edit.images : edit.image ? [edit.image] : []) : []

  const open = (p) => { setErr(''); setEdit(p ? { ...EMPTY, ...p, images: p.images?.length ? p.images : p.image ? [p.image] : [], colorIds: p.colorIds || [], variants: p.variants || [], specs: p.specs || [] } : { ...EMPTY, category: CATEGORIES[0]?.id || '' }) }
  /** Chọn nhiều ảnh: mỗi ảnh được thu nhỏ rồi tải lên Supabase Storage (bucket public-images) */
  const pick = async (e) => {
    const files = [...(e.target.files || [])]; e.target.value = ''
    if (!files.length) return
    if (imgs.length + files.length > MAX_IMAGES) return setErr(`Tối đa ${MAX_IMAGES} ảnh cho mỗi sản phẩm`)
    setBusy(true); setErr('')
    try { const urls = []; for (const f of files) urls.push(await uploadImage(f, 'products')); set('images', [...imgs, ...urls]) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const move = (i, d) => { const a = [...imgs], j = i + d; if (j < 0 || j >= a.length) return;[a[i], a[j]] = [a[j], a[i]]; set('images', a) }
  // Phân loại hàng: mỗi loại có tên, giá, tồn kho, ảnh riêng (tùy chọn). Có phân loại → giá hiển thị = giá thấp nhất, tồn kho = tổng các loại
  const setVar = (i, k, v) => set('variants', edit.variants.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const addVar = () => set('variants', [...edit.variants, { id: uid('v'), name: '', price: edit.price, stock: edit.variants.length ? 0 : edit.stock, image: '' }])
  const setSpec = (i, k, v) => set('specs', edit.specs.map((x, j) => (j === i ? { ...x, [k]: v } : x)))
  const toggleColor = (id) => set('colorIds', edit.colorIds.includes(id) ? edit.colorIds.filter((x) => x !== id) : [...edit.colorIds, id])

  const save = (e) => {
    e.preventDefault()
    const base = slugify(edit.slug || edit.name) || 'san-pham'
    let slug = base, n = 2
    while (products.some((x) => x.id !== edit.id && x.slug === slug)) slug = `${base}-${n++}`   // slug không trùng
    const variants = edit.variants.filter((v) => v.name.trim()).map((v) => ({ ...v, name: v.name.trim(), price: Math.max(0, +v.price || 0), stock: Math.max(0, Math.floor(+v.stock || 0)), image: imgs.includes(v.image) ? v.image : '' }))
    const specs = edit.specs.filter((x) => x.k.trim() && x.v.trim()).map((x) => ({ k: x.k.trim(), v: x.v.trim() }))
    const p = { ...edit, slug, price: +edit.price, stock: +edit.stock, grams: +edit.grams || 0, images: imgs, image: imgs[0] || '', variants, specs,
      ...(variants.length && { price: Math.min(...variants.map((v) => v.price)), stock: variants.reduce((t, v) => t + v.stock, 0) }) }
    const old = p.id && products.find((x) => x.id === p.id)
    if (old && old.stock !== p.stock) logMoves([prodMove(p, p.stock - old.stock, 'Điều chỉnh', p.stock, { note: 'Sửa tồn kho trong trang Sản phẩm' })])
    const nid = uid('sp')
    if (!p.id && p.stock > 0) logMoves([prodMove({ ...p, id: nid }, p.stock, 'Nhập kho', p.stock, { note: 'Tồn kho khi tạo sản phẩm' })])
    setProducts((c) => (p.id ? c.map((x) => (x.id === p.id ? p : x)) : [{ ...p, id: nid }, ...c])); setEdit(null)
  }
  const del = (p) => confirm(`Xóa "${p.name}"?`) && setProducts((c) => c.filter((x) => x.id !== p.id))
  const filtered = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE)), cur = Math.min(page, pages)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold text-white">Sản phẩm</h1>
        <div className="flex gap-2"><input value={q} onChange={(e) => { setQ(e.target.value); setPage(1) }} placeholder="Tìm…" className={`${inp} w-48`} />
          <button onClick={() => setImp(true)} className={btn2}>Nhập CSV</button>
          <button onClick={() => downloadCSV('san-pham.csv', [HEADERS, ...products.map((p) => [p.name, CATEGORIES.find((c) => c.id === p.category)?.label || p.category, p.price, p.stock, p.desc, p.grams || 0, p.material || 'PLA', (p.images?.length ? p.images : p.image ? [p.image] : []).join('|'), (p.colorIds || []).map((id) => colors.find((c) => c.id === id)?.name).filter(Boolean).join('|'), p.slug || '', p.active ? 1 : 0])])} className={btn2}>Xuất CSV</button>
          <button onClick={() => open()} className={`${btn} flex items-center gap-1`}><Plus size={16} />Thêm</button></div>
      </div>
      <DataTable heads={['Ảnh', 'Tên', 'Danh mục', 'Giá', 'Kho', 'Trạng thái', '']}>
        {filtered.slice((cur - 1) * PAGE, cur * PAGE).map((p) => (
          <tr key={p.id}>
            <td className={td}><Thumb p={{ ...p, image: p.images?.[0] || p.image }} className="h-12 w-12 rounded-lg" /></td>
            <td className={`${td} font-medium text-white`}>{p.name}{p.hot && <span className="ml-2 rounded bg-accent/20 px-1.5 text-xs text-accent">Hot</span>}<br /><small className="font-normal text-zinc-500">/shop/{p.slug || p.id}{p.images?.length > 1 && ` · ${p.images.length} ảnh`}{p.variants?.length > 0 && ` · ${p.variants.length} phân loại`}</small></td>
            <td className={td}>{CATEGORIES.find((c) => c.id === p.category)?.label}</td>
            <td className={td}>{p.variants?.length > 1 && 'Từ '}{formatVND(p.price)}</td>
            <td className={`${td} ${p.stock <= 5 ? 'text-amber-400' : ''}`}>{p.stock}</td>
            <td className={td}>{p.active ? 'Đang bán' : 'Ẩn'}</td>
            <td className={`${td} whitespace-nowrap text-right`}>
              <button onClick={() => open(p)} aria-label="Sửa" className="p-2 text-zinc-400 hover:text-white"><Pencil size={16} /></button>
              <button onClick={() => del(p)} aria-label="Xóa" className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button></td>
          </tr>))}
      </DataTable>
      {pages > 1 && <div className="flex items-center justify-center gap-3 text-sm"><button disabled={cur <= 1} onClick={() => setPage(cur - 1)} className={btn2}>‹</button>Trang {cur}/{pages}<button disabled={cur >= pages} onClick={() => setPage(cur + 1)} className={btn2}>›</button></div>}
      {imp && <ProductImport onClose={() => setImp(false)} />}
      {edit && (
        <Modal title={edit.id ? 'Sửa sản phẩm' : 'Thêm sản phẩm'} onClose={() => setEdit(null)} wide>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Tên sản phẩm"><input required value={edit.name} onChange={(e) => set('name', e.target.value)} className={inp} /></Field></div>
            <Field label="Đường dẫn (slug) – để trống sẽ tự tạo từ tên"><input value={edit.slug} onChange={(e) => set('slug', e.target.value)} placeholder={slugify(edit.name)} className={inp} /></Field>
            <Field label="Danh mục"><select value={edit.category} onChange={(e) => set('category', e.target.value)} className={inp}>{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</select></Field>
            {edit.variants.length ? <p className="rounded-lg bg-white/5 p-3 text-sm text-zinc-400 sm:col-span-2">Sản phẩm có phân loại: giá và tồn kho nhập ở từng loại bên dưới. Giá hiển thị ngoài cửa hàng = giá thấp nhất (<b className="text-white">{formatVND(Math.min(...edit.variants.map((v) => +v.price || 0)))}</b>), tồn kho = tổng các loại (<b className="text-white">{edit.variants.reduce((t, v) => t + (+v.stock || 0), 0)}</b>).</p>
              : <><Field label="Giá (₫)"><input required type="number" min="0" step="1000" value={edit.price} onChange={(e) => set('price', e.target.value)} className={inp} /></Field>
                <Field label="Tồn kho"><input required type="number" min="0" value={edit.stock} onChange={(e) => set('stock', e.target.value)} className={inp} /></Field></>}
            <div className="sm:col-span-2"><Field label="Mô tả ngắn (hiện cạnh giá)"><textarea rows={2} value={edit.desc} onChange={(e) => set('desc', e.target.value)} className={inp} /></Field></div>
            <div className="sm:col-span-2"><Field label="Mô tả chi tiết (phần “Mô tả sản phẩm” – xuống dòng để tách đoạn, dòng bắt đầu bằng “- ” thành gạch đầu dòng)"><textarea rows={6} value={edit.details} onChange={(e) => set('details', e.target.value)} placeholder={'Món quà nhỏ xinh cho bàn học...\n- In nhựa PLA an toàn\n- Bề mặt mịn, không bavia'} className={inp} /></Field></div>

            <fieldset className="space-y-2 rounded-xl border border-white/10 p-4 sm:col-span-2">
              <legend className="px-1 text-sm text-zinc-400">Phân loại hàng <i className="text-zinc-500">(tùy chọn – vd Cỡ nhỏ / Cỡ lớn, Bộ 1 / Bộ 3; mỗi loại giá và tồn kho riêng)</i></legend>
              {edit.variants.length > 0 && <Field label="Tên nhóm phân loại (hiện cho khách)"><input value={edit.varLabel} onChange={(e) => set('varLabel', e.target.value)} placeholder="Phân loại" className={`${inp} sm:max-w-xs`} /></Field>}
              {edit.variants.map((v, i) => (
                <div key={v.id} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_8rem_6rem_9rem_auto]">
                  <input required value={v.name} onChange={(e) => setVar(i, 'name', e.target.value)} placeholder="Tên loại, vd Cỡ lớn" aria-label="Tên loại" className={`${inp} col-span-2 sm:col-span-1`} />
                  <input required type="number" min="0" step="1000" value={v.price} onChange={(e) => setVar(i, 'price', e.target.value)} aria-label="Giá" title="Giá (₫)" className={inp} />
                  <input required type="number" min="0" value={v.stock} onChange={(e) => setVar(i, 'stock', e.target.value)} aria-label="Tồn kho" title="Tồn kho" className={inp} />
                  <select value={v.image || ''} onChange={(e) => setVar(i, 'image', e.target.value)} aria-label="Ảnh của loại" className={inp}><option value="">Ảnh: mặc định</option>{imgs.map((u, k) => <option key={u} value={u}>Ảnh {k + 1}</option>)}</select>
                  <button type="button" onClick={() => set('variants', edit.variants.filter((_, j) => j !== i))} aria-label="Xóa loại" className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button>
                </div>))}
              {edit.variants.length > 0 && <p className="text-xs text-zinc-500">Cột: tên loại · giá (₫) · tồn kho · ảnh hiện khi khách chọn loại này</p>}
              <button type="button" onClick={addVar} className="flex items-center gap-1 text-sm text-accent"><Plus size={15} />Thêm phân loại</button>
            </fieldset>

            <fieldset className="space-y-2 rounded-xl border border-white/10 p-4 sm:col-span-2">
              <legend className="px-1 text-sm text-zinc-400">Thông số sản phẩm <i className="text-zinc-500">(tùy chọn – hiện thành bảng trong trang sản phẩm)</i></legend>
              {edit.specs.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <input value={x.k} onChange={(e) => setSpec(i, 'k', e.target.value)} placeholder={SPEC_HINT[i % 4]} aria-label="Tên thông số" className={`${inp} w-40 shrink-0`} />
                  <input value={x.v} onChange={(e) => setSpec(i, 'v', e.target.value)} placeholder="Giá trị" aria-label="Giá trị" className={inp} />
                  <button type="button" onClick={() => set('specs', edit.specs.filter((_, j) => j !== i))} aria-label="Xóa thông số" className="p-2 text-zinc-400 hover:text-red-400"><Trash2 size={16} /></button>
                </div>))}
              <button type="button" onClick={() => set('specs', [...edit.specs, { k: SPEC_HINT[edit.specs.length] || '', v: '' }])} className="flex items-center gap-1 text-sm text-accent"><Plus size={15} />Thêm thông số</button>
            </fieldset>

            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm text-zinc-400">Ảnh sản phẩm ({imgs.length}/{MAX_IMAGES}) – ảnh đầu tiên là ảnh đại diện</legend>
              <div className="flex flex-wrap gap-3">
                {imgs.map((u, i) => (
                  <div key={u} className="w-24 text-center">
                    <img src={u} alt="" loading="lazy" className="h-24 w-24 rounded-lg object-cover" />
                    <div className="mt-1 flex justify-between text-zinc-400"><button type="button" onClick={() => move(i, -1)} aria-label="Dời trước"><ArrowLeft size={14} /></button><button type="button" onClick={() => set('images', imgs.filter((_, k) => k !== i))} className="text-xs text-red-400">Xóa</button><button type="button" onClick={() => move(i, 1)} aria-label="Dời sau"><ArrowRight size={14} /></button></div>
                  </div>))}
                {imgs.length < MAX_IMAGES && <label className="grid h-24 w-24 cursor-pointer place-items-center rounded-lg border-2 border-dashed border-white/20 text-center text-xs text-zinc-400 hover:border-accent">{busy ? 'Đang tải…' : '+ Thêm ảnh'}<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={pick} className="hidden" disabled={busy} /></label>}
              </div>
            </fieldset>

            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm text-zinc-400">Màu sắc khách được chọn {edit.colorIds.length === 0 && <i className="text-zinc-500">(chưa chọn = mọi màu đang bật)</i>}</legend>
              <div className="flex flex-wrap gap-2">
                {colors.filter((c) => c.active).sort((a, b) => (a.sort || 0) - (b.sort || 0)).map((c) => (
                  <label key={c.id} className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm ${edit.colorIds.includes(c.id) ? 'border-accent bg-accent/10 text-white' : 'border-white/10 text-zinc-400'}`}>
                    <input type="checkbox" className="hidden" checked={edit.colorIds.includes(c.id)} onChange={() => toggleColor(c.id)} /><i className="h-4 w-4 rounded-full border border-white/20" style={{ background: c.hex }} />{c.name}</label>))}
              </div>
            </fieldset>

            <Field label="Nhựa dùng cho 1 sản phẩm (g) – để trừ kho khi hoàn thành đơn"><input type="number" min="0" value={edit.grams} onChange={(e) => set('grams', e.target.value)} className={inp} /></Field>
            <Field label="Loại nhựa"><select value={edit.material} onChange={(e) => set('material', e.target.value)} className={inp}><option>PLA</option><option>PETG</option><option>ABS</option></select></Field>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.hot} onChange={(e) => set('hot', e.target.checked)} className="accent-orange-500" />Nổi bật (hiện ở trang chủ)</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.active} onChange={(e) => set('active', e.target.checked)} className="accent-orange-500" />Đang bán</label>
            {err && <div className="space-y-2 sm:col-span-2"><p className="text-sm text-red-400">{err}</p><StorageErrorHelp message={err} /></div>}
            <div className="flex justify-end gap-2 sm:col-span-2"><button type="button" onClick={() => setEdit(null)} className={btn2}>Hủy</button><button disabled={busy} className={btn}>{busy ? 'Đang tải ảnh…' : 'Lưu'}</button></div>
          </form>
        </Modal>)}
    </div>
  )
}
