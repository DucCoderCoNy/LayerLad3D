import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { FileUp, Trash2 } from 'lucide-react'
import { formatVND as $ } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { inRange, pctChange, presetRange, prevRange } from '../../lib/finance.js'
import { GROUPS, MKT_CH, MKT_COST, feeOf, groupsOf, mktCostOf, mktPct, readReport, soldOf, sumUp, weekOf } from '../../lib/marketplace.js'
import { btn, btn2, inp } from '../../components/ui.jsx'
import BarChart from '../../components/BarChart.jsx'
import DateRange from '../../components/DateRange.jsx'
import { Card } from './wui.jsx'

const dmy = (d) => (d ? d.split('-').reverse().join('/') : '—')
const pc = (a, b) => (b ? Math.round((a / b) * 100) : 0)
const GL = Object.fromEntries(GROUPS)
const TABS = [['all', 'Cả hai sàn'], ['Shopee', '🟠 Shopee'], ['TikTok Shop', '⚫ TikTok Shop']]
const PRE = [['week', 'Tuần này'], ['lastweek', 'Tuần trước'], ['month', 'Tháng này'], ['lastmonth', 'Tháng trước'], ['year', 'Năm nay'], ['all', 'Tất cả']]
const strip = ({ batch, ...x }) => JSON.stringify(x)

function Delta({ cur, prev, goodUp = true }) {
  const p = pctChange(cur, prev)
  if (p == null) return null
  return <span className={`text-[11px] ${p === 0 ? 'text-zinc-500' : (p > 0) === goodUp ? 'text-emerald-400' : 'text-red-400'}`}>{p > 0 ? '▲' : p < 0 ? '▼' : '='} {Math.abs(p)}% so với kỳ trước</span>
}
const Box = ({ l, v, sub, cls = 'text-white', children }) => <div className="rounded-xl border border-white/10 bg-ink-800 p-4"><p className="text-sm text-zinc-400">{l}</p><p className={`mt-1 font-display text-xl font-bold ${cls}`}>{v}</p>{sub && <p className="mt-0.5 text-[11px] text-zinc-500">{sub}</p>}{children}</div>

/** Tiền từ sàn: tải báo cáo thu nhập Shopee / TikTok Shop (.xlsx) → doanh thu = tiền sàn thực trả theo ngày trả tiền; xem riêng từng sàn theo tuần / tháng, tiền đi đâu, từng đơn. */
export default function AdminMarketplace() {
  const [mkt, setMkt] = useStore('mkt'), [orders] = useStore('orders'), [wset, setWset] = useStore('wset')
  const [pre, setPre] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [msg, setMsg] = useState('')
  const [pct, setPct] = useState(() => Object.fromEntries(MKT_CH.map((c) => [c, mktPct(wset, c)]))), [pctOk, setPctOk] = useState(false)
  const [tab, setTab] = useState('all'), [range, setRange] = useState(() => presetRange('month')), [by, setBy] = useState('week')
  const [q, setQ] = useState(''), [sort, setSort] = useState('date'), [open, setOpen] = useState(null), [more, setMore] = useState(50)
  useEffect(() => setPct(Object.fromEntries(MKT_CH.map((c) => [c, mktPct(wset, c)]))), [wset.mktCost]) // máy chủ tải cài đặt xưởng xong sau
  const cost = (l) => l.reduce((t, x) => t + mktCostOf(x, wset), 0)
  const savePct = () => { setWset((w) => ({ ...w, mktCost: Object.fromEntries(MKT_CH.map((c) => [c, Math.min(100, Math.max(0, Math.round(+pct[c] || 0)))])) })); setPctOk(true); setTimeout(() => setPctOk(false), 2500) }
  const byId = useMemo(() => new Map(mkt.map((x) => [x.id, x])), [mkt])
  const manual = useMemo(() => orders.filter((o) => MKT_CH.includes(o.source) && o.status !== 'cancelled'), [orders]) // đơn sàn gõ tay ở Đơn ngoài web

  // ---- Nhập file: đơn mới thì thêm, đơn đã có mà số liệu khác thì cập nhật (giữ lần nhập cũ)
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''
    if (!f) return
    setErr(''); setMsg(''); setPre(null); setBusy(true)
    try {
      const r = await readReport(f)
      if (!r || !r.list.length) setErr('Không nhận ra file. Cần file báo cáo thu nhập .xlsx: Shopee (Tài chính → Doanh thu → Đã thanh toán → Xuất) hoặc TikTok Shop (Tài chính → Đối soát → Xuất).')
      else setPre({ ...r, name: f.name, fresh: r.list.filter((x) => !byId.has(x.id)), upd: r.list.filter((x) => byId.has(x.id) && strip(byId.get(x.id)) !== strip(x)) })
    } catch (x) { setErr('Không đọc được file: ' + (x.message || x)) }
    setBusy(false)
  }
  const save = () => {
    const batch = `${pre.ch} · ${pre.name} · ${new Date().toLocaleString('vi-VN')}`, up = new Map(pre.upd.map((x) => [x.id, x]))
    setMkt((l) => [...l.map((y) => (up.has(y.id) ? { ...up.get(y.id), batch: y.batch } : y)), ...pre.fresh.filter((x) => !l.some((y) => y.id === x.id)).map((x) => ({ ...x, batch }))])
    setMsg(`Đã lưu ${pre.ch}: thêm ${pre.fresh.length} đơn (${$(pre.fresh.reduce((t, x) => t + x.net, 0))}), cập nhật ${pre.upd.length} đơn.`); setPre(null)
  }
  const delBatch = (b) => confirm(`Xoá lần nhập "${b}"? Doanh thu của các đơn trong lần này sẽ bị trừ ra (nhập lại file là có lại).`) && setMkt((l) => l.filter((x) => x.batch !== b))
  const batches = useMemo(() => { const m = {}; mkt.forEach((x) => (m[x.batch] ||= []).push(x)); return Object.entries(m).reverse() }, [mkt])
  const dup = pre ? manual.filter((o) => o.platformId && pre.list.some((x) => x.oid === String(o.platformId).trim())).length : 0

  // ---- Tổng 2 sàn (mọi lúc)
  const all = useMemo(() => ({ t: sumUp(mkt), ...Object.fromEntries(MKT_CH.map((c) => [c, sumUp(mkt.filter((x) => x.ch === c))])) }), [mkt])
  const split = (k) => MKT_CH.map((c) => `${c} ${k === 'n' ? all[c].n : $(all[c][k])}`).join(' · ')

  // ---- Kỳ đang xem
  const [from, to] = range, pr = from && to ? prevRange(from, to) : null
  const inTab = useMemo(() => mkt.filter((x) => tab === 'all' || x.ch === tab), [mkt, tab])
  const cur = useMemo(() => inTab.filter((x) => inRange(x.date, from, to)), [inTab, from, to])
  const prv = useMemo(() => (pr ? inTab.filter((x) => inRange(x.date, pr[0], pr[1])) : []), [inTab, pr?.[0], pr?.[1]])
  const S = useMemo(() => sumUp(cur), [cur]), P = useMemo(() => (pr ? sumUp(prv) : null), [prv, pr?.[0]])
  const cs = cost(cur), cp = P ? cost(prv) : 0
  const perCh = useMemo(() => MKT_CH.map((c) => { const l = cur.filter((x) => x.ch === c); return { c, l, s: sumUp(l) } }), [cur])

  const trend = useMemo(() => {
    const m = new Map(); [...cur].sort((a, b) => a.date.localeCompare(b.date)).forEach((x) => { const k = by === 'week' ? weekOf(x.date) : x.date.slice(0, 7); (m.get(k) || m.set(k, []).get(k)).push(x) })
    return [...m].map(([k, l]) => ({ k, l, s: sumUp(l), label: by === 'week' ? `${+k.slice(8)}/${+k.slice(5, 7)}` : `${k.slice(5)}/${k.slice(2, 4)}` }))
  }, [cur, by])

  const items = useMemo(() => {
    const m = {}; cur.forEach((x) => (x.items || []).forEach((i) => { const r = (m[i.n] ||= { n: i.n, k: 0, g: 0, net: 0 }); r.k++; r.g += i.g; r.net += i.net }))
    return Object.values(m).sort((a, b) => b.g - a.g).slice(0, 10)
  }, [cur])

  const tips = useMemo(() => {
    const t = [], kp = pc(S.kept, S.sold)
    if (!S.n) return t
    t.push(`Sàn giữ lại ${kp}% doanh thu sàn${P?.sold ? ` (kỳ trước ${pc(P.kept, P.sold)}%)` : ''}: mỗi 100.000₫ khách trả, bạn thực nhận khoảng ${$(Math.round((S.net / (S.sold || 1)) * 100000))}.`)
    const big = Object.entries(S.g).filter(([k, v]) => v < 0 && !['disc', 'refund'].includes(k)).sort((a, b) => a[1] - b[1])[0]
    if (big) t.push(`Khoản bị trừ nhiều nhất: ${GL[big[0]]} – ${$(-big[1])} (${pc(-big[1], S.sold)}% doanh thu sàn).`)
    const vx = cur.reduce((a, x) => a + (x.sv?.['Voucher Xtra'] || 0) + (x.f?.['Phí dịch vụ Voucher Xtra'] || 0), 0)
    if (-vx > S.sold * 0.04) t.push(`Phí Voucher Xtra ${$(-vx)} (${pc(-vx, S.sold)}% doanh thu sàn). Nếu tắt mà đơn không giảm thì giữ lại được khoản này.`)
    const cheap = cur.filter((x) => soldOf(x) > 0 && soldOf(x) < 30000 && feeOf(x) / soldOf(x) > 0.5).length
    if (cheap) t.push(`${cheap} đơn giá dưới 30.000₫ bị sàn giữ hơn 50%. Nên nâng giá thấp nhất, đặt đơn tối thiểu hoặc bán theo combo.`)
    if (-(S.g.refund || 0) > S.gross * 0.08) t.push(`Hoàn tiền cho khách ${$(-(S.g.refund || 0))} (${pc(-(S.g.refund || 0), S.gross)}% giá bán) – xem lại lý do trả hàng trên sàn.`)
    const [a, b] = perCh.map((x) => x.s); if (tab === 'all' && a.n && b.n) { const ka = pc(a.kept, a.sold), kb = pc(b.kept, b.sold); if (ka !== kb) t.push(`${ka < kb ? 'Shopee' : 'TikTok Shop'} giữ ít hơn (${Math.min(ka, kb)}% so với ${Math.max(ka, kb)}%): cùng 100.000₫ doanh thu, bán ở đó thực nhận thêm khoảng ${$(Math.abs(ka - kb) * 1000)}.`) }
    if (S.noDetail) t.push(`${S.noDetail} đơn nhập trước khi có chi tiết phí – tải lại file báo cáo của sàn để web điền đủ từng khoản.`)
    return t
  }, [S, P, cur, perCh, tab])

  const list = useMemo(() => {
    const ql = q.trim().toLowerCase(), l = cur.filter((x) => !ql || x.oid.toLowerCase().includes(ql) || (x.items || []).some((i) => i.n.toLowerCase().includes(ql)))
    const f = { date: (a, b) => b.date.localeCompare(a.date), net: (a, b) => b.net - a.net, fee: (a, b) => feeOf(b) / (soldOf(b) || 1) - feeOf(a) / (soldOf(a) || 1) }
    return l.sort(f[sort])
  }, [cur, q, sort])

  const W = Math.max(S.gross, 1), bar = (v, cls) => <div className="h-1.5 w-full rounded bg-white/5"><div className={`h-1.5 rounded ${cls}`} style={{ width: `${Math.min(100, (Math.abs(v) / W) * 100)}%` }} /></div>

  return (
    <div className="space-y-6">
      <div><h1 className="font-display text-3xl font-bold text-white">Tiền từ sàn</h1>
        <p className="mt-1 text-sm text-zinc-400">Tải báo cáo thu nhập của <b>Shopee</b> hoặc <b>TikTok Shop</b> (file .xlsx). Doanh thu chỉ tính <b>số tiền sàn thực trả</b> (đã trừ phí), theo <b>ngày sàn trả tiền</b>; tự cộng vào <Link to="/admin/finance" className="text-accent underline">Tổng quan tài chính</Link> và Báo cáo tháng. Nhập lại file thì đơn cũ được cập nhật, không cộng 2 lần.</p></div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Box l="Tổng thực nhận cả 2 sàn" v={$(all.t.net)} cls="text-emerald-400" sub={split('net')} />
        <Box l="Doanh thu sàn (sau giảm giá, hoàn tiền)" v={$(all.t.sold)} sub={split('sold')} />
        <Box l="Sàn giữ lại (phí, ship, thuế…)" v={$(all.t.kept)} cls="text-amber-300" sub={split('kept')} />
        <Box l="Số đơn đã nhập" v={all.t.n} sub={split('n')} />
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
            <p>{pre.list.length} đơn, ngày trả tiền {dmy(pre.list.reduce((a, x) => (x.date < a ? x.date : a), '9999'))} – {dmy(pre.list.reduce((a, x) => (x.date > a ? x.date : a), ''))} · thực nhận {$(pre.list.reduce((t, x) => t + x.net, 0))}</p>
            <p>Đơn mới: <b className="text-white">{pre.fresh.length}</b> (+{$(pre.fresh.reduce((t, x) => t + x.net, 0))} doanh thu) · Cập nhật: <b className="text-white">{pre.upd.length}</b> đơn đã có (thêm chi tiết phí / số mới của sàn) · Giữ nguyên: {pre.list.length - pre.fresh.length - pre.upd.length}</p>
            {dup > 0 && <p className="text-amber-300">⚠ {dup} đơn trong file trùng mã với đơn đã gõ tay ở Đơn ngoài web – doanh thu những đơn đó sẽ bị tính 2 lần. Hãy hủy / xoá đơn gõ tay đó.</p>}
            <div className="flex gap-2 pt-1">{pre.fresh.length + pre.upd.length > 0 && <button onClick={save} className={btn}>Lưu</button>}<button onClick={() => setPre(null)} className={btn2}>Hủy</button></div>
          </div>)}
        {manual.length > 0 && <p className="mt-3 text-xs text-amber-300/80">Lưu ý: đang có {manual.length} đơn Shopee / TikTok Shop gõ tay ở <Link to="/admin/channel-orders" className="underline">Đơn ngoài web</Link>. Đơn nào đã có trong báo cáo sàn thì doanh thu bị tính 2 lần – chỉ nên dùng một cách cho mỗi đơn.</p>}
      </Card>

      {mkt.length > 0 && <>
        <div className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-5">
          <div className="flex flex-wrap gap-2">{TABS.map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-2 text-sm ${tab === k ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`}>{l}</button>)}</div>
          <DateRange value={range} onChange={setRange} presets={PRE} />
          {pr && <p className="text-xs text-zinc-500">So với kỳ trước: {dmy(pr[0])} – {dmy(pr[1])}</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Box l="Số đơn" v={S.n} sub={S.n ? `trung bình thực nhận ${$(S.net / S.n)} / đơn` : ''}><Delta cur={S.n} prev={P?.n} /></Box>
          <Box l="Doanh thu sàn" v={$(S.sold)} sub={`giá bán ${$(S.gross)} − giảm giá & hoàn tiền ${$(S.off)}`}><Delta cur={S.sold} prev={P?.sold} /></Box>
          <Box l="Sàn giữ lại" v={$(S.kept)} cls="text-amber-300" sub={`${pc(S.kept, S.sold)}% doanh thu sàn – phí, ship, thuế, quảng cáo`}><Delta cur={S.kept} prev={P?.kept} goodUp={false} /></Box>
          <Box l="Thực nhận (vào doanh thu)" v={$(S.net)} cls="text-emerald-400"><Delta cur={S.net} prev={P?.net} /></Box>
          <Box l="Giá vốn ước tính" v={$(cs)} cls="text-red-300" sub={tab === 'all' ? MKT_CH.map((c) => `${c} ${mktPct(wset, c)}%`).join(' · ') + ' giá bán' : `${mktPct(wset, tab)}% giá bán (trừ hàng hoàn)`}><Delta cur={cs} prev={P ? cp : undefined} goodUp={false} /></Box>
          <Box l="Lãi ước tính" v={$(S.net - cs)} cls={S.net - cs < 0 ? 'text-red-400' : 'text-white'} sub="thực nhận − giá vốn ước tính"><Delta cur={S.net - cs} prev={P ? P.net - cp : undefined} /></Box>
        </div>

        {!S.n ? <p className="text-sm text-zinc-500">Chưa có đơn sàn nào trả tiền trong khoảng này.</p> : <>
          {tips.length > 0 && <Card title="Nhận xét tự động"><ul className="space-y-1.5 text-sm text-zinc-300">{tips.map((x) => <li key={x}>• {x}</li>)}</ul></Card>}

          {tab === 'all' && (
            <Card title="So sánh 2 sàn">
              <table className="w-full min-w-[640px] text-sm [&_td+td]:pl-3 [&_th+th]:pl-3"><thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">Sàn</th><th className="text-right">Số đơn</th><th className="text-right">Doanh thu sàn</th><th className="text-right">Sàn giữ lại</th><th className="text-right">Thực nhận</th><th className="text-right">TB / đơn</th><th className="text-right">Lãi ước tính</th></tr></thead>
                <tbody>{[...perCh.map((x) => [x.c, x.s, cost(x.l)]), ['Tổng 2 sàn', S, cs]].map(([c, s, k]) => <tr key={c} className={`border-t border-white/5 ${c === 'Tổng 2 sàn' ? 'font-semibold text-white' : 'text-zinc-300'}`}>
                  <td className="py-1.5">{c === 'Tổng 2 sàn' ? c : <button onClick={() => setTab(c)} className="hover:text-accent">{c}</button>}</td><td className="text-right">{s.n}</td><td className="text-right">{$(s.sold)}</td><td className="text-right text-amber-300">{$(s.kept)} <small className="text-zinc-500">({pc(s.kept, s.sold)}%)</small></td><td className="text-right text-emerald-400">{$(s.net)}</td><td className="text-right">{s.n ? $(s.net / s.n) : '—'}</td><td className="text-right">{$(s.net - k)}</td></tr>)}</tbody></table>
            </Card>)}

          <Card title="Tiền đi đâu – từ giá bán đến tiền về túi">
            <ul className="space-y-2 text-sm">
              <li className="grid grid-cols-[1fr_auto] items-center gap-x-3"><span className="text-white">Giá bán sản phẩm</span><b className="text-white">{$(S.gross)}</b><div className="col-span-2">{bar(S.gross, 'bg-sky-400')}</div></li>
              {GROUPS.filter(([k]) => S.g[k]).map(([k, l]) => <li key={k} className="grid grid-cols-[1fr_auto] items-center gap-x-3">
                <span className="text-zinc-300">{S.g[k] < 0 ? '−' : '+'} {l} <small className="text-zinc-500">({pc(Math.abs(S.g[k]), S.gross)}%)</small></span><span className={S.g[k] < 0 ? 'text-red-300' : 'text-emerald-300'}>{$(S.g[k])}</span>
                <div className="col-span-2">{bar(S.g[k], S.g[k] < 0 ? 'bg-red-400' : 'bg-emerald-400')}</div>
                {k === 'svc' && Object.keys(S.sv).length > 0 && <small className="col-span-2 text-zinc-500">↳ Shopee: {Object.entries(S.sv).sort((a, b) => a[1] - b[1]).map(([n, v]) => `${n} ${$(v)}`).join(' · ')}</small>}
                {k === 'other' && S.noDetail > 0 && <small className="col-span-2 text-zinc-500">↳ gồm {S.noDetail} đơn chưa có chi tiết phí (tải lại file để tách)</small>}
              </li>)}
              <li className="grid grid-cols-[1fr_auto] items-center gap-x-3 border-t border-white/10 pt-2"><b className="text-white">= Thực nhận</b><b className="text-emerald-400">{$(S.net)} <small className="font-normal text-zinc-500">({pc(S.net, S.gross)}% giá bán)</small></b></li>
            </ul>
          </Card>

          <Card title={by === 'week' ? 'Theo tuần (thứ Hai → Chủ nhật)' : 'Theo tháng'}>
            <div className="mb-3 flex gap-2">{[['week', 'Theo tuần'], ['month', 'Theo tháng']].map(([k, l]) => <button key={k} onClick={() => setBy(k)} className={`rounded-full px-3 py-1.5 text-xs ${by === k ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300'}`}>{l}</button>)}</div>
            {trend.length > 1 && <BarChart data={trend.map((r) => ({ key: r.k, label: r.label, values: [r.s.sold, r.s.net] }))} series={[{ name: 'Doanh thu sàn', color: 'bg-sky-400' }, { name: 'Thực nhận', color: 'bg-emerald-400' }]} minColW={trend.length > 14 ? 22 : 44} />}
            <div className="overflow-x-auto"><table className="mt-3 w-full min-w-[720px] text-sm [&_td+td]:pl-3 [&_th+th]:pl-3"><thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">{by === 'week' ? 'Tuần từ' : 'Tháng'}</th><th className="text-right">Số đơn</th><th className="text-right">Doanh thu sàn</th><th className="text-right">Phí cố định / hoa hồng</th><th className="text-right">Phí dịch vụ</th><th className="text-right">Phí thanh toán</th><th className="text-right">Thuế</th><th className="text-right">Sàn giữ lại</th><th className="text-right">Thực nhận</th></tr></thead>
              <tbody>{[...trend].reverse().map((r) => <tr key={r.k} className="border-t border-white/5 text-zinc-300"><td className="py-1.5">{by === 'week' ? dmy(r.k) : `${r.k.slice(5)}/${r.k.slice(0, 4)}`}</td><td className="text-right">{r.s.n}</td><td className="text-right">{$(r.s.sold)}</td>{['comm', 'svc', 'pay', 'tax'].map((g) => <td key={g} className="text-right">{$(-(r.s.g[g] || 0))}</td>)}<td className="text-right text-amber-300">{$(r.s.kept)} <small className="text-zinc-500">({pc(r.s.kept, r.s.sold)}%)</small></td><td className="text-right font-semibold text-emerald-400">{$(r.s.net)}</td></tr>)}</tbody></table></div>
          </Card>

          {items.length > 0 && (
            <Card title="Bán chạy trên Shopee (theo file Shopee)">
              <table className="w-full text-sm [&_td+td]:pl-3 [&_th+th]:pl-3"><thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">Sản phẩm</th><th className="text-right">Số lần bán</th><th className="text-right">Giá bán</th><th className="text-right">Thực nhận</th><th className="text-right">Sàn giữ</th></tr></thead>
                <tbody>{items.map((i) => <tr key={i.n} className="border-t border-white/5 text-zinc-300"><td className="py-1.5">{i.n}</td><td className="text-right">{i.k}</td><td className="text-right">{$(i.g)}</td><td className="text-right text-emerald-400">{$(i.net)}</td><td className="text-right text-zinc-400">{pc(i.g - i.net, i.g)}%</td></tr>)}</tbody></table>
              <p className="mt-2 text-xs text-zinc-500">File TikTok không có tên sản phẩm nên chỉ thống kê được Shopee.</p>
            </Card>)}

          <Card title={`Từng đơn (${list.length})`}>
            <div className="mb-3 flex flex-wrap gap-2"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã đơn hoặc tên sản phẩm…" className={`${inp} w-64`} />
              <select value={sort} onChange={(e) => setSort(e.target.value)} className={`${inp} w-auto`}><option value="date">Mới trả tiền trước</option><option value="net">Thực nhận cao nhất</option><option value="fee">Sàn giữ % cao nhất</option></select></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm [&_td+td]:pl-3 [&_th+th]:pl-3"><thead><tr className="text-left text-xs text-zinc-500"><th className="py-1">Ngày trả tiền</th><th>Sàn</th><th>Mã đơn</th><th>Ngày đặt</th><th className="text-right">Doanh thu sàn</th><th className="text-right">Sàn giữ</th><th className="text-right">Thực nhận</th></tr></thead>
              <tbody>{list.slice(0, more).map((x) => { const s = soldOf(x), fe = feeOf(x), g = groupsOf(x); return (
                <Fragment key={x.id}>
                  <tr onClick={() => setOpen(open === x.id ? null : x.id)} className="cursor-pointer border-t border-white/5 text-zinc-300 hover:bg-white/5"><td className="py-1.5">{dmy(x.date)}</td><td>{x.ch === 'Shopee' ? '🟠' : '⚫'}</td><td className="font-mono text-xs">{x.oid}</td><td>{dmy(x.cd)}</td><td className="text-right">{$(s)}</td><td className={`text-right ${s && fe / s > 0.5 ? 'text-red-300' : 'text-amber-300'}`}>{$(fe)} <small>({pc(fe, s)}%)</small></td><td className="text-right text-emerald-400">{$(x.net)}</td></tr>
                  {open === x.id && <tr><td colSpan={7} className="pb-3"><div className="rounded-xl bg-ink-900 p-3 text-xs text-zinc-300">
                    <p>Giá bán {$(x.gross)}{GROUPS.filter(([k]) => g[k]).map(([k, l]) => <span key={k}> · {l}: <b className={g[k] < 0 ? 'text-red-300' : 'text-emerald-300'}>{$(g[k])}</b></span>)} · <b className="text-emerald-400">thực nhận {$(x.net)}</b></p>
                    {x.f && Object.keys(x.f).length > 0 && <p className="mt-1 text-zinc-500">Chi tiết theo sàn: {Object.entries(x.f).map(([c, v]) => `${c} ${$(v)}`).join(' · ')}{x.sv ? ' · ' + Object.entries(x.sv).map(([c, v]) => `${c} ${$(v)}`).join(' · ') : ''}</p>}
                    {x.items?.length > 0 && <p className="mt-1">Sản phẩm: {x.items.map((i) => `${i.n} (${$(i.g)})`).join(' · ')}</p>}
                    <p className="mt-1 text-zinc-500">Giá vốn ước tính {$(mktCostOf(x, wset))} → lãi ước tính {$(x.net - mktCostOf(x, wset))}</p>
                  </div></td></tr>}
                </Fragment>) })}</tbody></table></div>
            {list.length > more && <button onClick={() => setMore(more + 100)} className={`${btn2} mt-3`}>Xem thêm {Math.min(100, list.length - more)} đơn</button>}
          </Card>
        </>}
      </>}

      <Card title="Giá vốn ước tính của đơn sàn">
        <p className="mb-3 text-xs text-zinc-500">Web không biết đơn sàn làm từ bao nhiêu nhựa, nên tính giá vốn (nhựa, điện, bao bì…) bằng <b>% giá bán</b> (trừ hàng khách trả lại). VD giá bán 40.000₫ × 20% = giá vốn 8.000₫. Số này trừ vào Lãi gộp / Lợi nhuận ở Tài chính. Mặc định {MKT_COST}%.</p>
        <div className="flex flex-wrap items-end gap-3">{MKT_CH.map((c) => <label key={c} className="text-sm text-zinc-400">{c} (% giá bán)<input type="number" min="0" max="100" value={pct[c]} onChange={(e) => setPct({ ...pct, [c]: e.target.value })} className={`${inp} mt-1 w-32`} /></label>)}
          <button onClick={savePct} className={btn}>Lưu</button>{pctOk && <span className="text-sm text-emerald-400">Đã lưu</span>}</div>
      </Card>

      {batches.length > 0 && (
        <Card title="Các lần nhập">
          <ul className="space-y-2 text-sm">{batches.map(([b, l]) => <li key={b} className="flex flex-wrap items-center gap-2 text-zinc-300"><span className="flex-1">{b} · {l.length} đơn · {$(l.reduce((t, x) => t + x.net, 0))}</span><button onClick={() => delBatch(b)} className={`${btn2} flex items-center gap-1 text-red-400`}><Trash2 size={14} />Xoá lần nhập</button></li>)}</ul>
        </Card>)}
    </div>
  )
}
