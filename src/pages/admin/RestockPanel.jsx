import { useState } from 'react'
import { Bell, Check, MessageCircle, Trash2 } from 'lucide-react'
import { useStore } from '../../lib/store.js'
import { productPath } from '../../lib/seo.js'
import { restockMsg } from '../../lib/restock.js'
import { copyText } from '../../lib/clipboard.js'
import { Modal, btn2 } from '../../components/ui.jsx'

/** Khách bấm "Báo tôi khi có hàng" ở sản phẩm hết hàng → danh sách ở đây; có hàng lại thì nhắn Zalo rồi bấm "Đã báo" */
export function useRestockWaiting() { const [rs] = useStore('restock'); return rs.filter((r) => r.state === 'wait').length }

export default function RestockPanel({ onClose }) {
  const [rs, setRs] = useStore('restock'), [products] = useStore('products'), [done, setDone] = useState(false), [copied, setCopied] = useState('')
  const list = rs.filter((r) => (done ? r.state === 'done' : r.state === 'wait')).sort((a, b) => (b.t || 0) - (a.t || 0))
  const groups = [...new Set(list.map((r) => r.pid))].map((pid) => ({ pid, p: products.find((x) => x.id === pid), rows: list.filter((r) => r.pid === pid) }))
    .sort((a, b) => (+(b.p?.stock > 0) - +(a.p?.stock > 0)) || b.rows.length - a.rows.length) // món đã có hàng lại lên đầu
  const mark = (ids, state) => setRs(rs.map((r) => (ids.includes(r.id) ? { ...r, state, doneAt: Date.now() } : r)))
  const copy = async (r, p) => { await copyText(restockMsg(r, location.origin + (p ? productPath(p) : '/shop'))); setCopied(r.id); setTimeout(() => setCopied(''), 2000) }
  // Có onClose = khung nổi trong trang Sản phẩm; không có = trang riêng (Quản lý trang bán hàng → Khách chờ hàng)
  const body = (
    <>
      <div className="mb-3 flex gap-2 text-sm">
        <button type="button" onClick={() => setDone(false)} className={`rounded-lg px-3 py-1.5 ${!done ? 'bg-accent/15 text-accent' : 'text-zinc-400'}`}>Đang chờ</button>
        <button type="button" onClick={() => setDone(true)} className={`rounded-lg px-3 py-1.5 ${done ? 'bg-accent/15 text-accent' : 'text-zinc-400'}`}>Đã báo</button>
      </div>
      {!groups.length ? <p className="py-6 text-center text-sm text-zinc-500"><Bell className="mx-auto mb-2" />{done ? 'Chưa báo cho khách nào.' : 'Chưa có khách nào đăng ký chờ hàng.'}</p> : (
        <div className="max-h-[65vh] space-y-4 overflow-y-auto pr-1">{groups.map(({ pid, p, rows }) => (
          <div key={pid} className="rounded-xl border border-white/10 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-white">{p?.name || rows[0].pname} <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${p?.stock > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'}`}>{p?.stock > 0 ? `Đã có hàng (${p.stock})` : 'Vẫn hết hàng'}</span></p>
              {!done && <button type="button" onClick={() => mark(rows.map((r) => r.id), 'done')} className={`${btn2} !py-1 text-xs`}>Đã báo cả {rows.length} khách</button>}
            </div>
            <ul className="divide-y divide-white/5 text-sm">{rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
                <span className="min-w-0 flex-1 text-zinc-300">{r.name || 'Khách'} · <b className="text-white">{r.phone}</b><small className="block text-xs text-zinc-500">{new Date(r.t).toLocaleString('vi-VN')}</small></span>
                <a href={`https://zalo.me/${r.phone}`} target="_blank" rel="noreferrer" onClick={() => copy(r, p)} title="Mở Zalo + sao chép tin nhắn mẫu" className="flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 text-xs text-zinc-200 hover:border-[#0068ff]"><MessageCircle size={14} className="text-[#0068ff]" />{copied === r.id ? 'Đã chép tin nhắn' : 'Zalo'}</a>
                {done ? <button type="button" onClick={() => mark([r.id], 'wait')} className="text-xs text-zinc-400 hover:text-white">Chuyển lại chờ</button>
                  : <button type="button" onClick={() => mark([r.id], 'done')} aria-label="Đã báo" className="grid h-7 w-7 place-items-center rounded-lg text-zinc-400 hover:bg-emerald-500/10 hover:text-emerald-400"><Check size={15} /></button>}
                <button type="button" onClick={() => confirm('Xóa đăng ký này?') && setRs(rs.filter((x) => x.id !== r.id))} aria-label="Xóa" className="grid h-7 w-7 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 size={15} /></button>
              </li>))}</ul>
          </div>))}</div>)}
      <p className="mt-3 text-xs text-zinc-500">Bấm "Zalo" để mở chat với khách – tin nhắn báo có hàng đã được sao chép sẵn, chỉ cần dán và gửi.{' '}Có Telegram thì bot tự báo khi món hết hàng được nhập kho lại.</p>
    </>
  )
  return onClose ? <Modal title="Khách chờ báo có hàng" onClose={onClose} wide>{body}</Modal>
    : <div className="max-w-3xl space-y-4"><h1 className="font-display text-3xl font-bold text-white">Khách chờ báo có hàng</h1><div className="rounded-2xl border border-white/10 bg-ink-800 p-5">{body}</div></div>
}
