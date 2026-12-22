import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Check, MapPin, Minus, Plus, Printer, Scale } from 'lucide-react'
import { formatVND as $ } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { logMoves, stockMove } from '../../lib/warehouse.js'
import { SUP_CAT, TOOL_COND, catOf, takeSupply, warrantyDays } from '../../lib/supplies.js'
import { printLabels } from '../../lib/labels.js'
import Spool from '../../components/Spool.jsx'

const big = 'flex items-center justify-center gap-2 rounded-2xl px-4 py-4 text-base font-bold transition active:scale-95'
const fmtG = (g) => (g >= 1000 ? `${(g / 1000).toFixed(2).replace(/\.?0+$/, '')} kg` : `${Math.round(g)} g`)
const inpL = 'w-full rounded-xl border border-white/15 bg-ink-900 px-4 py-3 text-lg text-white outline-none focus:border-accent'
const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')

/** TRANG QUÉT TEM QR (điện thoại): /admin/q/<mã món>. Nút to, làm nhanh tại kệ: cân lại cuộn, lắp vào máy, hết cuộn, lấy dùng vật tư, đổi tình trạng dụng cụ. */
export default function StockQuick() {
  const { id } = useParams()
  const [ws, setWs] = useStore('ws'), [colors] = useStore('colors'), [printers, setPrinters] = useStore('printers'), [moves] = useStore('wmove'), [st] = useStore('settings')
  const [msg, setMsg] = useState(''), [w, setW] = useState(''), [gross, setGross] = useState(true), [n, setN] = useState('1')
  const s = ws.find((x) => x.id === id)
  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(''), 3500) }
  const patch = (d) => setWs((c) => c.map((x) => (x.id === id ? { ...x, ...d } : x)))
  const setQty = (q, reason, note) => { const after = Math.max(0, Math.round(q * 10) / 10); if (after === s.qty) return flash('Không có gì thay đổi'); logMoves([stockMove(s, after - s.qty, reason, after, { note: `${note} (quét tem)` })]); patch({ qty: after }); flash(`Đã lưu: còn ${s.kind === 'filament' ? fmtG(after) : `${after} ${s.unit || 'cái'}`}`) }

  if (!s) return <div className="mx-auto max-w-md space-y-4 py-10 text-center"><p className="text-zinc-400">{ws.length ? `Không tìm thấy món có mã "${id}" trong kho (có thể đã bị xoá).` : 'Đang tải kho…'}</p><Link to="/admin/stock" className="text-accent underline">Mở trang Kho</Link></div>

  const hex = colors.find((c) => c.name === s.color)?.hex, recent = moves.filter((m) => m.item === s.id).slice(-8).reverse()
  const tare = Number.isFinite(+st.spoolTare) && st.spoolTare !== '' && st.spoolTare != null ? +st.spoolTare : 200
  const on = printers.find((p) => p.loadedSpool === s.id)
  const mount = (pid) => { setPrinters((c) => c.map((p) => (p.id === pid ? { ...p, loadedSpool: s.id } : p.loadedSpool === s.id ? { ...p, loadedSpool: '' } : p))); flash(pid ? `Đã ghi: cuộn này đang lắp trên ${printers.find((p) => p.id === pid)?.name}` : 'Đã gỡ cuộn khỏi máy') }
  const unmount = () => { setPrinters((c) => c.map((p) => (p.loadedSpool === s.id ? { ...p, loadedSpool: '' } : p))); flash('Đã gỡ cuộn khỏi máy') }
  const take = (k) => { const q = Math.max(1, Math.round(Number(n) || 1)); const r = takeSupply(s.id, k * q, k < 0 ? 'Lấy dùng (quét tem)' : 'Nhập thêm (quét tem)', k < 0 ? (catOf(s) === 'pack' ? 'Đóng gói đơn' : 'Dùng cho xưởng') : 'Nhập kho'); if (r) flash(`${k < 0 ? 'Đã lấy' : 'Đã nhập'} ${q} ${s.unit || 'cái'} · còn ${r.qty}`) }

  return (
    <div className="mx-auto max-w-md space-y-4 pb-10">
      <Link to="/admin/stock" className="flex items-center gap-1 text-sm text-zinc-400"><ArrowLeft size={16} />Kho</Link>
      <div className="rounded-2xl border border-white/10 bg-ink-800 p-4">
        <div className="flex items-center gap-4">
          {s.kind === 'filament' && <Spool hex={hex} unknown={!hex} pct={s.qty / Math.max(s.cap || 1000, s.qty, 1)} size={84} />}
          <div className="min-w-0">
            <p className="text-xs uppercase tracking-wide text-zinc-500">{s.kind === 'filament' ? 'Cuộn nhựa' : s.kind === 'tool' ? 'Dụng cụ / thiết bị' : SUP_CAT[catOf(s)]}{s.group && ` · ${s.group}`}</p>
            <h1 className="font-display text-2xl font-bold text-white">{[s.brand, s.name].filter(Boolean).join(' ')}</h1>
            {s.kind === 'filament' && <p className="text-sm text-zinc-400">{[s.material, s.color].filter(Boolean).join(' · ')}</p>}
            {s.loc && <p className="mt-1 flex items-center gap-1 text-sm text-sky-300"><MapPin size={14} />{s.loc}</p>}
          </div>
        </div>
        {s.kind !== 'tool' && <p className="mt-3 font-display text-4xl font-bold text-white">{s.kind === 'filament' ? fmtG(s.qty) : s.qty} <span className="text-base font-normal text-zinc-500">{s.kind === 'filament' ? `/ ${fmtG(s.cap || 1000)}` : s.unit || 'cái'}</span></p>}
        {s.kind === 'filament' && <p className="mt-1 text-sm text-zinc-400">{on ? <>Đang lắp trên <b className="text-accent">{on.name}</b></> : 'Chưa lắp lên máy nào'}</p>}
      </div>
      {msg && <p className="flex items-center gap-2 rounded-xl bg-emerald-500/15 p-3 text-sm font-semibold text-emerald-300"><Check size={16} />{msg}</p>}

      {s.kind === 'filament' && <>
        <section className="space-y-2 rounded-2xl border border-white/10 bg-ink-800 p-4">
          <p className="flex items-center gap-1.5 font-semibold text-white"><Scale size={18} />Cân lại cuộn</p>
          <div className="flex overflow-hidden rounded-xl border border-white/10 text-sm">{[[true, `Cân cả cuộn (trừ vỏ ${tare}g)`], [false, 'Nhập gram nhựa']].map(([k, l]) => <button key={l} type="button" onClick={() => setGross(k)} className={`flex-1 px-2 py-2 ${gross === k ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-300'}`}>{l}</button>)}</div>
          <input type="number" inputMode="decimal" min="0" value={w} onChange={(e) => setW(e.target.value)} placeholder={gross ? 'Số cân được (g)' : 'Gram nhựa còn'} className={inpL} />
          {w !== '' && (() => { const net = Math.max(0, gross ? Number(w) - tare : Number(w)), d = Math.round(net - s.qty); return <p className="text-sm text-zinc-400">Nhựa còn <b className="text-white">{fmtG(net)}</b> · hệ thống đang ghi {fmtG(s.qty)} → {d === 0 ? 'khớp' : <b className={Math.abs(d) > 50 ? 'text-amber-300' : 'text-zinc-200'}>{d > 0 ? '+' : ''}{d} g{Math.abs(d) > 50 && ' (lệch nhiều)'}</b>}</p> })()}
          <button type="button" disabled={w === ''} onClick={() => { setQty(Math.max(0, gross ? Number(w) - tare : Number(w)), 'Kiểm kho', 'Cân lại cuộn'); setW('') }} className={`${big} w-full bg-accent text-onaccent disabled:opacity-40`}>Lưu số cân</button>
        </section>
        <section className="space-y-2 rounded-2xl border border-white/10 bg-ink-800 p-4">
          <p className="flex items-center gap-1.5 font-semibold text-white"><Printer size={18} />Lắp vào máy</p>
          <div className="grid grid-cols-2 gap-2">{printers.filter((p) => p.active !== false).map((p) => <button key={p.id} type="button" onClick={() => mount(p.id)} className={`${big} ${on?.id === p.id ? 'bg-accent text-onaccent' : 'bg-white/10 text-white'}`}>{p.name}</button>)}</div>
          {on && <button type="button" onClick={unmount} className="w-full py-2 text-sm text-zinc-400 underline">Gỡ khỏi {on.name}</button>}
          <p className="text-xs text-zinc-500">Máy nối LAN in xong sẽ tự trừ đúng cuộn đang lắp.</p>
        </section>
        <button type="button" disabled={s.qty <= 0} onClick={() => confirm('Đánh dấu cuộn này đã hết (0 g)?') && (setQty(0, 'Điều chỉnh', 'Hết cuộn'), on && unmount())} className={`${big} w-full bg-red-500/15 text-red-300 disabled:opacity-40`}>Đã hết cuộn</button>
      </>}

      {s.kind === 'supply' && <section className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-4">
        <p className="font-semibold text-white">Số lượng</p>
        <div className="flex items-center gap-2"><button type="button" onClick={() => setN(String(Math.max(1, (Number(n) || 1) - 1)))} className="rounded-xl bg-white/10 p-3 text-white" aria-label="Bớt"><Minus /></button><input type="number" inputMode="numeric" min="1" value={n} onChange={(e) => setN(e.target.value)} className={`${inpL} text-center`} aria-label="Số lượng" /><button type="button" onClick={() => setN(String((Number(n) || 0) + 1))} className="rounded-xl bg-white/10 p-3 text-white" aria-label="Thêm"><Plus /></button></div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={s.qty <= 0} onClick={() => take(-1)} className={`${big} bg-accent text-onaccent disabled:opacity-40`}><Minus size={18} />Lấy dùng</button>
          <button type="button" onClick={() => take(1)} className={`${big} bg-white/10 text-white`}><Plus size={18} />Nhập thêm</button>
        </div>
        <p className="text-xs text-zinc-500">"Nhập thêm" ở đây chỉ cộng số lượng. Muốn ghi tiền mua vào Thu chi thì nhập ở trang Kho.</p>
      </section>}

      {s.kind === 'tool' && <section className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-4">
        <p className="font-semibold text-white">Tình trạng</p>
        <div className="grid grid-cols-2 gap-2">{Object.entries(TOOL_COND).map(([k, [l, cls]]) => <button key={k} type="button" onClick={() => { patch({ cond: k, condAt: Date.now() }); flash(`Đã đổi tình trạng: ${l}`) }} className={`${big} ${(s.cond || 'ok') === k ? cls + ' ring-2 ring-current' : 'bg-white/5 text-zinc-300'}`}>{l}</button>)}</div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <dt className="text-zinc-500">Số lượng</dt><dd className="text-white">{s.qty || 1} {s.unit || 'cái'}</dd>
          <dt className="text-zinc-500">Ngày mua</dt><dd className="text-white">{dmy(s.buyDate) || '—'}</dd>
          <dt className="text-zinc-500">Giá mua</dt><dd className="text-white">{s.price ? $(s.price) : '—'}</dd>
          <dt className="text-zinc-500">Bảo hành</dt><dd className="text-white">{(() => { const d = warrantyDays(s); return d == null ? '—' : d >= 0 ? `còn ${d} ngày (đến ${dmy(s.warranty)})` : `đã hết (${dmy(s.warranty)})` })()}</dd>
        </dl>
        {s.note && <p className="text-sm text-zinc-400">{s.note}</p>}
      </section>}

      <section className="space-y-2 rounded-2xl border border-white/10 bg-ink-800 p-4">
        <label className="flex items-center gap-1.5 font-semibold text-white" htmlFor="loc"><MapPin size={18} />Vị trí để đồ</label>
        <input id="loc" defaultValue={s.loc || ''} onBlur={(e) => e.target.value.trim() !== (s.loc || '') && (patch({ loc: e.target.value.trim() }), flash('Đã lưu vị trí'))} placeholder="VD: Kệ B – ngăn 2" className={inpL} />
      </section>

      {recent.length > 0 && <section className="rounded-2xl border border-white/10 bg-ink-800 p-4">
        <p className="mb-2 font-semibold text-white">Lần thay đổi gần đây</p>
        <ul className="space-y-1.5 text-sm">{recent.map((m) => <li key={m.id} className="flex justify-between gap-2"><span className="min-w-0 truncate text-zinc-400">{new Date(m.t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })} · {m.reason}</span><b className={m.delta < 0 ? 'text-red-300' : 'text-emerald-300'}>{m.delta > 0 ? '+' : ''}{m.delta} {m.unit}</b></li>)}</ul>
      </section>}
      <button type="button" onClick={() => printLabels([s])} className="w-full py-2 text-sm text-zinc-400 underline">In lại tem này</button>
    </div>
  )
}
