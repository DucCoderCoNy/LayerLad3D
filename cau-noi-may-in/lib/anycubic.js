// Anycubic (Kobra X, Kobra 3/S1…) ở CHẾ ĐỘ LAN (bật trên máy: Cài đặt → Mạng → LAN Mode).
// Bước 1: hỏi máy cổng 18910 (/info rồi /ctrl có ký) → nhận thông tin đăng nhập đã mã hoá AES, giải mã ngay tại đây.
// Bước 2: kết nối MQTT mã hoá của chính máy (cổng 9883), xin số liệu định kỳ.
// Giao thức do cộng đồng tìm hiểu (không phải tài liệu chính thức của Anycubic) – cập nhật firmware có thể làm thay đổi.
import crypto from 'node:crypto'
import mqtt from 'mqtt'
import { clampPct, dumpRaw, getJson, log, num, pick, round, sleep, viErr } from './util.js'

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex')
const rnd = (n, abc) => Array.from(crypto.randomBytes(n), (b) => abc[b % abc.length]).join('')
const BASE = 'anycubic/anycubicCloud/v1'
const QUERIES = [['status', 'query'], ['info', 'query'], ['tempature', 'query'], ['fan', 'query'], ['multiColorBox', 'getInfo']] // "tempature" là đúng chính tả của firmware

/** Hỏi máy lấy thông tin đăng nhập MQTT */
export async function anycubicHandshake(ip) {
  const info = await getJson(`http://${ip}:18910/info`)
  if (info.ctrlType === 'cloud') throw new Error('Máy đang ở chế độ Cloud – hãy bật LAN Mode trên máy (Cài đặt → Mạng)')
  const token = String(info.token || '')
  if (token.length < 32 || !info.ctrlInfoUrl) throw new Error('Máy không trả thông tin LAN (chưa bật LAN Mode?)')
  const ts = Date.now(), nonce = rnd(6, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'), did = rnd(32, 'ABCDEF0123456789')
  const sign = md5(md5(token.slice(0, 16)) + ts + nonce)
  const u = new URL(info.ctrlInfoUrl, `http://${ip}:18910`); u.hostname = ip; u.protocol = 'http:'; if (!u.port) u.port = '18910'
  for (const [k, v] of Object.entries({ ts, nonce, sign, did })) u.searchParams.set(k, v)
  const r = await getJson(u.href, { method: 'POST' })
  if (r.code !== 200 || !r.data?.info) throw new Error(`Máy từ chối: ${r.message || r.msg || r.code}`)
  const iv = Buffer.alloc(16); Buffer.from(String(r.data.token || '')).copy(iv, 0, 0, 16)
  const dec = crypto.createDecipheriv('aes-128-cbc', Buffer.from(token.slice(16, 32)), iv)
  const cred = JSON.parse(Buffer.concat([dec.update(Buffer.from(r.data.info, 'base64')), dec.final()]).toString())
  const port = +(String(cred.broker || '').match(/:(\d+)\s*$/)?.[1] || 9883)
  return { info, cred, port, modelId: cred.modelId || cred.modeId || info.modelId, deviceId: cred.deviceId }
}

/** Gộp các object lồng nhau thành 1 lớp (lá sau đè lá trước) để dò tên trường */
function flat(o, out = {}) { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, out); else out[k] = v } return out }

const PHASE = { printing: 'printing', resuming: 'printing', resumed: 'printing', updated: 'printing', preheating: 'preparing', auto_leveling: 'preparing', checking: 'preparing', vibrating: 'preparing', flow_calibrating: 'preparing', busy: 'preparing',
  pausing: 'paused', paused: 'paused', finished: 'finished', finish: 'finished', completed: 'finished', done: 'finished',
  idle: 'idle', stopping: 'idle', stopped: 'idle', stoped: 'idle', cancelled: 'idle', canceled: 'idle', free: 'idle', failed: 'error', error: 'error' }
const PAUSE = { 0: 'printing', 1: 'paused', 2: 'paused', 3: 'printing', 4: 'idle' }
const rgbHex = (c) => (Array.isArray(c) && c.length >= 3 ? `#${c.slice(0, 3).map((x) => Math.max(0, Math.min(255, +x || 0)).toString(16).padStart(2, '0')).join('')}` : typeof c === 'string' && /^#?[0-9a-f]{6}/i.test(c) ? `#${c.replace('#', '').slice(0, 6).toLowerCase()}` : null)

export class AnycubicDriver {
  kind = 'anycubic'
  constructor(p, ip) { this.p = p; this.ip = ip; this.parts = {}; this.phase = null; this.box = null; this.online = false; this.err = ''; this.client = null; this.timer = null; this.fails = 0; this.model = '' }

  async start() {
    let h
    try { h = await anycubicHandshake(this.ip) } catch (e) { this.err = viErr(e); log(`[${this.p.name}] Anycubic:`, this.err); return }
    this.h = h; this.model = h.info.modelName || h.cred.modelName || ''
    const { cred, port, modelId, deviceId } = h, opt = {
      username: cred.username, password: cred.password, rejectUnauthorized: false, clientId: `ll3d-${crypto.randomBytes(4).toString('hex')}`,
      protocolVersion: 4, keepalive: 60, reconnectPeriod: 15000, connectTimeout: 10000,
    }
    if (cred.devicecrt && cred.devicepk) { opt.cert = cred.devicecrt; opt.key = cred.devicepk }
    this.client = mqtt.connect(`mqtts://${this.ip}:${port}`, opt)
    this.client.on('connect', () => {
      this.online = true; this.err = ''; this.fails = 0; log(`[${this.p.name}] Đã kết nối ${this.model || 'Anycubic'} (LAN)`)
      const subs = [`${BASE}/printer/+/${modelId}/${deviceId}/#`, `${BASE}/printer/public/${modelId}/${deviceId}/#`, `${BASE}/printer/+/+/${deviceId}/#`]
      this.client.subscribe(subs, (e) => e && log(`[${this.p.name}] Không đăng ký được kênh:`, viErr(e)))
      this.query()
    })
    this.client.on('message', (topic, buf) => {
      let m; try { m = JSON.parse(buf.toString()) } catch { return }
      const type = m.type || topic.split('/').pop(), d = m.data && typeof m.data === 'object' ? m.data : {}
      if (type === 'multiColorBox') { if (Array.isArray(d.multi_color_box)) this.box = d.multi_color_box }
      else this.parts[type] = { ...(this.parts[type] || {}), ...flat(d) }
      // Trả lời các lệnh hỏi (vd getSliceParam → state "done") KHÔNG phải trạng thái in – trước đây bị hiểu nhầm là "in xong" mỗi 20 giây
      if (type === 'print' && m.state && !/^(get|query|set)/i.test(m.action || '')) this.phase = m.state
      if (type === 'info' || type === 'status') {
        const f = flat(d)
        if (f.state === 'free') this.phase = 'free'
        else if (d.project && d.project.pause != null && PAUSE[d.project.pause]) this.phase = d.project.state && PHASE[d.project.state] ? d.project.state : PAUSE[d.project.pause]
        else if (f.state && PHASE[f.state]) this.phase = f.state
      }
      dumpRaw(this.p.name, { phase: this.phase, parts: this.parts, box: this.box })
    })
    this.client.on('error', (e) => { this.err = viErr(e); log(`[${this.p.name}] Lỗi:`, this.err) })
    this.client.on('close', () => {
      if (this.online) log(`[${this.p.name}] Mất kết nối, sẽ thử lại…`); this.online = false; if (!this.err) this.err = 'Mất kết nối với máy'
      if (++this.fails >= 3) this.restart() // thông tin đăng nhập có thể đổi khi máy khởi động lại → hỏi lại từ đầu
    })
    this.timer = setInterval(() => this.query(), 20000)
  }

  restart() { this.stop(); this.fails = 0; setTimeout(() => this.start().catch(() => {}), 20000) }

  query() {
    if (!this.client?.connected || !this.h) return
    for (const [type, action] of QUERIES) this.client.publish(`${BASE}/web/printer/${this.h.modelId}/${this.h.deviceId}/${type}`,
      JSON.stringify({ type, action, timestamp: Date.now(), msgid: crypto.randomUUID().replace(/-/g, ''), data: null }))
  }

  pub(type, action) {
    if (!this.client?.connected || !this.h) return
    this.client.publish(`${BASE}/web/printer/${this.h.modelId}/${this.h.deviceId}/${type}`, JSON.stringify({ type, action, timestamp: Date.now(), msgid: crypto.randomUUID().replace(/-/g, ''), data: null }))
  }

  /** Bật camera: máy cấp đường dẫn video FLV mới (có mã) trong tin "info" → trả về đường dẫn đó */
  async videoStart() {
    if (!this.client?.connected) throw new Error('Máy chưa kết nối')
    if (this.parts.info) delete this.parts.info.rtspUrl
    this.pub('video', 'startCapture'); await sleep(1500)
    for (let i = 0; i < 8; i++) {
      if (i % 3 === 0) this.pub('info', 'query')
      await sleep(700)
      const u = this.parts.info?.rtspUrl
      if (u) { const x = new URL(u); x.hostname = this.ip; return x.href }
    }
    throw new Error('Máy không trả đường dẫn camera')
  }
  videoStop() { this.pub('video', 'stopCapture') }

  stop() { clearInterval(this.timer); try { this.client?.end(true) } catch {} this.client = null; this.online = false }

  snapshot() {
    const all = Object.assign({}, ...Object.values(this.parts)), has = Object.keys(all).length > 0
    const t = this.parts.tempature || {}, src = { ...all, ...t }
    const st = this.phase ? PHASE[this.phase] || 'preparing' : has ? 'idle' : null
    const busy = st === 'printing' || st === 'paused' || st === 'preparing'
    const code = num(pick(all, ['printerEventCode', 'event_code', 'eventCode'])) || null
    return {
      kind: this.kind, model: this.model, online: this.online && has, err: this.err || (this.online && !has ? 'Đã kết nối, đang chờ máy gửi số liệu…' : ''),
      st,
      nz: round(num(pick(src, ['curr_nozzle_temp', 'nozzleTemp', 'nozzleTemperature', 'hotendTemp']))), nzT: round(num(pick(src, ['target_nozzle_temp', 'targetNozzleTemp', 'targetHotendTemp']))),
      bed: round(num(pick(src, ['curr_hotbed_temp', 'curr_bed_temp', 'bedTemp', 'bedTemperature', 'hotbedTemp']))), bedT: round(num(pick(src, ['target_hotbed_temp', 'target_bed_temp', 'targetBedTemp', 'targetHotbedTemp']))),
      pct: busy ? clampPct(num(pick(all, ['progress', 'printProgress', 'taskProgress', 'taskPercent', 'percent']))) : null,
      left: busy ? num(pick(all, ['remain_time', 'remainingTime', 'remainTime', 'timeRemaining', 'leftTime'])) : null,
      layer: busy ? num(pick(all, ['curr_layer', 'currentLayer', 'currLayer'])) : null, layers: busy ? num(pick(all, ['total_layers', 'totalLayer', 'totalLayers', 'layerCount'])) : null,
      file: busy ? String(pick(all, ['filename', 'fileName', 'file_name', 'taskName', 'task_name', 'printName']) || '') : '',
      fan: clampPct(num(pick(this.parts.fan || all, ['fan_speed_pct', 'fanSpeed', 'modelFanSpeed', 'fanPercent']))), spd: null,
      code: code && code !== 200 ? `Mã sự kiện ${code}` : '', warn: 0,
      slots: (this.box || []).flatMap((b) => (b.slots || []).map((s) => ({ type: s.type || s.material || '', hex: rgbHex(s.color), pct: num(s.consumables_percent) }))).filter((s) => s.type || s.hex),
    }
  }
}
