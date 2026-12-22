// Xem camera máy in: cầu nối ở xưởng gửi ảnh qua kênh realtime Supabase "cam-<mã>" (mã ngẫu nhiên nằm trong bản ghi ptel '_bridge', chỉ admin đọc được).
// Web gửi "want" mỗi 8 giây khi đang mở tab Camera (và cửa sổ đang hiện) → cầu nối mới bật camera; đóng tab thì 25 giây sau cầu nối tự tắt.
import { useEffect, useState } from 'react'
import { supa } from './supa.js'

export function useCamera(id, topic, on = true) {
  const [s, set] = useState({ img: null, at: 0, err: '', n: 0 })
  useEffect(() => {
    set({ img: null, at: 0, err: '', n: 0 })
    if (!supa || !topic || !id || !on) return
    const ch = supa.channel(`cam-${topic}`, { config: { broadcast: { self: false } } })
    ch.on('broadcast', { event: 'frame' }, ({ payload }) => payload?.id === id && set((c) => ({ img: `data:image/jpeg;base64,${payload.b64}`, at: payload.at, err: '', n: c.n + 1 })))
    ch.on('broadcast', { event: 'camerr' }, ({ payload }) => payload?.id === id && set((c) => ({ ...c, err: payload.err })))
    let t
    const want = () => !document.hidden && ch.send({ type: 'broadcast', event: 'want', payload: { id } })
    ch.subscribe((st) => { if (st === 'SUBSCRIBED') { want(); t = setInterval(want, 8000) } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') set((c) => ({ ...c, err: 'Không mở được kênh camera' })) })
    const vis = () => want(); document.addEventListener('visibilitychange', vis)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', vis); supa.removeChannel(ch) }
  }, [id, topic, on])
  return s
}
