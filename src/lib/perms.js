// Phân quyền thành viên xưởng (role 'staff'). perms = { sales: 2, workshop: 1, ... }: 0 = không vào, 1 = chỉ xem, 2 = được sửa.
// Máy chủ chặn thật bằng supabase/migrations/008_staff_permissions.sql: COL_AREAS phải giống hàm rec_areas ở đó.
export const AREAS = [
  { key: 'sales', label: 'Bán hàng', hint: 'Đơn hàng, đơn ngoài web, công nợ, khách hàng, khuyến mãi, yêu cầu báo giá, quay video đóng hàng', paths: ['/admin/orders', '/admin/channel-orders', '/admin/receivables', '/admin/customers', '/admin/promos', '/admin/insights', '/admin/requests', '/admin/pack'] },
  { key: 'products', label: 'Sản phẩm', hint: 'Sản phẩm, danh mục, màu nhựa', paths: ['/admin/products', '/admin/categories', '/admin/colors'] },
  { key: 'workshop', label: 'Xưởng in', hint: 'Đơn xưởng, bảng công việc, máy in, hàng đợi, lịch in', paths: ['/admin/workshop-home', '/admin/workshop-board', '/admin/workshop', '/admin/printers', '/admin/print-profiles', '/admin/queue', '/admin/calendar'] },
  { key: 'stock', label: 'Kho', hint: 'Kho nhựa & vật tư, kiểm kho, lịch sử xuất nhập, trang quét tem QR', paths: ['/admin/warehouse', '/admin/stock', '/admin/stocktake', '/admin/warehouse-log', '/admin/q/'] },
  { key: 'finance', label: 'Tài chính', hint: 'Tổng quan, xem nhanh, thu chi, báo cáo, giá vốn', paths: ['/admin/finance', '/admin/cash', '/admin/report', '/admin/costing', '/admin/nhanh', '/admin/mkt'] },
  { key: 'content', label: 'Nội dung', hint: 'Bài viết, thư viện & đánh giá', paths: ['/admin/posts', '/admin/showcase'] },
]
export const LEVELS = [[0, 'Không vào'], [1, 'Chỉ xem'], [2, 'Được sửa']]
export const PRESETS = [
  ['Thợ in', { workshop: 2, stock: 2, products: 1, sales: 1 }],
  ['Bán hàng', { sales: 2, products: 2, workshop: 1, stock: 1, content: 2 }],
  ['Thủ kho', { stock: 2, workshop: 1 }],
  ['Quản lý', { sales: 2, products: 2, workshop: 2, stock: 2, finance: 2, content: 2 }],
]
export const ROLE_LABEL = { customer: 'Khách', staff: 'Thành viên xưởng', admin: 'Admin' }

// Bộ sưu tập → các khu được ghi. 'wc' (thu chi): người không có quyền Tài chính chỉ được THÊM khoản tự động (tiền thu đơn, mua nhựa…)
export const COL_AREAS = {
  orders: ['sales', 'workshop'], requests: ['sales'], customers: ['sales'], promos: ['sales'], banktx: ['sales', 'finance'], packvid: ['sales'],
  products: ['products', 'sales', 'workshop', 'stock'], categories: ['products'], colors: ['products'],
  wo: ['workshop', 'sales'], printers: ['workshop', 'stock'], printprofiles: ['workshop'], wlog: ['workshop'], pjobs: ['workshop', 'stock'],
  ws: ['stock', 'workshop', 'sales'], wmove: ['stock', 'workshop', 'sales'], suppliers: ['stock'],
  wset: ['workshop', 'stock', 'finance'], wc: ['finance'], recurring: ['finance'], posts: ['content'], showcase: ['content'],
}
const WC_INSERT = ['finance', 'workshop', 'sales', 'stock']
export const FIN_KEYS = ['wc', 'recurring', 'mkt']

export const lv = (perms, a) => Math.max(0, Math.min(2, Number(perms?.[a]) || 0))
export const isAdminUser = (u) => u?.role === 'admin'
export const isStaffUser = (u) => u?.role === 'staff'
export const canAdmin = (u) => isAdminUser(u) || isStaffUser(u) // vào được khu quản trị

/** Trang thuộc khu nào ('system' = chỉ admin: người dùng, cài đặt, nhật ký; Tổng quan '/admin' tính vào Tài chính) */
export function areaOf(path) {
  const p = path.replace(/\/+$/, '') || '/admin'
  if (p === '/admin') return 'finance'
  const a = AREAS.find((x) => x.paths.some((q) => (q.endsWith('/') ? p.startsWith(q) : p === q || p.startsWith(q + '/'))))
  return a ? a.key : 'system'
}
/** Mức quyền của user ở trang (admin luôn 2) */
export const pathLevel = (u, path) => (isAdminUser(u) ? 2 : isStaffUser(u) ? (areaOf(path) === 'system' ? 0 : lv(u.perms, areaOf(path))) : 0)
export const firstPath = (u) => { const a = AREAS.find((x) => lv(u?.perms, x.key) > 0); return a ? (a.key === 'finance' ? '/admin' : a.paths[0]) : null }

/** Thành viên được ghi bộ sưu tập k không (insertOnly = lần ghi này chỉ thêm bản ghi mới) */
export function canWriteCol(perms, k, insertOnly) {
  const areas = k === 'wc' && insertOnly ? WC_INSERT : COL_AREAS[k] || []
  return areas.some((a) => lv(perms, a) >= 2)
}
export const permSummary = (perms) => AREAS.filter((a) => lv(perms, a.key) > 0).map((a) => `${a.label}${lv(perms, a.key) === 1 ? ' (xem)' : ''}`).join(', ') || 'Chưa cấp quyền'

// Tên dễ hiểu của từng bộ sưu tập dữ liệu (dùng cho Nhật ký thao tác và Khôi phục dữ liệu)
export const COL_LABEL = {
  orders: 'Đơn hàng', requests: 'Yêu cầu báo giá', customers: 'Khách hàng', promos: 'Khuyến mãi', banktx: 'Tiền vào (SePay)', products: 'Sản phẩm', categories: 'Danh mục', colors: 'Màu nhựa',
  wo: 'Đơn xưởng', printers: 'Máy in', printprofiles: 'Thông số in', wlog: 'Nhật ký in lỗi', pjobs: 'Lần in máy thật', ws: 'Kho', wmove: 'Xuất nhập kho',
  suppliers: 'Nhà cung cấp', wset: 'Cài đặt xưởng', wc: 'Thu chi', mkt: 'Tiền từ sàn', packvid: 'Video đóng hàng', recurring: 'Chi phí định kỳ', posts: 'Bài viết', showcase: 'Thư viện', settings: 'Cài đặt web', profiles: 'Tài khoản & quyền', stats: 'Lượt truy cập', restock: 'Khách chờ hàng', reviews: 'Đánh giá', records: 'Khôi phục dữ liệu',
}
