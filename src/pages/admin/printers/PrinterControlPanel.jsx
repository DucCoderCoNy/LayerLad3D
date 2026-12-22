import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Home, Pause, Play, Square, Thermometer } from 'lucide-react'
import { adapterFor } from '../../../lib/printerAdapters.js'
import { MANUAL_STATES, STATE } from '../../../lib/printerFleet.js'

const hw = 'flex items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-500 disabled:cursor-not-allowed'

/** Tab Điều khiển.
 *  - Điều khiển máy thật (Pause / Resume / Stop / Home / trục / nhiệt độ): KHÓA, ghi "Chưa hỗ trợ" cho tới khi có kết nối LAN. Stop luôn hỏi xác nhận.
 *  - Việc làm được ngay (thật, không giả lập): đổi trạng thái tay, bắt đầu đơn kế tiếp, in xong (nhập gram/giờ thực tế), báo in lỗi. */
export default function PrinterControlPanel({ f, onSetState, onStartNext, onFinish, onWaste }) {
  const { p, run, queue, state } = f, can = adapterFor(p).caps.control && f.conn.online, tip = can ? '' : 'Chưa hỗ trợ – cần kết nối LAN'
  return (
    <div className="space-y-5">
      <section className="space-y-2">
        <p className="text-sm font-semibold text-white">Điều khiển máy <span className="ml-1 rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-normal text-zinc-400">{can ? 'Đã kết nối' : 'Chưa hỗ trợ'}</span></p>
        <div className="grid grid-cols-3 gap-2">
          <button type="button" disabled={!can} title={tip} className={hw}><Pause size={15} />Tạm dừng</button>
          <button type="button" disabled={!can} title={tip} className={hw}><Play size={15} />Tiếp tục</button>
          <button type="button" disabled={!can} title={tip} onClick={() => confirm(`Dừng hẳn lệnh in trên "${p.name}"? Không thể tiếp tục bản in này.`)} className={`${hw} text-red-400/60`}><Square size={15} />Dừng</button>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-ink-900 p-3">
          <div className="grid grid-cols-3 gap-1">{[null, ArrowUp, null, ArrowLeft, Home, ArrowRight, null, ArrowDown, null].map((I, i) => I ? <button key={i} type="button" disabled={!can} title={tip} className={`${hw} !p-2`}><I size={14} /></button> : <span key={i} />)}</div>
          <div className="flex-1 space-y-2 text-xs text-zinc-500">
            <p className="flex items-center gap-1.5"><Thermometer size={13} />Đặt nhiệt độ đầu phun / bàn in</p>
            <div className="flex gap-2"><input disabled placeholder="Đầu phun °C" className="w-full rounded-lg border border-white/10 bg-ink-800 px-2 py-1.5" /><input disabled placeholder="Bàn °C" className="w-full rounded-lg border border-white/10 bg-ink-800 px-2 py-1.5" /></div>
          </div>
        </div>
        {!can && <p className="text-xs text-zinc-500">Cầu nối LAN hiện CHỈ ĐỌC số liệu (nhiệt độ, tiến độ…), chưa gửi lệnh điều khiển tới máy để đảm bảo an toàn. Hiện không gửi bất kỳ lệnh nào tới máy.</p>}
      </section>

      <section className="space-y-2">
        <p className="text-sm font-semibold text-white">Cập nhật tay <span className="font-normal text-zinc-500">(dùng được ngay)</span></p>
        <div className="flex flex-wrap gap-2">{MANUAL_STATES.map((k) => (
          <button key={k} type="button" onClick={() => onSetState(k)} disabled={!p.active && k !== 'offline'}
            className={`rounded-lg px-3 py-2 text-sm ${state === k ? `${STATE[k].chip} font-semibold ring-1 ${STATE[k].ring}` : 'bg-white/5 text-zinc-300 hover:bg-white/10'}`}>
            <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${STATE[k].dot}`} />{STATE[k].label}</button>))}</div>
        <p className="text-xs text-zinc-500">"Tạm dừng" và "Lỗi" luôn hiện lên kệ kể cả khi máy đang có đơn in. Chọn "Sẵn sàng" để bỏ.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {run ? <>
            <button type="button" onClick={() => onFinish(run.o)} className="rounded-lg bg-emerald-500 px-3 py-2.5 text-sm font-semibold text-onaccent">✓ In xong: {run.o.name.slice(0, 24)}</button>
            <button type="button" onClick={() => onWaste({ order: run.o.id, printer: p.id })} className="rounded-lg border border-red-500/40 px-3 py-2.5 text-sm text-red-300">Báo in lỗi</button>
          </> : <>
            <button type="button" disabled={!queue.length || state === 'error' || state === 'offline'} onClick={() => onStartNext(queue[0].o)} className="rounded-lg bg-accent px-3 py-2.5 text-sm font-semibold text-onaccent disabled:opacity-40">{queue.length ? `▶ Bắt đầu in: ${queue[0].o.name.slice(0, 22)}` : 'Không có đơn chờ in'}</button>
            <button type="button" onClick={() => onWaste({ printer: p.id })} className="rounded-lg border border-white/15 px-3 py-2.5 text-sm text-zinc-300">Báo in lỗi / in thử hỏng</button>
          </>}
        </div>
      </section>
    </div>
  )
}
