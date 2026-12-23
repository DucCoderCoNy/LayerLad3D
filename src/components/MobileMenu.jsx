import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { BookOpen, Download, Share, ChevronRight, Gamepad2, Heart, Home, Images, KeyRound, Mail, MessageCircle, Newspaper, PackageSearch, Phone, Shapes, ShieldCheck, Store, User, X } from 'lucide-react'
import { useStore } from '../lib/store.js'
import { useAuth } from '../context/AuthContext.jsx'
import { useWish } from '../context/WishlistContext.jsx'
import { SITE } from '../data/site.js'
import ThemeToggle from './ThemeToggle.jsx'
import SearchSuggest from './SearchSuggest.jsx'
import { install, useInstall } from '../lib/install.js'

const NAV_ICON = { '/': Home, '/shop': Store, '/tin-tuc': Newspaper, '/thu-vien': Images, '/tra-cuu': PackageSearch, '/lien-he': Mail }
const CAT_ICON = { keychain: KeyRound, study: BookOpen, toy: Gamepad2 }
const NAV = [['/', 'Trang chủ'], ['/shop', 'Cửa hàng'], ['/tra-cuu', 'Tra cứu đơn'], ['/tin-tuc', 'Tin tức'], ['/thu-vien', 'Thư viện'], ['/lien-he', 'Liên hệ']]

/** Menu trượt từ cạnh phải (điện thoại / máy tính bảng): tìm kiếm, danh mục, tài khoản, gọi / Zalo, đổi giao diện */
export default function MobileMenu({ open, onClose }) {
  const [st] = useStore('settings'), [cats] = useStore('categories'), [products] = useStore('products')
  const { user } = useAuth(), wish = useWish()
  const can = useInstall(), [iosHelp, setIosHelp] = useState(false)
  const shopCats = cats.filter((c) => products.some((p) => p.active && p.category === c.id))
  const tel = (st.phone || '').replace(/[^\d+]/g, '')
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose()
    document.documentElement.style.overflow = 'hidden'; addEventListener('keydown', k)
    return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', k) }
  }, [open, onClose])
  const row = 'flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition'
  return (
    <div className={`fixed inset-0 z-[60] lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <div onClick={onClose} className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`} />
      <aside role="dialog" aria-modal="true" aria-label="Menu" className={`absolute right-0 top-0 flex h-full w-[86%] max-w-sm flex-col bg-ink-950 shadow-2xl transition-transform duration-300 ${open ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="flex items-center justify-between border-b border-white/10 px-4 pb-3 pt-[max(.75rem,env(safe-area-inset-top))]">
          <Link to={user ? '/account' : '/login'} onClick={onClose} className="flex min-w-0 items-center gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent/15 text-accent"><User size={20} /></span>
            <span className="min-w-0"><b className="block truncate text-white">{user ? user.name : 'Đăng nhập / Đăng ký'}</b><small className="text-zinc-500">{user ? 'Xem tài khoản & đơn hàng' : 'Theo dõi đơn, lưu địa chỉ'}</small></span>
          </Link>
          <button onClick={onClose} aria-label="Đóng menu" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-300 hover:bg-white/10"><X size={22} /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3">
          <SearchSuggest className="mb-3" onDone={onClose} />
          <nav aria-label="Menu chính">{NAV.map(([to, l]) => { const I = NAV_ICON[to]; return (
            <NavLink key={to} to={to} end={to === '/'} onClick={onClose} className={({ isActive }) => `${row} ${isActive ? 'bg-accent/10 text-accent' : 'text-zinc-200 hover:bg-white/5'}`}><I size={19} />{l}</NavLink>) })}
          </nav>
          {shopCats.length > 0 && <>
            <p className="mt-4 px-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">Danh mục</p>
            <div className="mt-2 grid grid-cols-2 gap-2">{shopCats.map((c) => { const I = CAT_ICON[c.id] || Shapes; return (
              <Link key={c.id} to={`/shop?cat=${c.id}`} onClick={onClose} className="flex items-center gap-2 rounded-xl border border-white/10 bg-ink-800 px-3 py-2.5 text-sm text-zinc-200 hover:border-accent/50"><I size={17} className="shrink-0 text-accent" /><span className="line-clamp-2">{c.label}</span></Link>) })}
            </div></>}
          <div className="mt-4 space-y-1 border-t border-white/10 pt-3">
            <Link to="/yeu-thich" onClick={onClose} className={`${row} text-zinc-200 hover:bg-white/5`}><Heart size={19} />Sản phẩm yêu thích{wish.ids.length > 0 && <span className="ml-auto rounded-full bg-white/10 px-2 text-xs">{wish.ids.length}</span>}</Link>
            <Link to="/faq" onClick={onClose} className={`${row} text-zinc-200 hover:bg-white/5`}><ShieldCheck size={19} />Hỏi đáp & chính sách<ChevronRight size={16} className="ml-auto text-zinc-500" /></Link>
            {(user?.role === 'admin' || user?.role === 'staff') && <Link to="/admin" onClick={onClose} className={`${row} text-accent hover:bg-white/5`}><Store size={19} />Quản trị</Link>}
            <ThemeToggle label className={`${row} w-full !text-zinc-200`} />
            {can && <button type="button" onClick={() => (can === 'prompt' ? install() : setIosHelp(!iosHelp))} className={`${row} w-full text-zinc-200 hover:bg-white/5`}><Download size={19} />Cài ứng dụng LayerLab<span className="ml-auto rounded-full bg-accent/15 px-2 py-0.5 text-[11px] text-accent">Mới</span></button>}
            {iosHelp && <p className="mx-3 rounded-xl bg-white/5 p-3 text-sm leading-relaxed text-zinc-300">Trên iPhone: bấm nút <Share size={14} className="inline align-[-2px]" /> <b>Chia sẻ</b> ở thanh dưới của Safari → chọn <b>“Thêm vào MH chính”</b>. Lần sau mở web bằng biểu tượng LayerLab như một ứng dụng.</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-white/10 p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {tel && <a href={`tel:${tel}`} className="flex items-center justify-center gap-2 rounded-xl bg-neon py-3 text-sm font-semibold text-onaccent"><Phone size={17} />Gọi shop</a>}
          <a href={st.zalo || SITE.zalo} target="_blank" rel="noreferrer" className={`flex items-center justify-center gap-2 rounded-xl bg-[#0068ff] py-3 text-sm font-semibold text-paper ${tel ? '' : 'col-span-2'}`}><MessageCircle size={17} />Chat Zalo</a>
        </div>
      </aside>
    </div>
  )
}
