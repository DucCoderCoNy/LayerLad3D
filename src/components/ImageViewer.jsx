import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'

/** Xem ảnh toàn màn hình: vuốt / phím mũi tên để đổi ảnh, chạm 2 lần (hoặc nút kính lúp) để phóng to, Esc để đóng */
export default function ImageViewer({ imgs, start = 0, alt = '', onClose }) {
  const [i, setI] = useState(start), [zoom, setZoom] = useState(false), [origin, setOrigin] = useState('50% 50%')
  const t = useRef(null), lastTap = useRef(0), n = imgs.length
  const go = (d) => { setZoom(false); setI((x) => (x + d + n) % n) }
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1) }
    document.documentElement.style.overflow = 'hidden'; addEventListener('keydown', k)
    return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', k) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const toggleZoom = (x, y, r) => { if (r) setOrigin(`${((x - r.left) / r.width) * 100}% ${((y - r.top) / r.height) * 100}%`); setZoom((z) => !z) }
  const btn = 'grid h-11 w-11 place-items-center rounded-full bg-paper/10 text-paper backdrop-blur hover:bg-paper/20'
  // Gắn thẳng vào <body>: <main> có isolate nên z-index bên trong không vượt được đầu trang / thanh đáy
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Xem ảnh sản phẩm" className="fixed inset-0 z-[70] flex flex-col bg-[#050607]">
      <div className="flex items-center justify-between px-3 pb-3 pt-[max(.75rem,env(safe-area-inset-top))] text-paper">
        <span className="rounded-full bg-paper/10 px-3 py-1 text-sm">{i + 1} / {n}</span>
        <div className="flex gap-2">
          <button onClick={() => toggleZoom()} aria-label={zoom ? 'Thu nhỏ' : 'Phóng to'} className={btn}>{zoom ? <ZoomOut size={20} /> : <ZoomIn size={20} />}</button>
          <button onClick={onClose} aria-label="Đóng" className={btn}><X size={22} /></button>
        </div>
      </div>
      <div className={`relative flex flex-1 items-center justify-center overflow-hidden ${zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
        onTouchStart={(e) => { t.current = e.touches.length === 1 ? e.touches[0].clientX : null }}
        onTouchEnd={(e) => {
          const p = e.changedTouches[0], dx = t.current == null ? 0 : p.clientX - t.current
          if (!zoom && n > 1 && Math.abs(dx) > 50) return go(dx < 0 ? 1 : -1)
          const now = Date.now(); if (now - lastTap.current < 300) { toggleZoom(p.clientX, p.clientY, e.currentTarget.getBoundingClientRect()); lastTap.current = 0 } else lastTap.current = now
        }}
        onClick={(e) => { if (e.detail === 0 || 'ontouchstart' in window) return; toggleZoom(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect()) }}>
        <img src={imgs[i]} alt={alt} draggable={false} className="max-h-full max-w-full select-none object-contain transition-transform duration-300" style={{ transform: zoom ? 'scale(2.2)' : 'none', transformOrigin: origin }} />
        {n > 1 && !zoom && <>
          <button onClick={(e) => { e.stopPropagation(); go(-1) }} aria-label="Ảnh trước" className={`${btn} absolute left-3 top-1/2 -translate-y-1/2 max-md:hidden`}><ChevronLeft size={24} /></button>
          <button onClick={(e) => { e.stopPropagation(); go(1) }} aria-label="Ảnh sau" className={`${btn} absolute right-3 top-1/2 -translate-y-1/2 max-md:hidden`}><ChevronRight size={24} /></button>
        </>}
      </div>
      {n > 1 && (
        <div className="flex justify-center gap-2 overflow-x-auto p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {imgs.map((u, k) => <button key={u + k} onClick={() => { setZoom(false); setI(k) }} aria-label={`Ảnh ${k + 1}`} className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${k === i ? 'border-accent' : 'border-transparent opacity-50'}`}><img src={u} alt="" className="h-full w-full object-cover" /></button>)}
        </div>)}
      <p className="pb-2 text-center text-xs text-paper/50 max-md:hidden">Bấm vào ảnh để phóng to · phím ← → để đổi ảnh</p>
    </div>,
    document.body,
  )
}
