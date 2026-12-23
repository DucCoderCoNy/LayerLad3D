import { useEffect, useRef, useState } from 'react'

/** Hiện dần + trượt lên khi phần này cuộn tới màn hình.
 *  An toàn: lúc đầu luôn hiện; chỉ phần đang nằm DƯỚI màn hình mới được ẩn tạm để chờ cuộn tới (máy bật "giảm chuyển động" thì CSS cho hiện ngay). */
export default function Reveal({ children, className = '' }) {
  const ref = useRef(null), [st, setSt] = useState('show') // show | wait | in
  useEffect(() => {
    const el = ref.current
    if (!el || !('IntersectionObserver' in window) || el.getBoundingClientRect().top < window.innerHeight) return
    setSt('wait')
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSt('in'); io.disconnect() } }, { rootMargin: '0px 0px -8% 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return <div ref={ref} className={`${st === 'show' ? '' : `reveal ${st === 'in' ? 'in' : ''}`} ${className}`}>{children}</div>
}
