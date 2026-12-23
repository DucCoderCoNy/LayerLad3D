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

export default function Layout() {
  const { pathname } = useLocation()
  useEffect(() => window.scrollTo(0, 0), [pathname])
  return (
    <div className="flex min-h-screen flex-col max-md:pb-[calc(3.75rem+env(safe-area-inset-bottom))]">
      <AnnouncementBar /><PromoTicker /><Header /><main className="relative isolate flex-1"><FestivalDecoration /><Outlet /></main><Footer /><CartDrawer /><FloatingContact /><MobileNav /><SeasonFx />
    </div>
  )
}
