import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { MessageCircle, MessagesSquare, Phone, X } from 'lucide-react'
import { useStore } from '../lib/store.js'
import { SITE } from '../data/site.js'

/** Liên hệ nhanh góc phải dưới. Máy tính: Zalo, Messenger (nếu có), gọi điện xếp dọc.
 *  Điện thoại: gộp thành 1 nút "Liên hệ", bấm mới bung ra – nằm trên thanh điều hướng dưới, không che nội dung. */
export default function FloatingContact() {
  const [st] = useStore('settings'), [open, setOpen] = useState(false), { pathname } = useLocation()
  useEffect(() => setOpen(false), [pathname])
  const tel = (st.phone || '').replace(/[^\d+]/g, '')
  const cls = 'grid h-12 w-12 place-items-center rounded-full shadow-lg shadow-black/40 transition hover:scale-110'
  const links = [
    [st.zalo || SITE.zalo, 'Chat Zalo', 'bg-[#0068ff] text-paper', <b key="z" className="text-xs">Zalo</b>, true],
    st.messenger && [st.messenger, 'Chat Messenger', 'bg-[#a033ff] text-paper', <MessageCircle key="m" size={22} />, true],
    tel && [`tel:${tel}`, 'Gọi điện', 'bg-neon text-ink-950', <Phone key="p" size={22} />, false],
  ].filter(Boolean)
  return (
    <>
      {/* Máy tính / máy tính bảng */}
      <div className="fixed bottom-5 right-5 z-30 hidden flex-col gap-3 transition-[bottom] duration-300 md:flex [.has-buybar_&]:bottom-24">
        {links.map(([href, l, c, ic, ext]) => <a key={l} href={href} {...(ext && { target: '_blank', rel: 'noreferrer' })} aria-label={l} className={`${cls} ${c}`}>{ic}</a>)}
      </div>
      {/* Điện thoại */}
      <div className="fixed right-3 z-30 flex flex-col items-end gap-2.5 transition-[bottom] duration-300 md:hidden bottom-[calc(4.5rem+env(safe-area-inset-bottom))] [.has-buybar_&]:bottom-[calc(5.5rem+env(safe-area-inset-bottom))] [.checkout-bar_&]:bottom-[calc(6rem+env(safe-area-inset-bottom))]">
        {open && links.map(([href, l, c, ic, ext]) => (
          <a key={l} href={href} {...(ext && { target: '_blank', rel: 'noreferrer' })} className="flex items-center gap-2" onClick={() => setOpen(false)}>
            <span className="rounded-full bg-ink-800 px-3 py-1.5 text-sm font-medium text-white shadow-lg">{l}</span><span className={`grid h-11 w-11 place-items-center rounded-full shadow-lg ${c}`}>{ic}</span>
          </a>))}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? 'Đóng liên hệ' : 'Liên hệ shop'}
          className={`grid h-12 w-12 place-items-center rounded-full shadow-lg shadow-black/40 transition ${open ? 'bg-ink-700 text-white' : 'bg-accent text-onaccent'}`}>
          {open ? <X size={22} /> : <MessagesSquare size={22} />}
        </button>
      </div>
    </>
  )
}
