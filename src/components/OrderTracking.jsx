import { useState } from 'react'
import { BadgeCheck, Check, ClipboardList, Copy, ExternalLink, PackageCheck, Truck } from 'lucide-react'
import { autoTrackUrl } from '../lib/payments.js'
import { copyText } from '../lib/clipboard.js'

/** Chỉ cho phép link http/https (chặn javascript: và các kiểu độc hại do nhập nhầm) */
export const safeUrl = (u) => { try { const x = new URL(String(u || '').trim()); return /^https?:$/.test(x.protocol) ? x.href : '' } catch { return '' } }
/** Link theo dõi vận đơn: link admin dán tay, không có thì tự tạo theo đơn vị vận chuyển (VD: SPX Express) */
export const trackUrlOf = (o) => safeUrl(o?.trackingUrl) || autoTrackUrl(o?.shipProvider, o?.trackingCode)

// Khách chỉ thấy 4 bước; các trạng thái chi tiết trong Admin được gom lại
const STEPS = [
  { label: 'Mới', Icon: ClipboardList, of: ['deposit', 'new'] },
  { label: 'Đã xác nhận', Icon: BadgeCheck, of: ['confirmed', 'preparing', 'printing', 'finishing'] },
  { label: 'Đã giao cho ĐVVC', Icon: Truck, of: ['shipping'] },
  { label: 'Hoàn thành', Icon: PackageCheck, of: ['done'] },
]
const NOW_TEXT = {
  deposit: 'Đang chờ tiền cọc', new: 'Shop đã nhận đơn, sẽ xác nhận sớm', confirmed: 'Shop đã xác nhận đơn của bạn', preparing: 'Đang chuẩn bị vật liệu',
  printing: 'Đang in sản phẩm của bạn', finishing: 'Đang hoàn thiện và đóng gói', shipping: 'Đơn vị vận chuyển đang giao tới bạn', done: 'Giao hàng thành công. Cảm ơn bạn!',
}
const fmt = (t) => (t ? new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '')
/** Thời điểm đơn bước sang từng bước (đơn cũ chưa ghi thì để trống) */
const timesOf = (o) => {
  const s = o.stAt || {}, first = (ks) => ks.map((k) => s[k]).filter(Boolean).sort((a, b) => a - b)[0]
  return [o.createdAt, first(STEPS[1].of), s.shipping || o.shippedAt, s.done || o.doneAt]
}

/** Tiến trình đơn 4 bước cho khách: ngang trên máy tính, dọc trên điện thoại. Nhận `o` (đơn) hoặc chỉ `status` */
export function Steps({ o, status = o?.status }) {
  if (status === 'cancelled') return <p className="rounded-xl bg-red-500/10 p-3 text-sm text-red-300">Đơn đã bị hủy.</p>
  const at = STEPS.findIndex((x) => x.of.includes(status)), times = o ? timesOf(o) : []
  return (
    <div>
      <ol className="flex flex-col gap-0 sm:flex-row">
        {STEPS.map(({ label, Icon }, i) => {
          const done = i < at || status === 'done', cur = i === at && status !== 'done', t = i <= at ? times[i] : 0
          return (
            <li key={label} className="relative flex gap-3 pb-5 last:pb-0 sm:flex-1 sm:flex-col sm:items-center sm:gap-2 sm:pb-0 sm:text-center">
              {i < STEPS.length - 1 && <>
                <i className={`absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-0.5 sm:hidden ${i < at ? 'bg-accent' : 'bg-white/10'}`} />
                <i className={`absolute left-[calc(50%+1.5rem)] right-[calc(-50%+1.5rem)] top-5 hidden h-0.5 sm:block ${i < at ? 'bg-accent' : 'bg-white/10'}`} />
              </>}
              <span className="relative grid h-10 w-10 shrink-0 place-items-center">
                {cur && <i className="absolute inset-0 rounded-full bg-accent/40 motion-safe:animate-ping" />}
                <span className={`relative grid h-10 w-10 place-items-center rounded-full border-2 transition ${cur ? 'border-accent bg-accent text-onaccent shadow-lg shadow-accent/40' : done ? 'border-accent bg-accent/15 text-accent' : 'border-white/15 bg-ink-900 text-zinc-600'}`}>
                  <Icon size={18} />
                  {done && <b className="absolute -bottom-1 -right-1 grid h-4 w-4 place-items-center rounded-full bg-emerald-500 text-paper"><Check size={11} strokeWidth={3} /></b>}
                </span>
              </span>
              <div className="pt-1 sm:pt-0">
                <p className={`text-sm font-medium ${cur || done ? 'text-white' : 'text-zinc-500'}`}>{label}</p>
                {t ? <p className="text-[11px] text-zinc-500">{fmt(t)}</p> : null}
                {cur && <p className="mt-0.5 text-xs text-accent sm:hidden">{NOW_TEXT[status]}</p>}
              </div>
            </li>
          )
        })}
      </ol>
      {NOW_TEXT[status] && <p className="mt-4 hidden rounded-lg bg-accent/10 px-3 py-2 text-center text-sm text-accent sm:block">{NOW_TEXT[status]}</p>}
    </div>
  )
}

/** Khung vận chuyển: đơn vị, mã vận đơn (copy được), nút theo dõi hành trình */
export function ShipBox({ o }) {
  const url = trackUrlOf(o), [ok, setOk] = useState(false)
  if (!o.trackingCode && !url && !o.shipNote) {
    return o.status === 'shipping' ? <p className="rounded-xl bg-ink-900 p-3 text-sm text-zinc-400">Đơn đã giao cho đơn vị vận chuyển. Mã vận đơn sẽ cập nhật tại đây ngay khi có.</p> : null
  }
  const copy = () => copyText(o.trackingCode).then((r) => { setOk(r); setTimeout(() => setOk(false), 1500) })
  return (
    <div className="space-y-3 rounded-2xl border border-accent/40 bg-accent/5 p-4 text-sm">
      <p className="flex items-center gap-2 font-semibold text-white"><Truck size={18} className="text-accent" />Thông tin vận chuyển{o.shipProvider && <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-xs font-medium text-zinc-200">{o.shipProvider}</span>}</p>
      {o.trackingCode && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-zinc-400">Mã vận đơn:</span>
          <b className="select-all rounded-lg bg-ink-900 px-3 py-1.5 font-mono text-base tracking-wide text-white">{o.trackingCode}</b>
          <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-zinc-300 hover:bg-white/10">{ok ? <><Check size={14} className="text-emerald-400" />Đã copy</> : <><Copy size={14} />Copy</>}</button>
        </div>)}
      {o.shipNote && <p className="text-zinc-400">{o.shipNote}</p>}
      {url && <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-3 font-semibold text-onaccent hover:bg-accent-soft sm:w-auto sm:inline-flex">Theo dõi đơn hàng <ExternalLink size={16} /></a>}
      {o.trackingCode && <p className="text-xs text-zinc-500">{url ? 'Nếu trang theo dõi chưa hiện sẵn, dán mã vận đơn vào ô tra cứu của đơn vị vận chuyển.' : 'Dùng mã vận đơn trên để tra cứu trên website của đơn vị vận chuyển.'}</p>}
      {o.shippedAt && <p className="text-xs text-zinc-500">Cập nhật: {new Date(o.shippedAt).toLocaleString('vi-VN')}</p>}
    </div>
  )
}
