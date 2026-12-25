import { useState } from 'react'
import { Bell, Check } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { requestRestock } from '../lib/restock.js'
import { inp } from './ui.jsx'

/** Sản phẩm hết hàng: khách để lại tên + SĐT, có hàng lại shop nhắn Zalo báo */
export default function RestockBox({ p }) {
  const { user } = useAuth(), [open, setOpen] = useState(false), [f, setF] = useState({ name: user?.name || '', phone: user?.phone || '' })
  const [busy, setBusy] = useState(false), [err, setErr] = useState(''), [done, setDone] = useState(false)
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    try { await requestRestock(p, f.name, f.phone); setDone(true) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  if (done) return <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300"><Check size={17} className="shrink-0" />Đã ghi nhận! Có hàng lại shop sẽ nhắn Zalo cho bạn theo số {f.phone}.</p>
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-accent px-5 py-3 text-sm font-semibold text-accent transition hover:bg-accent/10"><Bell size={17} />Báo tôi khi có hàng</button>
  return (
    <form onSubmit={send} className="mt-3 space-y-2 rounded-xl border border-accent/40 bg-accent/5 p-4">
      <p className="text-sm font-medium text-white">Báo tôi khi "{p.name}" có hàng lại</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={60} placeholder="Tên của bạn" aria-label="Tên của bạn" className={inp} />
        <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} inputMode="tel" required placeholder="Số điện thoại (Zalo)" aria-label="Số điện thoại" className={inp} />
      </div>
      {err && <p className="text-sm text-red-400" role="alert">{err}</p>}
      <p className="text-xs text-zinc-500">Shop chỉ dùng số này để nhắn báo có hàng, không gửi quảng cáo.</p>
      <button disabled={busy} className="w-full rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-onaccent disabled:opacity-50">{busy ? 'Đang gửi…' : 'Gửi đăng ký'}</button>
    </form>
  )
}
