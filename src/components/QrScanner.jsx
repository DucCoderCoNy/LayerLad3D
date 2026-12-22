import { useEffect, useRef, useState } from 'react'

/** Đọc mã QR bằng camera (camera sau của điện thoại). onCode(text) gọi mỗi khi đọc được mã MỚI (cùng mã đọc lại liên tục thì bỏ qua 3 giây).
 *  paused = tạm dừng đọc (vẫn giữ camera). Dùng BarcodeDetector có sẵn trên Chrome Android; máy khác (iPhone…) dùng thư viện jsQR (chỉ tải khi cần). */
export default function QrScanner({ onCode, paused = false }) {
  const video = useRef(null), last = useRef({ t: '', at: 0 }), pausedRef = useRef(paused), cb = useRef(onCode)
  const [err, setErr] = useState(''), [ready, setReady] = useState(false)
  pausedRef.current = paused; cb.current = onCode

  useEffect(() => {
    let stream = null, stop = false, timer = 0
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true })
    ;(async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setErr('Trình duyệt này không mở được camera. Hãy dùng Chrome hoặc Safari, và mở web bằng https.')
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }) } catch (e) {
        return setErr(/denied|NotAllowed/i.test(e.name + e.message) ? 'Bạn chưa cho phép dùng camera. Bấm biểu tượng ổ khoá cạnh địa chỉ web → cho phép Camera, rồi thử lại.' : 'Không mở được camera: ' + e.message)
      }
      if (stop) return stream.getTracks().forEach((t) => t.stop())
      const v = video.current; v.srcObject = stream; v.setAttribute('playsinline', ''); await v.play().catch(() => {}); setReady(true)
      let detect
      if ('BarcodeDetector' in window) { try { const bd = new window.BarcodeDetector({ formats: ['qr_code'] }); detect = async () => (await bd.detect(v))[0]?.rawValue } catch { /* dùng jsQR */ } }
      if (!detect) {
        const jsQR = (await import('jsqr')).default
        detect = async () => { const w = Math.min(v.videoWidth, 720), h = Math.round((v.videoHeight / v.videoWidth) * w) || 0; if (!w || !h) return null; canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h); return jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data }
      }
      const tick = async () => {
        if (stop) return
        if (!pausedRef.current && v.readyState >= 2) {
          try { const t = await detect(); const now = Date.now(); if (t && (t !== last.current.t || now - last.current.at > 3000)) { last.current = { t, at: now }; navigator.vibrate?.(60); cb.current(t) } } catch { /* khung hình lỗi – bỏ qua */ }
        }
        timer = setTimeout(tick, 220)
      }
      tick()
    })()
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [])

  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      <video ref={video} muted playsInline className="aspect-square w-full object-cover" />
      {ready && !paused && <div className="pointer-events-none absolute inset-[18%] rounded-2xl border-4 border-accent/80 shadow-[0_0_0_9999px_rgba(0,0,0,.35)]" />}
      {!ready && !err && <p className="absolute inset-0 grid place-items-center text-sm text-zinc-300">Đang mở camera…</p>}
      {err && <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-amber-200">{err}</p>}
    </div>
  )
}

/** Lấy mã món kho từ nội dung QR: link ".../admin/q/<mã>" hoặc chính mã */
export const stockIdFromQr = (t = '') => { const m = String(t).match(/\/admin\/q\/([^/?#\s]+)/); return m ? decodeURIComponent(m[1]) : /^[\w-]{3,40}$/.test(t) ? t : '' }
