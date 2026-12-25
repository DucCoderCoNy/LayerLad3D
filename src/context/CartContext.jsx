import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { track } from '../lib/stats.js'

const CartContext = createContext(null)
export const useCart = () => useContext(CartContext)

/** Giỏ hàng (lưu localStorage): items = [{ key, id, name, price, image, color, qty, variant?, vname? }] */
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => { try { return JSON.parse(localStorage.getItem('ll3d:cart')) || [] } catch { return [] } })
  const [open, setOpen] = useState(false)
  useEffect(() => localStorage.setItem('ll3d:cart', JSON.stringify(items)), [items])

  /** v = phân loại khách chọn ({ id, name, price, image }) – sản phẩm có phân loại thì giá theo phân loại; server tính lại giá khi đặt */
  /** notes = ghi chú khách điền cho sản phẩm in theo yêu cầu [{ label, value }] – khác ghi chú thì tách dòng */
  const addItem = (p, color = '', qty = 1, v = null, notes = []) => {
    setItems((cur) => {
      const key = p.id + (v ? '|' + v.id : '') + '|' + color + (notes.length ? '|' + JSON.stringify(notes.map((n) => n.value)) : '')
      if (cur.some((i) => i.key === key)) return cur.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i))
      return [...cur, { key, id: p.id, name: v ? `${p.name} – ${v.name}` : p.name, price: v ? +v.price : p.price, image: v?.image || p.images?.[0] || p.image, hue: p.hue, color, qty, ...(v && { variant: v.id, vname: v.name }), ...(notes.length && { notes }) }]
    })
    setOpen(true); track('cart')
  }
  /** Món tùy biến (móc khóa, thời khóa biểu): it = { id:'cfg-...', name, price, color, cfg, hue } – server tính lại giá từ cfg */
  const addConfigured = (it, qty = 1) => {
    setItems((cur) => {
      const key = it.id + JSON.stringify(it.cfg)
      if (cur.some((i) => i.key === key)) return cur.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i))
      return [...cur, { ...it, key, qty }]
    })
    setOpen(true)
  }
  const setQty = (key, qty) => setItems((c) => c.map((i) => (i.key === key ? { ...i, qty: Math.max(1, qty) } : i)))
  const removeItem = (key) => setItems((c) => c.filter((i) => i.key !== key))
  const clear = () => setItems([])

  const value = useMemo(() => ({
    items, addItem, addConfigured, setQty, removeItem, clear, open, setOpen, setItems,
    count: items.reduce((s, i) => s + i.qty, 0),
    total: items.reduce((s, i) => s + i.qty * i.price, 0),
  }), [items, open])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
