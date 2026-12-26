// Tiền từ sàn: đọc báo cáo thu nhập Shopee / TikTok Shop (file .xlsx) → mỗi đơn 1 dòng
// { id, ch, oid, date, cd, net, gross, kind, f: { cột phí: số tiền }, sv?: { phí dịch vụ con }, items?: [{ n, g, net }] }.
// Doanh thu chỉ tính net = số tiền sàn thực trả (đã trừ phí), theo ngày sàn trả tiền. id cố định theo mã đơn: nhập lại file thì cập nhật đơn, không cộng 2 lần.
import { readXlsx } from './xlsx.js'

export const MKT_CH = ['Shopee', 'TikTok Shop']
export const MKT_COST = 20 // % giá bán – giá vốn ước tính mặc định của đơn sàn (nhựa, điện, bao bì…)
/** % giá vốn ước tính của 1 sàn (wset.mktCost[ch], chỉnh ở Tài chính → Tiền từ sàn) */
export const mktPct = (wset, ch) => { const v = wset?.mktCost?.[ch]; return v !== '' && v != null && Number.isFinite(+v) && +v >= 0 && +v <= 100 ? +v : MKT_COST }
export const mktCostOf = (x, wset) => Math.max(0, Math.round(((Number(x.gross) || 0) + (groupsOf(x).refund || 0)) * mktPct(wset, x.ch) / 100)) // trên giá bán trừ hàng hoàn
const money = (v) => Math.round(Number(String(v ?? '').replace(/[,\s₫]/g, '')) || 0)
const ymd = (v) => { const m = String(v || '').match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '' }

// Nhóm khoản tiền từ giá bán → thực nhận (dùng chung 2 sàn để so sánh)
export const GROUPS = [
  ['refund', 'Hoàn tiền cho khách'], ['disc', 'Giảm giá / voucher shop chịu'], ['ship', 'Ship (khách trả − ship thật + sàn trợ)'],
  ['comm', 'Phí cố định / hoa hồng sàn'], ['svc', 'Phí dịch vụ (Voucher Xtra, hạ tầng, xử lý đơn…)'], ['pay', 'Phí thanh toán / giao dịch'],
  ['aff', 'Hoa hồng tiếp thị liên kết'], ['ads', 'Quảng cáo'], ['tax', 'Thuế GTGT + TNCN'], ['adj', 'Điều chỉnh của sàn'], ['other', 'Khác / chênh lệch'],
]
const G = (g, cols) => cols.map((c) => [c, g])
// Cột "lá" trong file (số có dấu: âm = bị trừ). Không lấy cột tổng (VD "Phí vận chuyển của người bán", "Tổng phí") để khỏi cộng 2 lần.
const COLS = Object.fromEntries([
  ...G('refund', ['Số tiền hoàn lại', 'Tổng phụ hoàn tiền trước giảm giá của người bán', 'Khoản hoàn tiền giảm giá của người bán']),
  ...G('disc', ['Sản phẩm được trợ giá từ Shopee', 'Mã ưu đãi do Người Bán chịu', 'Mã ưu đãi Đồng Tài Trợ do Người Bán chịu', 'Mã hoàn xu do Người Bán chịu', 'Mã hoàn xu Đồng Tài Trợ do Người Bán chịu', 'Trade-in Bonus by Seller', 'Giảm giá của người bán']),
  ...G('ship', ['Phí vận chuyển Người mua trả', 'Phí vận chuyển thực tế', 'Phí vận chuyển được trợ giá từ Shopee', 'Phí vận chuyển trả hàng (đơn Trả hàng/hoàn tiền)', 'Phí vận chuyển được hoàn bởi PiShip', 'Phí vận chuyển trả hàng (đơn giao không thành công)', 'Phí lắp đặt người mua trả', 'Phí lắp đặt thực tế',
    'Chiết khấu phí vận chuyển của nền tảng', 'Chi phí vận chuyển của khách hàng', 'Phí vận chuyển trả hàng thực tế', 'Phí vận chuyển của khách hàng được hoàn lại', 'Trợ cấp giao hàng không thành công', 'Trợ giá vận chuyển', 'Phí vận hành logistic']),
  ...G('comm', ['Phí cố định', 'Phí hoa hồng của TikTok Shop']),
  ...G('svc', ['Phí Dịch Vụ', 'Phí dịch vụ PiShip', 'Phí dịch vụ SFP', 'Phí dịch vụ hoàn tiền thưởng', 'Phí dịch vụ Ưu đãi đặc biệt trên LIVE', 'Phí dịch vụ Voucher Xtra', 'Phí xử lý đơn hàng', 'Phí dịch vụ Chương trình EAMS', 'Phí dịch vụ Flash Sale', 'Phí chương trình TikTok PayLater', 'Phí nguồn lực chiến dịch', 'Phí dịch vụ SFR', 'Gói dịch vụ được quản lý (phí mỗi đơn hàng)', 'Phí tối ưu hóa doanh số thuần (NSO)', 'Hoàn tiền chương trình đảm bảo']),
  ...G('pay', ['Phí xử lý giao dịch', 'Phí giao dịch']),
  ...G('aff', ['Phí hoa hồng Tiếp thị liên kết', 'Hoa hồng liên kết', 'Hoa hồng liên kết Quảng cáo cửa hàng', 'Hoa hồng của đối tác liên kết', 'Tiền cọc hoa hồng liên kết', 'Hoàn hoa hồng liên kết', 'Hoa hồng Đối tác TikTok Shop', 'Hoa hồng quảng cáo cửa hàng của Đối tác liên kết']),
  ...G('ads', ['Phí DVHT Nạp Tiền Tự Động (từ doanh thu đơn hàng)', 'Voucher GMV Max', 'Chi phí marketing của Công cụ AI tự động đề xuất kinh doanh']),
  ...G('tax', ['Thuế GTGT', 'Thuế TNCN', 'Thuế GTGT do TikTok Shop khấu trừ', 'Thuế TNCN do TikTok Shop khấu trừ', 'Thuế bán hàng của voucher GMV Max', 'Gói dịch vụ được quản lý (thuế bán hàng)']),
  ...G('adj', ['Điều chỉnh']),
])

// Mỗi sàn: tên cột bắt buộc (id, ngày trả tiền, thực nhận), cột giá bán (điểm bắt đầu), cột loại dòng, ngày đặt
const FMT = [
  { ch: 'Shopee', pre: 'sp', id: 'Mã đơn hàng', date: 'Ngày hoàn thành thanh toán', net: 'Tổng tiền đã thanh toán', gross: ['Giá sản phẩm'], kind: 'Đơn hàng / Sản phẩm', only: 'Order', sku: 'Sku', cd: 'Ngày đặt hàng', name: 'Tên sản phẩm' }, // file có cả dòng Sku (từng món)
  { ch: 'TikTok Shop', pre: 'tt', id: 'ID đơn hàng/điều chỉnh', date: 'Thời gian quyết toán đơn hàng', net: 'Tổng số tiền quyết toán', gross: ['Tổng phụ trước giảm giá', 'Tổng doanh thu'], kind: 'Loại giao dịch', cd: 'Thời gian tạo đơn hàng' },
]

/** sheets: [{ name, rows }] → { ch, list } hoặc null nếu không nhận ra */
export function parseReport(sheets) {
  for (const F of FMT) for (const s of sheets) {
    const hi = s.rows.findIndex((r) => [F.id, F.date, F.net].every((h) => r.includes(h)))
    if (hi < 0) continue
    const h = s.rows[hi], col = (name) => h.indexOf(name), gi = F.gross.map(col).find((i) => i >= 0) ?? -1, ki = col(F.kind), seen = new Map()
    const fees = h.map((c, i) => [c, i]).filter(([c]) => COLS[c])
    for (const r of s.rows.slice(hi + 1)) {
      const oid = String(r[col(F.id)] || '').trim(), date = ymd(r[col(F.date)]), kind = String(r[ki] ?? '').trim()
      if (!oid || !date) continue
      if (F.sku && kind === F.sku) { const o = seen.get(oid); if (o && o.items.length < 20) o.items.push({ n: String(r[col(F.name)] || '').slice(0, 120), g: money(r[gi]), net: money(r[col(F.net)]) }); continue }
      if (F.only && ki >= 0 && kind !== F.only) continue
      const f = {}; for (const [c, i] of fees) { const v = money(r[i]); if (v) f[c] = v }
      seen.set(oid, { id: `${F.pre}-${oid}`, ch: F.ch, oid, date, cd: ymd(r[col(F.cd)]), net: money(r[col(F.net)]), gross: gi >= 0 ? money(r[gi]) : 0, kind: F.only ? 'Đơn hàng' : kind || 'Đơn hàng', f, ...(F.sku ? { items: [] } : {}) })
    }
    // Shopee: tách "Phí Dịch Vụ" thành từng loại (Phí hạ tầng, Voucher Xtra…) từ trang "Service Fee Details"
    const sd = sheets.find((x) => x !== s && x.rows.some((r) => r.includes('Mã đơn hàng') && r.includes('Mã giao dịch')))
    if (sd && F.sku) {
      const shi = sd.rows.findIndex((r) => r.includes('Mã đơn hàng')), sh = sd.rows[shi], oi = sh.indexOf('Mã đơn hàng')
      for (const r of sd.rows.slice(shi + 1)) { const o = seen.get(String(r[oi] || '').trim()); if (!o) continue; o.sv ||= {}; sh.forEach((c, i) => { const v = money(r[i]); if (c && i !== oi && c !== 'Mã giao dịch' && v) o.sv[c] = (o.sv[c] || 0) + v }) }
    }
    return { ch: F.ch, list: [...seen.values()] }
  }
  return null
}

export const readReport = async (file) => parseReport(await readXlsx(await file.arrayBuffer()))

/** Chia 1 đơn theo nhóm: { refund, disc, … , other } (số có dấu). Đơn nhập trước khi có chi tiết: cả phần chênh vào 'other'. */
export function groupsOf(x) {
  const g = {}
  for (const [c, v] of Object.entries(x.f || {})) g[COLS[c] || 'other'] = (g[COLS[c] || 'other'] || 0) + v
  const rest = (x.net || 0) - (x.gross || 0) - Object.values(g).reduce((a, b) => a + b, 0)
  if (rest) g.other = (g.other || 0) + rest
  return g
}
const OFF = ['disc', 'refund']
/** Doanh thu sàn của đơn = giá bán − giảm giá shop chịu − hoàn tiền */
export const soldOf = (x) => { const g = groupsOf(x); return (x.gross || 0) + (g.disc || 0) + (g.refund || 0) }
/** Tiền sàn giữ lại (phí, ship, thuế, quảng cáo…) = doanh thu sàn − thực nhận */
export const feeOf = (x) => soldOf(x) - (x.net || 0)
/** Tổng hợp danh sách đơn: n, gross, net, kept, g (nhóm), sv (phí dịch vụ con), noDetail (số đơn chưa có chi tiết) */
export function sumUp(list) {
  const s = { n: list.length, gross: 0, net: 0, kept: 0, g: {}, sv: {}, noDetail: 0 }
  for (const x of list) {
    s.gross += x.gross || 0; s.net += x.net || 0
    for (const [k, v] of Object.entries(groupsOf(x))) s.g[k] = (s.g[k] || 0) + v
    for (const [k, v] of Object.entries(x.sv || {})) s.sv[k] = (s.sv[k] || 0) + v
    if (!x.f) s.noDetail++
  }
  s.off = -OFF.reduce((t, k) => t + (s.g[k] || 0), 0); s.sold = s.gross - s.off; s.kept = s.sold - s.net // kept = phí sàn giữ, off = giảm giá + hoàn tiền
  return s
}
/** Thứ Hai của tuần chứa ngày 'YYYY-MM-DD' */
export const weekOf = (d) => { const t = new Date(d + 'T12:00:00'), w = (t.getDay() + 6) % 7; t.setDate(t.getDate() - w); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}` }

if (import.meta.env?.DEV) { // tự kiểm tra nhỏ
  const sp = parseReport([{ name: 'x', rows: [['Thông tin'], ['Mã giao dịch', 'Đơn hàng / Sản phẩm', 'Mã đơn hàng', 'Ngày hoàn thành thanh toán', 'Tổng tiền đã thanh toán', 'Giá sản phẩm', 'Phí cố định', 'Tên sản phẩm'], ['1', 'Order', 'A1', '2026-12-26', '69058', '109000', '-17440', '-'], ['2', 'Sku', 'A1', '2026-12-26', '43936', '70000', '-11200', 'Móc khóa']] }])
  const a = sp.list[0], ga = groupsOf(a)
  console.assert(sp.ch === 'Shopee' && sp.list.length === 1 && a.net === 69058 && a.id === 'sp-A1' && a.items[0].n === 'Móc khóa', 'parseReport shopee')
  console.assert(ga.comm === -17440 && a.gross + ga.comm + ga.other === a.net, 'groupsOf cộng lại = thực nhận')
  const tt = parseReport([{ name: 'y', rows: [['ID đơn hàng/điều chỉnh', 'Loại giao dịch', 'Thời gian quyết toán đơn hàng', 'Tổng số tiền quyết toán', 'Tổng doanh thu'], ['58', 'Đơn hàng', '2026/12/26', '9865', '20000']] }])
  console.assert(tt.ch === 'TikTok Shop' && tt.list[0].date === '2026-12-26' && tt.list[0].gross === 20000, 'parseReport tiktok')
  console.assert(weekOf('2026-12-27') === '2026-12-21' && weekOf('2026-12-21') === '2026-12-21', 'weekOf')
}
