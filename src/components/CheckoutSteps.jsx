import { Link } from 'react-router-dom'
import { Check } from 'lucide-react'

const STEPS = [['Giỏ hàng', '/gio-hang'], ['Thông tin giao hàng', '/checkout'], ['Hoàn tất', null]]

/** Thanh các bước mua hàng: at = 0 giỏ hàng, 1 thanh toán, 2 xong */
export default function CheckoutSteps({ at }) {
  return (
    <ol className="mb-6 flex items-center gap-2 text-xs sm:text-sm" aria-label="Các bước đặt hàng">
      {STEPS.map(([l, to], k) => {
        const done = k < at, cur = k === at
        const dot = <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? 'bg-accent/20 text-accent' : cur ? 'bg-accent text-onaccent' : 'bg-white/10 text-zinc-500'}`}>{done ? <Check size={13} /> : k + 1}</span>
        const body = <>{dot}<span className={`${cur ? 'font-semibold text-white' : done ? 'text-zinc-300' : 'text-zinc-500'} ${cur ? '' : 'max-sm:hidden'}`}>{l}</span></>
        return (
          <li key={l} className="flex min-w-0 items-center gap-2" aria-current={cur ? 'step' : undefined}>
            {k > 0 && <span className={`h-px w-5 sm:w-10 ${k <= at ? 'bg-accent/60' : 'bg-white/15'}`} />}
            {done && to ? <Link to={to} className="flex items-center gap-2 hover:opacity-80">{body}</Link> : <span className="flex items-center gap-2">{body}</span>}
          </li>)
      })}
    </ol>)
}
