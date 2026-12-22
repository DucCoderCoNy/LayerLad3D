import { useState } from 'react'
import { Link } from 'react-router-dom'
import { formatVND as $ } from '../../../data/products.js'
import { vndShort } from '../../../lib/cashplan.js'
import { num } from '../../../lib/workshop.js'
import { Field, btn, inp } from '../../../components/ui.jsx'
import { Card } from '../wui.jsx'

const LV_CLS = { be: 'bg-zinc-400', pay: 'bg-sky-400', grow: 'bg-emerald-400' }

/** Thanh tiến độ: doanh thu dự kiến tháng này so với 3 mốc (mốc là vạch nét đứt có tên) */
function Ladder({ G }) {
  const max = Math.max(G.pace, ...G.lv.map((l) => l.rev)) * 1.1 || 1, pos = (v) => `${Math.min(100, (v / max) * 100)}%`
  return (
    <div className="pt-11">
      <div className="relative h-4 rounded-full bg-white/10">
        <div className="absolute inset-y-0 left-0 rounded-full bg-accent/80" style={{ width: pos(G.M.revenue) }} title={`Đã bán: ${$(G.M.revenue)}`} />
        <div className="absolute inset-y-0 left-0 rounded-full border-2 border-dashed border-accent/60" style={{ width: pos(G.pace) }} title={`Dự kiến cả tháng: ${$(G.pace)}`} />
        {G.lv.map((l, i) => { const p = (l.rev / max) * 100, anchor = p > 80 ? '-translate-x-full' : p < 15 ? '' : '-translate-x-1/2'; return (
          <div key={l.key} className="absolute bottom-0" style={{ left: pos(l.rev), top: i % 2 ? '-2.6rem' : '-1.5rem' }}><span className={`absolute top-0 whitespace-nowrap text-[10px] text-zinc-400 ${anchor}`}>{l.label}</span><span className="absolute bottom-0 top-3.5 border-l-2 border-dashed border-zinc-300" /></div>) })}
      </div>
      <p className="mt-2 text-xs text-zinc-400"><i className="mr-1 inline-block h-2 w-3 rounded-sm bg-accent/80" />đã bán {$(G.M.revenue)} ({G.dayN}/{G.dim} ngày) · <i className="mx-1 inline-block h-2 w-3 rounded-sm border border-dashed border-accent" />dự kiến cả tháng nếu giữ tốc độ: <b className="text-white">{$(G.pace)}</b></p>
    </div>
  )
}

/** Thẻ tóm tắt ở tab Tổng quan */
export function GrowthMini({ G }) {
  return (
    <Card title="Mốc doanh thu mỗi tháng">
      {!G.ready ? <p className="text-sm text-amber-300">{G.reason}</p> : (
        <div className="space-y-2 text-sm">
          {G.lv.map((l) => { const ok = G.pace >= l.rev; return <div key={l.key} className="flex items-center gap-3"><i className={`h-2.5 w-2.5 rounded-full ${LV_CLS[l.key]}`} /><span className="text-zinc-300">{l.label}</span><b className="ml-auto text-white">{$(l.rev)}</b><span className={`w-24 text-right text-xs ${ok ? 'text-emerald-400' : 'text-zinc-500'}`}>{ok ? '✓ dự kiến đạt' : `thiếu ${vndShort(l.rev - G.pace)}`}</span></div> })}
          <Ladder G={G} />
        </div>)}
      <Link to="/admin/finance?tab=grow" className="mt-3 inline-block text-sm text-accent">Xem cách tính & đặt lương, quỹ phát triển →</Link>
    </Card>
  )
}

/** Tab "Mục tiêu phát triển": doanh thu cần mỗi tháng để hòa vốn → đủ lương → phát triển bền vững */
export default function GrowthTab({ G, wsetRaw, setWset }) {
  const g0 = wsetRaw.growth || {}, [g, setG] = useState({ salary: g0.salary || '', fund: g0.fund || '', debtMonths: g0.debtMonths || 12 }), [saved, setSaved] = useState(false)
  const save = () => { setWset({ ...wsetRaw, growth: { salary: num(g.salary), fund: num(g.fund), debtMonths: Math.max(1, Math.round(num(g.debtMonths)) || 12) } }); setSaved(true) }
  const set = (k, v) => { setSaved(false); setG({ ...g, [k]: v }) }
  const cost = G.ready ? [['Chi phí cố định', G.fixed, G.fixedFromRec ? 'từ Chi phí định kỳ' : 'trung bình 3 tháng (chưa khai Chi phí định kỳ)'], ['Chi vận hành khác', G.otherM, 'quảng cáo, vật tư, bảo trì… trung bình 3 tháng'], ['Lương', G.salary, 'bạn đặt bên dưới'], ['Trả dần nợ vay', G.debtM, G.debt ? `nợ ${$(G.debt)} chia ${G.debtMonths} tháng` : 'không có nợ'], ['Quỹ phát triển', G.fund, 'để dành mua máy, mở rộng']] : []
  return (
    <div className="space-y-5">
      <Card title="Doanh thu cần mỗi tháng">
        {!G.ready ? <p className="text-sm text-amber-300">{G.reason}</p> : (<>
          <p className="text-sm text-zinc-300">Theo 90 ngày gần nhất, mỗi <b className="text-white">100.000₫</b> doanh thu còn giữ lại <b className="text-accent">{$(Math.round(G.keep * 100000))}</b> sau khi trừ giá vốn (nhựa, điện, máy), ship thực trả và phí sàn. Phần giữ lại này phải gánh chi phí cố định, lương và quỹ phát triển.</p>
          <div className="mt-4 grid gap-3 lg:grid-cols-3">
            {G.lv.map((l) => { const ok = G.pace >= l.rev; return (
              <div key={l.key} className={`rounded-xl border p-4 ${ok ? 'border-emerald-500/40 bg-emerald-500/5' : 'border-white/10 bg-ink-900'}`}>
                <p className="flex items-center gap-2 text-sm font-semibold text-white"><i className={`h-2.5 w-2.5 rounded-full ${LV_CLS[l.key]}`} />{l.label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-white">{$(l.rev)}<span className="text-sm font-normal text-zinc-500"> / tháng</span></p>
                <p className="text-xs text-zinc-400">≈ {$(l.perDay)} / ngày{l.orders ? ` · khoảng ${l.orders} đơn / tháng (đơn trung bình ${$(G.aov)})` : ''}</p>
                <p className="mt-2 text-xs text-zinc-500">{l.hint}. Cần gánh {$(l.need)} / tháng.</p>
                <p className={`mt-2 text-xs font-medium ${ok ? 'text-emerald-400' : 'text-amber-300'}`}>{ok ? '✓ Tháng này dự kiến đạt' : `Tháng này dự kiến còn thiếu ${$(l.rev - G.pace)}`}</p>
              </div>) })}
          </div>
          <Ladder G={G} />
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <div><p className="mb-2 text-xs font-semibold text-zinc-300">Mỗi tháng xưởng phải gánh</p>
              <table className="w-full text-sm"><tbody>{cost.map(([l, v, s]) => <tr key={l} className="border-t border-white/5"><td className="py-1.5 text-zinc-300">{l}<small className="block text-[11px] text-zinc-500">{s}</small></td><td className="py-1.5 text-right text-white">{$(v)}</td></tr>)}
                <tr className="border-t border-white/15"><td className="py-1.5 font-semibold text-white">Tổng (mốc phát triển)</td><td className="py-1.5 text-right font-semibold text-white">{$(G.lv[2].need)}</td></tr></tbody></table></div>
            <div><p className="mb-2 text-xs font-semibold text-zinc-300">Cách hạ mốc "Phát triển bền vững" ({$(G.lv[2].rev)})</p>
              <p className="mb-2 text-xs text-zinc-400">Hiện cần bán khoảng <b className="text-white">{G.lv[2].orders ?? '—'} đơn / tháng</b> (hàng trị giá {$(G.lv[2].rev)}).</p>
              <ul className="space-y-1.5 text-sm">{G.tips.map((t) => <li key={t.label} className="rounded-lg bg-ink-900 px-3 py-2 text-zinc-300">{t.label} → chỉ cần khoảng <b className="text-emerald-400">{t.orders ?? '—'} đơn</b> <span className="text-xs text-zinc-500">({t.orders != null && G.lv[2].orders != null ? `bớt ${G.lv[2].orders - t.orders} đơn, ` : ''}hàng trị giá {$(t.goods)} theo giá cũ)</span></li>)}</ul>
              <p className="mt-2 text-[11px] text-zinc-500">Tăng giá có tác dụng mạnh vì toàn bộ phần tăng thêm là lãi (giả sử khách vẫn mua như cũ). Xem món lãi thấp ở tab Lãi từng món.</p></div>
          </div>
        </>)}
      </Card>
      <Card title="Lương & quỹ phát triển">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Lương mong muốn mỗi tháng (₫) – tổng cho người làm, kể cả mày"><input type="number" min="0" step="500000" value={g.salary} onChange={(e) => set('salary', e.target.value)} className={inp} /></Field>
          <Field label="Quỹ phát triển mỗi tháng (₫) – để dành mua máy, mở rộng"><input type="number" min="0" step="500000" value={g.fund} onChange={(e) => set('fund', e.target.value)} className={inp} /></Field>
          <Field label="Muốn trả hết nợ vay trong (tháng)"><input type="number" min="1" step="1" value={g.debtMonths} onChange={(e) => set('debtMonths', e.target.value)} className={inp} /></Field>
        </div>
        <p className="mt-2 text-xs text-zinc-500">Nếu đã khai lương ở Thu chi → Chi phí định kỳ (nhóm "Lương / thuê ngoài") thì lương đã nằm trong chi phí cố định, để ô Lương ở đây bằng 0 cho khỏi tính 2 lần.</p>
        <div className="mt-3 flex items-center gap-3"><button onClick={save} className={btn}>Lưu</button>{saved && <span className="text-sm text-emerald-400">✓ Đã lưu</span>}</div>
      </Card>
    </div>
  )
}
