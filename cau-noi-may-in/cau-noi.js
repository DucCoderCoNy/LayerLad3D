// CẦU NỐI MÁY IN – chạy trên máy tính ở xưởng (cùng wifi với máy in).
// Việc làm: đọc danh sách máy in (có ô IP) từ web → tự dò loại máy → đọc số liệu → gửi lên Supabase (bộ sưu tập "ptel").
// Web chỉ ĐỌC số liệu, cầu nối KHÔNG gửi lệnh điều khiển nào tới máy in.
// Chạy thử 1 máy không cần Supabase:  node cau-noi.js --thu 192.168.1.50 [AccessCode]
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
import { detect } from './lib/detect.js'
import { scanLan } from './lib/scan.js'
import { CamHub, camInfo, findFfmpeg, findGo2rtc, g2cleanup } from './lib/camera.js'
import { JobTracker } from './lib/jobs.js'
import { handleJob } from './lib/khonhua.js'
import { Backup } from './lib/saoluu.js'
import { PackVideo } from './lib/videodonghang.js'
import { DIR, dumpRaw, log, sleep, viErr } from './lib/util.js'

const VERSION = '1.6.0', PORT = 47913, BRIDGE_ID = '_bridge', SCAN_ID = '_scan'
process.on('uncaughtException', (e) => log('Lỗi không mong muốn (vẫn chạy tiếp):', e))
process.on('unhandledRejection', (e) => log('Lỗi không mong muốn (vẫn chạy tiếp):', e))

/* ---------- Chế độ dò mạng thử:  node cau-noi.js --do ---------- */
if (process.argv.includes('--do')) {
  console.log('Đang dò máy in trong mạng (khoảng 10–20 giây)…')
  const r = await scanLan(); console.log('Mạng:', r.nets.join(', ')); for (const d of r.found) console.log(JSON.stringify(d))
  if (!r.found.length) console.log('Không tìm thấy máy in nào.'); process.exit(0)
}

/* ---------- Chế độ chạy thử 1 máy ---------- */
const ai = process.argv.indexOf('--thu')
if (ai > 0) {
  const ip = process.argv[ai + 1], code = process.argv[ai + 2] || ''
  if (!ip) { console.log('Cách dùng: node cau-noi.js --thu <IP máy in> [Access Code nếu là Bambu]'); process.exit(1) }
  const p = { id: 'thu', name: `thu-${ip}`, lanCode: code }
  console.log(`Đang dò máy ở ${ip}…`)
  try {
    const d = await detect(p, ip); console.log(`→ Nhận ra loại: ${d.kind}. Đang kết nối, chờ 25 giây…`); await d.start()
    for (let i = 0; i < 5; i++) { await sleep(5000); console.log(JSON.stringify(d.snapshot())) }
    dumpRaw(p.name, d.raw || d.parts || d.s || {}, true); d.stop()
    console.log(`\nXong. Số liệu gốc lưu ở: ${path.join(DIR, 'debug')}`)
  } catch (e) { console.log('✗', viErr(e)) }
  process.exit(0)
}

/* ---------- Chạy thật ---------- */
const CFG = path.join(DIR, 'config.json')
if (!fs.existsSync(CFG)) { log('Chưa cài đặt. Hãy bấm đúp file "cai-dat.bat" trước.'); await sleep(8000); process.exit(1) }
const cfg = JSON.parse(fs.readFileSync(CFG, 'utf8'))
const supa = createClient(cfg.url, cfg.key, { auth: { persistSession: false, autoRefreshToken: true } })
const entries = new Map() // id máy → { key, p, d, err, t, busy, sig, sent }
const bk = new Backup(supa) // sao lưu tự động mỗi đêm (lib/saoluu.js)
const pv = new PackVideo(supa, cfg) // video đóng hàng: tải từ Cloudflare về máy tính (lib/videodonghang.js)

/* ---------- Sao lưu ngay 1 lần rồi thoát:  node cau-noi.js --sao-luu ---------- */
if (process.argv.includes('--sao-luu')) {
  try { await login() } catch (e) { log(e.message); process.exit(1) }
  await bk.run(); process.exit(bk.state.err ? 1 : 0)
}

// Chỉ cho chạy 1 cầu nối trên máy này + trang xem nhanh http://localhost:47913
const server = http.createServer((_, res) => {
  const rows = [...entries.values()].map((e) => { const s = snap(e); return `<tr><td>${e.p.name}</td><td>${e.p.ip}</td><td>${s.kind || '—'}</td><td>${s.online ? '✅ ' + (s.st || '') : '❌ ' + (s.err || '')}</td><td>${s.nz ?? '—'}° / ${s.bed ?? '—'}°</td><td>${s.pct ?? '—'}%</td></tr>` }).join('')
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
  res.end(`<meta http-equiv="refresh" content="5"><body style="font-family:sans-serif;background:#111;color:#eee;padding:20px"><h2>Cầu nối máy in LayerLab 3D v${VERSION}</h2><table border="1" cellpadding="6" style="border-collapse:collapse"><tr><th>Máy</th><th>IP</th><th>Loại</th><th>Trạng thái</th><th>Đầu phun / Bàn</th><th>Tiến độ</th></tr>${rows || '<tr><td colspan="6">Chưa có máy nào được nhập IP trên web</td></tr>'}</table></body>`)
})
server.on('error', (e) => { if (e.code === 'EADDRINUSE') { log('Cầu nối đã đang chạy trên máy này rồi – không mở thêm.'); process.exit(0) } })
server.listen(PORT, '127.0.0.1')

async function login() {
  const { data, error } = await supa.auth.signInWithPassword({ email: cfg.email, password: cfg.password })
  if (error) throw new Error(`Đăng nhập web thất bại: ${error.message}`)
  log(`Đã đăng nhập web bằng ${cfg.email}`); return data
}

const snap = (e) => (e.d ? { ...e.d.snapshot(), ...camInfo(e.d) } : { kind: null, online: false, err: e.err || 'Đang dò loại máy…' })

async function start(e) {
  e.busy = true; e.t = Date.now()
  try { e.d = await detect(e.p, e.p.ip); log(`[${e.p.name}] Nhận ra loại máy: ${e.d.kind}`); await e.d.start() } catch (er) { e.d = null; e.err = viErr(er); log(`[${e.p.name}]`, e.err) }
  e.busy = false; e.t = Date.now()
}
const stopEntry = (e) => { try { e.d?.stop() } catch {} e.d = null }

/** Đọc danh sách máy trên web, thêm / bớt / kết nối lại */
async function sync() {
  const { data, error } = await supa.from('records').select('id,data').eq('collection', 'printers')
  if (error) { log('Không đọc được danh sách máy in:', error.message); if (/jwt|token/i.test(error.message)) await login().catch((e) => log(e.message)); return }
  const want = new Map()
  for (const { data: p } of data) { const ip = String(p.ip || '').trim(); if (ip && p.active !== false) want.set(p.id, { ...p, ip }) }
  for (const [id, e] of entries) if (!want.has(id)) { stopEntry(e); entries.delete(id); await supa.from('records').delete().eq('collection', 'ptel').eq('id', id); log(`[${e.p.name}] Bỏ theo dõi (đã xoá IP hoặc ngừng dùng)`) }
  for (const [id, p] of want) {
    const key = [p.ip, p.lanCode || '', p.serial || ''].join('|'), e = entries.get(id)
    if (!e || e.key !== key) { if (e) stopEntry(e); const n = { key, p, d: null, err: '', t: 0 }; entries.set(id, n); start(n); continue }
    e.p = p
    const s = snap(e), dead = !e.busy && !s.online && (!e.d || !e.d.client) && Date.now() - e.t > 60000
    if (dead) { stopEntry(e); start(e) } // dò lại mỗi phút khi máy tắt / chưa kết nối được
  }
}

/* ---------- Tự trừ kho nhựa: lần in kết thúc → tính gram → trừ kho / chờ xác nhận. Gửi lỗi thì giữ lại thử tiếp ---------- */
const QFILE = path.join(DIR, 'lan-in-chua-gui.json')
let queue = []; try { queue = JSON.parse(fs.readFileSync(QFILE, 'utf8')) } catch {}
const saveQ = () => { try { fs.writeFileSync(QFILE, JSON.stringify(queue, null, 1)) } catch {} }
let flushing = false
async function flushJobs() {
  if (flushing || !queue.length) return; flushing = true
  while (queue.length) {
    const { job, p } = queue[0]
    try { await handleJob(supa, job, p) } catch (e) {
      if (/duplicate key/i.test(e.message || '')) log(`[${p.name}] Lần in ${job.id} đã ghi rồi – bỏ qua`)
      else { log(`[${p.name}] Chưa ghi được lần in (thử lại sau):`, e.message || e); if (/jwt|token/i.test(e.message || '')) await login().catch(() => {}); break }
    }
    queue.shift(); saveQ()
  }
  flushing = false
}
const tracker = new JobTracker((job, p) => { queue.push({ job, p }); saveQ(); flushJobs() })
setInterval(flushJobs, 60000)

/** Gửi số liệu khi có thay đổi (hoặc 60 giây 1 lần để web biết cầu nối còn sống) */
let lastBeat = 0
async function publish() {
  const now = Date.now()
  for (const [id, e] of entries) {
    const s = snap(e), sig = JSON.stringify(s)
    if (e.d) try { tracker.update(e.p, e.d, s) } catch (x) { log(`[${e.p.name}] Lỗi theo dõi lần in:`, x) }
    if (sig === e.sig && now - (e.sent || 0) < 60000) continue
    const { error } = await supa.from('records').upsert({ collection: 'ptel', id, data: { id, ip: e.p.ip, ...s, at: now }, owner: null })
    if (error) { log('Gửi số liệu lỗi:', error.message); if (/jwt|token/i.test(error.message)) await login().catch((x) => log(x.message)); return }
    e.sig = sig; e.sent = now
  }
  if (now - lastBeat > 30000) {
    const { error } = await supa.from('records').upsert({ collection: 'ptel', id: BRIDGE_ID, data: { id: BRIDGE_ID, at: now, v: VERSION, host: os.hostname(), n: entries.size, cam: CAM_TOPIC, ff: !!FFMPEG, bk: bk.state, pv: pv.state }, owner: null })
    if (!error) lastBeat = now; else log('Gửi tín hiệu sống lỗi:', error.message)
  }
}

/* ---------- Camera: kênh realtime tên ngẫu nhiên (đổi mỗi lần cầu nối khởi động), chỉ admin đọc được tên kênh trong bản ghi _bridge ---------- */
const CAM_TOPIC = crypto.randomBytes(16).toString('hex'), FFMPEG = findFfmpeg(cfg.ffmpeg), GO2RTC = findGo2rtc(cfg.go2rtc)
let camCh = null
const hub = new CamHub((id) => entries.get(id)?.d, (event, payload) => camCh?.send({ type: 'broadcast', event, payload }).catch?.(() => {}))
function camChannel() {
  camCh = supa.channel(`cam-${CAM_TOPIC}`, { config: { broadcast: { self: false } } })
  camCh.on('broadcast', { event: 'want' }, ({ payload }) => payload?.id && entries.has(payload.id) && hub.want(payload.id))
  camCh.subscribe((st) => { if (st === 'SUBSCRIBED') log('Kênh camera sẵn sàng'); else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') log('Kênh camera lỗi:', st) })
}
setInterval(() => hub.sweep(), 5000)

/** Dò mạng tìm máy in (để web hiện danh sách "Máy in tìm thấy" – bấm Thêm, khỏi gõ IP). 3 phút / lần */
let scanning = false
async function scan() {
  if (scanning) return; scanning = true
  try {
    const r = await scanLan()
    const { error } = await supa.from('records').upsert({ collection: 'ptel', id: SCAN_ID, data: { id: SCAN_ID, at: Date.now(), ...r }, owner: null })
    if (error) log('Gửi kết quả dò mạng lỗi:', error.message)
  } catch (e) { log('Dò mạng lỗi:', e) }
  scanning = false
}

log(`Cầu nối máy in LayerLab 3D v${VERSION} khởi động. Xem nhanh: http://localhost:${PORT}`)
for (;;) { try { await login(); break } catch (e) { log(e.message, '– thử lại sau 60 giây'); await sleep(60000) } }
log(FFMPEG ? `Đã tìm thấy ffmpeg (${FFMPEG}) – xem được camera Anycubic` : 'Chưa có ffmpeg – camera Anycubic sẽ không xem được (Bambu vẫn xem được)')
log(GO2RTC ? 'Đã có go2rtc – xem được camera WebRTC (Creality SparkX i7, K2)' : 'Chưa có go2rtc – camera Creality SparkX i7 / K2 chưa xem được (chạy lại cai-dat.bat để tải)')
await g2cleanup()
camChannel()
process.on('exit', () => hub.stopAll()); for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => process.exit(0))
await sync().catch((e) => log('Lỗi đọc máy in:', e))
setInterval(() => sync().catch((e) => log('Lỗi đọc máy in:', e)), 30000)
setInterval(() => publish().catch((e) => log('Lỗi gửi số liệu:', e)), 8000)
setTimeout(scan, 15000); setInterval(scan, 180000)
const bkTick = () => bk.due() && bk.run().then(() => { lastBeat = 0 }) // xong thì báo ngay lên web
setTimeout(bkTick, 60000); setInterval(bkTick, 10 * 60000)
setTimeout(() => pv.run(), 20000); setInterval(() => pv.run(), 30000)
