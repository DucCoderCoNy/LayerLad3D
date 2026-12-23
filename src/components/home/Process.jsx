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
    <section className="mx-auto max-w-6xl px-5 pt-10">
      <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/10 bg-white/10 lg:grid-cols-4">
        {items.map(([I, t, d]) => (
          <li key={t} className="flex items-start gap-3 bg-ink-900 p-5">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent/10 text-accent"><I size={20} /></span>
            <div><p className="text-sm font-semibold text-white">{t}</p><p className="mt-0.5 text-xs leading-relaxed text-zinc-500">{d}</p></div>
          </li>))}
      </ul>
    </section>
  )
}
