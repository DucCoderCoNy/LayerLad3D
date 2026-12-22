// Khoản vay & các danh mục tài chính đặc biệt trong sổ Thu chi.
// Nguyên tắc tính toán:
//  • Tiền vay (Vốn vay) và Vốn tự bổ sung là tiền VÀO tài khoản nhưng KHÔNG phải doanh thu.
//  • Trả nợ vay (tiền gốc) là tiền RA nhưng KHÔNG phải chi phí kinh doanh. (Tiền lãi vay là chi phí – ghi vào danh mục "Khác".)
//  • Mua máy móc, thiết bị được thống kê riêng, không tính vào chi phí kinh doanh / lợi nhuận.
// Một khoản vay = 1 dòng Thu danh mục "Vốn vay" (có `lender`). Mỗi lần trả nợ = 1 dòng Chi "Trả nợ vay" có `loanId` trỏ tới dòng vay đó.
// Số nợ còn lại luôn được TÍNH từ các dòng này (không lưu riêng) nên sửa/xóa dòng nào số nợ cũng tự đúng.
export const LOAN_CAT = 'Vốn vay'
export const EQUITY_CAT = 'Vốn tự bổ sung'
export const REPAY_CAT = 'Trả nợ vay'
export const EQUIPMENT_CATS = ['Thiết bị / linh kiện']
// Chuyển tiền giữa tài khoản (wc.type = 'tf', from → to) và điều chỉnh khi đối soát số dư: chỉ làm đổi số dư từng tài khoản,
// KHÔNG phải thu/chi, không tính vào doanh thu, chi phí, dòng tiền (src/lib/cashplan.js – trang Thu chi → Chuyển tiền / Đối soát)
export const TF_CAT = 'Chuyển tiền'
export const ADJ_CAT = 'Điều chỉnh số dư'
export const FINANCING_IN = [LOAN_CAT, EQUITY_CAT]
const n = (x) => Number(x) || 0

/** Danh sách khoản vay (mới → cũ) kèm số đã trả, còn nợ và các lần trả */
export function loansOf(wc = []) {
  const repays = wc.filter((c) => c.type === 'out' && c.cat === REPAY_CAT && c.loanId)
  return wc.filter((c) => c.type === 'in' && c.cat === LOAN_CAT).map((c) => {
    const repayments = repays.filter((r) => r.loanId === c.id).sort((a, b) => (a.date || '').localeCompare(b.date || '')), repaid = repayments.reduce((t, r) => t + n(r.amount), 0)
    return { id: c.id, lender: (c.lender || '').trim() || '(chưa ghi người cho vay)', amount: n(c.amount), date: c.date || '', note: c.note || '', account: c.account || 'cash', repayments, repaid, remaining: Math.max(0, n(c.amount) - repaid), over: repaid > n(c.amount), status: repaid >= n(c.amount) ? 'paid' : 'active', raw: c }
  }).sort((a, b) => (b.date || '').localeCompare(a.date || ''))
}
/** Tổng nợ còn phải trả (mọi khoản vay, tính đến hiện tại) */
export const debtOf = (wc = []) => loansOf(wc).reduce((t, l) => t + l.remaining, 0)
