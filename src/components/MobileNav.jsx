import { NavLink, useLocation } from 'react-router-dom'
import { Home, PackageSearch, ShoppingBag, Store, User } from 'lucide-react'
import { useCart } from '../context/CartContext.jsx'
import { useAuth } from '../context/AuthContext.jsx'

/** Thanh điều hướng dưới đáy màn hình (chỉ điện thoại), giống ứng dụng mua sắm.
 *  Ẩn ở trang thanh toán (có thanh Đặt hàng riêng) và nhường chỗ cho thanh mua hàng ở trang sản phẩm (class has-buybar). */
export default function MobileNav() {
  const { count, setOpen } = useCart(), { user } = useAuth(), { pathname } = useLocation()
  if (pathname === '/checkout') return null
  const item = (on) => `relative flex flex-1 flex-col items-center justify-center gap-0.5 pt-2 pb-1.5 text-[11px] font-medium transition ${on ? 'text-accent' : 'text-zinc-400 active:text-white'}`
  const L = ({ to, I, label, end }) => (
    <NavLink to={to} end={end} className={({ isActive }) => item(isActive)}>
      {({ isActive }) => <>{isActive && <i className="absolute top-0 h-0.5 w-8 rounded-b bg-accent" />}<I size={22} strokeWidth={isActive ? 2.3 : 1.8} />{label}</>}
    </NavLink>)
  return (
    <nav aria-label="Điều hướng nhanh" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-950/95 backdrop-blur-md transition-transform duration-300 md:hidden [.has-buybar_&]:translate-y-full">
      <div className="flex">
        <L to="/" end I={Home} label="Trang chủ" />
        <L to="/shop" I={Store} label="Cửa hàng" />
        <button type="button" onClick={() => setOpen(true)} aria-label={`Giỏ hàng (${count} món)`} className={item(false)}>
          <span className="relative"><ShoppingBag size={22} strokeWidth={1.8} />{count > 0 && <b className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-accent px-1 text-[10px] text-onaccent">{count > 99 ? '99+' : count}</b>}</span>Giỏ hàng
        </button>
        <L to="/tra-cuu" I={PackageSearch} label="Tra cứu" />
        <L to={user ? '/account' : '/login'} I={User} label={user ? 'Tài khoản' : 'Đăng nhập'} />
      </div>
    </nav>
  )
}
