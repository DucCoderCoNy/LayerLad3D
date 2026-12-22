import { Camera, Images, Maximize2, VideoOff } from 'lucide-react'
import { adapterFor } from '../../../lib/printerAdapters.js'

/** Tab Camera. Chưa có cầu nối camera nên chỉ hiện trạng thái "Chưa kết nối" – không hiện hình giả. Các nút sẵn chỗ cho sau này. */
export default function PrinterCamera({ f }) {
  const a = adapterFor(f.p), on = a.caps.camera && f.conn.online
  return (
    <div className="space-y-4">
      <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl border border-white/10 bg-[radial-gradient(circle_at_50%_40%,#1f2937,#0a0c0f)]">
        <div className="text-center"><VideoOff size={34} className="mx-auto text-zinc-600" /><p className="mt-2 font-semibold text-zinc-300">Camera chưa kết nối</p><p className="text-xs text-zinc-500">Không có hình trực tiếp – không hiển thị hình giả lập</p></div>
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2 py-1 text-[11px] text-zinc-400"><span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />OFFLINE</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {[[Maximize2, 'Toàn màn hình'], [Camera, 'Chụp ảnh'], [Images, 'Lịch sử ảnh']].map(([I, l]) => (
          <button key={l} type="button" disabled={!on} title="Chưa hỗ trợ – cần kết nối camera" className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-500 disabled:cursor-not-allowed"><I size={15} />{l}</button>))}
      </div>
      <div className="rounded-xl bg-ink-900 p-3 text-sm text-zinc-400">
        <p className="font-medium text-zinc-200">Cần gì để có camera?</p>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-xs">
          <li>Web chạy trên Internet nên không mở thẳng được camera trong mạng nội bộ xưởng.</li>
          <li>Cần một <b>cầu nối tại xưởng</b> (máy tính nhỏ / mạch ESP32-CAM) chuyển hình camera lên mạng một cách an toàn.</li>
          <li>Cầu nối LAN hiện mới đọc số liệu (tab Thông số). Xem camera sẽ làm ở đợt sau.</li>
        </ul>
      </div>
    </div>
  )
}
