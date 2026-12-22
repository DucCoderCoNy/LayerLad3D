import { Link } from 'react-router-dom'
import { SITE } from '../data/site.js'
import { useStore } from '../lib/store.js'
import { useTitle } from '../lib/seo.js'

/** Trang giới thiệu. Nội dung chung chung, hãy sửa lại bằng câu chuyện thật của xưởng (ảnh, năm thành lập, ai làm...) */
export default function About() {
  useTitle('Về LayerLab 3D', 'LayerLab 3D là xưởng in 3D làm đồ dùng và quà tặng từ nhựa PLA, PETG.')
  const [st] = useStore('settings')
  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-display text-4xl font-bold text-white">Về {st.storeName || SITE.name}</h1>
      <p className="mt-4 leading-relaxed text-zinc-300">{SITE.name} là xưởng {SITE.tagline.toLowerCase()}. Bên mình thiết kế và in các món đồ dùng, quà tặng nhỏ xinh, làm cẩn thận từng lớp tại xưởng.</p>
      <h2 className="mt-10 font-display text-2xl font-bold text-white">Máy in của xưởng</h2>
      <ul className="mt-3 list-disc space-y-1 pl-6 text-zinc-300">{SITE.printers.map((p) => <li key={p}>{p}</li>)}</ul>
      <h2 className="mt-10 font-display text-2xl font-bold text-white">Đặt hàng hoạt động thế nào</h2>
      <ol className="mt-3 list-decimal space-y-2 pl-6 text-zinc-300">
        <li>Chọn sản phẩm, phân loại và màu bạn thích trong Cửa hàng.</li>
        <li>Thanh toán khi nhận hàng (COD) hoặc chuyển khoản qua mã QR.</li>
        <li>Theo dõi tình trạng đơn ở trang <Link to="/tra-cuu" className="text-accent hover:underline">Tra cứu đơn</Link> bằng số điện thoại đặt hàng.</li>
      </ol>
      <div className="mt-10 flex flex-wrap gap-3"><Link to="/shop" className="rounded-xl bg-accent px-5 py-2.5 font-semibold text-onaccent">Đến cửa hàng</Link><Link to="/lien-he" className="rounded-xl bg-white/10 px-5 py-2.5 font-semibold text-white hover:bg-white/20">Liên hệ</Link></div>
    </div>
  )
}
