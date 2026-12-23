import { Headphones, Palette, Truck, Wallet } from 'lucide-react'
import { formatVND } from '../../data/products.js'
import { useStore } from '../../lib/store.js'

/** Dải lợi ích khi mua hàng (thay cho "3 bước đặt in" cũ) */
export default function Process() {
  const [st] = useStore('settings')
  const items = [
    [Truck, 'Giao hàng toàn quốc', st.freeShipOver ? `Miễn phí ship đơn từ ${formatVND(st.freeShipOver)}` : 'Đóng gói cẩn thận, giao tận nơi'],
    [Wallet, 'Thanh toán dễ dàng', 'COD khi nhận hàng hoặc chuyển khoản QR'],
    [Palette, 'Nhiều màu để chọn', 'Nhựa PLA, PETG bền đẹp, màu tươi'],
    [Headphones, 'Hỗ trợ nhanh', 'Tư vấn qua Zalo và điện thoại'],
  ]
  return (
    <section className="relative z-10 mx-auto -mt-8 max-w-site px-5">
      <ul className="flex snap-x snap-mandatory gap-px overflow-x-auto rounded-2xl border border-white/10 bg-white/10 shadow-xl shadow-black/20 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:overflow-hidden lg:grid-cols-4">
        {items.map(([I, t, d]) => (
          <li key={t} className="flex w-[78%] shrink-0 snap-start items-start gap-3 bg-ink-800 p-4 sm:w-auto sm:p-5 md:p-6">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent"><I size={22} /></span>
            <div><p className="font-semibold text-white">{t}</p><p className="mt-0.5 text-sm leading-relaxed text-zinc-500">{d}</p></div>
          </li>))}
      </ul>
    </section>
  )
}
