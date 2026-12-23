import { useEffect, useRef, useState } from 'react'
import { BadgePercent, Check, Loader2, TicketPercent, Truck, X } from 'lucide-react'
import { formatVND } from '../data/products.js'
import { checkPromo, condText, forgetCode, missingOf, normCode, offText, slotOf, takeRemembered, usePublicPromos } from '../lib/promo.js'
import { inp } from './ui.jsx'

/** Ô nhập mã khuyến mãi ở trang thanh toán + ví mã công khai. Tối đa 1 mã giảm tiền + 1 mã miễn phí ship.
 *  onChange({ res, codes }): res = { disc, ship, errors } để tính tiền xem trước, codes = mã gửi kèm đơn (máy chủ tính lại). */
export default function PromoBox({ items, ship, phone, onChange }) {
  const [codes, setCodes] = useState([]) // [{ code, slot }]
  const [text, setText] = useState(''), [msg, setMsg] = useState(null), [busy, setBusy] = useState(false)
  const [res, setRes] = useState({ disc: null, ship: null, errors: {} })
  const pubs = usePublicPromos().filter((p) => p.public && !p.auto)
  const cart = JSON.stringify(items.map((i) => [i.id, i.price, i.qty]))
  const cb = useRef(onChange); cb.current = onChange

  // Tính lại mỗi khi giỏ / phí ship / SĐT / mã thay đổi (kèm ưu đãi tự áp dụng)
  useEffect(() => {
    let off = false
    const t = setTimeout(() => {
      checkPromo(codes.map((c) => c.code), items, ship, phone).then((r) => {
        if (off) return
        setRes(r); cb.current({ res: r, codes: codes.map((c) => c.code).filter((c) => !r.errors[c]) })
      }).catch(() => {})
    }, 350)
    return () => { off = true; clearTimeout(t) }
  }, [cart, ship, phone, JSON.stringify(codes)]) // eslint-disable-line react-hooks/exhaustive-deps

  const apply = async (raw) => {
    const c = normCode(raw)
    if (!c) return
    if (codes.some((x) => x.code === c)) return setMsg({ ok: true, t: `Mã ${c} đang được áp dụng` })
    setBusy(true); setMsg(null)
    try {
      const r = await checkPromo([c], items, ship, phone)
      if (r.errors[c]) return setMsg({ ok: false, t: `${c}: ${r.errors[c]}` })
      const slot = r.disc?.code === c ? 'disc' : r.ship?.code === c ? 'ship' : null
      if (!slot) return setMsg({ ok: false, t: `${c}: ưu đãi tự động đang có lợi hơn cho đơn này` })
      setCodes((cur) => [...cur.filter((x) => x.slot !== slot), { code: c, slot }])
      setText(''); setMsg({ ok: true, t: `Đã áp dụng mã ${c} – ${slot === 'ship' ? 'giảm phí ship' : 'giảm'} ${formatVND(r[slot].off)}` })
    } catch (e) { setMsg({ ok: false, t: e.message }) } finally { setBusy(false) }
  }
  const remove = (c) => { setCodes((cur) => cur.filter((x) => x.code !== c)); setMsg(null); forgetCode() }
  useEffect(() => { const c = takeRemembered(); if (c) apply(c) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const autos = [res.disc, res.ship].filter((x) => x?.auto)
  return (
    <section className="rounded-2xl border border-white/10 bg-ink-800 p-4">
      <h2 className="mb-3 flex items-center gap-2 font-semibold text-white"><TicketPercent size={18} className="text-accent" />Mã khuyến mãi</h2>
      <div className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(text) } }}
          placeholder="Nhập mã, ví dụ GIAM10" aria-label="Mã khuyến mãi" maxLength={30} className={`${inp} uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal`} />
        <button type="button" onClick={() => apply(text)} disabled={busy || !text.trim()} className="shrink-0 rounded-xl bg-accent px-4 text-sm font-semibold text-onaccent disabled:opacity-50">
          {busy ? <Loader2 size={16} className="animate-spin" /> : 'Áp dụng'}
        </button>
      </div>
      {msg && <p role="status" className={`mt-2 text-sm ${msg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{msg.t}</p>}

      {(codes.length > 0 || autos.length > 0) && (
        <ul className="mt-3 space-y-2">
          {codes.map(({ code, slot }) => {
            const hit = res[slot]?.code === code ? res[slot] : null, err = res.errors[code]
            return (
              <li key={code} className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${err ? 'border-red-500/40 bg-red-500/10' : 'border-emerald-500/40 bg-emerald-500/10'}`}>
                {slot === 'ship' ? <Truck size={16} className="shrink-0 text-emerald-400" /> : <BadgePercent size={16} className="shrink-0 text-emerald-400" />}
                <span className="min-w-0 flex-1"><b className="tracking-wider text-white">{code}</b>
                  <span className={`block text-xs ${err ? 'text-red-300' : 'text-zinc-400'}`}>{err || (hit ? `−${formatVND(hit.off)}` : 'Ưu đãi tự động đang có lợi hơn, mã này chưa dùng')}</span></span>
                <button type="button" onClick={() => remove(code)} aria-label={`Bỏ mã ${code}`} className="rounded-full p-1 text-zinc-400 hover:bg-white/10 hover:text-white"><X size={15} /></button>
              </li>
            )
          })}
          {autos.map((a) => (
            <li key={a.code} className="flex items-center gap-2 rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-sm">
              <Check size={16} className="shrink-0 text-accent" /><span className="flex-1 text-zinc-200">Ưu đãi tự động: <b className="text-white">{a.name}</b></span><b className="text-accent">−{formatVND(a.off)}</b>
            </li>
          ))}
        </ul>
      )}

      {pubs.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs uppercase tracking-wider text-zinc-500">Mã dành cho bạn</p>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {pubs.map((p) => {
              const miss = missingOf(p, items), on = codes.some((x) => x.code === normCode(p.code)), dim = miss == null || miss > 0
              return (
                <button type="button" key={p.id || p.code} onClick={() => !on && apply(p.code)} aria-pressed={on}
                  className={`w-52 shrink-0 rounded-xl border border-dashed p-3 text-left text-sm transition ${on ? 'border-emerald-500 bg-emerald-500/10' : dim ? 'border-white/15 opacity-60 hover:opacity-90' : 'border-accent/60 hover:bg-accent/10'}`}>
                  <span className="flex items-center justify-between gap-2"><b className="tracking-wider text-white">{normCode(p.code)}</b>{slotOf(p) === 'ship' ? <Truck size={14} className="text-accent" /> : <BadgePercent size={14} className="text-accent" />}</span>
                  <span className="mt-1 block font-medium text-accent">{offText(p)}</span>
                  <span className="block text-xs text-zinc-400">{condText(p)}</span>
                  <span className={`mt-1 block text-xs ${on ? 'text-emerald-400' : dim ? 'text-amber-300' : 'text-zinc-300'}`}>{on ? '✓ Đang dùng' : miss == null ? 'Không áp dụng cho giỏ này' : miss > 0 ? `Mua thêm ${formatVND(miss)} để dùng` : 'Bấm để dùng'}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      <p className="mt-3 text-xs text-zinc-500">Mỗi đơn dùng tối đa 1 mã giảm giá + 1 mã miễn phí ship.</p>
    </section>
  )
}
