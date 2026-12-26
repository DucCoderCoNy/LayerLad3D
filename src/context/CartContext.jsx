import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { track } from '../lib/stats.js'
import { useStore } from '../lib/store.js'
import { tierOnOf, withTiers } from '../lib/product.js'
import { useAuth } from './AuthContext.jsx'
import { infoOf } from '../lib/profile.js'
import { cartFromAcc, cartToAcc, mergeCart } from '../lib/cartSync.js'

const CartContext = createContext(null)
export const useCart = () => useContext(CartContext)

/** Giỏ hàng (lưu localStorage): items = [{ key, id, name, price, image, color, qty, variant?, vname? }] */
export function CartProvider({ children }) {
  const [items, setItems] = useState(() => { try { return JSON.parse(localStorage.getItem('ll3d:cart')) || [] } catch { return [] } })
  const [open, setOpen] = useState(false)
  useEffect(() => localStorage.setItem('ll3d:cart', JSON.stringify(items)), [items])
  // Đã đăng nhập: giỏ lưu kèm hồ sơ (info.cart, chỉ mã món + số lượng) → mở máy khác vẫn thấy. Vừa đăng nhập thì gộp giỏ tài khoản vào máy này.
  const { user, saveProfile } = useAuth(), merged = useRef(null), [products0] = useStore('products')
  useEffect(() => {
    if (!user || merged.current === user.id || (!products0.length && infoOf(user).cart?.length)) return // chờ tải sản phẩm để dựng lại tên / giá / ảnh
    merged.current = user.id
    const acc = cartFromAcc(infoOf(user).cart, products0)
    if (acc.length) setItems((c) => mergeCart(c, acc))
  }, [user?.id, products0.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!user || merged.current !== user.id || !saveProfile || ['admin', 'staff'].includes(user.role)) return
    const next = cartToAcc(items)
    if (JSON.stringify(infoOf(user).cart || []) === JSON.stringify(next)) return
    // shortcut: lưu cả info (kèm yêu thích) – giỏ và yêu thích đổi cùng lúc trong 1,5 giây có thể ghi đè nhau, hiếm; tách cột riêng nếu gặp
    const t = setTimeout(() => saveProfile({ info: { ...infoOf(user), cart: next } }).catch(() => { /* lỗi mạng: giỏ vẫn còn trên máy */ }), 1500)
    return () => clearTimeout(t)
  }, [items, user]) // eslint-disable-line react-hooks/exhaustive-deps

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
  // Xóa món → nhớ 6 giây để bấm "Hoàn tác" (ngăn giỏ trượt và trang /gio-hang dùng chung)
  const [undo, setUndo] = useState(null), ut = useRef(0)
  const removeItem = (key) => {
    const at = items.findIndex((i) => i.key === key)
    if (at >= 0) { setUndo({ it: items[at], at }); clearTimeout(ut.current); ut.current = setTimeout(() => setUndo(null), 6000) }
    setItems((c) => c.filter((i) => i.key !== key))
  }
  const undoRemove = () => { if (!undo) return; setItems((c) => (c.some((x) => x.key === undo.it.key) ? c : [...c.slice(0, undo.at), undo.it, ...c.slice(undo.at)])); setUndo(null); clearTimeout(ut.current) }
  const clear = () => setItems([])

  // items = giá sau giảm mua nhiều (price, base, tierPct); raw = đúng như lưu trong máy (giá gốc)
  const [products] = useStore('products'), [st] = useStore('settings'), on = tierOnOf(st), priced = useMemo(() => withTiers(items, products, on), [items, products, on])
  const value = useMemo(() => ({
    items: priced, raw: items, addItem, addConfigured, setQty, removeItem, undo, undoRemove, clear, open, setOpen, setItems,
    count: items.reduce((s, i) => s + i.qty, 0),
    total: priced.reduce((s, i) => s + i.qty * i.price, 0),
  }), [items, priced, open, undo])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
