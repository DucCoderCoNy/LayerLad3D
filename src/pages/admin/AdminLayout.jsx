import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, Star, Gift, Megaphone, Store, ChevronRight, ChevronDown, Search, Eye, Menu as MenuIcon, X, ClipboardCheck, Smartphone, BarChart3, Boxes, CalendarClock, CalendarDays, Contact, Images, Palette, Newspaper, Tags, Calculator, ClipboardList, FileUp, History, LifeBuoy, LayoutDashboard, Package, Printer, Settings, TicketPercent, Users, Video, Wallet } from 'lucide-react'
import { supa, useLoaded, useStore } from '../../lib/store.js'
import { syncSold } from '../../lib/sold.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { btn } from '../../components/ui.jsx'
import { startOrderSync } from '../../lib/bridge.js'
import { expireDeposits } from '../../lib/deposit.js'
import QuickSearch from './QuickSearch.jsx'
import { fold } from '../../lib/search.js'
import ThemeToggle from '../../components/ThemeToggle.jsx'
import { canAdmin, firstPath, isStaffUser, pathLevel, ROLE_LABEL } from '../../lib/perms.js'

startOrderSync() // đồng bộ 2 chiều đơn Bán hàng ↔ đơn xưởng (tiền, trạng thái) – xem src/lib/bridge.js

// Menu gom nhóm: mục có `items` là nhóm (rê chuột / bấm để xổ danh sách), mục không có là liên kết đơn
const MENU = [
  { to: '/admin/nhanh', label: 'Xem nhanh', icon: Smartphone },
  { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { label: 'Bán hàng', icon: ClipboardList, items: [['/admin/orders', 'Đơn hàng', ClipboardList], ['/admin/channel-orders', 'Đơn ngoài web', ClipboardList], ['/admin/receivables', 'Công nợ & thu tiền', Wallet], ['/admin/customers', 'Khách hàng', Contact], ['/admin/insights', 'Phân tích bán hàng', BarChart3], ['/admin/requests', 'Yêu cầu báo giá', FileUp], ['/admin/pack', 'Quay video đóng hàng', Video]] },
  { label: 'Quản lý trang bán hàng', icon: Store, items: [['/admin/storefront', 'Tổng quan trang bán hàng', LayoutDashboard], ['/admin/look', 'Giao diện', Palette], ['/admin/notice', 'Thông báo & mở bán', Megaphone], ['/admin/payship', 'Thanh toán & giao hàng', Wallet], ['/admin/promos', 'Khuyến mãi', TicketPercent], ['/admin/loyalty', 'Khách thân thiết & mua nhiều', Gift], ['/admin/restock', 'Khách chờ hàng', Bell], ['/admin/reviews', 'Đánh giá sản phẩm', Star], ['/admin/analytics', 'Lượt truy cập', Eye], ['/admin/posts', 'Bài viết', Newspaper], ['/admin/showcase', 'Thư viện & đánh giá', Images]] },
  { label: 'Sản phẩm', icon: Boxes, items: [['/admin/products', 'Sản phẩm', Boxes], ['/admin/categories', 'Danh mục', Tags], ['/admin/colors', 'Màu nhựa', Palette]] },
  { label: 'Xưởng in', icon: Printer, items: [['/admin/workshop-home', 'Tổng quan xưởng', LayoutDashboard], ['/admin/workshop-board', 'Bảng công việc', ClipboardList], ['/admin/workshop', 'Đơn xưởng', Printer], ['/admin/printers', 'Máy in', Printer], ['/admin/print-profiles', 'Thông số in nhựa', Palette], ['/admin/queue', 'Hàng đợi in', CalendarClock], ['/admin/calendar', 'Lịch in', CalendarDays]] },
  { label: 'Tài chính', icon: Wallet, items: [['/admin/finance', 'Tổng quan tài chính', BarChart3], ['/admin/cash', 'Thu chi', Wallet], ['/admin/mkt', 'Tiền từ sàn', Store], ['/admin/report', 'Báo cáo tháng', BarChart3], ['/admin/costing', 'Giá vốn & sao lưu', Calculator]] },
  { label: 'Kho', icon: Package, items: [['/admin/warehouse', 'Tổng quan kho', Package], ['/admin/stock', 'Kho nhựa & vật tư', Boxes], ['/admin/stocktake', 'Kiểm kho', ClipboardList], ['/admin/warehouse-log', 'Lịch sử xuất nhập', CalendarClock]] },
  { label: 'Hệ thống', icon: Settings, items: [['/admin/users', 'Người dùng & quyền', Users], ['/admin/activity', 'Nhật ký thao tác', History], ['/admin/restore', 'Khôi phục dữ liệu', LifeBuoy], ['/admin/settings', 'Cài đặt', Settings]] },
]

/** Nhóm menu: rê chuột (máy tính) hoặc bấm (điện thoại) để xổ danh sách. Danh sách dùng vị trí cố định nên không bị cắt bởi thanh cuộn. */
function Group({ g, badges = {} }) {
  const [pos, setPos] = useState(null), timer = useRef(null), { pathname } = useLocation()
  const active = g.items.some(([to]) => pathname.startsWith(to))
  const show = (el) => { clearTimeout(timer.current); const r = el.getBoundingClientRect(), wide = window.innerWidth >= 768; setPos(wide ? { top: Math.max(8, Math.min(r.top, window.innerHeight - g.items.length * 44 - 24)), left: r.right + 4 } : { top: r.bottom + 4, left: Math.max(8, r.left) }) }
  const hide = () => { timer.current = setTimeout(() => setPos(null), 150) }
  useEffect(() => setPos(null), [pathname])
  const Icon = g.icon
  return (
    <div onMouseEnter={(e) => show(e.currentTarget)} onMouseLeave={hide}>
      <button type="button" onClick={(e) => (pos ? setPos(null) : show(e.currentTarget.parentElement))} aria-expanded={!!pos}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm leading-tight ${active ? 'bg-white/10 font-semibold text-white' : 'text-zinc-300 hover:bg-white/10'}`}>
        <Icon size={18} className="shrink-0" /><span className="min-w-0">{g.label}</span>{g.items.some(([to]) => badges[to]) && <b className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-accent px-1 text-[11px] text-onaccent">{g.items.reduce((n, [to]) => n + (badges[to] || 0), 0)}</b>}<ChevronRight size={14} className="ml-auto hidden shrink-0 md:block" />
      </button>
      {pos && createPortal( // đưa ra <body>: cột menu trái là sticky nên nội dung trang (kệ máy in, thanh Lưu…) từng vẽ đè lên danh sách
        <div style={{ position: 'fixed', top: pos.top, left: pos.left }} onMouseEnter={() => clearTimeout(timer.current)} onMouseLeave={hide}
          className="z-[70] max-h-[calc(100vh-16px)] min-w-52 overflow-y-auto rounded-xl border border-white/10 bg-ink-800 p-1.5 shadow-2xl">
          {g.items.map(([to, l, I]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm ${isActive ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-200 hover:bg-white/10'}`}><I size={16} />{l}{badges[to] > 0 && <b className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] text-onaccent">{badges[to]}</b>}</NavLink>))}
        </div>, document.body)}
    </div>
  )
}

/** Điện thoại: menu trượt từ trái, nhóm gập lại (nhóm của trang đang mở tự mở sẵn), có ô tìm trang */
function MobileDrawer({ menu, badges, onClose, footer }) {
  useEffect(() => { const h = (e) => e.key === 'Escape' && onClose(); document.addEventListener('keydown', h); document.body.style.overflow = 'hidden'; return () => { document.removeEventListener('keydown', h); document.body.style.overflow = '' } }, [onClose])
  const { pathname } = useLocation(), [q, setQ] = useState('')
  const [open, setOpen] = useState(() => new Set(menu.filter((m) => m.items?.some(([to]) => pathname.startsWith(to))).map((m) => m.label)))
  const toggle = (l) => setOpen((o) => { const n = new Set(o); n.has(l) ? n.delete(l) : n.add(l); return n })
  const cls = ({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-3 text-[15px] ${isActive ? 'bg-accent font-semibold text-onaccent' : 'text-zinc-200 active:bg-white/10'}`
  const Badge = ({ n }) => (n > 0 ? <b className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] text-onaccent">{n}</b> : null)
  const f = fold(q.trim()), hits = f && menu.flatMap((m) => (m.items ? m.items.map(([to, l, I]) => [to, l, I, m.label]) : [[m.to, m.label, m.icon, '']])).filter(([, l, , g]) => fold(l + ' ' + g).includes(f))
  return (
    <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label="Menu quản trị">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <nav className="absolute inset-y-0 left-0 flex w-[85%] max-w-xs flex-col overflow-y-auto bg-ink-900 px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))] shadow-2xl">
        <div className="mb-2 flex items-center justify-between px-1"><Link to="/" className="font-display font-bold text-white">← Về cửa hàng</Link><button type="button" onClick={onClose} aria-label="Đóng menu" className="rounded-lg p-2 text-zinc-400"><X size={20} /></button></div>
        <label className="mb-2 flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3"><Search size={16} className="text-zinc-500" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm trang… (vd: nhựa, thu chi)" className="min-w-0 flex-1 bg-transparent py-2.5 text-white outline-none placeholder:text-zinc-500" /></label>
        {hits ? (hits.length ? hits.map(([to, l, I, g]) => <NavLink key={to} to={to} end={to === '/admin'} className={cls}><I size={17} /><span>{l}{g && <small className="block text-xs opacity-60">{g}</small>}</span><Badge n={badges[to]} /></NavLink>) : <p className="px-3 py-4 text-sm text-zinc-500">Không thấy trang nào.</p>)
          : menu.map((m) => (m.items ? (
          <div key={m.label}>
            <button type="button" onClick={() => toggle(m.label)} aria-expanded={open.has(m.label)} className="flex w-full items-center gap-3 rounded-lg px-3 py-3 text-left text-[15px] font-semibold text-zinc-300 active:bg-white/10"><m.icon size={18} />{m.label}<Badge n={m.items.reduce((s, [to]) => s + (badges[to] || 0), 0)} /><ChevronDown size={16} className={`shrink-0 text-zinc-500 transition-transform ${open.has(m.label) ? 'rotate-180' : ''} ${m.items.some(([to]) => badges[to]) ? '' : 'ml-auto'}`} /></button>
            {open.has(m.label) && <div className="mb-1 ml-4 border-l border-white/10 pl-2">{m.items.map(([to, l, I]) => <NavLink key={to} to={to} className={cls}><I size={17} />{l}<Badge n={badges[to]} /></NavLink>)}</div>}
          </div>
        ) : <NavLink key={m.to} to={m.to} end={m.end} className={cls}><m.icon size={18} />{m.label}</NavLink>))}
        <div className="mt-4 border-t border-white/10 px-3 pt-3">{footer}</div>
      </nav>
    </div>
  )
}

/** Điện thoại: thanh 5 nút dưới đáy (chỉ hiện trang được quyền vào); ẩn ở trang quay video cho camera rộng */
const TABS = [['/admin', 'Tổng quan', LayoutDashboard], ['/admin/orders', 'Đơn hàng', ClipboardList], ['/admin/pack', 'Quay video', Video], ['/admin/workshop-board', 'Xưởng', Printer]]
function AdminTabs({ user, fresh, onMenu }) {
  const cls = ({ isActive }) => `flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${isActive ? 'font-semibold text-accent' : 'text-zinc-400'}`
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-white/10 bg-ink-900/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Thanh điều hướng quản trị">
      {TABS.filter(([to]) => pathLevel(user, to) > 0).map(([to, l, I]) => <NavLink key={to} to={to} end={to === '/admin'} className={cls}><span className="relative"><I size={22} />{to === '/admin/orders' && fresh > 0 && <b className="absolute -right-2.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] text-onaccent">{fresh}</b>}</span>{l}</NavLink>)}
      <button type="button" onClick={onMenu} className="flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] text-zinc-400"><MenuIcon size={22} />Menu</button>
    </nav>
  )
}

/** Menu theo quyền: thành viên xưởng chỉ thấy trang thuộc khu được cấp (admin thấy hết) */
/** Tên trang đang mở (thanh trên cùng ở điện thoại) */
const pageTitle = (p) => { let best = ['', 'Quản trị']; for (const m of MENU) for (const [to, l] of m.items || [[m.to, m.label]]) if ((p === to || p.startsWith(to + '/') || (to !== '/admin' && p.startsWith(to))) && to.length > best[0].length) best = [to, l]; return p === '/admin' || p === '/admin/' ? 'Tổng quan' : best[1] }
const menuFor = (u) => MENU.map((m) => (m.items ? { ...m, items: m.items.filter(([to]) => pathLevel(u, to) > 0) } : m)).filter((m) => (m.items ? m.items.length : pathLevel(u, m.to) > 0))

/** Khung trang quản trị + chặn người không có quyền (admin vào hết; thành viên xưởng theo quyền – src/lib/perms.js) */
export default function AdminLayout() {
  const { user, logout, ready } = useAuth(), { pathname } = useLocation()
  const [orders] = useStore('orders'), [reqs] = useStore('requests'), [rs] = useStore('restock'), [rv] = useStore('reviews')
  const fresh = orders.filter((o) => o.status === 'new' || o.status === 'deposit' || o.refund?.state === 'pending').length, pend = reqs.filter((r) => r.status === 'pending').length
  const badges = { '/admin/orders': fresh, '/admin/requests': pend, '/admin/restock': rs.filter((r) => r.state === 'wait').length, '/admin/reviews': rv.filter((r) => r.state === 'wait').length }
  const [sound, setSound] = useState(() => localStorage.getItem('ll3d:sound') !== 'off'), seen = useRef(null), [drawer, setDrawer] = useState(false)
  useEffect(() => setDrawer(false), [pathname])
  const canSee = user?.role === 'admin' || user?.role === 'staff'
  useEffect(() => { // đơn COD quá hạn chưa cọc → tự hủy + hoàn tồn kho (kiểm tra 10 phút/lần khi đang mở trang quản trị)
    if (!canSee) return
    const run = () => expireDeposits().catch(() => {}); run(); const t = setInterval(run, 600000); return () => clearInterval(t)
  }, [canSee])
  const loaded = useLoaded(), [prods] = useStore('products')
  useEffect(() => { // đơn đổi → cập nhật lượt bán thực tế lên sản phẩm (chờ 1,5 giây cho dữ liệu tải xong; chưa có đơn nào thì không đụng tới)
    if (!loaded || !orders.length || user?.role !== 'admin') return
    const t = setTimeout(syncSold, 1500); return () => clearTimeout(t)
  }, [loaded, orders, prods.length, user?.role])
  useEffect(() => { // có đơn mới → kêu "ting" + hiện số đơn trên tiêu đề tab
    document.title = fresh ? `(${fresh}) Đơn mới – Quản trị` : 'Quản trị – LayerLab 3D'
    if (seen.current !== null && orders.length > seen.current && sound) {
      try { const a = new (window.AudioContext || window.webkitAudioContext)(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.15, a.currentTime); g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.6); o.start(); o.stop(a.currentTime + 0.6) } catch { /* trình duyệt chặn âm thanh khi chưa tương tác */ }
    }
    if (orders.length || seen.current === null) seen.current = orders.length
  }, [orders.length, fresh, sound])
  if (!ready) return null
  // Bản build production mà chưa cấu hình Supabase = chế độ demo (mật khẩu admin lộ trong README) -> chặn
  if (import.meta.env.PROD && !supa && import.meta.env.VITE_ALLOW_DEMO !== 'true') return (
    <div className="grid min-h-screen place-items-center px-5 text-center"><div className="max-w-md">
      <h1 className="font-display text-2xl font-bold text-white">Chưa cấu hình máy chủ</h1>
      <p className="mt-2 text-zinc-400">Trang quản trị bị khóa vì web đang ở chế độ demo (dữ liệu lưu trong trình duyệt, ai cũng sửa được). Hãy thêm VITE_SUPABASE_URL và VITE_SUPABASE_ANON_KEY rồi deploy lại.</p>
      <Link to="/" className={`${btn} mt-5 inline-block`}>Về cửa hàng</Link></div></div>
  )
  if (!canAdmin(user)) return (
    <div className="grid min-h-screen place-items-center text-center"><div>
      <h1 className="font-display text-2xl font-bold text-white">Khu vực quản trị</h1>
      <p className="mt-2 text-zinc-400">Bạn cần đăng nhập bằng tài khoản quản trị.</p>
      <Link to={`/login?next=${encodeURIComponent(window.location.pathname)}`} className={`${btn} mt-5 inline-block`}>Đăng nhập</Link></div></div>
  )
  const level = pathLevel(user, pathname), staff = isStaffUser(user)
  if (staff && level === 0 && /^\/admin\/?$/.test(pathname) && firstPath(user)) return <Navigate to={firstPath(user)} replace />
  const tabs = !pathname.startsWith('/admin/pack')
  const foot = <>
    <button onClick={() => { const v = !sound; setSound(v); localStorage.setItem('ll3d:sound', v ? 'on' : 'off') }} className="block py-1 text-sm text-zinc-500 hover:text-white">{sound ? '🔔 Âm báo đơn mới: bật' : '🔕 Âm báo đơn mới: tắt'}</button>
    <button onClick={logout} className="mt-1 py-1 text-left text-sm text-zinc-500 hover:text-white">Đăng xuất ({user.name}{staff ? ` · ${ROLE_LABEL.staff}` : ''})</button></>
  const cls = ({ isActive }) => `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm ${isActive ? 'bg-accent text-onaccent font-semibold' : 'text-zinc-300 hover:bg-white/10'}`
  return (
    <div className={`min-h-screen md:flex ${tabs ? 'adm-tabs' : ''}`}>
      {/* Điện thoại: thanh trên cùng gọn + menu trượt */}
      <header className="sticky top-0 z-40 flex items-center gap-2 border-b border-white/10 bg-ink-900/95 px-3 pb-2 pt-[max(.5rem,env(safe-area-inset-top))] backdrop-blur md:hidden">
        <button type="button" onClick={() => setDrawer(true)} aria-label="Mở menu" className="relative rounded-lg p-2 text-white active:bg-white/10"><MenuIcon size={22} />{fresh + pend > 0 && <i className="absolute right-1 top-1 h-2.5 w-2.5 rounded-full bg-accent" />}</button>
        <p className="min-w-0 flex-1 truncate font-semibold text-white">{pageTitle(pathname)}</p>
        <Link to="/admin/orders?status=new" aria-label={`${fresh} đơn cần xử lý`} className="relative rounded-lg p-2 text-zinc-300 active:bg-white/10"><ClipboardCheck size={21} />{fresh > 0 && <b className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-[11px] text-onaccent">{fresh}</b>}</Link>
        <ThemeToggle />
      </header>
      {drawer && <MobileDrawer menu={menuFor(user)} badges={badges} onClose={() => setDrawer(false)} footer={foot} />}
      {tabs && <AdminTabs user={user} fresh={fresh} onMenu={() => setDrawer(true)} />}
      <aside className="hidden shrink-0 border-r border-white/10 bg-ink-900 p-4 md:sticky md:top-0 md:block md:h-screen md:w-60 md:overflow-y-auto">
        <div className="mb-4 flex items-center justify-between gap-2"><Link to="/" className="font-display text-lg font-bold text-white">← Về cửa hàng</Link><ThemeToggle /></div>
        <nav className="flex flex-col gap-1">{menuFor(user).map((m) => (m.items ? <Group key={m.label} g={m} badges={badges} /> : <NavLink key={m.to} to={m.to} end={m.end} className={cls}><m.icon size={18} />{m.label}</NavLink>))}</nav>
        <div className="mt-4">{foot}</div>
      </aside>
      <section className={`min-w-0 flex-1 p-4 sm:p-5 md:p-8 ${tabs ? 'pb-24' : ''}`}><QuickSearch />
        {level === 0 ? <div className="mx-auto mt-16 max-w-md text-center"><h1 className="font-display text-2xl font-bold text-white">Chưa được cấp quyền</h1>
          <p className="mt-2 text-zinc-400">{firstPath(user) ? 'Tài khoản của bạn chưa được vào trang này. Nhờ admin cấp quyền ở Hệ thống → Người dùng & quyền.' : 'Tài khoản thành viên của bạn chưa được cấp quyền khu nào. Nhờ admin cấp quyền rồi tải lại trang.'}</p>
          {firstPath(user) && <Link to={firstPath(user)} className={`${btn} mt-5 inline-block`}>Về trang được phép</Link>}</div>
          : <>{level === 1 && <p className="mb-4 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-200">Bạn chỉ có quyền <b>xem</b> trang này: thay đổi sẽ không được lưu.</p>}<Outlet /></>}
      </section>
    </div>
  )
}
