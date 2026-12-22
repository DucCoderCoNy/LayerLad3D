// Bambu Lab (A1, A1 Mini, P1, X1…): kết nối LAN qua MQTT mã hoá, cổng 8883.
// Tài khoản "bblp", mật khẩu = Access Code hiện trên màn hình máy. Số Serial tự đọc từ chứng chỉ của máy (hoặc lấy ô Serial trên web).
import tls from 'node:tls'
import { Writable } from 'node:stream'
import mqtt from 'mqtt'
import { Client } from 'basic-ftp'
import AdmZip from 'adm-zip'
import { clampPct, deepMerge, dumpRaw, log, num, round, viErr } from './util.js'

const SN_RE = /^[0-9A-Z]{12,18}$/
/** Đọc tên chứng chỉ TLS của máy – máy Bambu đặt CN = số serial */
const certCN = (host) => new Promise((res) => {
  const s = tls.connect({ host, port: 8883, rejectUnauthorized: false })
  const done = (v) => { s.destroy(); res(v) }
  s.setTimeout(5000, () => done(null)); s.once('error', () => done(null))
  s.once('secureConnect', () => { const c = s.getPeerCertificate(); done(c?.subject?.CN || null) })
})

const GS = { RUNNING: 'printing', PREPARE: 'preparing', SLICING: 'preparing', INIT: 'preparing', PAUSE: 'paused', FINISH: 'finished', FAILED: 'error', IDLE: 'idle' }
const SPD = { 1: 'Im lặng', 2: 'Tiêu chuẩn', 3: 'Thể thao', 4: 'Tốc độ cao' }
const hexOf = (c) => (c && /^[0-9a-f]{6}/i.test(c) ? `#${c.slice(0, 6).toLowerCase()}` : null)

export class BambuDriver {
  kind = 'bambu'
  constructor(p, ip) { this.p = p; this.ip = ip; this.raw = {}; this.online = false; this.err = ''; this.sn = null; this.client = null; this.timer = null }

  async start() {
    if (!this.p.lanCode) { this.err = 'Máy Bambu Lab: cần nhập Access Code (mã truy cập) trên web'; return }
    const typed = String(this.p.serial || '').trim().toUpperCase()
    this.sn = SN_RE.test(typed) ? typed : null
    if (!this.sn) { const cn = await certCN(this.ip); if (cn && SN_RE.test(cn)) this.sn = cn }
    const topic = this.sn ? `device/${this.sn}/report` : 'device/+/report'
    this.client = mqtt.connect(`mqtts://${this.ip}:8883`, {
      username: 'bblp', password: String(this.p.lanCode).trim(), rejectUnauthorized: false,
      clientId: `ll3d_${Math.random().toString(16).slice(2, 10)}`, protocolVersion: 4, reconnectPeriod: 15000, connectTimeout: 10000, keepalive: 30,
    })
    this.client.on('connect', () => {
      this.online = true; this.err = ''; log(`[${this.p.name}] Đã kết nối Bambu Lab (${this.sn || 'chưa rõ serial'})`)
      this.client.subscribe(topic, (e) => e && log(`[${this.p.name}] Không đăng ký được kênh:`, viErr(e)))
      this.pushall()
    })
    this.client.on('message', (t, buf) => {
      if (!this.sn) { this.sn = t.split('/')[1]; this.pushall() }
      let m; try { m = JSON.parse(buf.toString()) } catch { return }
      if (m.print) { deepMerge(this.raw, m.print); dumpRaw(this.p.name, this.raw) }
    })
    this.client.on('error', (e) => { this.err = viErr(e); log(`[${this.p.name}] Lỗi:`, this.err) })
    this.client.on('close', () => { if (this.online) log(`[${this.p.name}] Mất kết nối, sẽ thử lại…`); this.online = false; if (!this.err) this.err = 'Mất kết nối với máy' })
    // A1 / P1 chỉ gửi phần thay đổi → 5 phút xin lại toàn bộ 1 lần cho chắc
    this.timer = setInterval(() => this.pushall(), 300000)
  }

  pushall() {
    if (!this.client?.connected || !this.sn) return
    this.client.publish(`device/${this.sn}/request`, JSON.stringify({ pushing: { sequence_id: String(Date.now() % 1e6), command: 'pushall', version: 1, push_target: 1 } }))
  }

  /** Đọc file .3mf đang in trên thẻ nhớ máy (FTPS cổng 990, chỉ đọc) → [{ type, hex, grams }] của tấm (plate) đang in */
  async fileUsage() {
    const r = this.raw, names = [r.gcode_file, r.subtask_name && `${r.subtask_name}.3mf`, r.subtask_name && `${r.subtask_name}.gcode.3mf`].filter(Boolean).map((x) => String(x).split('/').pop())
    if (!names.length) return null
    const c = new Client(20000)
    try {
      await c.access({ host: this.ip, port: 990, user: 'bblp', password: String(this.p.lanCode).trim(), secure: 'implicit', secureOptions: { rejectUnauthorized: false } })
      let file = null
      for (const dir of ['/', '/cache/', '/model/']) { const l = await c.list(dir).catch(() => []); const hit = names.find((n) => l.some((f) => f.name === n && /\.3mf$/i.test(n))); if (hit) { file = dir + hit; break } }
      if (!file) throw new Error('không thấy file .3mf trên thẻ nhớ')
      const parts = []; await c.downloadTo(new Writable({ write(ch, _, cb) { parts.push(ch); cb() } }), file)
      const xml = new AdmZip(Buffer.concat(parts)).getEntry('Metadata/slice_info.config')?.getData().toString()
      if (!xml) throw new Error('file không có thông tin cắt lớp')
      const plates = [...xml.matchAll(/<plate>([\s\S]*?)<\/plate>/g)].map((m) => m[1])
      const want = (String(r.gcode_file || '').match(/plate_(\d+)\.gcode$/) || String(r.gcode_file || r.subtask_name || '').match(/plate_(\d+)/) || [])[1]
      const plate = plates.length === 1 ? plates[0] : plates.find((x) => x.includes(`key="index" value="${want}"`)) || plates[0]
      const attr = (tag, k) => (tag.match(new RegExp(`\\b${k}="([^"]*)"`)) || [])[1]
      return [...(plate || '').matchAll(/<filament\b[^>]*\/>/g)].map((m) => ({ type: attr(m[0], 'type') || 'PLA', hex: (attr(m[0], 'color') || '').slice(0, 7).toLowerCase() || null, grams: Number(attr(m[0], 'used_g')) || 0 })).filter((u) => u.grams > 0)
    } finally { c.close() }
  }

  stop() { clearInterval(this.timer); try { this.client?.end(true) } catch {} this.client = null; this.online = false }

  snapshot() {
    const r = this.raw, has = Object.keys(r).length > 0
    let st = GS[r.gcode_state] || (has ? 'idle' : null)
    // Máy giữ mã lỗi cũ sau khi in xong → chỉ hiện khi đang in / tạm dừng / lỗi. Dạng 0700_8003 giống Bambu để tra trên wiki của hãng
    const e = num(r.print_error), hx = e ? Number(e).toString(16).toUpperCase().padStart(8, '0') : ''
    const code = e && ['printing', 'paused', 'error'].includes(st) ? `Mã lỗi ${hx.slice(0, 4)}_${hx.slice(4)}` : ''
    const trays = []
    for (const a of r.ams?.ams || []) for (const t of a.tray || []) if (t.tray_type) trays.push({ type: t.tray_type, hex: hexOf(t.tray_color), pct: num(t.remain) >= 0 ? num(t.remain) : null })
    if (r.vt_tray?.tray_type) trays.push({ type: r.vt_tray.tray_type, hex: hexOf(r.vt_tray.tray_color), pct: null, ext: true })
    const fan = num(r.cooling_fan_speed)
    return {
      kind: this.kind, online: this.online && has, err: this.err || (this.online && !has ? 'Đã kết nối, đang chờ máy gửi số liệu…' : ''),
      st, nz: round(num(r.nozzle_temper)), nzT: round(num(r.nozzle_target_temper)), bed: round(num(r.bed_temper)), bedT: round(num(r.bed_target_temper)),
      ch: num(r.chamber_temper) > 0 ? round(num(r.chamber_temper)) : null,
      pct: clampPct(num(r.mc_percent)), left: num(r.mc_remaining_time), layer: num(r.layer_num), layers: num(r.total_layer_num),
      file: r.subtask_name || r.gcode_file || '', fan: fan == null ? null : clampPct((fan / 15) * 100), spd: SPD[r.spd_lvl] || null,
      code, warn: (r.hms || []).length || 0, slots: trays, wifi: r.wifi_signal || null, sn: this.sn,
    }
  }
}
