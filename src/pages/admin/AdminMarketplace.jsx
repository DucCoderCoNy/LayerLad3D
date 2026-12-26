import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileUp, Trash2 } from 'lucide-react'
import { formatVND as $ } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { MKT_CH, MKT_COST, mktCostOf, mktPct, readReport } from '../../lib/marketplace.js'
import { btn, btn2, inp } from '../../components/ui.jsx'
import { Card, Kpi } from './wui.jsx'

const dmy = (d) => d.split('-').reverse().join('/')
const tot = (l, k) => l.reduce((t, x) => t + (k === 'fee' ? x.gross - x.net : x[k]), 0)

/** Tiền từ sàn: tải báo cáo thu nhập Shopee / TikTok Shop (.xlsx) → doanh thu = tiền sàn thực trả, theo ngày sàn trả tiền. */
export default function AdminMarketplace() {
  const [mkt, setMkt] = useStore('mkt'), [orders] = useStore('orders'), [wset, setWset] = useStore('wset')
  const [pct, setPct] = useState(() => Object.fromEntries(MKT_CH.map((c) => [c, mktPct(wset, c)]))), [pctOk, setPctOk] = useState(false)
  useEffect(() => setPct(Object.fromEntries(MKT_CH.map((c) => [c, mktPct(wset, c)]))), [wset.mktCost]) // máy chủ tải cài đặt xưởng xong sau
  const cost = (l) => l.reduce((t, x) => t + mktCostOf(x, wset), 0)
  const savePct = () => { setWset((w) => ({ ...w, mktCost: Object.fromEntries(MKT_CH.map((c) => [c, Math.min(100, Math.max(0, Math.round(+pct[c] || 0)))])) })); setPctOk(true); setTimeout(() => setPctOk(false), 2500) }
  const [pre, setPre] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  const have = useMemo(() => new Set(mkt.map((x) => x.id)), [mkt])
  const manual = useMemo(() => orders.filter((o) => MKT_CH.includes(o.source) && o.status !== 'cancelled'), [orders]) // đơn sàn gõ tay ở Đơn ngoài web

  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setMsg(''); setPre(null); setBusy(true)
    try {
      const r = await readReport(f)
      if (!r || !r.list.length) setErr('Không nhận ra file. Cần file báo cáo thu nhập .xlsx: Shopee (Tài chính → Doanh thu → Đã thanh toán → Xuất) hoặc TikTok Shop (Tài chính → Đối soát → Xuất).')
      else setPre({ ...r, name: f.name, fresh: r.list.filter((x) => !have.has(x.id)) })
    } catch (x) { setErr('Không đọc được file: ' + (x.message || x)) }
    setBusy(false)
  }
  const save = () => {
    const batch = `${pre.ch} · ${pre.name} · ${new Date().toLocaleString('vi-VN')}`
    setMkt((l) => [...l, ...pre.fresh.filter((x) => !l.some((y) => y.id === x.id)).map((x) => ({ ...x, batch }))])
    setMsg(`Đã lưu ${pre.fresh.length} đơn ${pre.ch}, cộng ${$(tot(pre.fresh, 'net'))} vào doanh thu.`); setPre(null)
  }
  const delBatch = (b) => confirm(`Xoá lần nhập "${b}"? Doanh thu của các đơn trong lần này sẽ bị trừ ra (nhập lại file là có lại).`) && setMkt((l) => l.filter((x) => x.batch !== b))

  const months = useMemo(() => {
    const m = {}; mkt.forEach((x) => { const k = `${x.date.slice(0, 7)}|${x.ch}`; (m[k] ||= []).push(x) })
    return Object.entries(m).map(([k, l]) => ({ m: k.split('|')[0], ch: k.split('|')[1], l })).sort((a, b) => b.m.localeCompare(a.m) || a.ch.localeCompare(b.ch))
  }, [mkt])
  const batches = useMemo(() => { const m = {}; mkt.forEach((x) => (m[x.batch] ||= []).push(x)); return Object.entries(m).reverse() }, [mkt])
  const dup = pre ? manual.filter((o) => o.platformId && pre.list.some((x) => x.oid === String(o.platformId).trim())).length : 0

  return (
    <div className="space-y-6">
      <div><h1 className="font-display text-3xl font-bold text-white">Tiền từ sàn</h1>
        <p className="mt-1 text-sm text-zinc-400">Tải báo cáo thu nhập của <b>Shopee</b> hoặc <b>TikTok Shop</b> (file .xlsx). Doanh thu chỉ tính <b>số tiền sàn thực trả</b> (đã trừ phí), theo <b>ngày sàn trả tiền</b>; tự cộng vào <Link to="/admin/finance" className="text-accent underline">Tổng quan tài chính</Link> và Báo cáo tháng. Nhập trùng file không bị cộng 2 lần.</p></div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi l="Tổng tiền sàn đã trả" v={$(tot(mkt, 'net'))} big /><Kpi l="Sàn giữ lại (phí, ship, thuế…)" v={$(tot(mkt, 'fee'))} cls="text-amber-300" /><Kpi l="Số đơn đã nhập" v={mkt.length} />
      </div>

      <Card title="Nhập báo cáo">
        <label className={`${btn} inline-flex cursor-pointer items-center gap-2`}><FileUp size={16} />{busy ? 'Đang đọc…' : 'Chọn file .xlsx'}<input type="file" accept=".xlsx" onChange={pick} className="hidden" disabled={busy} /></label>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-zinc-500">
          <li><b>Shopee</b>: Kênh Người Bán → Tài chính → Doanh thu → tab "Đã thanh toán" → Xuất (file "Income.đã thanh toán…" / "Income.đã phát hành…").</li>
          <li><b>TikTok Shop</b>: Seller Center → Tài chính → Đối soát / Hóa đơn → Xuất (file "income_…").</li>
        </ul>
        {err && <p role="alert" className="mt-3 text-sm text-red-400">{err}</p>}
        {msg && <p className="mt-3 text-sm text-emerald-400">{msg}</p>}
        {pre && (
          <div className="mt-4 space-y-2 rounded-xl border border-accent/40 bg-accent/10 p-4 text-sm text-zinc-200">
            <p><b className="text-white">{pre.ch}</b> · {pre.name}</p>
            <p>{pre.list.length} đơn, ngày trả tiền {dmy(pre.list.reduce((a, x) => (x.date < a ? x.date : a), '9999'))} – {dmy(pre.list.reduce((a, x) => (x.date > a ? x.date : a), ''))}</p>
            <p>Mới: <b className="text-white">{pre.fresh.length} đơn</b> · thực nhận <b className="text-emerald-400">{$(tot(pre.fresh, 'net'))}</b> · giá bán {$(tot(pre.fresh, 'gross'))} · sàn giữ lại {$(tot(pre.fresh, 'fee'))}</p>
            {pre.list.length > pre.fresh.length && <p className="text-zinc-400">{pre.list.length - pre.fresh.length} đơn đã nhập lần trước – bỏ qua.</p>}
            {dup > 0 && <p className="text-amber-300">⚠ {dup} đơn trong file trùng mã với đơn đã gõ tay ở Đơn ngoài web – doanh thu những đơn đó sẽ bị tính 2 lần. Hãy hủy / xoá đơn gõ tay đó.</p>}
            <div className="flex gap-2 pt-1">{pre.fresh.length > 0 && <button onClick={save} className={btn}>Lưu vào doanh thu</button>}<button onClick={() => setPre(null)} className={btn2}>Hủy</button></div>
          </div>)}
        {manual.length > 0 && <p className="mt-3 text-xs text-amber-300/80">Lưu ý: đang có {manual.length} đơn Shopee / TikTok Shop gõ tay ở <Link to="/admin/channel-orders" className="underline">Đơn ngoài web</Link>. Đơn nào đã có trong báo cáo sàn thì doanh thu bị tính 2 lần – chỉ nên dùng một cách cho mỗi đơn.</p>}
      </Card>

      <Card title="Giá vốn ước tính của đơn sàn">
        <p className="mb-3 text-xs text-zinc-500">Web không biết đơn sàn làm từ bao nhiêu nhựa, nên tính giá vốn (nhựa, điện, bao bì…) bằng <b>% giá bán</b>. VD giá bán 40.000₫ × 20% = giá vốn 8.000₫. Số này trừ vào Lãi gộp / Lợi nhuận ở Tài chính. Mặc định {MKT_COST}%.</p>
        <div className="flex flex-wrap items-end gap-3">{MKT_CH.map((c) => <label key={c} className="text-sm text-zinc-400">{c} (% giá bán)<input type="number" min="0" max="100" value={pct[c]} onChange={(e) => setPct({ ...pct, [c]: e.target.value })} className={`${inp} mt-1 w-32`} /></label>)}
          <button onClick={savePct} className={btn}>Lưu</button>{pctOk && <span className="text-sm text-emerald-400">Đã lưu</span>}</div>
      </Card>

      {months.length > 0 && (
        <Card title="Theo tháng">
          <table className="w-full text-sm"><thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">Tháng</th><th>Sàn</th><th className="text-right">Số đơn</th><th className="text-right">Giá bán</th><th className="text-right">Sàn giữ lại</th><th className="text-right">Thực nhận</th><th className="text-right">Giá vốn ước tính</th><th className="text-right">Lãi ước tính</th></tr></thead>
            <tbody>{months.map((r) => <tr key={r.m + r.ch} className="border-t border-white/5 text-zinc-300"><td className="py-1.5">{r.m.slice(5)}/{r.m.slice(0, 4)}</td><td>{r.ch}</td><td className="text-right">{r.l.length}</td><td className="text-right">{$(tot(r.l, 'gross'))}</td><td className="text-right text-amber-300">{$(tot(r.l, 'fee'))}</td><td className="text-right font-semibold text-emerald-400">{$(tot(r.l, 'net'))}</td><td className="text-right">{$(cost(r.l))}</td><td className="text-right text-white">{$(tot(r.l, 'net') - cost(r.l))}</td></tr>)}</tbody></table>
        </Card>)}

      {batches.length > 0 && (
        <Card title="Các lần nhập">
          <ul className="space-y-2 text-sm">{batches.map(([b, l]) => <li key={b} className="flex flex-wrap items-center gap-2 text-zinc-300"><span className="flex-1">{b} · {l.length} đơn · {$(tot(l, 'net'))}</span><button onClick={() => delBatch(b)} className={`${btn2} flex items-center gap-1 text-red-400`}><Trash2 size={14} />Xoá lần nhập</button></li>)}</ul>
        </Card>)}
    </div>
  )
}
