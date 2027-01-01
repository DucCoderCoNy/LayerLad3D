import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { infoOf } from '../lib/profile.js'
import { useLoaded, useStore } from '../lib/store.js'

const Ctx = createContext(null), KEY = 'll3d:wish'
const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]') } catch { return [] } }

/** Danh sách yêu thích: lưu trên máy khách (localStorage); đã đăng nhập thì gộp và lưu kèm hồ sơ để xem được trên máy khác */
export function WishlistProvider({ children }) {
  const { user, saveProfile } = useAuth(), [ids, setIds] = useState(load), merged = useRef(null)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(ids)) } catch { /* bỏ qua */ } }, [ids])
  // Chỉ tính sản phẩm còn bán; tải xong dữ liệu thì bỏ mã sản phẩm đã xoá / ẩn (trước đây đếm cả chúng nên báo "1" mà trang trống)
  const [products] = useStore('products'), loaded = useLoaded()
  const live = useMemo(() => ids.filter((id) => products.some((p) => p.id === id && p.active)), [ids, products])
  useEffect(() => { if (loaded && products.length && live.length !== ids.length) setIds(live) }, [loaded, products.length, live]) // eslint-disable-line react-hooks/exhaustive-deps
  // Vừa đăng nhập: gộp danh sách đã lưu trong tài khoản vào máy này
  useEffect(() => {
    if (!user || merged.current === user.id) return
    merged.current = user.id
    const acc = infoOf(user).wish
    if (Array.isArray(acc) && acc.length) setIds((c) => [...new Set([...c, ...acc])].slice(0, 100))
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Đổi danh sách khi đã đăng nhập → lưu vào hồ sơ (chờ 1,5 giây để gom nhiều lần bấm)
  useEffect(() => {
    if (!user || merged.current !== user.id || !saveProfile) return
    const acc = infoOf(user).wish || []
    if (JSON.stringify(acc) === JSON.stringify(ids)) return
    const t = setTimeout(() => saveProfile({ info: { ...infoOf(user), wish: ids } }).catch(() => { /* chưa chạy migration 011: vẫn lưu trên máy */ }), 1500)
    return () => clearTimeout(t)
  }, [ids, user]) // eslint-disable-line react-hooks/exhaustive-deps
  const value = useMemo(() => ({ ids, count: live.length, has: (id) => ids.includes(id), toggle: (id) => setIds((c) => (c.includes(id) ? c.filter((x) => x !== id) : [id, ...c].slice(0, 100))) }), [ids])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useWish = () => useContext(Ctx)
