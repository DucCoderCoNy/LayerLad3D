import { useMemo, useState } from 'react'
import { formatVND as $ } from '../../../data/products.js'
import { dayKey, presetRange } from '../../../lib/finance.js'
import { addDays, forecast, vndShort, waterfall } from '../../../lib/cashplan.js'
import { num, today, uid } from '../../../lib/workshop.js'
import LineChart from '../../../components/LineChart.jsx'
import { btn, btn2, inp } from '../../../components/ui.jsx'
import { Card } from '../wui.jsx'

const dmy = (k) => k.split('-').reverse().join('/')
const PERIODS = [['month', 'Tháng này'], ['lastmonth', 'Tháng trước'], ['90d', '90 ngày'], ['year', 'Năm nay']]
const rangeOf = (p) => (p === '90d' ? [dayKey(new Date(Date.now() - 89 * 864e5)), dayKey(new Date())] : presetRange(p))
const COLORS = { base: '#f2600c', cons: '#3aa8dd' } // đã kiểm tra tương phản & mù màu trên nền tối

/** Thác nước: mỗi dòng 1 bước, thanh nằm giữa số dư trước và sau bước đó */
function Waterfall({ steps }) {
  const vals = steps.flatMap((s) => [s.a, s.b]), lo = Math.min(0, ...vals), hiV = Math.max(0, ...vals), span = hiV - lo || 1
  const pos = (v) => ((v - lo) / span) * 100
  const cls = { total: 'bg-zinc-400', in: 'bg-emerald-400', out: 'bg-red-400' }
  return (
    <div className="space-y-1.5">
      {steps.map((s, i) => { const a = Math.min(s.a, s.b), b = Math.max(s.a, s.b); return (
        <div key={i} className="grid grid-cols-[minmax(7rem,11rem)_1fr_6.5rem] items-center gap-3 text-sm" title={`${s.label}: ${s.kind === 'out' ? '−' : s.kind === 'in' ? '+' : ''}${$(s.v)} → còn ${$(s.b)}`}>
          <span className={`truncate ${s.kind === 'total' ? 'font-semibold text-white' : 'text-zinc-300'}`}>{s.kind === 'in' ? '+ ' : s.kind === 'out' ? '− ' : ''}{s.label}</span>
          <div className="relative h-5">
            {lo < 0 && <div className="absolute inset-y-0 w-px bg-zinc-500" style={{ left: `${pos(0)}%` }} />}
            <div className={`absolute top-0.5 h-4 rounded ${cls[s.kind]}`} style={{ left: `${pos(a)}%`, width: `max(3px, ${pos(b) - pos(a)}%)` }} />
          </div>
          <span className={`text-right tabular-nums ${s.kind === 'total' ? (s.v < 0 ? 'font-semibold text-red-400' : 'font-semibold text-white') : 'text-zinc-300'}`}>{s.kind === 'out' ? '−' : s.kind === 'in' ? '+' : ''}{vndShort(s.v)}</span>
        </div>) })}
      <p className="pt-1 text-[11px] text-zinc-500"><i className="mr-1 inline-block h-2 w-3 rounded-sm bg-zinc-400" />số dư · <i className="mx-1 inline-block h-2 w-3 rounded-sm bg-emerald-400" />tiền vào · <i className="mx-1 inline-block h-2 w-3 rounded-sm bg-red-400" />tiền ra. Chuyển tiền giữa tiền mặt và ngân hàng không hiện vì không đổi tổng.</p>
    </div>
  )
}

/** Tab "Dòng tiền & dự báo" của Tổng quan tài chính */
export default function CashFlowTab({ ledger, st, recurring, wc, orders, wsetRaw, setWset }) {
  const [period, setPeriod] = useState('month'), [days, setDays] = useState(60), [p, setP] = useState(null)
  const [from, to] = rangeOf(period), W = useMemo(() => waterfall(ledger, st, from, to), [ledger, st, from, to])
  const F = useMemo(() => forecast({ ledger, st, recurring, wc, wset: wsetRaw, orders }, days), [ledger, st, recurring, wc, wsetRaw, orders, days])
  const plans = (wsetRaw.cashPlan || []).slice().sort((a, b) => a.date.localeCompare(b.date))
  const savePlans = (list) => setWset({ ...wsetRaw, cashPlan: list })
  const addPlan = () => { if (!p.date || !(num(p.amount) > 0) || !p.note.trim()) return alert('Nhập ngày, số tiền và nội dung.'); savePlans([...(wsetRaw.cashPlan || []), { ...p, id: uid('pl'), amount: num(p.amount), note: p.note.trim() }]); setP(null) }
  const pts = F.points.map((x) => ({ label: `${+x.d.slice(8)}/${+x.d.slice(5, 7)}`, tip: dmy(x.d), values: [x.base, x.cons], note: [x.rec ? `chi định kỳ −${$(x.rec)}` : '', x.plan ? `kế hoạch ${x.plan > 0 ? '+' : '−'}${$(Math.abs(x.plan))}` : ''].filter(Boolean).join(' · ') }))
  const Tile = ({ l, v, sub, cls = 'text-white' }) => <div className="rounded-xl border border-white/10 bg-ink-900 p-3"><p className="text-xs text-zinc-400">{l}</p><p className={`mt-0.5 font-display text-xl font-bold ${cls}`}>{v}</p>{sub && <p className="text-[11px] text-zinc-500">{sub}</p>}</div>
  const chip = (on) => `rounded-full px-3 py-1 text-xs ${on ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`

  return (
    <div className="space-y-5">
      <Card title="Tiền đi đâu?">
        <div className="mb-4 flex flex-wrap items-center gap-2">{PERIODS.map(([k, l]) => <button key={k} onClick={() => setPeriod(k)} className={chip(period === k)}>{l}</button>)}<span className="ml-auto text-xs text-zinc-500">{dmy(from)} – {dmy(to)}</span></div>
        {W.inTotal || W.outTotal || W.adj ? <Waterfall steps={W.steps} /> : <p className="text-sm text-zinc-500">Chưa có khoản thu chi nào trong kỳ này.</p>}
        <p className="mt-3 text-sm text-zinc-300">Đầu kỳ có <b className="text-white">{$(W.open)}</b>, tiền vào <b className="text-emerald-400">+{$(W.inTotal)}</b>, tiền ra <b className="text-red-300">−{$(W.outTotal)}</b>{W.adj ? <>, điều chỉnh đối soát {W.adj > 0 ? '+' : '−'}{$(Math.abs(W.adj))}</> : null} → cuối kỳ còn <b className={W.close < 0 ? 'text-red-400' : 'text-white'}>{$(W.close)}</b>{W.close - W.open !== 0 && <> ({W.close > W.open ? 'tăng' : 'giảm'} {$(Math.abs(W.close - W.open))})</>}.</p>
      </Card>

      <Card title="Dự báo tiền sắp tới (ước tính)">
        <div className="mb-3 flex flex-wrap items-center gap-2">{[30, 60, 90].map((d) => <button key={d} onClick={() => setDays(d)} className={chip(days === d)}>{d} ngày</button>)}</div>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile l="Tổng tiền hôm nay" v={$(F.start)} cls={F.start < 0 ? 'text-red-400' : 'text-white'} sub="tiền mặt + ngân hàng" />
          <Tile l="Thấp nhất dự kiến" v={$(F.minBase.v)} cls={F.minBase.v < 0 ? 'text-red-400' : F.minBase.v < F.fixedMonthly ? 'text-amber-300' : 'text-white'} sub={`ngày ${dmy(F.minBase.d)}`} />
          <Tile l={`Sau ${days} ngày (bình thường)`} v={$(F.endBase)} cls={F.endBase < 0 ? 'text-red-400' : 'text-white'} />
          <Tile l="Nếu không bán được gì" v={F.runway != null ? `đủ ${F.runway} ngày` : `đủ > ${days} ngày`} cls={F.runway != null && F.runway < 30 ? 'text-red-400' : 'text-emerald-400'} sub="chỉ trả chi phí cố định + kế hoạch" />
        </div>
        <LineChart points={pts} series={[{ name: 'Bình thường', color: COLORS.base }, { name: 'Không bán được gì', color: COLORS.cons, dash: true }]}
          refs={F.fixedMonthly > 0 ? [{ v: F.fixedMonthly, label: `dự phòng 1 tháng ${vndShort(F.fixedMonthly)}` }] : []} fmt={$} fmtShort={vndShort} />
        <details className="mt-3 text-sm"><summary className="cursor-pointer text-accent">Cách tính & bảng số liệu</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-zinc-400">
            <li><b className="text-zinc-200">Bình thường</b>: mỗi ngày thu thêm trung bình <b className="text-zinc-200">{$(F.avgIn)}</b> tiền bán hàng và chi trung bình <b className="text-zinc-200">{$(F.avgOut)}</b> chi biến đổi (nhựa, vật tư, ship, quảng cáo…), tính từ {F.span} ngày gần nhất; cộng chi phí định kỳ đúng ngày trả ({$(F.recTotal)} trong {days} ngày) và khoản đã lên kế hoạch.</li>
            <li><b className="text-zinc-200">Không bán được gì</b>: chỉ trừ chi phí định kỳ và kế hoạch – cho biết tiền hiện có cầm cự được bao lâu.</li>
            <li>Không tính mua máy móc, trả nợ vay (trừ khi bạn thêm vào kế hoạch bên dưới). Khách còn nợ {$(F.receivable)}: thu được thì tiền thực tế cao hơn.</li>
            {F.overdue > 0 && <li className="text-amber-300">Có {$(F.overdue)} chi phí định kỳ đã đến hạn mà chưa ghi sổ – đã tính là phải trả ngay.</li>}
            {F.thin && <li className="text-amber-300">Mới có {F.span} ngày dữ liệu nên dự báo còn thô; càng ghi sổ lâu càng chính xác.</li>}
          </ul>
          <table className="mt-3 w-full text-xs"><thead><tr className="text-left text-zinc-500"><th className="py-1">Ngày</th><th className="py-1 text-right">Bình thường</th><th className="py-1 text-right">Không bán được gì</th><th className="py-1 pl-3">Ghi chú</th></tr></thead>
            <tbody>{F.points.filter((x, i) => i % 7 === 0 || x.rec || x.plan || i === F.points.length - 1).map((x) => <tr key={x.d} className="border-t border-white/5"><td className="py-1 text-zinc-400">{dmy(x.d)}</td><td className={`py-1 text-right ${x.base < 0 ? 'text-red-400' : 'text-zinc-200'}`}>{$(x.base)}</td><td className={`py-1 text-right ${x.cons < 0 ? 'text-red-400' : 'text-zinc-200'}`}>{$(x.cons)}</td><td className="py-1 pl-3 text-zinc-500">{[x.rec ? `định kỳ −${$(x.rec)}` : '', x.plan ? `kế hoạch ${x.plan > 0 ? '+' : '−'}${$(Math.abs(x.plan))}` : ''].filter(Boolean).join(' · ')}</td></tr>)}</tbody></table>
        </details>
      </Card>

      <Card title="Khoản sắp thu / sắp chi đã biết">
        <p className="mb-3 text-xs text-zinc-400">Thêm các khoản lớn bạn đã biết trước để dự báo sát hơn: mua máy in mới, trả nợ vay, đóng tiền cọc mặt bằng, khách hẹn trả tiền… Khoản đã qua ngày tự ẩn khỏi dự báo (không ghi vào sổ – khi tiền thật vào/ra hãy ghi ở Thu chi).</p>
        {plans.length > 0 && <ul className="mb-3 space-y-1.5 text-sm">{plans.map((x) => <li key={x.id} className={`flex flex-wrap items-center gap-3 rounded-lg bg-ink-900 px-3 py-2 ${x.date <= today() ? 'opacity-50' : ''}`}><span className="text-zinc-400">{dmy(x.date)}</span><span className="text-zinc-200">{x.note}</span><b className={`ml-auto ${x.type === 'in' ? 'text-emerald-400' : 'text-red-300'}`}>{x.type === 'in' ? '+' : '−'}{$(x.amount)}</b><button onClick={() => savePlans((wsetRaw.cashPlan || []).filter((y) => y.id !== x.id))} className="text-xs text-zinc-500 hover:text-red-400">Xóa</button></li>)}</ul>}
        {p ? (
          <div className="grid gap-2 sm:grid-cols-[9rem_8rem_9rem_1fr_auto]">
            <input type="date" value={p.date} min={addDays(today(), 1)} onChange={(e) => setP({ ...p, date: e.target.value })} className={inp} />
            <select value={p.type} onChange={(e) => setP({ ...p, type: e.target.value })} className={inp}><option value="out">Sắp chi</option><option value="in">Sắp thu</option></select>
            <input type="number" min="0" step="100000" value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} placeholder="Số tiền" className={inp} />
            <input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="VD: Mua máy in Bambu A1" className={inp} />
            <div className="flex gap-2"><button onClick={addPlan} className={btn}>Thêm</button><button onClick={() => setP(null)} className={btn2}>Hủy</button></div>
          </div>) : <button onClick={() => setP({ date: addDays(today(), 7), type: 'out', amount: '', note: '' })} className={btn2}>+ Thêm khoản sắp thu / chi</button>}
      </Card>
    </div>
  )
}
