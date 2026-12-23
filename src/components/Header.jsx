import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react'
import { NAV } from '../data/site.js'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { useWish } from '../context/WishlistContext.jsx'
import { useStore } from '../lib/store.js'
import ThemeToggle from './ThemeToggle.jsx'
import { SeasonDeco } from './SeasonFx.jsx'
import { FestiveLights } from './FestivalDecoration.jsx'
import MobileMenu from './MobileMenu.jsx'

export function Logo({ deco }) {
  const [st] = useStore('settings')
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2 font-display text-lg font-bold text-white">
      {/* Biểu tượng 3 lớp xếp chồng */}
      <span className="relative flex h-8 w-8 flex-col justify-center gap-[3px] rounded-lg bg-accent p-1.5">
        <i className="h-[3px] rounded bg-onaccent" /><i className="h-[3px] rounded bg-onaccent" /><i className="h-[3px] rounded bg-onaccent" />
        {deco && <SeasonDeco />}
      </span>
      {st.storeName}
    </Link>
  )
}

/** Ô tìm sản phẩm: gõ rồi Enter → sang Cửa hàng với từ khóa */
function SearchBox({ onDone, className = '', auto }) {
  const nav = useNavigate(), [q, setQ] = useState('')
  const go = (e) => { e.preventDefault(); nav(q.trim() ? `/shop?q=${encodeURIComponent(q.trim())}` : '/shop'); setQ(''); onDone?.() }
  return (
    <form onSubmit={go} role="search" className={`relative ${className}`}>
      <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" />
      <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus={auto} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm"
        className="h-10 w-full rounded-full border border-white/10 bg-white/5 pl-9 pr-4 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-accent" />
    </form>
  )
}

export default function Header() {
  const [menu, setMenu] = useState(false), [find, setFind] = useState(false)
  const { count, setOpen } = useCart(), wish = useWish()
  const { user } = useAuth()
  const { pathname } = useLocation()
  useEffect(() => { setMenu(false); setFind(false) }, [pathname])
  const close = useCallback(() => setMenu(false), [])
  // Điện thoại: cuộn xuống thì ẩn đầu trang cho rộng chỗ, cuộn lên thì hiện lại (html.hdr-hidden để thanh lọc dính theo)
  const [hide, setHide] = useState(false)
  useEffect(() => {
    let last = scrollY, raf = 0
    const f = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const y = scrollY, d = y - last; if (Math.abs(d) > 6) { setHide(d > 0 && y > 160); last = y } }) }
    addEventListener('scroll', f, { passive: true }); return () => { cancelAnimationFrame(raf); removeEventListener('scroll', f) }
  }, [])
  const hidden = hide && !menu && !find
  useEffect(() => { document.documentElement.classList.toggle('hdr-hidden', hidden); return () => document.documentElement.classList.remove('hdr-hidden') }, [hidden])
  useEffect(() => setHide(false), [pathname])
  const link = ({ isActive }) => `relative whitespace-nowrap px-3 py-2 text-sm font-medium transition ${isActive ? 'text-white after:absolute after:inset-x-3 after:-bottom-[13px] after:h-0.5 after:rounded after:bg-accent' : 'text-zinc-400 hover:text-white'}`
  const icon = 'relative grid h-10 w-10 place-items-center rounded-full text-zinc-300 transition hover:bg-white/10 hover:text-white'

  return (
    <>
    <header className={`sticky top-0 z-40 border-b border-white/10 bg-ink-950/85 backdrop-blur-md transition-transform duration-300 ${hidden ? 'max-md:-translate-y-[calc(100%+1.5rem)]' : ''}`}>
      <div className="mx-auto flex h-16 max-w-site items-center gap-4 px-5">
        <Logo deco />
        <nav className="ml-2 hidden items-center lg:flex" aria-label="Menu chính">
          {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}>{n.label}</NavLink>)}
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <button onClick={() => setFind(!find)} aria-label="Tìm sản phẩm" aria-expanded={find} title="Tìm sản phẩm" className={`${icon} ${find ? 'bg-white/10 text-white' : ''}`}>{find ? <X size={20} /> : <Search size={20} />}</button>
          <ThemeToggle className="!h-10 !w-10 justify-center !rounded-full max-md:!hidden" />
          {(user?.role === 'admin' || user?.role === 'staff') && <Link to="/admin" className="ml-1 hidden whitespace-nowrap rounded-full bg-accent/15 px-3 py-1.5 text-sm font-medium text-accent hover:bg-accent/25 sm:block">Quản trị</Link>}
          <Link to="/yeu-thich" aria-label={`Yêu thích (${wish.ids.length})`} title="Sản phẩm yêu thích" className={`${icon} hidden sm:grid`}>
            <Heart size={20} />
            {wish.ids.length > 0 && <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-white/15 px-1 text-[10px] font-bold text-white">{wish.ids.length}</span>}
          </Link>
          <Link to={user ? '/account' : '/login'} aria-label={user ? 'Tài khoản' : 'Đăng nhập'} title={user ? user.name : 'Đăng nhập'} className={`${icon} max-md:hidden`}><User size={20} /></Link>
          <button onClick={() => setOpen(true)} aria-label={`Giỏ hàng (${count} món)`} className={`${icon} max-md:hidden`}>
            <ShoppingBag size={20} />
            {count > 0 && <span className="absolute right-0.5 top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-onaccent">{count}</span>}
          </button>
          <button onClick={() => setMenu(true)} aria-label="Mở menu" aria-expanded={menu} className={`${icon} lg:hidden`}><Menu size={22} /></button>
        </div>
      </div>
      <FestiveLights />
      {find && (
        <div className="border-t border-white/10 bg-ink-950/95 py-3">
          <SearchBox auto className="mx-auto max-w-2xl px-5" onDone={() => setFind(false)} />
        </div>
      )}
    </header>
    {/* Menu đặt ngoài header: header có backdrop-blur nên phần tử fixed bên trong sẽ bị kẹt theo header */}
    <MobileMenu open={menu} onClose={close} />
    </>
  )
}
