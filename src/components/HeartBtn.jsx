import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { useWish } from '../context/WishlistContext.jsx'

/** Nút yêu thích. `label`: dạng chữ (trang chi tiết); `round`: nút tròn đứng cạnh nút mua (size = cỡ nút, px); mặc định: nút tròn góc ảnh thẻ sản phẩm. Bấm là hiện "Đã lưu / Đã bỏ" chốc lát */
export default function HeartBtn({ id, name = 'sản phẩm', label = false, round = false, size = 52, tabIndex, up = false }) {
  const { has, toggle } = useWish(), on = has(id), [msg, setMsg] = useState('')
  useEffect(() => { if (!msg) return; const t = setTimeout(() => setMsg(''), 1500); return () => clearTimeout(t) }, [msg])
  const click = (e) => { e.preventDefault(); toggle(id); setMsg(on ? 'Đã bỏ khỏi yêu thích' : 'Đã lưu vào yêu thích') }
  const tip = msg && <span role="status" className={`pointer-events-none absolute right-0 z-20 ${up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} whitespace-nowrap rounded-lg bg-ink-950/90 px-2.5 py-1 text-xs font-medium text-white shadow-lg`}>{msg}</span>
  if (label) return <button type="button" aria-pressed={on} onClick={click} className="relative text-accent hover:underline">{on ? '♥ Đã lưu vào yêu thích' : '♡ Lưu vào yêu thích'}{tip}</button>
  const aria = on ? `Bỏ ${name} khỏi yêu thích` : `Thêm ${name} vào yêu thích`
  if (round) return (
    <button type="button" aria-pressed={on} aria-label={aria} title={on ? 'Bỏ khỏi yêu thích' : 'Lưu vào yêu thích'} onClick={click} tabIndex={tabIndex} style={{ width: size, height: size }}
      className={`relative grid shrink-0 place-items-center rounded-xl border transition ${on ? 'border-accent bg-accent/10 text-accent' : 'border-white/15 text-zinc-300 hover:border-accent hover:text-accent'}`}>
      <Heart size={Math.round(size * 0.42)} className={on ? 'fill-accent' : ''} />{tip}
    </button>
  )
  return (
    <button type="button" aria-pressed={on} aria-label={aria} onClick={click}
      className="absolute right-3 top-3 z-10 grid h-9 w-9 place-items-center rounded-full bg-paper/90 text-[#3f3f46] shadow-md backdrop-blur transition hover:scale-110">
      <Heart size={18} className={on ? 'fill-accent text-accent' : ''} />{tip}
    </button>
  )
}
