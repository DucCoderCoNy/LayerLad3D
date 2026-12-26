import { createContext, useContext, useEffect, useState } from 'react'
import { getStore, setRole, supa, uid, useStore } from '../lib/store.js'

const AuthContext = createContext(null)
/** Chuẩn hóa dữ liệu hồ sơ trước khi lưu */
const clean = (u) => ({ name: String(u.name || '').trim().slice(0, 80), phone: String(u.phone || '').trim().slice(0, 20), addresses: Array.isArray(u.addresses) ? u.addresses.slice(0, 10) : [], info: u.info && typeof u.info === 'object' && !Array.isArray(u.info) ? u.info : {} })
export const useAuth = () => useContext(AuthContext)

/** Chế độ 1 máy (chưa có .env): tài khoản giả lập trong localStorage, chỉ để demo */
function LocalAuth({ children }) {
  const [sid, setSid] = useState(() => localStorage.getItem('ll3d:session'))
  const [users, setUsers] = useStore('users')
  const user = users.find((u) => u.id === sid && !u.banned) || null
  const pk = user ? `${user.id}|${user.role}|${JSON.stringify(user.perms || {})}` : ''
  useEffect(() => { setRole(user?.role, user?.perms, user && { id: user.id, name: user.name || user.email }) }, [pk]) // eslint-disable-line react-hooks/exhaustive-deps
  const start = (id) => { localStorage.setItem('ll3d:session', id); setSid(id) }
  const login = async (email, pw) => {
    const u = getStore('users').find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === pw)
    if (!u) throw new Error('Email hoặc mật khẩu không đúng')
    if (u.banned) throw new Error('Tài khoản đã bị khóa')
    start(u.id)
  }
  const register = async (name, email, pw, phone) => {
    if (getStore('users').some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) throw new Error('Email đã được đăng ký')
    const u = { id: uid('u'), name, email: email.trim(), password: pw, phone, role: 'customer', banned: false, createdAt: Date.now() }
    setUsers((c) => [...c, u]); start(u.id)
  }
  const logout = () => { localStorage.removeItem('ll3d:session'); setSid(null) }
  /** Lưu hồ sơ: patch = { name?, phone?, addresses?, info? } */
  const saveProfile = async (patch) => { if (!user) throw new Error('Bạn cần đăng nhập'); const m = clean({ ...user, ...patch }); setUsers((c) => c.map((x) => (x.id === user.id ? { ...x, ...m } : x))) }
  const changePassword = async (oldPw, pw) => {
    if (!user || user.password !== oldPw) throw new Error('Mật khẩu hiện tại không đúng')
    setUsers((c) => c.map((x) => (x.id === user.id ? { ...x, password: pw } : x)))
  }
  return <AuthContext.Provider value={{ user, ready: true, login, register, logout, saveProfile, changePassword, logoutAll: logout }}>{children}</AuthContext.Provider>
}

/** Chế độ server: Supabase Auth (mật khẩu được mã hóa), vai trò lấy từ bảng profiles */
function SupaAuth({ children }) {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false)
  const loadProfile = async (session, retry = true) => {
    if (!session) { setUser(null); setRole(null); setReady(true); return }
    const { data } = await supa.from('profiles').select('*').eq('id', session.user.id).maybeSingle()
    if (!data && retry) { await new Promise((r) => setTimeout(r, 700)); return loadProfile(session, false) } // chờ trigger tạo hồ sơ
    if (data?.banned) { await supa.auth.signOut(); setUser(null); setRole(null); setReady(true); return }
    const u = data || { id: session.user.id, name: session.user.email, email: session.user.email, role: 'customer' }
    setUser(u); setRole(u.role || 'customer', u.perms, { id: u.id, name: u.name || u.email }); setReady(true)
  }
  useEffect(() => {
    supa.auth.getSession().then(({ data }) => loadProfile(data.session))
    const { data: sub } = supa.auth.onAuthStateChange((_e, session) => setTimeout(() => loadProfile(session), 0))
    return () => sub.subscription.unsubscribe()
  }, [])
  const login = async (email, pw) => {
    const { error } = await supa.auth.signInWithPassword({ email: email.trim(), password: pw })
    if (error) throw new Error('Email hoặc mật khẩu không đúng')
  }
  const register = async (name, email, pw, phone) => {
    const { data, error } = await supa.auth.signUp({ email: email.trim(), password: pw, options: { data: { name, phone } } })
    if (error) throw new Error(/registered/i.test(error.message) ? 'Email đã được đăng ký' : error.message)
    if (!data.session) throw new Error('Đã gửi email xác nhận, hãy kiểm tra hộp thư rồi đăng nhập')
  }
  const logout = () => supa.auth.signOut()
  // Google: chuyển sang trang Google rồi quay về /login (trang đó thấy đã đăng nhập sẽ tự chuyển tiếp); hồ sơ do trigger handle_new_user tạo, tên lấy từ Google
  const loginGoogle = async () => { const { error } = await supa.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + '/login' + location.search } }); if (error) throw new Error(error.message) }
  /** Lưu hồ sơ qua hàm update_my_profile (migration 011): chỉ sửa được hồ sơ của chính mình, không đổi được vai trò */
  const saveProfile = async (patch) => {
    if (!user) throw new Error('Bạn cần đăng nhập')
    const m = clean({ ...user, ...patch })
    const { error } = await supa.rpc('update_my_profile', { p_name: m.name, p_phone: m.phone, p_addresses: m.addresses, p_info: m.info })
    if (error) throw new Error(/update_my_profile|PGRST202|schema cache/i.test(error.message + error.code) ? 'Máy chủ chưa được cập nhật để lưu hồ sơ (cần chạy file 011_customer_profile.sql trên Supabase).' : error.message)
    setUser((u) => ({ ...u, ...m }))
  }
  const changePassword = async (oldPw, pw) => {
    const { error: e1 } = await supa.auth.signInWithPassword({ email: user.email, password: oldPw })
    if (e1) throw new Error('Mật khẩu hiện tại không đúng')
    const { error } = await supa.auth.updateUser({ password: pw })
    if (error) throw new Error(/different|same/i.test(error.message) ? 'Mật khẩu mới phải khác mật khẩu cũ' : error.message)
  }
  const logoutAll = () => supa.auth.signOut({ scope: 'global' })
  return <AuthContext.Provider value={{ user, ready, login, loginGoogle, register, logout, saveProfile, changePassword, logoutAll }}>{children}</AuthContext.Provider>
}

export const AuthProvider = supa ? SupaAuth : LocalAuth
