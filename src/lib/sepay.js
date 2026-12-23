// Tự xác nhận chuyển khoản qua SePay (MB Bank). Việc ghi tiền do máy chủ làm: supabase/migrations/015_sepay.sql + worker/index.js (/api/sepay).
// Trình duyệt chỉ: admin tạo khóa / xem trạng thái, gán tay các khoản "chưa khớp đơn", khách xem đơn đã được nhận tiền chưa.
import { useEffect, useRef, useState } from 'react'
import { getStore, supa, write } from './store.js'
import { addPayment, paidOf } from './receivables.js'
import { histAdd, statusPatch } from './orderStatus.js'
import { formatVND } from '../data/products.js'

const PFX = 'll3d:'
const explain = (m = '') => (/could not find the function|schema cache|does not exist|PGRST202/i.test(m) ? 'Máy chủ chưa có chức năng SePay: hãy chạy file supabase/migrations/015_sepay.sql trong Supabase → SQL Editor.' : m)
const call = async (fn, args) => { const { data, error } = await supa.rpc(fn, args); if (error) throw new Error(explain(error.message)); return data }

/** Trạng thái: { hasKey, keyTail, keyAt, last (lần cuối SePay gọi tới), lastTx, lastBad (lần cuối bị gọi sai khóa) } */
export const sepayStatus = () => call('sepay_admin_get')
/** Tạo khóa API mới (trả khóa đầy đủ – chỉ thấy 1 lần). off = true → xóa khóa, ngưng nhận */
export const sepayKey = (off = false) => call('sepay_admin_key', { p_off: off }).then((r) => r?.key || '')
/** Địa chỉ dán vào SePay (luôn dùng tên miền chính nếu đang mở trang ở địa chỉ khác) */
export const webhookUrl = () => `${/localhost|127\.0\.0\.1/.test(location.hostname) ? 'https://layerlab3d.io.vn' : location.origin}/api/sepay`

export const TX_STATE = { matched: ['Đã khớp đơn', 'bg-emerald-500/15 text-emerald-300'], unmatched: ['Chưa khớp đơn', 'bg-amber-500/15 text-amber-300'], done: ['Đã xử lý tay', 'bg-sky-500/15 text-sky-300'], ignored: ['Bỏ qua', 'bg-zinc-500/15 text-zinc-400'], other: ['Tài khoản khác', 'bg-zinc-500/15 text-zinc-400'], out: ['Tiền ra', 'bg-zinc-500/15 text-zinc-400'], new: ['Đang xử lý', 'bg-zinc-500/15 text-zinc-400'] }

/** Ghi khoản tiền vào đơn (giống máy chủ làm): đơn "Chờ đặt cọc" đủ cọc → chuyển "Mới". Trả về câu báo kết quả. */
export function payOrderFromTx(o, tx) {
  const amt = Math.round(+tx.amount || 0), note = `Chuyển khoản (gán tay từ SePay${tx.ref ? ` · ${tx.ref}` : ''})`
  let d = {}, msg = `Đã ghi ${formatVND(amt)} vào đơn ${o.id}.`
  if (o.status === 'deposit' && paidOf(o) + amt >= (+o.depositDue || 0)) { d = statusPatch(o, 'new', 'đơn web').d; msg += ' Đủ cọc – đơn chuyển sang "Mới".' }
  const base = { ...o, ...d }
  write('orders', getStore('orders').map((x) => (x.id === o.id ? { ...base, ...addPayment(o, { amount: amt, method: 'bank', note }), history: histAdd(base, `Nhận ${formatVND(amt)} chuyển khoản (gán tay từ giao dịch SePay${tx.content ? `: "${tx.content.slice(0, 60)}"` : ''})`) } : x)))
  setTx(tx, { state: 'done', orderId: o.id, note: msg })
  return msg
}
export const setTx = (tx, d) => write('banktx', getStore('banktx').map((x) => (x.id === tx.id ? { ...x, ...d, doneAt: Date.now() } : x)))

/** Cờ đọc được ở trang khách: shop đã bật tự xác nhận (Cài đặt → Thanh toán) */
export const autoBankOn = (st) => !!(supa && st?.autoBank)
const need = (o) => o && o.status !== 'cancelled' && (o.status === 'deposit' || (o.customer?.payment === 'bank' && (o.payStatus || 'unpaid') === 'unpaid'))

/** Trang "Đặt hàng thành công": hỏi máy chủ mỗi 8 giây xem shop đã nhận tiền chưa (khách chưa đăng nhập không có realtime).
 *  Trả về đơn đã cập nhật + cờ justPaid (vừa nhận tiền trong lúc khách đang xem). */
export function useLivePay(o, on) {
  const [live, setLive] = useState(null), [justPaid, setJust] = useState(false), seen = useRef('')
  const sig = (x) => [x?.status, x?.payStatus || 'unpaid', +x?.paidAmount || 0].join('|')
  const cur = o && live ? { ...o, ...live } : o, waiting = on && need(cur)
  useEffect(() => {
    if (!supa || !waiting || !o?.id) return
    let stop = false
    const tick = async () => {
      if (document.hidden) return
      const { data } = await supa.rpc('order_pay_state', { p_id: o.id })
      if (stop || !data?.status) return
      const now = sig(data)
      if (now === (seen.current || sig(o))) return
      seen.current = now
      setLive(data); if (!need({ ...o, ...data })) setJust(true)
      try { const mine = JSON.parse(localStorage.getItem(PFX + 'mine') || '[]'); localStorage.setItem(PFX + 'mine', JSON.stringify(mine.map((x) => (x.id === o.id ? { ...x, ...data } : x)))) } catch { /* bỏ qua */ }
    }
    const t = setInterval(tick, 8000); tick()
    return () => { stop = true; clearInterval(t) }
  }, [o?.id, waiting]) // eslint-disable-line react-hooks/exhaustive-deps
  return { o: cur, justPaid, waiting }
}
