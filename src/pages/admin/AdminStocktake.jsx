import { useEffect, useMemo, useRef, useState } from 'react'
import { Camera, Check, X } from 'lucide-react'
import { formatVND as $ } from '../../data/products.js'
import { myRole, useStore } from '../../lib/store.js'
import { num } from '../../lib/workshop.js'
import { logMoves, prodMove, stockMove } from '../../lib/warehouse.js'
import { btn, btn2, inp } from '../../components/ui.jsx'
import QrScanner, { stockIdFromQr } from '../../components/QrScanner.jsx'

const TABS = [['filament', 'Nhựa (cân cuộn)'], ['supply', 'Vật tư'], ['product', 'Thành phẩm']]

/** Kiểm kho: nhập số đếm/cân thực tế, hệ thống so với số trong máy, rồi điều chỉnh một lần và ghi nhật ký "Kiểm kho".
 *  Với nhựa có thể cân cả cuộn (trừ vỏ cuộn) rồi tự quy ra gram nhựa. */
export default function AdminStocktake() {
  const [ws, setStock] = useStore('ws'), [products, setProducts] = useStore('products'), [colors] = useStore('colors'), [st, setSt] = useStore('settings')
  const [tab, setTab] = useState('filament'), [mode, setMode] = useState('gross'),
    [vals, setVals] = useState(() => { try { return JSON.parse(localStorage.getItem('ll3d:ui:stocktake') || '{}') } catch { return {} } }), [msg, setMsg] = useState(''), [hideEmpty, setHideEmpty] = useState(false)
  const tare = Number.isFinite(+st.spoolTare) && st.spoolTare !== '' && st.spoolTare != null ? +st.spoolTare : 200
  const hexOf = (n) => colors.find((c) => c.name === n)?.hex

  useEffect(() => { try { localStorage.setItem('ll3d:ui:stocktake', JSON.stringify(vals)) } catch { /* bỏ qua */ } }, [vals]) // tải lại trang / điện thoại khoá màn hình vẫn giữ số đã nhập
  // Mọi mục của cả 3 tab (để quét QR lẫn nhựa + vật tư rồi áp dụng 1 lần); bảng chỉ hiện tab đang chọn
  const all = useMemo(() => [
    ...ws.filter((s) => s.kind === 'filament' || s.kind === 'supply').map((s) => ({ id: s.id, kind: s.kind, name: [s.brand, s.name].filter(Boolean).join(' '), sub: s.kind === 'filament' ? [s.material, s.color].filter(Boolean).join(' · ') : [s.group, s.loc].filter(Boolean).join(' · '), color: s.color, sys: s.qty, unit: s.kind === 'filament' ? 'g' : s.unit || 'cái', price: s.kind === 'filament' ? s.price / 1000 : s.price, raw: s })),
    ...products.map((p) => ({ id: p.id, kind: 'product', name: p.name, sub: p.active ? '' : '(ẩn)', sys: p.stock, unit: 'cái', price: 0, raw: p })),
  ], [ws, products])
  const items = all.filter((i) => i.kind === tab)
  const shown = items.filter((i) => !hideEmpty || i.sys > 0)
  const actual = (it) => { const v = vals[it.id]; if (v === undefined || v === '') return null; const x = num(v); return it.kind === 'filament' && mode === 'gross' ? Math.max(0, x - tare) : x }
  const diffs = all.map((it) => ({ it, a: actual(it) })).filter((x) => x.a != null).map((x) => ({ ...x, d: Math.round((x.a - x.it.sys) * 10) / 10 }))
  const changed = diffs.filter((x) => x.d !== 0)
  const money = changed.reduce((t, x) => t + x.d * (x.it.price || 0), 0)

  /* ---- Quét tem QR ---- */
  const [scan, setScan] = useState(false), [cur, setCur] = useState(null), [val, setVal] = useState(''), [note, setNote] = useState(''), [hit, setHit] = useState(null), done = useRef([])
  const onCode = (t) => {
    const id = stockIdFromQr(t), it = all.find((x) => x.id === id)
    if (!it) { const s = ws.find((x) => x.id === id); setNote(s?.kind === 'tool' ? `"${s.name}" là dụng cụ – không kiểm số lượng ở đây.` : 'Mã này không phải tem kho của LayerLab (hoặc món đã bị xoá).'); return }
    setNote(''); setCur(it); setVal(vals[it.id] ?? ''); if (it.kind !== tab) setTab(it.kind)
  }
  const saveCur = () => { if (val === '') return; setVals((v) => ({ ...v, [cur.id]: val })); done.current = [...done.current.filter((x) => x !== cur.id), cur.id]; setHit(cur.id); setCur(null); setVal('') }
  const curNet = cur && val !== '' ? (cur.kind === 'filament' && mode === 'gross' ? Math.max(0, num(val) - tare) : num(val)) : null
  const closeScan = () => { setScan(false); setCur(null); setNote('') }
  useEffect(() => { if (!scan && hit) document.getElementById(`row-${hit}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [scan, hit])

  const apply = () => {
    if (!changed.length) return
    const moves = []
    const f = changed.filter((x) => x.it.kind !== 'product'), p = changed.filter((x) => x.it.kind === 'product')
    if (f.length) { const m = Object.fromEntries(f.map((x) => [x.it.id, x.a])); setStock((c) => c.map((s) => (m[s.id] != null ? { ...s, qty: m[s.id] } : s))); f.forEach((x) => moves.push(stockMove(x.it.raw, x.d, 'Kiểm kho', x.a, { note: `Hệ thống ${x.it.sys} → thực tế ${x.a}` }))) }
    if (p.length) { const m = Object.fromEntries(p.map((x) => [x.it.id, x.a])); setProducts((c) => c.map((q) => (m[q.id] != null ? { ...q, stock: m[q.id] } : q))); p.forEach((x) => moves.push(prodMove(x.it.raw, x.d, 'Kiểm kho', x.a, { note: `Hệ thống ${x.it.sys} → thực tế ${x.a}` }))) }
    logMoves(moves); setMsg(`Đã điều chỉnh ${changed.length} mục và ghi vào lịch sử kho.`); setVals((v) => { const n = { ...v }; diffs.forEach((x) => delete n[x.it.id]); return n }); done.current = []
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3"><h1 className="mr-auto font-display text-3xl font-bold text-white">Kiểm kho</h1>
        <button type="button" onClick={() => setScan(true)} className={`${btn} flex items-center gap-2`}><Camera size={18} />Quét tem QR</button></div>
      <p className="text-sm text-zinc-400">Bấm <b className="text-zinc-200">Quét tem QR</b> trên điện thoại để quét từng cuộn / hộp và nhập số ngay, hoặc đếm / cân rồi nhập vào cột "Thực tế". Mục nào để trống sẽ không bị đổi. Bấm "Áp dụng" để cập nhật kho một lần – mọi chênh lệch được ghi vào lịch sử.</p>
      <div className="flex flex-wrap gap-2">{TABS.map(([k, l]) => <button key={k} onClick={() => { setTab(k); setMsg('') }} className={`rounded-full px-4 py-1.5 text-sm ${tab === k ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`}>{l}</button>)}</div>
      {msg && <p className="rounded-lg bg-accent/10 p-3 text-sm text-accent">{msg}</p>}

      {tab === 'filament' && (
        <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-white/10 bg-ink-800 p-4 text-sm">
          <div className="flex overflow-hidden rounded-lg border border-white/10" role="group" aria-label="Cách nhập">{[['gross', 'Cân cả cuộn (trừ vỏ)'], ['net', 'Nhập gram nhựa còn lại']].map(([k, l]) => <button key={k} onClick={() => setMode(k)} className={`px-3 py-2 ${mode === k ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-300 hover:bg-white/10'}`}>{l}</button>)}</div>
          {mode === 'gross' && <label className="text-zinc-400">Khối lượng vỏ cuộn rỗng (g)<input type="number" min="0" defaultValue={tare} disabled={myRole() === 'staff'} title={myRole() === 'staff' ? 'Chỉ admin đổi được (nằm trong Cài đặt web)' : undefined} onBlur={(e) => setSt({ ...st, spoolTare: Math.max(0, num(e.target.value)) })} className={`${inp} mt-1 w-32`} /></label>}
          <p className="max-w-md text-xs text-zinc-500">{mode === 'gross' ? 'Đặt cả cuộn lên cân, nhập số cân được; hệ thống trừ vỏ để ra gram nhựa. Cân vỏ rỗng của hãng bạn dùng một lần (thường khoảng 150–250 g) để có số đúng.' : 'Nhập trực tiếp số gram nhựa còn lại nếu bạn đã trừ vỏ.'}</p>
        </div>)}
      <div className="flex flex-wrap items-center gap-3 text-sm"><label className="flex items-center gap-1.5 text-zinc-300"><input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="accent-orange-500" />Ẩn mục đang = 0</label><button onClick={() => setVals(Object.fromEntries(items.map((i) => [i.id, i.kind === 'filament' && mode === 'gross' ? String(Math.round(i.sys + tare)) : String(i.sys)])))} className="text-accent hover:underline">Điền sẵn bằng số hệ thống</button><button onClick={() => setVals({})} className="text-zinc-400 hover:text-white">Xóa hết ô đã nhập</button></div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="bg-ink-800 text-zinc-400"><tr><th className="px-4 py-3 font-medium">Mục</th><th className="px-4 py-3 font-medium">Hệ thống</th><th className="px-4 py-3 font-medium">{tab === 'filament' && mode === 'gross' ? 'Cân thực tế (cả cuộn, g)' : 'Thực tế'}</th><th className="px-4 py-3 font-medium">Chênh lệch</th></tr></thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-white/5">
            {shown.map((it) => { const a = actual(it), d = a == null ? null : Math.round((a - it.sys) * 10) / 10, big = d != null && it.sys > 0 && Math.abs(d) / it.sys > 0.1; return (
              <tr key={it.id} id={`row-${it.id}`} className={hit === it.id ? 'bg-accent/10' : ''}>
                <td className="px-4 py-2.5 text-white">{it.kind === 'filament' && <i className="mr-2 inline-block h-3 w-3 rounded-full border border-white/30 align-middle" style={{ background: hexOf(it.color) || '#4b5563' }} />}{it.name}{it.sub && <small className="block text-zinc-500">{it.sub}</small>}</td>
                <td className="px-4 py-2.5">{Math.round(it.sys * 10) / 10} {it.unit}</td>
                <td className="px-4 py-2.5"><input type="number" min="0" step={it.kind === 'filament' ? 1 : 1} aria-label={`Thực tế ${it.name}`} value={vals[it.id] ?? ''} onChange={(e) => setVals((v) => ({ ...v, [it.id]: e.target.value }))} className={`${inp} w-36`} />{a != null && it.kind === 'filament' && mode === 'gross' && <small className="ml-2 text-zinc-500">= {Math.round(a)} g nhựa</small>}</td>
                <td className={`px-4 py-2.5 font-medium ${d == null ? 'text-zinc-600' : d === 0 ? 'text-emerald-400' : big ? 'text-red-300' : 'text-amber-300'}`}>{d == null ? '—' : d === 0 ? '✓ khớp' : `${d > 0 ? '+' : ''}${d} ${it.unit}`}</td>
              </tr>) })}
            {shown.length === 0 && <tr><td colSpan={4} className="px-4 py-10 text-center text-zinc-500">Không có mục nào để kiểm.</td></tr>}
          </tbody>
        </table>
      </div>

      {scan && <div className="fixed inset-0 z-50 overflow-y-auto bg-ink-950/95 p-4" role="dialog" aria-label="Quét tem QR kiểm kho">
        <div className="mx-auto max-w-md space-y-3">
          <div className="flex items-center justify-between"><p className="font-display text-xl font-bold text-white">Quét tem để kiểm</p><button type="button" onClick={closeScan} className="flex items-center gap-1 rounded-xl bg-white/10 px-3 py-2 text-sm text-white"><X size={16} />Xong</button></div>
          <QrScanner onCode={onCode} paused={!!cur} />
          {note && <p className="rounded-xl bg-amber-500/15 p-3 text-sm text-amber-200">{note}</p>}
          {!cur && <p className="text-center text-sm text-zinc-400">Đưa tem QR trên cuộn nhựa / hộp vật tư vào khung. Đã quét <b className="text-white">{done.current.length}</b> món.</p>}
          {cur && <div className="space-y-3 rounded-2xl border border-accent/40 bg-ink-800 p-4">
            <div className="flex items-center gap-3">{cur.kind === 'filament' && <i className="h-8 w-8 shrink-0 rounded-full border border-white/30" style={{ background: hexOf(cur.color) || '#4b5563' }} />}
              <div className="min-w-0"><p className="truncate text-lg font-bold text-white">{cur.name}</p><p className="text-xs text-zinc-400">{cur.sub}{cur.sub && ' · '}hệ thống: <b className="text-zinc-200">{Math.round(cur.sys * 10) / 10} {cur.unit}</b></p></div></div>
            {cur.kind === 'filament' && <div className="flex overflow-hidden rounded-xl border border-white/10 text-sm">{[['gross', `Cân cả cuộn (trừ vỏ ${tare}g)`], ['net', 'Gram nhựa']].map(([k, l]) => <button key={k} type="button" onClick={() => setMode(k)} className={`flex-1 px-2 py-2 ${mode === k ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-300'}`}>{l}</button>)}</div>}
            <input autoFocus type="number" inputMode="decimal" min="0" value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && saveCur()} placeholder={cur.kind === 'filament' ? (mode === 'gross' ? 'Số cân được (g)' : 'Gram nhựa còn') : `Đếm được (${cur.unit})`} className="w-full rounded-xl border border-white/15 bg-ink-900 px-4 py-3 text-2xl text-white outline-none focus:border-accent" />
            {curNet != null && (() => { const d = Math.round((curNet - cur.sys) * 10) / 10; return <p className="text-sm text-zinc-300">{cur.kind === 'filament' && mode === 'gross' && <>= <b className="text-white">{Math.round(curNet)} g</b> nhựa · </>}{d === 0 ? <b className="text-emerald-400">✓ khớp</b> : <b className={cur.sys > 0 && Math.abs(d) / cur.sys > 0.1 ? 'text-red-300' : 'text-amber-300'}>lệch {d > 0 ? '+' : ''}{d} {cur.unit}</b>}</p> })()}
            <div className="grid grid-cols-2 gap-2"><button type="button" disabled={val === ''} onClick={saveCur} className="flex items-center justify-center gap-1 rounded-xl bg-accent py-3 font-bold text-onaccent disabled:opacity-40"><Check size={18} />Ghi & quét tiếp</button><button type="button" onClick={() => { setCur(null); setVal('') }} className="rounded-xl bg-white/10 py-3 font-semibold text-white">Bỏ qua</button></div>
          </div>}
          <p className="text-xs text-zinc-500">Số ghi ở đây chỉ điền vào bảng kiểm kho. Kiểm xong bấm <b>Xong</b> rồi <b>Áp dụng</b> để cập nhật kho một lần. Số đã nhập được giữ lại cả khi tải lại trang.</p>
        </div>
      </div>}

      <div className="sticky bottom-[var(--tabbar,0px)] flex flex-wrap items-center gap-3 rounded-xl border border-white/10 bg-ink-900/95 p-4 backdrop-blur">
        <p className="text-sm text-zinc-300">Đã nhập {diffs.length} mục · <b className="text-white">{changed.length}</b> mục lệch{money !== 0 && <> · giá trị lệch <b className={money < 0 ? 'text-red-300' : 'text-emerald-400'}>{money > 0 ? '+' : ''}{$(money)}</b></>}</p>
        <button onClick={apply} disabled={!changed.length} className={`${btn} ml-auto disabled:opacity-40`}>Áp dụng {changed.length || ''} điều chỉnh</button>
      </div>
    </div>
  )
}
