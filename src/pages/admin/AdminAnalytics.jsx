import { useMemo, useState } from 'react'
import { useStore } from '../../lib/store.js'
import { addCounts, vnDay } from '../../lib/stats.js'
import { countSold } from '../../lib/sold.js'
import { Card, Kpi } from './wui.jsx'
import LineChart from '../../components/LineChart.jsx'
import Rank from '../../components/Rank.jsx'

const RANGES = [[7, '7 ngày'], [30, '30 ngày'], [90, '90 ngày']]
const COLORS = { uv: '#f2600c', pv: '#3aa8dd' } // cùng cặp màu đã kiểm tra tương phản ở Tài chính
const STEPS = [['view', 'Xem sản phẩm'], ['cart', 'Thêm vào giỏ'], ['checkout', 'Vào thanh toán'], ['order', 'Đặt hàng']]
const n = (x) => Number(x) || 0
const fmt = (x) => n(x).toLocaleString('vi-VN')
const keyAgo = (k) => vnDay(new Date(Date.now() - k * 864e5))
const top = (m, k = 8) => { const e = Object.entries(m || {}), t = e.reduce((s, [, v]) => s + n(v), 0); return e.sort((a, b) => b[1] - a[1]).slice(0, k).map(([key, v]) => ({ k: key, v: n(v), sub: t ? `${Math.round((v / t) * 100)}%` : '' })) }
const Delta = ({ a, b }) => (!b ? null : <span className={`ml-2 text-xs font-medium ${a >= b ? 'text-emerald-400' : 'text-red-400'}`}>{a >= b ? '▲' : '▼'} {Math.abs(Math.round(((a - b) / b) * 100))}%</span>)

/** Lượt truy cập web: khách, thiết bị, tỉnh/thành, nguồn, trang & sản phẩm xem nhiều, phễu mua hàng, từ khóa tìm (src/lib/stats.js, migration 016) */
export default function AdminAnalytics() {
  const [rows] = useStore('stats'), [products] = useStore('products'), [orders] = useStore('orders'), [days, setDays] = useState(30)
  const v = useMemo(() => {
    const byId = new Map(rows.map((r) => [r.id, r]))
    const keys = (from, cnt) => Array.from({ length: cnt }, (_, i) => keyAgo(from + cnt - 1 - i)) // cũ → mới
    const cur = keys(0, days), prev = keys(days, days)
    const sum = (ks) => ks.reduce((a, k) => (byId.has('d-' + k) ? addCounts(a, byId.get('d-' + k)) : a), {})
    const s = sum(cur), p = sum(prev)
    const sold = countSold(orders.filter((o) => { const d = o.createdAt && vnDay(new Date(o.createdAt)); return d && d >= cur[0] }))
    const prods = top(s.pp, 10).map((r) => { const pr = products.find((x) => x.id === r.k), b = sold[r.k] || 0; return { ...r, k: pr?.name || 'Sản phẩm đã xóa', sub: `${b} mua · ${r.v ? Math.round((b / r.v) * 1000) / 10 : 0}%` } })
    return { s, p, prods, chart: cur.map((k) => { const d = byId.get('d-' + k) || {}; return { label: k.slice(8) + '/' + k.slice(5, 7), values: [n(d.uv), n(d.pv)] } }), first: rows.map((r) => r.id.slice(2)).sort()[0] }
  }, [rows, products, orders, days])
  const { s, p } = v, f = s.fun || {}, hours = Array.from({ length: 24 }, (_, h) => n(s.h?.[h])), hMax = Math.max(1, ...hours)
  const rate = (o, ses) => (ses ? Math.round((n(o) / ses) * 1000) / 10 : 0)
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-display text-3xl font-bold text-white">Lượt truy cập</h1>
          <p className="mt-1 text-sm text-zinc-400">Không lưu IP hay thông tin từng người, chỉ đếm gộp theo ngày. Lượt vào của admin, thành viên xưởng và robot không tính.{v.first && ` Có số liệu từ ${v.first.split('-').reverse().join('/')}.`}</p></div>
        <div className="flex rounded-lg border border-white/10 p-0.5">{RANGES.map(([d, l]) => <button key={d} onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-md px-3 py-1.5 text-sm ${days === d ? 'bg-white/10 text-white' : 'text-zinc-400 hover:text-white'}`}>{l}</button>)}</div>
      </div>
      {!rows.length && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">Chưa có số liệu. Trên web thật cần chạy file <b>supabase/migrations/016_visit_stats.sql</b> trong Supabase → SQL Editor; sau đó mỗi lượt khách vào web sẽ được đếm (vài phút sau là thấy).</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi big l={`Khách (${days} ngày)`} v={<>{fmt(s.uv)}<Delta a={n(s.uv)} b={n(p.uv)} /></>} />
        <Kpi l="Lượt xem trang" v={<>{fmt(s.pv)}<Delta a={n(s.pv)} b={n(p.pv)} /></>} />
        <Kpi l="Lượt ghé (phiên)" v={<>{fmt(s.ses)}<Delta a={n(s.ses)} b={n(p.ses)} /></>} />
        <Kpi l="Đơn đặt trên web" v={<>{fmt(f.order)}<Delta a={n(f.order)} b={n(p.fun?.order)} /></>} />
        <Kpi l="Tỷ lệ đặt hàng / lượt ghé" v={<>{rate(f.order, n(s.ses))}%</>} />
      </div>
      <p className="-mt-2 text-xs text-zinc-500">▲▼ so với {days} ngày trước đó. "Khách" = số máy khác nhau mỗi ngày, cộng các ngày lại (1 người vào 3 ngày tính 3).</p>

      <Card title="Khách và lượt xem theo ngày">
        <LineChart points={v.chart} series={[{ name: 'Khách', color: COLORS.uv }, { name: 'Lượt xem', color: COLORS.pv, dash: true }]} fmt={fmt} />
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Phễu mua hàng (tính theo lượt ghé)">
          <ol className="space-y-3">{STEPS.map(([k, l], i) => { const c = n(f[k]), base = n(f.view), prevC = i ? n(f[STEPS[i - 1][0]]) : c; return (
            <li key={k} className="text-sm">
              <div className="flex justify-between gap-3"><span className="text-zinc-200">{i + 1}. {l}</span><span className="text-white">{fmt(c)}{i > 0 && prevC > 0 && <small className="ml-2 text-zinc-500">giữ lại {Math.round((c / prevC) * 100)}%</small>}</span></div>
              <div className="mt-1 h-2.5 rounded-full bg-white/5"><div className="h-full rounded-full bg-accent" style={{ width: `${base ? Math.max(2, (c / base) * 100) : 0}%` }} /></div>
            </li>) })}</ol>
          <p className="mt-3 text-xs text-zinc-500">Bước nào "giữ lại" thấp là chỗ khách hay bỏ ngang (vd thêm giỏ nhiều mà ít vào thanh toán → xem lại phí ship, giá).</p>
        </Card>
        <Card title="Giờ khách vào (giờ Việt Nam)">
          <div className="flex h-36 items-end gap-0.5" role="img" aria-label="Biểu đồ lượt xem theo giờ">{hours.map((c, h) => <div key={h} title={`${h}h: ${fmt(c)} lượt xem`} className="flex-1 rounded-t bg-accent/80 hover:bg-accent" style={{ height: `${Math.max(2, (c / hMax) * 100)}%` }} />)}</div>
          <div className="mt-1 flex justify-between text-[11px] text-zinc-500"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>23h</span></div>
          {hours.some(Boolean) && <p className="mt-2 text-sm text-zinc-300">Đông nhất lúc <b className="text-white">{hours.indexOf(hMax)}h</b> – nên đăng bài / chạy quảng cáo trước giờ này.</p>}
        </Card>
      </div>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Khách đến từ đâu"><Rank rows={top(s.src)} fmt={fmt} /></Card>
        <Card title="Tỉnh / thành (sơ bộ)"><Rank rows={top(s.reg)} fmt={fmt} empty="Chưa có (chỉ có trên web thật)" /><p className="mt-3 text-xs text-zinc-500">Khách dùng 4G hay bị nhà mạng báo về Hà Nội / TP.HCM dù ở tỉnh khác; dùng wifi thì đúng hơn.</p></Card>
        <Card title="Thiết bị"><Rank rows={top(s.dev)} fmt={fmt} /></Card>
        <Card title="Hệ điều hành"><Rank rows={top(s.os)} fmt={fmt} /></Card>
        <Card title="Mở web từ"><Rank rows={top(s.app)} fmt={fmt} /><p className="mt-3 text-xs text-zinc-500">Zalo / Facebook / TikTok = khách bấm link ngay trong app đó.</p></Card>
        <Card title="Trang xem nhiều"><Rank rows={top(s.page)} fmt={fmt} /></Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2"><Card title="Sản phẩm xem nhiều (số mua & tỷ lệ mua trong cùng khoảng ngày)"><Rank rows={v.prods} fmt={fmt} /><p className="mt-3 text-xs text-zinc-500">Xem nhiều mà tỷ lệ mua thấp → thử xem lại giá, ảnh, mô tả của món đó.</p></Card></div>
        <div className="space-y-5">
          <Card title="Khách tìm gì"><Rank rows={top(s.q)} fmt={fmt} /></Card>
          <Card title="Tìm mà không ra sản phẩm"><Rank rows={top(s.q0)} fmt={fmt} empty="Chưa có – khách tìm đều ra hàng" /><p className="mt-3 text-xs text-zinc-500">Gợi ý nên nhập thêm hàng gì, hoặc thêm từ đó vào tên / thông số sản phẩm.</p></Card>
        </div>
      </div>
    </div>
  )
}
