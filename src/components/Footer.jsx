import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Mail, MessageCircle, Phone } from 'lucide-react'
import { SITE } from '../data/site.js'
import { POLICIES } from '../data/pages.js'
import { Logo } from './Header.jsx'
import { useStore } from '../lib/store.js'
import { useSeason } from '../lib/season.js'

/** Cột chân trang: máy tính luôn mở; điện thoại bấm tiêu đề để mở / đóng cho gọn */
function Col({ title, children, h }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="max-sm:border-b max-sm:border-white/10">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`${h} flex w-full items-center justify-between max-sm:mb-0 max-sm:py-4 sm:pointer-events-none`}>
        {title}<ChevronDown size={18} className={`text-zinc-500 transition sm:hidden ${open ? 'rotate-180' : ''}`} />
      </button>
      <div className={`${open ? 'max-sm:pb-4' : 'max-sm:hidden'}`}>{children}</div>
    </div>
  )
}

export default function Footer() {
  const ss = useSeason(), [st] = useStore('settings'), [cats] = useStore('categories'), [products] = useStore('products')
  const shopCats = cats.filter((c) => products.some((p) => p.active && p.category === c.id)).slice(0, 5)
  const h = 'mb-4 text-sm font-semibold uppercase tracking-wider text-white', a = 'transition hover:text-accent'
  return (
    <footer className="relative mt-20 border-t border-white/10 bg-ink-900">
      {ss?.fx.accent && <i className="absolute inset-x-0 -top-px h-0.5 bg-gradient-to-r from-transparent via-accent to-transparent" />}
      <div className="mx-auto grid max-w-site gap-10 px-5 py-12 max-sm:gap-0 max-sm:py-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="max-sm:mb-4">
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-zinc-400">{SITE.tagline} – làm cẩn thận từng lớp tại xưởng, giao hàng toàn quốc.</p>
        </div>
        <Col h={h} title="Mua sắm">
          <ul className="space-y-2.5 text-sm text-zinc-400">
            <li><Link to="/shop" className={a}>Tất cả sản phẩm</Link></li>
            {shopCats.map((c) => <li key={c.id}><Link to={`/shop?cat=${c.id}`} className={a}>{c.label}</Link></li>)}
          </ul>
        </Col>
        <Col h={h} title="Hỗ trợ">
          <ul className="space-y-2.5 text-sm text-zinc-400">
            <li><Link to="/tra-cuu" className={a}>Tra cứu đơn hàng</Link></li>
            <li><Link to="/faq" className={a}>Câu hỏi thường gặp</Link></li>
            {POLICIES.map((p) => <li key={p.slug}><Link to={`/chinh-sach/${p.slug}`} className={a}>{p.title}</Link></li>)}
          </ul>
        </Col>
        <Col h={h} title="Liên hệ">
          <ul className="space-y-3 text-sm text-zinc-400">
            {st.phone && <li><a href={`tel:${st.phone.replace(/[^\d+]/g, '')}`} className={`flex items-center gap-2.5 ${a}`}><Phone size={16} className="text-accent" />{st.phone}</a></li>}
            {st.email && <li><a href={`mailto:${st.email}`} className={`flex items-center gap-2.5 ${a}`}><Mail size={16} className="text-accent" />{st.email}</a></li>}
            <li><a href={st.zalo || SITE.zalo} target="_blank" rel="noreferrer" className={`flex items-center gap-2.5 ${a}`}><MessageCircle size={16} className="text-accent" />Nhắn tin Zalo</a></li>
            <li><Link to="/lien-he" className={a}>Gửi lời nhắn cho shop →</Link></li>
          </ul>
        </Col>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-site flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} {st.storeName}. Mọi quyền được bảo lưu.</span>
          <span className="flex gap-4"><Link to="/tin-tuc" className={a}>Tin tức</Link><Link to="/thu-vien" className={a}>Thư viện</Link></span>
        </div>
      </div>
    </footer>
  )
}
