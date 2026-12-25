import { useEffect, useMemo, useState } from 'react'
import { useCart } from '../context/CartContext.jsx'
import { useLoaded, useStore } from './store.js'
import { liveOf } from './cartUtils.js'
import { formatVND } from '../data/products.js'

/** Kiểm tra giỏ với sản phẩm đang bán (trang Giỏ hàng + Thanh toán): tự cập nhật giá mới, giảm số lượng vượt tồn kho và báo cho khách.
 *  live[key] = liveOf(...), bad = món ngừng bán / hết hàng (phải xóa mới đặt được). Máy chủ vẫn tự tính lại giá khi đặt – đây chỉ để khách khỏi bất ngờ. */
export function useCartCheck() {
  const { raw: items, setItems } = useCart(), [products] = useStore('products'), loaded = useLoaded(), [notes, setNotes] = useState([])
  const live = useMemo(() => Object.fromEntries(items.map((i) => [i.key, loaded ? liveOf(i, products) : null])), [items, products, loaded])
  useEffect(() => {
    if (!loaded) return
    const msg = []
    const next = items.map((i) => {
      const l = live[i.key]
      if (!l || l.gone || !l.stock) return i
      let x = i
      if (Number.isFinite(l.price) && l.price !== i.price) { msg.push(`Giá "${i.name}" đã đổi: ${formatVND(i.price)} → ${formatVND(l.price)}`); x = { ...x, price: l.price } }
      if (i.qty > l.stock) { msg.push(`"${i.name}" chỉ còn ${l.stock} – đã giảm số lượng`); x = { ...x, qty: l.stock } }
      return x
    })
    if (msg.length) { setItems(next); setNotes((n) => [...new Set([...n, ...msg])].slice(-5)) }
  }, [live]) // eslint-disable-line react-hooks/exhaustive-deps
  const bad = items.filter((i) => { const l = live[i.key]; return l && (l.gone || !l.stock) })
  return { live, notes, bad }
}
