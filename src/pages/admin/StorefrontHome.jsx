import { Link } from 'react-router-dom'
import { Bell, ExternalLink, Eye, Gift, Images, Megaphone, Newspaper, Palette, ShoppingBag, Star, TicketPercent, Wallet } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { vnDay } from '../../lib/stats.js'
import { promoState } from '../../lib/promo.js'
import { pickSeason } from '../../lib/season.js'
import { tierOnOf } from '../../lib/product.js'
import { Kpi } from './wui.jsx'

/** Tổng quan trang bán hàng: tình trạng + số nhanh + lối tắt tới mọi phần cài đặt của trang khách */
export default function StorefrontHome() {
  const [st] = useStore('settings'), [stats] = useStore('stats'), [orders] = useStore('orders'), [promos] = useStore('promos'), [rs] = useStore('restock'), [rv] = useStore('reviews')
  const day = (k) => vnDay(new Date(Date.now() - k * 864e5)), byId = new Map(stats.map((r) => [r.id, r])), n = (v) => +v || 0
  const uv = (ks) => ks.reduce((t, k) => t + n(byId.get('d-' + k)?.uv), 0), week = [0, 1, 2, 3, 4, 5, 6].map(day)
  const web = orders.filter((o) => !o.manual && !o.external && o.createdAt && vnDay(new Date(o.createdAt)) === day(0))
  const livePromos = promos.filter((p) => promoState(p) === 'live').length, wait = rs.filter((r) => r.state === 'wait').length
  const season = pickSeason(st.season || {}), closed = !!st.shopClosed
  const loyal = [tierOnOf(st) && 'mua nhiều', st.ptOn !== false && 'điểm thưởng', st.refOn !== false && 'mã giới thiệu'].filter(Boolean)
  const parts = [
    ['/admin/look', Palette, 'Giao diện', season ? `Dịp lễ đang hiện: ${season.name}` : 'Thanh thông báo, hiệu ứng dịp lễ, lượt bán, lưu ý in 3D'],
    ['/admin/notice', Megaphone, 'Thông báo & mở bán', closed ? 'Đang TẠM NGƯNG nhận đơn' : 'Đang mở bán · tạm ngưng nhận đơn, Telegram'],
    ['/admin/payship', Wallet, 'Thanh toán & giao hàng', 'Tài khoản nhận tiền, cọc COD, SePay, phí ship'],
    ['/admin/promos', TicketPercent, 'Khuyến mãi', `${livePromos} mã đang chạy`],
    ['/admin/loyalty', Gift, 'Khách thân thiết & mua nhiều', loyal.length ? `Đang bật: ${loyal.join(', ')}` : 'Đang tắt hết'],
    ['/admin/restock', Bell, 'Khách chờ hàng', wait ? `${wait} khách đang chờ báo có hàng` : 'Chưa có khách chờ'],
    ['/admin/reviews', Star, 'Đánh giá sản phẩm', (() => { const w = rv.filter((r) => r.state === 'wait').length; return w ? `${w} đánh giá chờ duyệt` : 'Duyệt, ẩn, trả lời đánh giá của khách' })()],
    ['/admin/analytics', Eye, 'Lượt truy cập', 'Khách đến từ đâu, thiết bị, phễu mua hàng'],
    ['/admin/posts', Newspaper, 'Bài viết', 'Tin tức, hướng dẫn'],
    ['/admin/showcase', Images, 'Thư viện & đánh giá', 'Ảnh sản phẩm thực tế, đánh giá của khách'],
  ]
  return (
    <div className="max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="font-display text-3xl font-bold text-white">Quản lý trang bán hàng</h1><p className="text-sm text-zinc-500">Mọi thứ khách nhìn thấy trên web, gom ở một chỗ.</p></div>
        <a href="/" target="_blank" rel="noreferrer" className="flex items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-sm text-zinc-200 hover:border-accent"><ExternalLink size={15} />Xem trang bán hàng</a>
      </div>
      <p className={`flex items-center gap-2 rounded-xl border p-3 text-sm ${closed ? 'border-red-500/40 bg-red-500/10 text-red-200' : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'}`}><ShoppingBag size={17} />{closed ? <>Shop đang <b>tạm ngưng nhận đơn</b>. <Link to="/admin/notice" className="underline">Mở bán lại</Link></> : 'Shop đang mở bán bình thường.'}</p>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi big l="Khách hôm nay" v={uv([day(0)])} />
        <Kpi l="Khách 7 ngày" v={uv(week)} />
        <Kpi l="Đơn web hôm nay" v={web.length} />
        <Kpi l="Mã khuyến mãi đang chạy" v={livePromos} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{parts.map(([to, I, t, d]) => (
        <Link key={to} to={to} className="flex gap-3 rounded-2xl border border-white/10 bg-ink-800 p-4 transition hover:border-accent/60">
          <I size={22} className="mt-0.5 shrink-0 text-accent" /><span className="min-w-0"><span className="block font-semibold text-white">{t}</span><span className="block text-sm text-zinc-400">{d}</span></span>
        </Link>))}</div>
    </div>
  )
}
