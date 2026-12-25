import { Outlet, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import Header from './Header.jsx'
import Footer from './Footer.jsx'
import FloatingContact from './FloatingContact.jsx'
import CartDrawer from './CartDrawer.jsx'
import AnnouncementBar from './AnnouncementBar.jsx'
import PromoTicker from './PromoTicker.jsx'
import MobileNav from './MobileNav.jsx'
import SeasonFx from './SeasonFx.jsx'
import FestivalDecoration from './FestivalDecoration.jsx'
import TetExtras from './TetExtras.jsx'
import { track } from '../lib/stats.js'
import { captureRef } from '../lib/loyalty.js'

export default function Layout() {
  const { pathname, search } = useLocation()
  useEffect(() => { if (search.includes('ref=')) captureRef(search) }, [search]) // link giới thiệu ?ref=MÃ
  useEffect(() => window.scrollTo(0, 0), [pathname])
  useEffect(() => { const t = setTimeout(() => track('pv', { path: pathname }), 1500); return () => clearTimeout(t) }, [pathname]) // chờ biết vai trò (admin không đếm), bỏ qua trang chuyển hướng ngay
  return (
    <div className="flex min-h-screen flex-col pt-[env(safe-area-inset-top)] max-md:pb-[calc(3.75rem+env(safe-area-inset-bottom))]">
      {/* Dải nền dưới tai thỏ / giờ-pin của iPhone (chỉ có chiều cao khi web chạy toàn màn hình), nội dung cuộn không lọt vào đó */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[45] h-[env(safe-area-inset-top)] bg-ink-950" />
      <AnnouncementBar /><PromoTicker /><Header /><main className="relative isolate flex-1"><FestivalDecoration /><Outlet /></main><Footer /><CartDrawer /><FloatingContact /><MobileNav /><SeasonFx /><TetExtras />
    </div>
  )
}
