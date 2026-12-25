import { useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { Camera, Check, Star, X } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import { useTitle } from '../lib/seo.js'
import { uploadImage } from '../lib/upload.js'
import { REVIEW_IMGS, REVIEW_MAX, reviewItems, submitReview } from '../lib/reviews.js'
import { Thumb, btn, inp } from '../components/ui.jsx'

/** /danh-gia/:id – khách đã nhận hàng (đơn Hoàn thành) đánh giá từng món: 1–5 sao, nhận xét, tối đa 3 ảnh. Shop duyệt rồi mới hiện. */
export default function Review() {
  useTitle('Đánh giá sản phẩm', '', { noindex: true })
  const { id } = useParams(), { user } = useAuth(), loc = useLocation()
  const [phone, setPhone] = useState(loc.state?.phone || user?.phone || ''), [data, setData] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const load = async (e) => { e?.preventDefault(); setErr(''); setBusy(true); try { setData(await reviewItems(id, phone, user?.id)) } catch (x) { setErr(x.message) } setBusy(false) }
  const done = (pid) => setData((d) => ({ ...d, reviewed: [...d.reviewed, pid] }))
  return (
    <div className="mx-auto max-w-2xl px-5 py-10 md:py-14">
      <h1 className="text-center font-display text-3xl font-bold text-white">Đánh giá sản phẩm</h1>
      <p className="mt-2 text-center text-zinc-400">Đơn <b className="text-white">{id}</b> – cảm ơn bạn đã mua hàng! Đánh giá của bạn giúp khách sau chọn đúng món.</p>
      {!data ? (
        <form onSubmit={load} className="mx-auto mt-8 max-w-sm space-y-3">
          <label className="block text-sm text-zinc-300">Số điện thoại đặt hàng<input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0912 345 678" className={`${inp} mt-1`} /></label>
          {err && <p className="text-sm text-red-400" role="alert">{err}</p>}
          <button disabled={busy || (!phone.trim() && !user)} className={`${btn} w-full`}>{busy ? 'Đang kiểm tra…' : 'Tiếp tục'}</button>
        </form>
      ) : (
        <div className="mt-8 space-y-4">
          {data.items.map((p) => <Item key={p.id} p={p} done={data.reviewed.includes(p.id)} send={async (s, t, imgs) => { await submitReview(id, phone, user?.id, p.id, s, t, imgs); done(p.id) }} />)}
          {data.items.length > 0 && data.items.every((p) => data.reviewed.includes(p.id)) && <p className="rounded-xl bg-emerald-500/10 p-4 text-center text-emerald-300">Cảm ơn bạn! Shop sẽ duyệt và hiện đánh giá trong ít ngày. <Link to="/shop" className="underline">Tiếp tục mua sắm</Link></p>}
        </div>)}
    </div>
  )
}

function Item({ p, done, send }) {
  const [s, setS] = useState(5), [t, setT] = useState(''), [imgs, setImgs] = useState([]), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const add = async (e) => {
    const fs = [...e.target.files].slice(0, REVIEW_IMGS - imgs.length); e.target.value = ''; setErr(''); setBusy(true)
    try { const u = []; for (const f of fs) u.push(await uploadImage(f, 'reviews')); setImgs((c) => [...c, ...u]) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const go = async () => { setBusy(true); setErr(''); try { await send(s, t.trim(), imgs) } catch (x) { setErr(x.message) } setBusy(false) }
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-800 p-4">
      <div className="flex items-center gap-3"><Thumb p={p} className="h-14 w-14 shrink-0 rounded-lg" /><b className="min-w-0 flex-1 text-white">{p.name}</b>{done && <span className="flex items-center gap-1 text-sm text-emerald-400"><Check size={16} />Đã gửi</span>}</div>
      {!done && <div className="mt-3 space-y-3">
        <div className="flex gap-1" role="radiogroup" aria-label="Số sao">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={s === n} aria-label={`${n} sao`} onClick={() => setS(n)} className="p-0.5 text-amber-400"><Star size={30} fill={n <= s ? 'currentColor' : 'none'} /></button>)}</div>
        <textarea rows={3} maxLength={REVIEW_MAX} value={t} onChange={(e) => setT(e.target.value)} placeholder="Sản phẩm thế nào? Màu, độ hoàn thiện, đóng gói, giao hàng…" className={inp} aria-label="Nhận xét" />
        <div className="flex flex-wrap items-center gap-2">
          {imgs.map((u) => <span key={u} className="relative"><img src={u} alt="" className="h-16 w-16 rounded-lg object-cover" /><button type="button" onClick={() => setImgs(imgs.filter((x) => x !== u))} aria-label="Bỏ ảnh" className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-red-600 text-paper"><X size={12} /></button></span>)}
          {imgs.length < REVIEW_IMGS && <label className="grid h-16 w-16 cursor-pointer place-items-center rounded-lg border border-dashed border-white/25 text-zinc-400 hover:text-white" title="Thêm ảnh"><Camera size={20} /><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={add} className="sr-only" /></label>}
          <span className="text-xs text-zinc-500">{t.length}/{REVIEW_MAX} · tối đa {REVIEW_IMGS} ảnh</span>
        </div>
        {err && <p className="text-sm text-red-400" role="alert">{err}</p>}
        <button type="button" disabled={busy} onClick={go} className={btn}>{busy ? 'Đang gửi…' : 'Gửi đánh giá'}</button>
      </div>}
    </div>
  )
}
