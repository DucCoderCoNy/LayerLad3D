import { useMemo, useState } from 'react'
import { supa, useStore } from '../../lib/store.js'
import { ORDER_STATUS, inp } from '../../components/ui.jsx'

// Tên dễ hiểu của từng bộ sưu tập dữ liệu (nhật ký ghi theo bộ sưu tập – src/lib/store.js: logDiff)
const COL = {
  orders: 'Đơn hàng', requests: 'Yêu cầu báo giá', customers: 'Khách hàng', products: 'Sản phẩm', categories: 'Danh mục', colors: 'Màu nhựa',
  wo: 'Đơn xưởng', printers: 'Máy in', printprofiles: 'Thông số in', wlog: 'Nhật ký in lỗi', pjobs: 'Lần in máy thật', ws: 'Kho', wmove: 'Xuất nhập kho',
  suppliers: 'Nhà cung cấp', wset: 'Cài đặt xưởng', wc: 'Thu chi', recurring: 'Chi phí định kỳ', posts: 'Bài viết', showcase: 'Thư viện', settings: 'Cài đặt web', profiles: 'Tài khoản & quyền',
}
const KEEP_DAYS = 90
const st = (t) => t.replace(/trạng thái (\S+) → (\S+)/g, (m, a, b) => `trạng thái ${ORDER_STATUS[a]?.[0] || a} → ${ORDER_STATUS[b]?.[0] || b}`)
const dayOf = (t) => new Date(t).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })

/** Nhật ký thao tác: ai đã làm gì, lúc nào (chỉ admin xem). Tự ghi khi admin/thành viên sửa dữ liệu trên web. */
export default function AdminActivity() {
  const [log, setLog] = useStore('alog')
  const [who, setWho] = useState(''), [col, setCol] = useState(''), [days, setDays] = useState(7), [q, setQ] = useState('')
  const people = useMemo(() => [...new Map(log.map((e) => [e.uid, e.by])).entries()], [log])
  const since = Date.now() - days * 864e5
  const shown = log.filter((e) => e.t >= since && (!who || e.uid === who) && (!col || e.parts?.some((p) => p.k === col))
    && (!q || JSON.stringify(e.parts).toLowerCase().includes(q.toLowerCase())))
  const old = log.filter((e) => e.t < Date.now() - KEEP_DAYS * 864e5)
  let lastDay = ''
  return (
    <div className="space-y-5">
      <div><h1 className="font-display text-3xl font-bold text-white">Nhật ký thao tác</h1>
        <p className="mt-1 text-sm text-zinc-400">Ghi lại mọi thay đổi do admin và thành viên xưởng làm trên web (cầu nối máy in tự trừ kho không ghi ở đây, xem ở Lịch sử xuất nhập).</p></div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-48"><select value={who} onChange={(e) => setWho(e.target.value)} className={inp}><option value="">Mọi người</option>{people.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></div>
        <div className="w-48"><select value={col} onChange={(e) => setCol(e.target.value)} className={inp}><option value="">Mọi phần</option>{Object.entries(COL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="w-40"><select value={days} onChange={(e) => setDays(+e.target.value)} className={inp}>{[[1, 'Hôm nay'], [7, '7 ngày'], [30, '30 ngày'], [KEEP_DAYS, `${KEEP_DAYS} ngày`]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div className="w-60"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã đơn, tên cuộn…" className={inp} /></div>
        {old.length > 0 && <button onClick={() => confirm(`Xóa ${old.length} dòng nhật ký cũ hơn ${KEEP_DAYS} ngày?`) && setLog(log.filter((e) => e.t >= Date.now() - KEEP_DAYS * 864e5))} className="ml-auto text-xs text-zinc-500 hover:text-red-400">Dọn {old.length} dòng cũ hơn {KEEP_DAYS} ngày</button>}
      </div>
      {!shown.length && <p className="rounded-xl border border-white/10 bg-ink-900 p-6 text-center text-zinc-500">{supa || log.length ? 'Không có thao tác nào trong bộ lọc.' : 'Chưa có thao tác nào được ghi.'}</p>}
      <div className="space-y-2">{shown.map((e) => {
        const d = dayOf(e.t), head = d !== lastDay; lastDay = d
        return (
          <div key={e.id}>
            {head && <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-zinc-500">{d}</p>}
            <div className="rounded-xl border border-white/10 bg-ink-900 px-4 py-3 text-sm">
              <p><b className="text-white">{e.by}</b>{e.role === 'staff' && <span className="ml-2 rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] text-sky-200">Thành viên</span>}
                <span className="ml-2 text-zinc-500">{new Date(e.t).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} · {e.page}</span></p>
              <ul className="mt-1 space-y-0.5 text-zinc-300">{(e.parts || []).map((p, i) => (
                <li key={i}><span className="text-zinc-500">{COL[p.k] || p.k}:</span>{' '}
                  {p.add?.length > 0 && <span className="text-emerald-300">thêm {p.add.join(', ')}. </span>}
                  {p.upd?.length > 0 && <span>{st(p.upd.join('; '))}. </span>}
                  {p.del?.length > 0 && <span className="text-red-300">xóa {p.del.join(', ')}. </span>}
                  {p.n > (p.add?.length || 0) + (p.upd?.length || 0) + (p.del?.length || 0) && <span className="text-zinc-500">(tổng {p.n} mục)</span>}</li>))}</ul>
            </div>
          </div>)
      })}</div>
    </div>
  )
}
