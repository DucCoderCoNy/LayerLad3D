import { useRef } from 'react'
import { Camera, Loader2, Maximize2, VideoOff } from 'lucide-react'
import { useStore } from '../../../lib/store.js'
import { supa } from '../../../lib/supa.js'
import { bridgeOf } from '../../../lib/printerAdapters.js'
import { useCamera } from '../../../lib/printerCam.js'

/** Tab Camera: hình thật từ camera máy qua cầu nối ở xưởng (khoảng 1–2 giây/ảnh, chỉ gửi khi tab này đang mở). Không có hình thì nói rõ lý do – không hiện hình giả. */
export default function PrinterCamera({ f }) {
  const [ptel] = useStore('ptel'), br = bridgeOf(ptel), topic = ptel.find((x) => x.id === '_bridge')?.cam
  const t = f.conn.t, ok = !!(supa && br.alive && topic && t?.cam)
  const cam = useCamera(f.p.id, topic, ok), box = useRef(null)
  const why = !supa ? 'Xem camera cần chế độ server (Supabase).' : !f.p.ip ? 'Máy chưa nhập IP – nhập ở hồ sơ máy, mục “Kết nối LAN”.' : !br.alive ? 'Cầu nối ở xưởng đang tắt.'
    : !topic ? 'Cầu nối ở xưởng là bản cũ – cập nhật cầu nối để xem camera.' : !t ? `Máy chưa kết nối: ${f.conn.note}` : !t.cam ? t.camWhy || 'Máy này chưa hỗ trợ xem camera.' : ''
  const snap = () => { if (!cam.img) return; const a = document.createElement('a'); a.href = cam.img; a.download = `${f.p.name}-${new Date(cam.at).toLocaleString('sv-SE').replace(/[: ]/g, '-')}.jpg`; a.click() }
  const full = () => box.current?.requestFullscreen?.()
  const age = cam.at ? Math.max(0, Math.round((Date.now() - cam.at) / 1000)) : 0

  return (
    <div className="space-y-4">
      <div ref={box} className="relative grid aspect-video place-items-center overflow-hidden rounded-xl border border-white/10 bg-[radial-gradient(circle_at_50%_40%,#1f2937,#0a0c0f)]">
        {ok && cam.img ? <img src={cam.img} alt={`Camera ${f.p.name}`} className="h-full w-full object-contain" />
          : ok ? <div className="text-center"><Loader2 size={30} className="mx-auto animate-spin text-zinc-500" /><p className="mt-2 font-semibold text-zinc-300">Đang bật camera…</p><p className="text-xs text-zinc-500">{cam.err || 'Lần đầu mất khoảng 3–10 giây'}</p></div>
            : <div className="px-6 text-center"><VideoOff size={34} className="mx-auto text-zinc-600" /><p className="mt-2 font-semibold text-zinc-300">Chưa xem được camera</p><p className="text-xs text-zinc-500">{why}</p></div>}
        <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/60 px-2 py-1 text-[11px] text-zinc-300">
          <span className={`h-1.5 w-1.5 rounded-full ${ok && cam.img ? 'animate-pulse bg-red-500' : 'bg-zinc-500'}`} />{ok && cam.img ? `TRỰC TIẾP · ${new Date(cam.at).toLocaleTimeString('vi-VN')}` : 'OFFLINE'}</span>
        {ok && cam.img && cam.err && <span className="absolute bottom-3 left-3 right-3 rounded-lg bg-black/70 px-2 py-1 text-[11px] text-amber-300">{cam.err}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={!cam.img} onClick={full} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 disabled:cursor-not-allowed disabled:text-zinc-600"><Maximize2 size={15} />Toàn màn hình</button>
        <button type="button" disabled={!cam.img} onClick={snap} className="flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-sm text-zinc-300 hover:bg-white/5 disabled:cursor-not-allowed disabled:text-zinc-600"><Camera size={15} />Chụp ảnh (tải về)</button>
        {cam.img && age > 15 && <span className="text-xs text-amber-300">Ảnh đã cũ {age} giây – camera có thể đang chập chờn</span>}
      </div>
      <p className="text-xs text-zinc-500">Ảnh cập nhật khoảng 1–2 giây/lần qua cầu nối ở xưởng, chỉ gửi khi bạn đang mở tab này (đóng tab → camera tự tắt sau 25 giây) để tiết kiệm dung lượng. Hỗ trợ: Bambu Lab, Anycubic (LAN Mode), Creality SparkX i7 / K2 (camera WebRTC, hình chậm hơn ~3–4 giây/ảnh), máy Klipper có webcam.</p>
    </div>
  )
}
