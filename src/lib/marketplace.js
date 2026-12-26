// Tiền từ sàn: đọc báo cáo thu nhập Shopee / TikTok Shop (file .xlsx) → mỗi đơn 1 dòng { id, ch, oid, date, net, gross, kind }.
// Doanh thu chỉ tính net = số tiền sàn thực trả (đã trừ phí), theo ngày sàn trả tiền. id cố định theo mã đơn nên nhập trùng file không cộng 2 lần.
import { readXlsx } from './xlsx.js'

export const MKT_CH = ['Shopee', 'TikTok Shop']
export const MKT_COST = 20 // % giá bán – giá vốn ước tính mặc định của đơn sàn (nhựa, điện, bao bì…)
/** % giá vốn ước tính của 1 sàn (wset.mktCost[ch], chỉnh ở Tài chính → Tiền từ sàn) */
export const mktPct = (wset, ch) => { const v = wset?.mktCost?.[ch]; return v !== '' && v != null && Number.isFinite(+v) && +v >= 0 && +v <= 100 ? +v : MKT_COST }
export const mktCostOf = (x, wset) => Math.round(((Number(x.gross) || 0) * mktPct(wset, x.ch)) / 100)
const money = (v) => Math.round(Number(String(v ?? '').replace(/[,\s₫]/g, '')) || 0)
const ymd = (v) => { const m = String(v || '').match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : '' }

// Mỗi sàn: tên cột bắt buộc (id, ngày trả tiền, thực nhận), cột giá bán, cột loại dòng
const FMT = [
  { ch: 'Shopee', pre: 'sp', id: 'Mã đơn hàng', date: 'Ngày hoàn thành thanh toán', net: 'Tổng tiền đã thanh toán', gross: 'Giá sản phẩm', kind: 'Đơn hàng / Sản phẩm', only: 'Order' }, // file có cả dòng Sku (từng món) – chỉ lấy dòng Order
  { ch: 'TikTok Shop', pre: 'tt', id: 'ID đơn hàng/điều chỉnh', date: 'Thời gian quyết toán đơn hàng', net: 'Tổng số tiền quyết toán', gross: 'Tổng doanh thu', kind: 'Loại giao dịch' },
]

/** sheets: [{ name, rows }] → { ch, list } hoặc null nếu không nhận ra */
export function parseReport(sheets) {
  for (const F of FMT) for (const s of sheets) {
    const hi = s.rows.findIndex((r) => [F.id, F.date, F.net].every((h) => r.includes(h)))
    if (hi < 0) continue
    const h = s.rows[hi], col = (k) => h.indexOf(F[k]), seen = new Map()
    for (const r of s.rows.slice(hi + 1)) {
      const oid = String(r[col('id')] || '').trim(), date = ymd(r[col('date')]), kind = String(r[col('kind')] ?? '').trim()
      if (!oid || !date || (F.only && col('kind') >= 0 && kind !== F.only)) continue
      seen.set(oid, { id: `${F.pre}-${oid}`, ch: F.ch, oid, date, net: money(r[col('net')]), gross: col('gross') >= 0 ? money(r[col('gross')]) : 0, kind: F.only ? 'Đơn hàng' : kind || 'Đơn hàng' })
    }
    return { ch: F.ch, list: [...seen.values()] }
  }
  return null
}

export const readReport = async (file) => parseReport(await readXlsx(await file.arrayBuffer()))

if (import.meta.env?.DEV) { // tự kiểm tra nhỏ
  const sp = parseReport([{ name: 'x', rows: [['Thông tin'], ['Mã giao dịch', 'Đơn hàng / Sản phẩm', 'Mã đơn hàng', 'Ngày hoàn thành thanh toán', 'Tổng tiền đã thanh toán', 'Giá sản phẩm'], ['1', 'Order', 'A1', '2026-12-26', '69058', '109000'], ['2', 'Sku', 'A1', '2026-12-26', '43936', '70000']] }])
  console.assert(sp.ch === 'Shopee' && sp.list.length === 1 && sp.list[0].net === 69058 && sp.list[0].id === 'sp-A1', 'parseReport shopee')
  const tt = parseReport([{ name: 'y', rows: [['ID đơn hàng/điều chỉnh', 'Loại giao dịch', 'Thời gian quyết toán đơn hàng', 'Tổng số tiền quyết toán', 'Tổng doanh thu'], ['58', 'Đơn hàng', '2026/12/26', '9865', '20000']] }])
  console.assert(tt.ch === 'TikTok Shop' && tt.list[0].date === '2026-12-26' && tt.list[0].gross === 20000, 'parseReport tiktok')
}
