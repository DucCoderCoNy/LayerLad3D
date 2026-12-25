import { useState } from 'react'
import { Check, EyeOff, MessageSquareReply, Star, Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { publishReviews } from '../../lib/reviews.js'
import { productPath } from '../../lib/seo.js'
import { btn, btn2, inp } from '../../components/ui.jsx'

const TABS = [['wait', 'Chờ duyệt'], ['ok', 'Đang hiện'], ['hide', 'Đã ẩn']]
export const useReviewsWaiting = () => { const [rv] = useStore('reviews'); return rv.filter((r) => r.state === 'wait').length }

/** Đánh giá của khách (đơn Hoàn thành): duyệt thì hiện ở trang sản phẩm, ẩn thì thôi; trả lời công khai. Mỗi lần đổi, sản phẩm được tính lại sao trung bình. */
export default function AdminReviews() {
  const [rv, setRv] = useStore('reviews'), [products] = useStore('products'), [tab, setTab] = useState('wait'), [rep, setRep] = useState(null)
  const list = rv.filter((r) => r.state === tab).sort((a, b) => b.t - a.t)
  const upd = (r, d) => { const next = d ? rv.map((x) => (x.id === r.id ? { ...x, ...d } : x)) : rv.filter((x) => x.id !== r.id); setRv(next); publishReviews(r.pid, next) }
  return (
    <div className="max-w-4xl space-y-4">
      <div><h1 className="font-display text-3xl font-bold text-white">Đánh giá sản phẩm</h1><p className="text-sm text-zinc-400">Chỉ khách có đơn <b>Hoàn thành</b> mới gửi được (kiểm tra mã đơn + SĐT). Bấm Duyệt thì đánh giá hiện ở trang sản phẩm; tên khách tự che bớt (vd N. V. Lan).</p></div>
      <div className="flex gap-2 text-sm">{TABS.map(([k, l]) => { const n = rv.filter((r) => r.state === k).length; return <button key={k} type="button" onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 ${tab === k ? 'bg-accent/15 text-accent' : 'text-zinc-400 hover:text-white'}`}>{l}{n > 0 && ` (${n})`}</button> })}</div>
      {!list.length && <p className="rounded-2xl border border-white/10 bg-ink-800 p-8 text-center text-zinc-500"><Star className="mx-auto mb-2" />Chưa có đánh giá nào ở mục này. Gửi khách link đánh giá bằng tin nhắn mẫu "Cảm ơn & xin đánh giá" trong đơn hàng.</p>}
      <ul className="space-y-3">{list.map((r) => { const p = products.find((x) => x.id === r.pid); return (
        <li key={r.id} className="rounded-2xl border border-white/10 bg-ink-800 p-4 text-sm">
          <p className="flex flex-wrap items-center gap-2"><span className="text-amber-400">{'★'.repeat(r.stars)}<span className="text-zinc-600">{'★'.repeat(5 - r.stars)}</span></span><b className="text-white">{r.name}</b><span className="text-xs text-zinc-500">đơn {r.order} · {new Date(r.t).toLocaleString('vi-VN')}</span></p>
          <p className="mt-1 text-zinc-400">Sản phẩm: {p ? <a href={productPath(p)} target="_blank" rel="noreferrer" className="text-accent hover:underline">{p.name}</a> : r.pname || 'đã xóa'}</p>
          {r.text && <p className="mt-2 whitespace-pre-line text-zinc-200">{r.text}</p>}
          {r.imgs?.length > 0 && <div className="mt-2 flex gap-2">{r.imgs.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" className="h-20 w-20 rounded-lg object-cover" /></a>)}</div>}
          {r.reply && rep?.id !== r.id && <p className="mt-2 rounded-lg bg-white/[.04] px-3 py-2 text-zinc-300"><b className="text-white">Shop trả lời:</b> {r.reply}</p>}
          {rep?.id === r.id && <div className="mt-2 space-y-2"><textarea rows={2} maxLength={500} value={rep.text} onChange={(e) => setRep({ ...rep, text: e.target.value })} placeholder="Lời trả lời công khai (khách khác cũng thấy)" className={inp} />
            <div className="flex gap-2"><button type="button" onClick={() => { upd(r, { reply: rep.text.trim() }); setRep(null) }} className={btn}>Lưu trả lời</button><button type="button" onClick={() => setRep(null)} className={btn2}>Thôi</button></div></div>}
          <div className="mt-3 flex flex-wrap gap-2">
            {r.state !== 'ok' && <button type="button" onClick={() => upd(r, { state: 'ok' })} className={`${btn} inline-flex items-center gap-1.5 !py-1.5`}><Check size={15} />Duyệt – cho hiện</button>}
            {r.state !== 'hide' && <button type="button" onClick={() => upd(r, { state: 'hide' })} className={`${btn2} inline-flex items-center gap-1.5 !py-1.5`}><EyeOff size={15} />Ẩn</button>}
            <button type="button" onClick={() => setRep({ id: r.id, text: r.reply || '' })} className={`${btn2} inline-flex items-center gap-1.5 !py-1.5`}><MessageSquareReply size={15} />{r.reply ? 'Sửa trả lời' : 'Trả lời'}</button>
            <button type="button" onClick={() => confirm('Xóa hẳn đánh giá này? (khách không gửi lại được cho món này)') && upd(r, null)} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-red-300 hover:bg-red-500/10"><Trash2 size={15} />Xóa</button>
          </div>
        </li>) })}</ul>
    </div>
  )
}
