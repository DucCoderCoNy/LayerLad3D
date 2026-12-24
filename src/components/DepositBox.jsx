import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { formatVND } from '../data/products.js'
import { useStore } from '../lib/store.js'
import { qrUrl } from '../lib/payments.js'
import { timeLeft } from '../lib/deposit.js'
import { autoBankOn } from '../lib/sepay.js'
import CopyBtn from './CopyBtn.jsx'

/** Khung chuyển tiền cọc cho đơn COD đang "Chờ đặt cọc": mã QR đúng số tiền + nội dung, đếm ngược hạn cọc */
export default function DepositBox({ o, compact = false }) {
  const [st] = useStore('settings'), [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t) }, [])
  if (o?.status !== 'deposit') return null
  const left = timeLeft(o), memo = `${o.id} COC`, rest = Math.max(0, (+o.total || 0) - (+o.depositDue || 0))
  return (
    <div className={`rounded-2xl border border-amber-500/40 bg-amber-500/10 text-left ${compact ? 'p-4' : 'p-6'}`}>
      <p className="font-semibold text-white">Chuyển cọc {formatVND(o.depositDue)} để shop bắt đầu làm đơn</p>
      <p className="mt-1 text-sm text-zinc-300">Đơn thanh toán khi nhận hàng cần đặt cọc trước. Phần còn lại <b className="text-white">{formatVND(rest)}</b> bạn trả khi nhận hàng.</p>
      <p className={`mt-2 flex items-center gap-1.5 text-sm ${left ? 'text-amber-300' : 'text-red-300'}`}><Clock size={15} />{left ? `Còn ${left} để chuyển cọc, quá hạn đơn sẽ tự hủy.` : 'Đã quá hạn chuyển cọc, đơn sẽ tự hủy.'}</p>
      {st.bankAccount ? (
        <div className={`mt-4 flex flex-col items-center gap-4 ${compact ? 'sm:flex-row sm:items-start' : ''}`}>
          <img src={qrUrl(st, o.depositDue, memo)} alt={`QR chuyển cọc ${formatVND(o.depositDue)}`} className={`${compact ? 'w-40' : 'w-60'} rounded-xl bg-paper p-2`} />
          <div className={`text-sm text-zinc-400 ${compact ? '' : 'text-center'}`}>
            <p>Quét QR bằng app ngân hàng, hoặc chuyển khoản:</p>
            <p className="mt-1 text-zinc-300">{st.bankHolder} · STK <b className="select-all text-white">{st.bankAccount}</b><CopyBtn text={st.bankAccount} /></p>
            <p>Số tiền: <b className="text-accent">{formatVND(o.depositDue)}</b><CopyBtn text={Math.round(+o.depositDue || 0)} /></p>
            <p>Nội dung: <b className="select-all text-white">{memo}</b><CopyBtn text={memo} /></p>
            {autoBankOn(st) ? <p className="mt-2 text-xs text-emerald-300">Chuyển đúng số tiền và nội dung, hệ thống tự xác nhận trong khoảng 1 phút.</p> : <p className="mt-2 text-xs text-zinc-500">Shop xác nhận cọc trong giờ làm việc, trạng thái đơn sẽ chuyển sang "Mới".</p>}
          </div>
        </div>
      ) : <p className="mt-3 text-sm text-zinc-400">Shop sẽ liên hệ để gửi thông tin chuyển cọc.</p>}
    </div>
  )
}
