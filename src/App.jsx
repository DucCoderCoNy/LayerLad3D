import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Shop from './pages/Shop.jsx'
import ProductDetail from './pages/ProductDetail.jsx'
import Checkout, { OrderDone } from './pages/Checkout.jsx'
import Track from './pages/Track.jsx'
import Review from './pages/Review.jsx'
import News, { Post } from './pages/News.jsx'
import Gallery from './pages/Gallery.jsx'
import { Contact, Faq, Policy } from './pages/Info.jsx'
import Auth from './pages/Auth.jsx'
import Account from './pages/Account.jsx'
import Wishlist from './pages/Wishlist.jsx'
import Cart from './pages/Cart.jsx'
import ComingSoon from './pages/ComingSoon.jsx'

// Khu quản trị tải riêng (lazy) để khách không phải tải mã admin
const L = (f) => lazy(f)
const AdminLayout = L(() => import('./pages/admin/AdminLayout.jsx'))
const Dashboard = L(() => import('./pages/admin/Dashboard.jsx'))
const AdminProducts = L(() => import('./pages/admin/AdminProducts.jsx'))
const AdminCategories = L(() => import('./pages/admin/AdminCategories.jsx'))
const AdminOrders = L(() => import('./pages/admin/AdminOrders.jsx'))
const AdminRequests = L(() => import('./pages/admin/AdminRequests.jsx'))
const AdminPosts = L(() => import('./pages/admin/AdminPosts.jsx'))
const AdminShowcase = L(() => import('./pages/admin/AdminShowcase.jsx'))
const AdminReport = L(() => import('./pages/admin/AdminReport.jsx'))
const AdminUsers = L(() => import('./pages/admin/AdminUsers.jsx'))
const AdminSettings = L(() => import('./pages/admin/AdminSettings.jsx'))
const StorefrontHome = L(() => import('./pages/admin/StorefrontHome.jsx'))
const RestockPanel = L(() => import('./pages/admin/RestockPanel.jsx'))
const AdminReviews = L(() => import('./pages/admin/AdminReviews.jsx'))
const WorkshopOrders = L(() => import('./pages/admin/WorkshopOrders.jsx'))
const WorkshopQueue = L(() => import('./pages/admin/WorkshopQueue.jsx'))
const WorkshopStock = L(() => import('./pages/admin/WorkshopStock.jsx'))
const StockQuick = L(() => import('./pages/admin/StockQuick.jsx'))
const WorkshopCash = L(() => import('./pages/admin/WorkshopCash.jsx'))
const AdminCosting = L(() => import('./pages/admin/AdminCosting.jsx'))
const AdminInsights = L(() => import('./pages/admin/AdminInsights.jsx'))
const WorkshopHome = L(() => import('./pages/admin/WorkshopHome.jsx'))
const WorkshopBoard = L(() => import('./pages/admin/WorkshopBoard.jsx'))
const AdminReceivables = L(() => import('./pages/admin/AdminReceivables.jsx'))
const AdminFinance = L(() => import('./pages/admin/AdminFinance.jsx'))
const AdminMarketplace = L(() => import('./pages/admin/AdminMarketplace.jsx'))
const AdminWarehouse = L(() => import('./pages/admin/AdminWarehouse.jsx'))
const AdminStocktake = L(() => import('./pages/admin/AdminStocktake.jsx'))
const AdminPackVideo = L(() => import('./pages/admin/AdminPackVideo.jsx'))
const WarehouseLog = L(() => import('./pages/admin/WarehouseLog.jsx'))
const AdminPrintProfiles = L(() => import('./pages/admin/AdminPrintProfiles.jsx'))
const AdminChannelOrders = L(() => import('./pages/admin/AdminChannelOrders.jsx'))
const AdminColors = L(() => import('./pages/admin/AdminColors.jsx'))
const AdminPrinters = L(() => import('./pages/admin/AdminPrinters.jsx'))
const AdminCalendar = L(() => import('./pages/admin/AdminCalendar.jsx'))
const AdminCustomers = L(() => import('./pages/admin/AdminCustomers.jsx'))
const AdminPromos = L(() => import('./pages/admin/AdminPromos.jsx'))
const QuickView = L(() => import('./pages/admin/QuickView.jsx'))
const AdminActivity = L(() => import('./pages/admin/AdminActivity.jsx'))
const AdminAnalytics = L(() => import('./pages/admin/AdminAnalytics.jsx'))
const AdminRestore = L(() => import('./pages/admin/AdminRestore.jsx'))

export default function App() {
  return (
    <Suspense fallback={<div className="grid min-h-screen place-items-center text-zinc-500">Đang tải…</div>}>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="shop/:id" element={<ProductDetail />} />
          {/* Trang "In theo file" và "Tự thiết kế" đã bỏ – link cũ chuyển về Cửa hàng */}
          {['custom', 'thiet-ke', 'thiet-ke/*'].map((x) => <Route key={x} path={x} element={<Navigate to="/shop" replace />} />)}
          <Route path="gio-hang" element={<Cart />} />
          <Route path="checkout" element={<Checkout />} />
          <Route path="order/:id" element={<OrderDone />} />
          <Route path="tra-cuu" element={<Track />} />
          <Route path="danh-gia/:id" element={<Review />} />
          <Route path="tin-tuc" element={<News />} />
          <Route path="tin-tuc/:id" element={<Post />} />
          <Route path="thu-vien" element={<Gallery />} />
          <Route path="faq" element={<Faq />} />
          <Route path="lien-he" element={<Contact />} />
          <Route path="chinh-sach/:slug" element={<Policy />} />
          <Route path="login" element={<Auth />} />
          <Route path="account" element={<Account />} />
          <Route path="yeu-thich" element={<Wishlist />} />
          <Route path="*" element={<ComingSoon title="Không tìm thấy trang" />} />
        </Route>
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="products" element={<AdminProducts />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="orders" element={<AdminOrders />} />
          <Route path="requests" element={<AdminRequests />} />
          <Route path="posts" element={<AdminPosts />} />
          <Route path="showcase" element={<AdminShowcase />} />
          <Route path="report" element={<AdminReport />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="workshop" element={<WorkshopOrders />} />
          <Route path="queue" element={<WorkshopQueue />} />
          <Route path="insights" element={<AdminInsights />} />
          <Route path="workshop-home" element={<WorkshopHome />} />
          <Route path="workshop-board" element={<WorkshopBoard />} />
          <Route path="receivables" element={<AdminReceivables />} />
          <Route path="finance" element={<AdminFinance />} />
          <Route path="mkt" element={<AdminMarketplace />} />
          <Route path="warehouse" element={<AdminWarehouse />} />
          <Route path="stocktake" element={<AdminStocktake />} />
          <Route path="pack" element={<AdminPackVideo />} />
          <Route path="warehouse-log" element={<WarehouseLog />} />
          <Route path="print-profiles" element={<AdminPrintProfiles />} />
          <Route path="channel-orders" element={<AdminChannelOrders />} />
          <Route path="colors" element={<AdminColors />} />
          <Route path="printers" element={<AdminPrinters />} />
          <Route path="calendar" element={<AdminCalendar />} />
          <Route path="customers" element={<AdminCustomers />} />
          <Route path="promos" element={<AdminPromos />} />
          <Route path="nhanh" element={<QuickView />} />
          <Route path="stock" element={<WorkshopStock />} />
          <Route path="q/:id" element={<StockQuick />} />
          <Route path="cash" element={<WorkshopCash />} />
          <Route path="costing" element={<AdminCosting />} />
          <Route path="settings" element={<AdminSettings />} />
          {/* Quản lý trang bán hàng – các phần cài đặt của trang khách mở riêng (key để mỗi trang có bản nháp riêng) */}
          <Route path="storefront" element={<StorefrontHome />} />
          <Route path="look" element={<AdminSettings key="look" only="look" />} />
          <Route path="notice" element={<AdminSettings key="notice" only="notice" />} />
          <Route path="payship" element={<AdminSettings key="pay" only="pay" />} />
          <Route path="loyalty" element={<AdminSettings key="loyal" only="loyal" />} />
          <Route path="restock" element={<RestockPanel />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="activity" element={<AdminActivity />} />
          <Route path="analytics" element={<AdminAnalytics />} />
          <Route path="restore" element={<AdminRestore />} />
        </Route>
      </Routes>
    </Suspense>
  )
}
