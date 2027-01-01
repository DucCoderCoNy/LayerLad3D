import { useEffect, useRef, useState } from 'react'
import { Camera, CloudUpload, Download, RefreshCw, RotateCcw, Search, Square, Trash2, Video, Volume2, VolumeX } from 'lucide-react'
import { MAX_SEC, MIN_SEC, PV_RATE, hasVid, looseStop, vidCodes, PV_STATE, WARN_SEC, fileName, mmss, okCode, pushHit, stableCode, stamp, uploadVideo } from '../../lib/packvideo.js'
import { getStore, supa, useStore } from '../../lib/store.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { btn, btn2, inp } from '../../components/ui.jsx'
import { Card } from './wui.jsx'
import DateRange from '../../components/DateRange.jsx'
import { dayKey, inRange, presetRange } from '../../lib/finance.js'

const MIMES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
const mb = (b) => (b / 1048576).toFixed(1).replace('.', ',') + ' MB'
const RANGES = [['today', 'Hôm nay'], ['week', 'Tuần này'], ['month', 'Tháng này'], ['lastmonth', 'Tháng trước'], ['all', 'Tất cả']]
const VOICE = 'll3d:packvoice', AUTO = 'll3d:packauto', WAITS = [3000, 10000, 30000]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
// Tiếng báo: bắt đầu 2 nốt đi lên, dừng 2 nốt đi xuống, sai mã / nhắc giờ tiếng trầm 3 lần
const TONES = { start: [880, 1320], stop: [1320, 880], bad: [300, 300, 300], warn: [520, 520, 520] }
const FLASH = { start: 'bg-emerald-500/40', stop: 'bg-red-500/40', bad: 'bg-amber-400/50', warn: 'bg-amber-400/50' }
const tail = (c) => String(c).slice(-5).split('').join(' ') // đọc 5 ký tự cuối, từng ký tự: "7 5 6 7 C"

/** Quay video đóng hàng (mở bằng Safari trên iPhone): đưa mã QR phiếu giao hàng lại gần → tự quay → giơ lại đúng mã → dừng → lưu video tên <mã>_<ngày>_<giờ>. */
export default function AdminPackVideo() {
  const cv = useRef(null), vid = useRef(null)
  const R = useRef({ stream: null, hits: [], loose: [], mode: 'off', code: '', start: 0, rec: null, chunks: [], mime: '', cool: { code: '', until: 0 }, otherAt: 0, warned: false, raf: 0, scan: 0, tick: 0, wake: null, ac: null, sc: null })
  const [mode, setMode] = useState('off'), [code, setCode] = useState(''), [sec, setSec] = useState(0)
  const [warn, setWarn] = useState(''), [err, setErr] = useState(''), [manual, setManual] = useState('')
  const [clips, setClips] = useState([]), [pvs, setPvs] = useStore('packvid'), [ptel] = useStore('ptel'), { user } = useAuth()
  const [wo] = useStore('wo'), [orders] = useStore('orders'), isAdmin = user?.role === 'admin'
  const [range, setRange] = useState(() => presetRange('week')), [stF, setStF] = useState(''), [byF, setByF] = useState(''), [more, setMore] = useState(50), [pick, setPick] = useState([])
  const [auto, setAuto] = useState(() => !!supa && localStorage.getItem(AUTO) !== '0'), [q, setQ] = useState('')
  const autoRef = useRef(auto); autoRef.current = auto
  const patchPv = (id, d) => setPvs((l) => l.map((x) => (x.id === id ? { ...x, ...d } : x)))
  const patchClip = (id, d) => setClips((l) => l.map((x) => (x.id === id ? { ...x, ...d } : x)))
  const [voice, setVoice] = useState(() => localStorage.getItem(VOICE) !== '0'), [flash, setFlash] = useState('')
  const voiceRef = useRef(voice); voiceRef.current = voice
  const go = (m) => { R.current.mode = m; setMode(m) }

  const beep = (fs) => { const ac = R.current.ac; if (!ac) return; fs.forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.2; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.19) }) }
  const say = (text) => {
    const ss = window.speechSynthesis; if (!ss || !voiceRef.current || !text) return
    const u = new SpeechSynthesisUtterance(text), vi = ss.getVoices().find((v) => /^vi/i.test(v.lang))
    u.lang = 'vi-VN'; if (vi) u.voice = vi; u.rate = 1.05
    ss.cancel(); ss.speak(u)
  }
  // Báo hiệu 1 sự kiện: tiếng bíp → giọng đọc, kèm nháy màu màn hình ~1 giây
  const notify = (kind, text) => {
    beep(TONES[kind]); setFlash(FLASH[kind]); clearTimeout(R.current.fl); R.current.fl = setTimeout(() => setFlash(''), 1000)
    setTimeout(() => say(text), TONES[kind].length * 200 + 100)
  }
  const lockScreen = async () => { try { R.current.wake = await navigator.wakeLock?.request('screen') } catch { /* máy cũ không giữ được màn hình */ } }

  // Vẽ khung camera + chữ "Mã đơn · ngày giờ" lên canvas – canvas này vừa là màn hình xem trước vừa là thứ được quay
  const draw = () => {
    const r = R.current, c = cv.current, v = vid.current
    if (c && v?.videoWidth) {
      const x = c.getContext('2d'), w = c.width, h = c.height, fs = Math.round(Math.max(w, h) / 36)
      x.drawImage(v, 0, 0, w, h)
      x.font = `bold ${fs}px system-ui, sans-serif`
      const lines = r.mode === 'rec' ? [`Mã đơn ${r.code}`, `${stamp()}  ● ${mmss((Date.now() - r.start) / 1000)}`] : [stamp()]
      const bw = Math.max(...lines.map((l) => x.measureText(l).width)) + fs, bh = lines.length * fs * 1.35 + fs * 0.5
      x.fillStyle = 'rgba(0,0,0,0.6)'; x.fillRect(fs * 0.5, fs * 0.5, bw, bh)
      lines.forEach((l, i) => { x.fillStyle = i === 1 ? '#ff6b6b' : '#fff'; x.fillText(l, fs, fs * 0.5 + fs * 1.15 + i * fs * 1.35) })
      x.font = `${Math.round(fs * 0.7)}px system-ui, sans-serif`; x.fillStyle = 'rgba(255,255,255,0.8)'; x.fillText('LayerLab 3D', w - x.measureText('LayerLab 3D').width - fs * 0.6, h - fs * 0.6)
    }
    r.raf = requestAnimationFrame(draw)
  }

  // Đọc mã QR 5 lần / giây; mã không hợp lệ (link quảng cáo) thì che đi rồi đọc tiếp mã khác trong cùng khung
  const scan = async (jsQR) => {
    const r = R.current, v = vid.current
    if (!v?.videoWidth || r.mode === 'off') return
    if (r.mode === 'rec' && Date.now() - r.last < 320) return // đang quay: đọc mã ~3 lần / giây cho đỡ nặng máy
    r.last = Date.now()
    const w = Math.min(640, v.videoWidth), h = Math.round((v.videoHeight / v.videoWidth) * w), sc = (r.sc ||= document.createElement('canvas')), x = sc.getContext('2d', { willReadFrequently: true })
    sc.width = w; sc.height = h; x.drawImage(v, 0, 0, w, h)
    const now = Date.now()
    r.hits = r.hits.filter((h) => now - h.t < 1500) // phiếu rời khỏi camera thì quên các lần đọc cũ
    if (r.mode === 'rec' && r.bar) { // cách dừng mới: đọc mã vạch trên khung nét (vạch TikTok rất mảnh), chỉ khi đang quay
      const bw = Math.min(1280, v.videoWidth), bh = Math.round((v.videoHeight / v.videoWidth) * bw), bc = (r.bc ||= document.createElement('canvas')), bx = bc.getContext('2d', { willReadFrequently: true })
      const ang = [0, 15, -15][(r.ang = ((r.ang || 0) + 1) % 3)] * Math.PI / 180 // mỗi lần xoay 1 góc: đọc được phiếu nghiêng tới ~20°
      bc.width = bw; bc.height = bh; bx.translate(bw / 2, bh / 2); bx.rotate(ang); bx.drawImage(v, -bw / 2, -bh / 2, bw, bh)
      if (r.bar(bx.getImageData(0, 0, bw, bh)).toUpperCase() === r.code) r.loose.push(now)
    }
    for (let i = 0; i < 3; i++) {
      const q = jsQR(x.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })
      if (!q) break
      const L = q.location, xs = [L.topLeftCorner.x, L.topRightCorner.x, L.bottomLeftCorner.x, L.bottomRightCorner.x], ys = [L.topLeftCorner.y, L.topRightCorner.y, L.bottomLeftCorner.y, L.bottomRightCorner.y]
      const t = q.data.trim()
      if (okCode(t)) { r.hits = pushHit(r.hits, t.toUpperCase(), (Math.max(...xs) - Math.min(...xs)) / w, now); if (r.mode === 'rec' && t.toUpperCase() === r.code) r.loose.push(now); break }
      x.fillStyle = '#fff'; x.fillRect(Math.min(...xs) - 4, Math.min(...ys) - 4, Math.max(...xs) - Math.min(...xs) + 8, Math.max(...ys) - Math.min(...ys) + 8)
    }
    r.loose = r.loose.filter((t) => now - t < 2000)
    if (r.mode === 'rec' && looseStop(r.loose, now) && now - r.start >= MIN_SEC * 1000) { r.loose = []; r.hits = []; return stopRec() }
    const st = stableCode(r.hits)
    if (!st) return
    if (r.mode === 'wait' && !(st === r.cool.code && now < r.cool.until)) { r.hits = []; startRec(st) }
    else if (r.mode === 'rec' && st === r.code && now - r.start >= MIN_SEC * 1000) { r.hits = []; stopRec() }
    else if (r.mode === 'rec' && st !== r.code && now - r.otherAt > 3000) { r.otherAt = now; notify('bad', `Sai đơn, đang quay đơn ${tail(r.code)}`); setWarn(`⚠ Mã khác: ${st} – đang quay đơn ${r.code}. Video vẫn quay tiếp.`) }
  }

  const startCam = async () => {
    setErr(''); setWarn('')
    try { R.current.ac ||= new (window.AudioContext || window.webkitAudioContext)() } catch { /* không có âm thanh */ }
    R.current.ac?.resume?.()
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; window.speechSynthesis?.speak(u) } catch { /* mở khoá giọng đọc trên iPhone (cần bấm tay) */ }
    if (!navigator.mediaDevices?.getUserMedia) return setErr('Trình duyệt này không mở được camera. Trên iPhone hãy mở web bằng Safari.')
    let stream
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }) } catch (e) {
      return setErr(/denied|NotAllowed/i.test(e.name + e.message) ? 'Bạn chưa cho phép dùng camera. Trên iPhone: Cài đặt → Safari → Camera → Cho phép, rồi tải lại trang.' : 'Không mở được camera: ' + e.message)
    }
    const r = R.current, v = vid.current
    r.stream = stream; v.srcObject = stream; v.setAttribute('playsinline', ''); v.muted = true; await v.play().catch(() => {})
    const k = Math.min(1, 1280 / Math.max(v.videoWidth || 1280, v.videoHeight || 720)); cv.current.width = Math.round((v.videoWidth || 1280) * k); cv.current.height = Math.round((v.videoHeight || 720) * k)
    const jsQR = (await import('jsqr')).default
    import('../../lib/barcode.js').then((m) => { R.current.bar = m.readBarcode }).catch(() => { /* không tải được thì vẫn dừng bằng QR */ })
    cancelAnimationFrame(r.raf); r.raf = requestAnimationFrame(draw)
    clearInterval(r.scan); r.scan = setInterval(() => scan(jsQR), 200)
    clearInterval(r.tick); r.tick = setInterval(tick, 500)
    lockScreen(); go('wait')
  }
  const stopCam = (quiet) => {
    const r = R.current
    if (r.mode === 'rec') stopRec(false, quiet)
    cancelAnimationFrame(r.raf); clearInterval(r.scan); clearInterval(r.tick)
    r.stream?.getTracks().forEach((t) => t.stop()); r.stream = null
    r.wake?.release?.().catch?.(() => {}); r.wake = null
    go('off')
  }

  const startRec = (c) => {
    const r = R.current
    if (r.mode !== 'wait' || !okCode(c)) return
    const mime = MIMES.find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || ''
    let rec
    try { rec = new MediaRecorder(cv.current.captureStream(30), { ...(mime && { mimeType: mime }), videoBitsPerSecond: PV_RATE }) } catch {
      try { rec = new MediaRecorder(r.stream, mime ? { mimeType: mime } : undefined) } catch (e) { return setErr('Máy này không quay video được trên trình duyệt: ' + e.message) } // không quay được canvas → quay thẳng camera (không có chữ trên hình)
    }
    const chunks = [], type = rec.mimeType || mime || 'video/mp4', start = Date.now()
    r.rec = rec; r.code = c; r.start = start; r.warned = false; r.cut = false; r.loose = []
    rec.ondataavailable = (e) => e.data?.size && chunks.push(e.data)
    rec.onstop = () => finish(c, start, rec.cut, chunks, type, rec.end || Date.now())
    rec.start(1000)
    const dup = getStore('packvid').find((e) => e.code === c)
    setWarn(dup ? `Mã ${c} đã quay 1 lần lúc ${new Date(dup.at).toLocaleString('vi-VN')}. Video mới vẫn được quay.` : '')
    setCode(c); setSec(0); notify('start', `Bắt đầu quay đơn ${tail(c)}`); go('rec')
  }
  const stopRec = (cut = false, text = 'Đã dừng, nhớ lưu video') => {
    const r = R.current
    if (r.mode !== 'rec' || !r.rec) return
    r.rec.cut = cut; r.rec.end = Date.now(); r.cool = { code: r.code, until: Date.now() + 5000 } // vẫn đang giơ mã thì không quay lại ngay
    try { r.rec.stop() } catch { /* đã dừng */ }
    r.rec = null
    if (!cut) setWarn('')
    if (!cut && text !== true) notify('stop', text)
    go(r.stream ? 'wait' : 'off')
  }
  const finish = (c, start, cut, chunks, type, end) => {
    const blob = new Blob(chunks, { type }), at = new Date(start), s = Math.round((end - start) / 1000)
    if (!blob.size) return setErr('Video trống – thử lại.')
    const id = 'pv-' + start, name = fileName(c, at, type.includes('mp4') ? 'mp4' : 'webm')
    const clip = { id, code: c, at: start, sec: s, blob, name, cut }
    setClips((l) => [clip, ...l])
    setPvs((l) => [{ id, code: c, at: start, sec: s, size: blob.size, name, cut, by: user?.name || user?.email || '', state: 'phone' }, ...l])
    if (autoRef.current) send(clip)
    if (cut) setWarn('Video bị ngắt giữa chừng (thoát app / có cuộc gọi) – phần đã quay vẫn được giữ, hãy lưu ngay.')
  }
  const tick = () => {
    const r = R.current
    if (r.mode !== 'rec') return
    const s = (Date.now() - r.start) / 1000; setSec(s)
    if (s >= MAX_SEC) { stopRec(false, 'Hết 10 phút, đã dừng'); setWarn('Đã quay 10 phút – tự dừng và giữ video.') }
    else if (s >= WARN_SEC && !r.warned) { r.warned = true; notify('warn', 'Đã quay 5 phút'); setWarn('Đã quay hơn 5 phút – đóng xong hãy giơ lại mã hoặc bấm Dừng.') }
  }

  const save = async (c) => {
    const file = new File([c.blob], c.name, { type: c.blob.type })
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: c.name })
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(c.blob); a.download = c.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
    } catch (e) { if (e?.name === 'AbortError') return; return setErr('Không lưu được: ' + (e.message || e)) }
    patchPv(c.id, { state: 'saved' }); setClips((l) => l.filter((x) => x.id !== c.id))
  }
  // Gửi video lên Cloudflare (cầu nối ở xưởng tải về máy tính). Lỗi thì thử lại 3 lần, vẫn lỗi thì giữ trên điện thoại với nút Gửi lại / Lưu video
  const send = async (c) => {
    if (!supa) return
    for (let i = 0; ; i++) {
      patchClip(c.id, { up: 0, upErr: '' })
      const tok = (await supa.auth.getSession()).data.session?.access_token
      const e = tok ? await uploadVideo(c.blob, { id: c.id, name: c.name }, tok, (pct) => patchClip(c.id, { up: pct })) : 'Phiên đăng nhập hết hạn – tải lại trang'
      if (!e) { patchPv(c.id, { state: 'up' }); setClips((l) => l.filter((x) => x.id !== c.id)); return } // gửi xong → bỏ khỏi bộ nhớ điện thoại cho đỡ lag
      if (i >= WAITS.length || /quyền|hợp lệ|100 MB/.test(e)) return patchClip(c.id, { up: null, upErr: e })
      patchClip(c.id, { up: null, upErr: `${e} – thử lại sau ${WAITS[i] / 1000} giây…` }); await sleep(WAITS[i])
    }
  }
  const toggleAuto = () => { const v = !auto; setAuto(v); localStorage.setItem(AUTO, v ? '1' : '0') }
  // Bị đơ / lag: tắt camera rồi bật lại, không tải lại trang nên video chưa lưu vẫn còn (đang quay thì dừng & giữ trước)
  const refreshCam = async () => { const was = R.current.mode === 'rec'; stopCam(true); setErr(''); await startCam(); setWarn(was ? 'Đã dừng & giữ video đang quay, camera đã được làm mới.' : 'Đã làm mới camera.') }
  const reloadPage = () => {
    const n = clips.length + (R.current.mode === 'rec' ? 1 : 0)
    if (n && !confirm(`Còn ${n} video chưa lưu${R.current.mode === 'rec' ? ' (gồm video đang quay)' : ''}, tải lại trang sẽ mất. Vẫn tải lại?`)) return
    R.current.leaving = true; location.reload()
  }
  const toggleVoice = () => { const v = !voice; setVoice(v); localStorage.setItem(VOICE, v ? '1' : '0'); voiceRef.current = v; if (v) say('Đã bật giọng đọc'); else window.speechSynthesis?.cancel() }
  const drop = (c) => confirm(`Xoá video ${c.name}? Video chưa lưu sẽ mất hẳn.`) && setClips((l) => l.filter((x) => x.id !== c.id))

  useEffect(() => {
    const vis = () => {
      const r = R.current
      if (document.hidden) { if (r.mode === 'rec') stopRec(true); return }
      if (r.stream && r.stream.getVideoTracks().some((t) => t.readyState === 'ended')) { stopCam(); setErr('Camera bị tắt khi thoát app. Bấm "Bật camera" để làm tiếp.') } else if (r.stream) lockScreen()
    }
    const leave = (e) => { if (R.current.leaving) return; if (R.current.mode === 'rec' || document.querySelector('[data-unsaved]')) { e.preventDefault(); e.returnValue = '' } }
    document.addEventListener('visibilitychange', vis); window.addEventListener('beforeunload', leave)
    return () => { document.removeEventListener('visibilitychange', vis); window.removeEventListener('beforeunload', leave); stopCam(true); window.speechSynthesis?.cancel() }
  }, [])

  const qq = q.trim().toUpperCase()
  const list = pvs.filter((e) => (qq ? String(e.code).includes(qq) : inRange(dayKey(e.at), range[0], range[1])) && (!stF || (stF === 'del' ? e.del : !e.del && (stF === 'phone' ? ['phone', 'saved'].includes(e.state) : e.state === stF))) && (!byF || e.by === byF))
  const bys = [...new Set(pvs.map((e) => e.by).filter(Boolean))], size = list.reduce((a, e) => a + (e.size || 0), 0)
  const custOf = (code) => { const s = vidCodes([{ code }]), o = wo.find((x) => hasVid(s, x)) || orders.find((x) => hasVid(s, x)); return o ? o.cust || o.customer?.name : '' }
  // Xoá (chỉ admin): video chỉ có trên điện thoại → xoá dòng; đã lên Cloudflare / về máy tính → đánh dấu, cầu nối chuyển file vào thùng rác Da_xoa (giữ 7 ngày) rồi xoá dòng
  const delPicked = () => {
    const ids = new Set(pick), sel = pvs.filter((e) => ids.has(e.id)), far = sel.filter((e) => ['up', 'pc'].includes(e.state)).length
    if (!sel.length || !confirm(`Xoá ${sel.length} video?${far ? `\n${far} video trên máy tính xưởng sẽ được chuyển vào thư mục Da_xoa (giữ 7 ngày rồi xoá hẳn).` : ''}`)) return
    setPvs((l) => l.flatMap((e) => (!ids.has(e.id) ? [e] : ['up', 'pc'].includes(e.state) ? [{ ...e, del: Date.now() }] : [])))
    setClips((l) => l.filter((c) => !ids.has(c.id))); setPick([])
  }
  const br = ptel.find((x) => x.id === '_bridge'), brOn = br && Date.now() - br.at < 3 * 60000

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {flash && <div aria-hidden className={`pointer-events-none fixed inset-0 z-50 ${flash}`} />}
      <div><h1 className="font-display text-3xl font-bold text-white">Quay video đóng hàng</h1>
        <p className="mt-1 text-sm text-zinc-400">Đưa <b>mã QR trên phiếu giao hàng</b> (Shopee / SPX, TikTok / J&T…) lại gần camera, giữ 1 giây → tự quay. Đóng xong giơ lại đúng phiếu đó → dừng. Video có in mã đơn + ngày giờ trên hình, tên file là mã đơn và ngày giờ.</p></div>

      {err && <p role="alert" className="rounded-xl bg-red-500/15 p-3 text-sm text-red-300">{err}</p>}

      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-black">
        <video ref={vid} className="pointer-events-none absolute h-px w-px opacity-0" playsInline muted />
        <canvas ref={cv} width="1280" height="720" className={`block max-h-[70vh] w-full object-contain ${mode === 'off' ? 'hidden' : ''}`} />
        {mode === 'off' && <div className="grid place-items-center gap-3 p-10 text-center text-sm text-zinc-400"><Camera size={40} className="text-zinc-600" />
          <button onClick={startCam} className={`${btn} text-base`}>Bật camera</button>
          <p className="max-w-sm text-xs">iPhone: mở bằng <b>Safari</b>, cho phép Camera. Nên bật <b>Không làm phiền</b> và cắm sạc – có cuộc gọi hoặc thoát app thì video bị ngắt. Gạt công tắc bên hông iPhone khỏi chế độ <b>im lặng</b> và tăng âm lượng để nghe tiếng báo.</p></div>}
        {mode !== 'off' && <div className={`absolute inset-x-0 bottom-0 px-3 py-2 text-center text-sm font-semibold ${mode === 'rec' ? 'bg-red-600/90 text-paper' : 'bg-black/60 text-paper'}`}>
          {mode === 'rec' ? `● Đang quay đơn ${code} · ${mmss(sec)}${sec < MIN_SEC ? ` (giơ lại mã sau ${Math.ceil(MIN_SEC - sec)} giây)` : ' · giơ lại mã để dừng'}` : 'Đưa mã QR trên phiếu lại gần camera và giữ 1 giây'}</div>}
      </div>

      {warn && <p className="rounded-xl bg-amber-500/15 p-3 text-sm text-amber-200">{warn}</p>}

      {mode !== 'off' && <div className="flex flex-wrap gap-2">
        {mode === 'rec' ? <button onClick={() => stopRec()} className={`${btn} flex items-center gap-2`}><Square size={16} />Dừng & giữ video</button> : <>
          <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Không quét được? Gõ mã đơn…" className={`${inp} w-56`} />
          <button onClick={() => { if (!okCode(manual)) return setErr('Mã đơn gồm chữ và số, 6–40 ký tự.'); setErr(''); startRec(manual.trim().toUpperCase()); setManual('') }} className={`${btn} flex items-center gap-2`}><Video size={16} />Bắt đầu quay</button></>}
        <button onClick={refreshCam} className={`${btn2} flex items-center gap-2`}><RefreshCw size={16} />Làm mới camera</button>
        <button onClick={() => stopCam()} className={btn2}>Tắt camera</button>
      </div>}

      <div className="flex flex-wrap gap-2 text-sm">
        <button onClick={toggleVoice} aria-pressed={voice} className={`${btn2} flex items-center gap-2`}>{voice ? <Volume2 size={16} /> : <VolumeX size={16} />}Giọng đọc: {voice ? 'Bật' : 'Tắt'}</button>
        {supa && <button onClick={toggleAuto} aria-pressed={auto} className={`${btn2} flex items-center gap-2`}><CloudUpload size={16} />Tự gửi về máy tính: {auto ? 'Bật' : 'Tắt'}</button>}
        <button onClick={reloadPage} className={`${btn2} flex items-center gap-2`}><RotateCcw size={16} />Tải lại trang</button>
        {supa && auto && <p className="w-full text-xs text-zinc-400">{!br?.pv ? '⚠ Cầu nối ở máy tính xưởng chưa cập nhật bản 1.6.0 – video gửi lên sẽ nằm chờ trên Cloudflare.' : !brOn ? '⚠ Máy tính xưởng đang tắt / cầu nối không chạy – video nằm chờ trên Cloudflare, bật máy lên là tự tải về.' : br.pv.err ? `⚠ Máy tính xưởng chưa tải được video: ${br.pv.err}` : `✓ Máy tính xưởng đang nhận video (${br.host || ''}) → ${br.pv.dir}`}</p>}
        <p className="w-full text-xs text-zinc-500">Bị đơ / lag: bấm <b>Làm mới camera</b> trước (giữ nguyên video chưa lưu). Vẫn đơ mới bấm <b>Tải lại trang</b>.</p>
      </div>

      {clips.length > 0 && <Card title={`Video trên điện thoại (${clips.length})`}>
        <ul className="space-y-2 text-sm" data-unsaved>{clips.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-2 text-zinc-300">
          <span className="min-w-0 flex-1 break-all">{c.name} · {mmss(c.sec)} · {mb(c.blob.size)}{c.cut && <span className="text-amber-300"> · bị ngắt</span>}
            {c.up != null && <span className="mt-1 block h-1.5 overflow-hidden rounded bg-white/10" role="progressbar" aria-valuenow={c.up} aria-label="Đang gửi video"><span className="block h-full bg-accent transition-all" style={{ width: c.up + '%' }} /></span>}
            {c.up != null && <span className="block text-xs text-sky-300">Đang gửi về máy tính… {c.up}%</span>}
            {c.upErr && <span className="block text-xs text-red-300">Chưa gửi được: {c.upErr}</span>}</span>
          {supa && c.up == null && <button onClick={() => send(c)} className={`${btn2} flex items-center gap-1`}><CloudUpload size={14} />Gửi lại</button>}
          <button onClick={() => save(c)} className={`${btn} flex items-center gap-1`}><Download size={14} />Lưu video</button>
          <button onClick={() => drop(c)} aria-label="Xoá video" className={`${btn2} text-red-400`}><Trash2 size={14} /></button></li>)}</ul>
        <p className="mt-2 text-xs text-zinc-500">Bấm "Lưu video" → chọn <b>Lưu vào Tệp</b> (giữ đúng tên file) hoặc <b>Lưu video</b> (vào Ảnh – tên file mất nhưng mã đơn và giờ vẫn in trên hình). Video chưa lưu sẽ mất khi tải lại / đóng trang.{supa && auto && ' Đang bật tự gửi: gửi xong video tự biến khỏi danh sách này.'}</p>
        {clips.length >= 3 && <p className="mt-1 text-xs text-amber-300">Đang giữ {clips.length} video trong bộ nhớ – nên lưu bớt để máy không bị chậm.</p>}
      </Card>}

      <Card title={`Tất cả video đã quay (${list.length} · ${mb(size)})`}>
        <div className="space-y-2">
          <label className="relative block"><Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500" /><input value={q} onChange={(e) => { setQ(e.target.value); setMore(50) }} placeholder="Tìm theo mã vận đơn / mã đơn (tìm mọi ngày)…" aria-label="Tra video theo mã đơn" className={`${inp} w-full pl-9`} /></label>
          {!qq && <DateRange value={range} onChange={(r) => { setRange(r); setMore(50) }} presets={RANGES} />}
          <div className="flex flex-wrap gap-2">
            <select value={stF} onChange={(e) => setStF(e.target.value)} aria-label="Lọc trạng thái" className={`${inp} w-auto`}><option value="">Mọi trạng thái</option><option value="pc">Đã về máy tính</option><option value="up">Chờ máy tính tải</option><option value="phone">Chỉ có trên điện thoại</option><option value="del">Đang chờ xoá</option></select>
            {bys.length > 1 && <select value={byF} onChange={(e) => setByF(e.target.value)} aria-label="Lọc người quay" className={`${inp} w-auto`}><option value="">Mọi người quay</option>{bys.map((b) => <option key={b}>{b}</option>)}</select>}
            {isAdmin && pick.length > 0 && <button onClick={delPicked} className={`${btn2} flex items-center gap-1 text-red-400`}><Trash2 size={14} />Xoá {pick.length} video</button>}
          </div>
        </div>
        {!list.length ? <p className="mt-3 text-sm text-zinc-500">Không có video nào.</p> : <ul className="mt-3 divide-y divide-white/5 text-sm">
          {isAdmin && <li className="pb-2"><label className="flex items-center gap-2 text-xs text-zinc-400"><input type="checkbox" checked={list.slice(0, more).every((e) => pick.includes(e.id))} onChange={(e) => setPick(e.target.checked ? list.slice(0, more).filter((x) => !x.del).map((x) => x.id) : [])} />Chọn tất cả đang hiện</label></li>}
          {list.slice(0, more).map((e) => { const c = custOf(e.code); return <li key={e.id} className="flex gap-2 py-2 text-zinc-300">
            {isAdmin && <input type="checkbox" aria-label={`Chọn video ${e.code}`} disabled={!!e.del} checked={pick.includes(e.id)} onChange={(x) => setPick((l) => (x.target.checked ? [...l, e.id] : l.filter((i) => i !== e.id)))} className="mt-1" />}
            <div className="min-w-0 flex-1"><div className="flex flex-wrap gap-x-3"><span className="text-zinc-500">{new Date(e.at).toLocaleString('vi-VN')}</span><b className="font-mono">{e.code}</b>{c && <span>· {c}</span>}<span>{mmss(e.sec || 0)}</span>{e.size > 0 && <span className="text-zinc-500">{mb(e.size)}</span>}{e.by && <span className="text-zinc-500">{e.by}</span>}{e.cut && <span className="text-amber-300">bị ngắt</span>}
              {e.del ? <span className="text-red-300">Đang chờ xoá (máy tính xưởng sẽ xoá)</span> : <span className={PV_STATE[e.state]?.[1]}>{PV_STATE[e.state]?.[0] || e.state}</span>}</div>
              {(e.file || e.name) && <p className="break-all text-xs text-zinc-500">{e.file || e.name}</p>}</div></li> })}
        </ul>}
        {list.length > more && <button onClick={() => setMore((m) => m + 50)} className={`${btn2} mt-2`}>Xem thêm ({list.length - more})</button>}
        <p className="mt-2 text-xs text-zinc-500">Danh sách lưu trên web (xem được từ máy tính); video nằm trên điện thoại / máy tính xưởng, không nằm trên web.{isAdmin ? ' Xoá: file trên máy tính chuyển vào thư mục Da_xoa, giữ 7 ngày rồi mới xoá hẳn.' : ' Chỉ admin được xoá video.'}</p>
      </Card>
    </div>
  )
}
