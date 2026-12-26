import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useStore } from '../lib/store.js'
import { Field, btn, inp } from '../components/ui.jsx'

export default function Auth() {
  const { user, login, loginGoogle, register } = useAuth(), [st] = useStore('settings')
  const nav = useNavigate()
  const [reg, setReg] = useState(false), [f, setF] = useState({ name: '', email: '', pw: '', phone: '' }), [err, setErr] = useState('')
  // ?next=/admin/... : quét tem QR khi chưa đăng nhập → đăng nhập xong quay lại đúng trang (chỉ nhận đường dẫn trong /admin)
  const next = new URLSearchParams(window.location.search).get('next') || '', okNext = /^\/admin(\/[\w\-/%.]*)?$/.test(next)
  if (user) return <Navigate to={(user.role === 'admin' || user.role === 'staff') ? (okNext ? next : '/admin') : '/account'} replace />
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    try { reg ? await register(f.name, f.email, f.pw, f.phone) : await login(f.email, f.pw); nav(okNext && !reg ? next : '/account') } catch (x) { setErr(x.message) }
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 px-5 py-20">
      <h1 className="font-display text-3xl font-bold text-white">{reg ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
      {loginGoogle && st.googleOn && <>
        <button type="button" onClick={() => loginGoogle().catch((x) => setErr(x.message))} className="flex w-full items-center justify-center gap-3 rounded-xl border border-white/15 bg-white/[.03] px-5 py-3 font-medium text-white transition hover:border-white/40">
          <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
          Tiếp tục với Google</button>
        <p className="flex items-center gap-3 text-xs text-zinc-500"><span className="h-px flex-1 bg-white/10" />hoặc dùng email<span className="h-px flex-1 bg-white/10" /></p>
      </>}
      {reg && <Field label="Họ tên"><input required value={f.name} onChange={set('name')} className={inp} /></Field>}
      <Field label="Email"><input required type="email" value={f.email} onChange={set('email')} className={inp} /></Field>
      {reg && <Field label="Số điện thoại"><input value={f.phone} onChange={set('phone')} className={inp} /></Field>}
      <Field label="Mật khẩu"><input required type="password" minLength={6} value={f.pw} onChange={set('pw')} className={inp} /></Field>
      {err && <p className="text-sm text-red-400">{err}</p>}
      <button className={`${btn} w-full`}>{reg ? 'Đăng ký' : 'Đăng nhập'}</button>
      <button type="button" onClick={() => { setReg(!reg); setErr('') }} className="w-full text-sm text-zinc-400 hover:text-accent">{reg ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}</button>
    </form>
  )
}
