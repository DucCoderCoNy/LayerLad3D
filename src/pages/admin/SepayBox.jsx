import { useEffect, useState } from 'react'
import { supa, useStore } from '../../lib/store.js'
import { TX_STATE, sepayKey, sepayStatus, webhookUrl } from '../../lib/sepay.js'
import { copyText } from '../../lib/clipboard.js'
import { formatVND } from '../../data/products.js'
import { btn, btn2 } from '../../components/ui.jsx'

const when = (t) => (t ? new Date(+t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '')
const Code = ({ children }) => <code className="select-all break-all rounded bg-ink-800 px-1.5 py-0.5 text-zinc-100">{children}</code>

/** Cài đặt → Thanh toán: "Tự xác nhận chuyển khoản (SePay)". Khóa API cất trên máy chủ (app_secrets), không nằm trong cài đặt chung (khách đọc được).
 *  on / setOn = cờ settings.autoBank trong form cài đặt chung (lưu bằng nút "Lưu cài đặt"). */
export default function SepayBox({ on, setOn, account }) {
  const [cfg, setCfg] = useState(null), [err, setErr] = useState(''), [key, setKey] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState('')
  const [tx] = useStore('banktx')
  const load = () => sepayStatus().then(setCfg).catch((e) => setErr(e.message))
  useEffect(() => { if (supa) load() }, [])
  useEffect(() => { if (!supa || !cfg) return; const t = setInterval(load, 20000); return () => clearInterval(t) }, [!!cfg]) // eslint-disable-line react-hooks/exhaustive-deps
  const copy = async (k, v) => { if (await copyText(v)) { setCopied(k); setTimeout(() => setCopied(''), 1500) } }
  const newKey = async (off) => {
    if (cfg?.hasKey && !confirm(off ? 'Ngưng nhận tin từ SePay? Tiền vào sẽ không tự xác nhận nữa cho tới khi tạo khóa mới.' : 'Tạo khóa mới thì khóa cũ hết tác dụng ngay – bạn phải dán khóa mới vào SePay. Tiếp tục?')) return
    setBusy(true); setErr('')
    try { const k = await sepayKey(off); setKey(k); if (off) setOn(false); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }

  if (!supa) return <p className="text-sm text-zinc-400">Chỉ dùng được khi web chạy với máy chủ Supabase (bản online). Ở chế độ demo trên máy này, bạn bấm "Đã nhận cọc" / ghi khoản thu bằng tay trong chi tiết đơn.</p>
  if (err && !cfg) return <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-200">{err}</p>
  if (!cfg) return <p className="text-sm text-zinc-500">Đang tải…</p>
  const url = webhookUrl(), bad = cfg.lastBad && (!cfg.last || +cfg.lastBad > +cfg.last), recent = tx.filter((x) => x.src === 'sepay').slice(0, 8)

  return (
    <div className="space-y-3 text-sm">
      <div className={`rounded-lg p-3 ${cfg.hasKey && cfg.last ? 'bg-emerald-500/10 text-emerald-200' : 'bg-ink-900 text-zinc-300'}`}>
        {!cfg.hasKey ? 'Chưa bật. Làm theo các bước bên dưới (khoảng 10 phút).'
          : cfg.last ? <>✅ Đang nhận tin từ SePay · lần cuối lúc <b>{when(cfg.last)}</b>{on ? '' : <span className="text-amber-300"> · chưa bật "Báo khách tự xác nhận" ở dưới</span>}</>
          : <>🔑 Đã có khóa …{cfg.keyTail}. Chưa nhận được tin nào từ SePay – làm tiếp bước 3, 4.</>}
      </div>
      {bad && <p className="rounded-lg bg-red-500/10 p-3 text-red-200">⚠️ Lúc {when(cfg.lastBad)} có tin gửi tới nhưng <b>sai khóa API</b> (không được ghi). Kiểm tra lại khóa đã dán trong SePay, hoặc tạo khóa mới.</p>}
      {err && <p className="rounded-lg bg-red-500/10 p-3 text-red-200">{err}</p>}

      <details className="rounded-lg bg-ink-900 p-3 text-zinc-300" open={!cfg.last}>
        <summary className="cursor-pointer font-medium text-white">Hướng dẫn cài (làm 1 lần)</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-zinc-400">
          <li>Vào <b className="text-zinc-200">my.sepay.vn</b>, đăng ký tài khoản (gói miễn phí đủ dùng lúc đầu). Chọn <b>Ngân hàng → Thêm tài khoản → MB Bank</b>, nhập đúng số tài khoản {account ? <Code>{account}</Code> : 'ở khung "Tài khoản nhận chuyển khoản"'} rồi xác thực theo hướng dẫn của SePay.</li>
          <li><i>(Nên làm)</i> Trong SePay: <b>Công ty → Cấu hình chung → Cấu trúc mã thanh toán</b>: tiền tố <Code>DH</Code>, hậu tố <b>8 ký tự</b>, kiểu <b>chữ và số</b>. Không làm bước này web vẫn tự tìm mã đơn trong nội dung chuyển khoản.</li>
          <li>Bấm nút <b>Tạo khóa API</b> ở dưới và sao chép khóa.</li>
          <li>Trong SePay: <b>Tích hợp WebHooks → Thêm webhooks</b>, điền:
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li>Bắn WebHooks khi: <b>Có tiền vào</b> · Tài khoản: <b>MB Bank</b> của shop</li>
              <li>Gọi đến URL: <Code>{url}</Code> <button type="button" onClick={() => copy('url', url)} className="ml-1 text-accent hover:underline">{copied === 'url' ? 'Đã chép ✓' : 'Sao chép'}</button></li>
              <li>Là WebHooks xác thực thanh toán: <b>Đúng</b> · Gọi lại khi lỗi: <b>bật</b> (HTTP status không trong 200–299)</li>
              <li>Kiểu chứng thực: <b>API Key</b> → dán khóa ở bước 3 · Request Content type: <b>application/json</b></li>
            </ul>
          </li>
          <li>Chuyển thử vài nghìn đồng vào tài khoản với nội dung <Code>DHTEST</Code>: dòng chữ phía trên đổi thành "Đang nhận tin" và khoản đó hiện ở <b>Đơn hàng → Tiền vào chưa khớp đơn</b> (bấm "Bỏ qua" là xong). Telegram cũng báo nếu đã nối.</li>
          <li>Tích ô <b>Báo khách tự xác nhận</b> ở dưới rồi bấm <b>Lưu cài đặt</b>.</li>
        </ol>
      </details>

      {key && <div className="rounded-lg border border-accent/40 bg-accent/10 p-3"><p className="text-white">Khóa API mới (chỉ hiện lần này – dán ngay vào SePay):</p><p className="mt-1 flex flex-wrap items-center gap-2"><Code>{key}</Code><button type="button" onClick={() => copy('key', key)} className={btn2}>{copied === 'key' ? 'Đã chép ✓' : 'Sao chép khóa'}</button></p></div>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => newKey(false)} className={`${cfg.hasKey ? btn2 : btn} disabled:opacity-50`}>{cfg.hasKey ? 'Tạo khóa mới' : 'Tạo khóa API'}</button>
        {cfg.hasKey && <button type="button" disabled={busy} onClick={() => newKey(true)} className={`${btn2} text-red-300 disabled:opacity-50`}>Ngưng nhận tin</button>}
      </div>
      <label className="flex items-start gap-2 text-zinc-300"><input type="checkbox" checked={!!on} disabled={!cfg.hasKey} onChange={(e) => setOn(e.target.checked)} className="mt-0.5 accent-orange-500" /><span>Báo khách <b>"hệ thống tự xác nhận trong khoảng 1 phút"</b> ở mã QR, trang đặt hàng tự chuyển sang "Đã nhận tiền". Tắt ô này thì tiền vẫn được ghi nhưng khách thấy câu "shop xác nhận trong giờ làm việc".</span></label>

      {recent.length > 0 && (
        <div className="rounded-lg bg-ink-900 p-3">
          <p className="font-medium text-white">Tiền vào gần đây</p>
          <ul className="mt-2 divide-y divide-white/5">{recent.map((x) => (
            <li key={x.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5">
              <b className={x.type === 'out' ? 'text-zinc-400' : 'text-emerald-300'}>{x.type === 'out' ? '−' : '+'}{formatVND(x.amount)}</b>
              <span className={`rounded px-1.5 py-0.5 text-xs ${(TX_STATE[x.state] || TX_STATE.new)[1]}`}>{(TX_STATE[x.state] || TX_STATE.new)[0]}</span>
              {x.orderId && <span className="text-zinc-300">{x.orderId}</span>}
              <span className="min-w-0 flex-1 truncate text-xs text-zinc-500" title={x.content}>{x.content}</span>
              <span className="text-xs text-zinc-500">{x.at || when(x.t)}</span>
            </li>))}</ul>
        </div>)}
    </div>
  )
}
