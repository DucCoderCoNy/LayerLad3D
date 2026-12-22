// CAMERA: chỉ chạy khi trên web có người đang mở tab Camera của máy đó (web gửi "want" mỗi vài giây).
// Ảnh được thu nhỏ (rộng 960px) rồi gửi qua kênh realtime của Supabase – tên kênh là mã ngẫu nhiên chỉ admin đọc được (trong bản ghi _bridge).
//  - Bambu Lab (A1, A1 Mini, P1): cổng 6000 gửi sẵn ảnh JPG (~2 giây/ảnh).
//  - Anycubic (Kobra X): ra lệnh startCapture qua MQTT → máy cấp đường dẫn video FLV có mã → ffmpeg tách ảnh.
//  - Klipper có webcam dạng ảnh chụp (snapshot): hỏi ảnh định kỳ.
//  - Creality SparkX i7 / K2 (camera WebRTC, cổng 8000): dùng go2rtc (thư mục go2rtc/, chỉ nghe 127.0.0.1) đổi WebRTC → ảnh JPG.
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import tls from 'node:tls'
import { DIR, log, sleep } from './util.js'

const WATCH_MS = 25000, MIN_GAP = 900, WIDTH = 960
const EOI = Buffer.from([0xff, 0xd9])
let FF = null
/** Tìm ffmpeg (đổi video → ảnh, thu nhỏ ảnh) */
export function findFfmpeg(custom) {
  for (const c of [custom, 'ffmpeg'].filter(Boolean)) { try { if (spawnSync(c, ['-version'], { timeout: 5000 }).status === 0) return (FF = c) } catch {} }
  return (FF = null)
}

/** Tách luồng byte thành từng ảnh JPG (ảnh do ffmpeg xuất ra kết thúc bằng FF D9) */
function jpegSplitter(onImg) {
  let buf = Buffer.alloc(0)
  return (d) => {
    buf = buf.length ? Buffer.concat([buf, d]) : d
    for (let e; (e = buf.indexOf(EOI)) >= 0;) { const s = buf.lastIndexOf(Buffer.from([0xff, 0xd8]), e); if (s >= 0) onImg(buf.subarray(s, e + 2)); buf = buf.subarray(e + 2) }
    if (buf.length > 8e6) buf = Buffer.alloc(0)
  }
}
/** ffmpeg: video từ đường dẫn → ảnh JPG rộng 960px, fps ảnh/giây */
function ffmpegJpeg(input, onImg, onEnd, fps = 1) {
  const args = ['-fflags', 'nobuffer', '-probesize', '500000', '-analyzeduration', '1000000', '-i', input, '-an', '-vf', `fps=${fps},scale=${WIDTH}:-2`]
  const p = spawn(FF, ['-hide_banner', '-loglevel', 'error', ...args, '-q:v', '7', '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'], { stdio: ['pipe', 'pipe', 'pipe'] })
  let err = ''; p.stderr.on('data', (d) => (err = (err + d).slice(-300))); p.stdout.on('data', jpegSplitter(onImg)); p.stdin.on('error', () => {})
  p.on('exit', () => onEnd?.(err.trim())); return p
}

/** Thu nhỏ 1 ảnh JPG (mỗi ảnh 1 lần gọi ffmpeg – không phải chờ gom nhiều ảnh) */
function shrink(img) {
  return new Promise((res) => {
    const out = [], p = spawn(FF, ['-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-i', 'pipe:0', '-vf', `scale=${WIDTH}:-2`, '-q:v', '7', '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'mjpeg', 'pipe:1'])
    p.stdout.on('data', (d) => out.push(d)); p.stdin.on('error', () => {}); p.on('error', () => res(null))
    p.on('exit', () => res(out.length ? Buffer.concat(out) : null)); p.stdin.end(img)
    setTimeout(() => p.kill(), 8000)
  })
}

/** Nguồn camera Bambu: TLS cổng 6000, đăng nhập bblp + Access Code, mỗi khung = 16 byte đầu + ảnh JPG */
function bambuSource(d, onImg, onErr) {
  if (!d.p.lanCode) { onErr('Cần Access Code'); return () => {} }
  const auth = Buffer.alloc(80); auth.writeUInt32LE(0x40, 0); auth.writeUInt32LE(0x3000, 4); auth.write('bblp', 16, 'ascii'); auth.write(String(d.p.lanCode).trim(), 48, 'ascii')
  let buf = Buffer.alloc(0), closed = false, s, busy = false
  const connect = () => {
    s = tls.connect({ host: d.ip, port: 6000, rejectUnauthorized: false }, () => s.write(auth))
    s.on('data', (x) => {
      buf = Buffer.concat([buf, x])
      while (buf.length >= 16) {
        const len = buf.readUInt32LE(0); if (len > 5e6) { buf = Buffer.alloc(0); break }
        if (buf.length < 16 + len) break
        const img = buf.subarray(16, 16 + len); buf = buf.subarray(16 + len)
        if (img.length < 120000) onImg(img)
        else if (!FF) onErr('Ảnh quá lớn – cần cài ffmpeg để thu nhỏ')
        else if (!busy) { busy = true; shrink(Buffer.from(img)).then((x) => { busy = false; if (x && !closed) onImg(x) }) }
      }
    })
    s.on('error', (e) => onErr(`Camera: ${e.message}`))
    s.on('close', () => { if (!closed) setTimeout(() => !closed && connect(), 3000) })
  }
  connect()
  return () => { closed = true; s?.destroy() }
}

/** Nguồn camera Anycubic: bật quay qua MQTT, lấy đường dẫn FLV, ffmpeg tách ảnh */
function anycubicSource(d, onImg, onErr) {
  if (!FF) { onErr('Cần cài ffmpeg để xem camera máy này'); return () => {} }
  let ff = null, closed = false
  const go = async () => {
    const url = await d.videoStart().catch((e) => onErr(e.message))
    if (!url || closed) return
    ff = ffmpegJpeg(url, onImg, (e) => { ff = null; if (!closed) { onErr(e ? `Camera: ${e}` : 'Camera ngắt, đang nối lại…'); setTimeout(() => !closed && go(), 3000) } })
  }
  go()
  return () => { closed = true; try { ff?.kill() } catch {} d.videoStop() }
}

/* ---------- go2rtc: chỉ bật khi có người xem camera WebRTC, hết người xem thì tắt ---------- */
const G2_PORT = 1985, G2 = `http://127.0.0.1:${G2_PORT}`
let G2BIN = null, g2 = null, g2users = 0
/** Tắt go2rtc còn sót từ lần chạy trước (khi cầu nối bị tắt đột ngột) */
export async function g2cleanup() { try { await fetch(`${G2}/api/exit`, { method: 'POST', signal: AbortSignal.timeout(2000) }) } catch {} }
export function findGo2rtc(custom) {
  for (const c of [custom, path.join(DIR, 'go2rtc', 'go2rtc.exe'), path.join(DIR, 'go2rtc', 'go2rtc')].filter(Boolean)) if (fs.existsSync(c)) return (G2BIN = c)
  return (G2BIN = null)
}
async function g2start() {
  g2users++
  if (g2) return
  const dir = path.join(DIR, 'go2rtc'), cfg = path.join(dir, 'cau-hinh.yaml')
  fs.writeFileSync(cfg, `api:\n  listen: "127.0.0.1:${G2_PORT}"\nrtsp:\n  listen: ""\nwebrtc:\n  listen: ""\nsrtp:\n  listen: ""\nffmpeg:\n  bin: ${JSON.stringify(FF || 'ffmpeg')}\nlog:\n  level: warn\n`)
  g2 = spawn(G2BIN, ['-c', cfg], { cwd: dir, stdio: 'ignore', windowsHide: true })
  g2.on('exit', () => { g2 = null })
  log('[camera] Bật go2rtc'); await sleep(1500)
}
function g2stop() { if (--g2users > 0 || !g2) return; try { g2.kill() } catch {} g2 = null; log('[camera] Tắt go2rtc') }

/** Nguồn camera WebRTC kiểu Creality (SparkX i7, K2): go2rtc nối camera, hỏi 1 ảnh mỗi ~1,5 giây */
function webrtcSource(d, onImg, onErr) {
  let closed = false, fails = 0
  const name = `may_${d.p.id.replace(/\W/g, '')}`, src = `webrtc:http://${d.ip}:8000/call/webrtc_local#format=creality`
  const tick = async () => {
    if (closed) return
    try {
      if (!g2) throw new Error('go2rtc chưa chạy')
      const r = await fetch(`${G2}/api/frame.jpeg?src=${name}`, { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const b = Buffer.from(await r.arrayBuffer()), x = FF && b.length > 120000 ? await shrink(b) : b
      if (x && !closed) onImg(x); fails = 0
    } catch (e) { if (++fails % 3 === 1) onErr(`Camera: ${e.message}`) }
    if (!closed) setTimeout(tick, 1500)
  }
  g2start().then(async () => {
    try { await fetch(`${G2}/api/streams?name=${name}&src=${encodeURIComponent(src)}`, { method: 'PUT', signal: AbortSignal.timeout(5000) }) } catch (e) { onErr(`go2rtc: ${e.message}`) }
    tick()
  })
  return () => { closed = true; g2stop() }
}

/** Nguồn camera Klipper có ảnh chụp (snapshot) */
function snapshotSource(d, onImg, onErr) {
  let closed = false
  const tick = async () => {
    if (closed) return
    try { const r = await fetch(d.snapshotUrl, { signal: AbortSignal.timeout(5000) }); if (!r.ok) throw new Error(`HTTP ${r.status}`); const b = Buffer.from(await r.arrayBuffer()); const x = FF && b.length > 120000 ? await shrink(b) : b; if (x) onImg(x) } catch (e) { onErr(`Camera: ${e.message}`) }
    setTimeout(tick, 1500)
  }
  tick(); return () => { closed = true }
}

/** Máy này có xem camera được không (và lý do nếu không) */
export function camInfo(d) {
  if (!d) return { cam: false }
  if (d.kind === 'bambu') return { cam: !!d.p.lanCode }
  if (d.kind === 'anycubic') return FF ? { cam: true } : { cam: false, camWhy: 'Cần cài ffmpeg trên máy tính cầu nối' }
  if (d.kind === 'moonraker' && d.snapshotUrl) return { cam: true }
  if (d.webrtc) return G2BIN ? { cam: true } : { cam: false, camWhy: 'Camera dạng WebRTC – cần go2rtc trên máy tính cầu nối (chạy lại cai-dat.bat)' }
  return { cam: false, camWhy: 'Không tìm thấy camera trên máy này' }
}

/** Quản lý camera của mọi máy: ai đang xem thì bật, hết người xem 25 giây thì tắt */
export class CamHub {
  constructor(getDriver, send) { this.getDriver = getDriver; this.send = send; this.s = new Map() } // id → { until, stop, last }
  want(id) {
    const now = Date.now(), cur = this.s.get(id)
    if (cur) { cur.until = now + WATCH_MS; return }
    const d = this.getDriver(id), info = camInfo(d)
    if (!info.cam) { this.send('camerr', { id, err: info.camWhy || 'Máy chưa kết nối' }); return }
    const st = { until: now + WATCH_MS, last: 0, stop: null, n: 0 }
    const onImg = (img) => { const t = Date.now(); if (t - st.last < MIN_GAP) return; st.last = t; st.n++; this.send('frame', { id, at: t, b64: img.toString('base64') }) }
    const onErr = (err) => this.send('camerr', { id, err })
    st.stop = d.kind === 'bambu' ? bambuSource(d, onImg, onErr) : d.kind === 'anycubic' ? anycubicSource(d, onImg, onErr) : d.snapshotUrl ? snapshotSource(d, onImg, onErr) : webrtcSource(d, onImg, onErr)
    this.s.set(id, st); log(`[camera] Bật camera ${d.p.name}`)
  }
  /** Gọi định kỳ: tắt camera không còn ai xem */
  sweep() {
    const now = Date.now()
    for (const [id, st] of this.s) if (now > st.until) { try { st.stop() } catch {} this.s.delete(id); log(`[camera] Tắt camera ${this.getDriver(id)?.p.name || id} (đã gửi ${st.n} ảnh)`) }
  }
  stopAll() { for (const st of this.s.values()) try { st.stop() } catch {} this.s.clear(); try { g2?.kill() } catch {} }
}
