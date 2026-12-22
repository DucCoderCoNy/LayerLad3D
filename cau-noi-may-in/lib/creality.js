// Creality (SparkX i7, K1, K2, Hi…): máy tự gửi số liệu qua WebSocket cổng 9999 khi Creality Print kết nối LAN.
// Tên trường do cộng đồng ghi nhận trên K1/K2 – SparkX i7 có thể khác đôi chút: số liệu gốc được lưu ở debug/ để chỉnh.
import WebSocket from 'ws'
import { clampPct, deepMerge, dumpRaw, log, num, pick, portOpen, round, viErr } from './util.js'

const ST = { 0: 'idle', 1: 'printing', 2: 'finished', 3: 'error', 4: 'idle', 5: 'paused' }

export class CrealityDriver {
  kind = 'creality'
  constructor(p, ip) { this.p = p; this.ip = ip; this.raw = {}; this.online = false; this.err = ''; this.client = null; this.timer = null; this.stopped = false }

  async start() { this.connect(); this.webrtc = await portOpen(this.ip, 8000, 2000) } // camera WebRTC (SparkX i7, K2)

  connect() {
    if (this.stopped) return
    const ws = new WebSocket(`ws://${this.ip}:9999`, { handshakeTimeout: 8000 }); this.client = ws
    ws.on('open', () => {
      this.online = true; this.err = ''; log(`[${this.p.name}] Đã kết nối Creality (cổng 9999)`)
      ws.send(JSON.stringify({ method: 'get', params: { ReqPrinterPara: 1 } }))
      this.timer = setInterval(() => { try { ws.send(JSON.stringify({ ModeCode: 'heart_beat', msg: new Date().toISOString() })) } catch {} }, 10000)
    })
    ws.on('message', (buf) => {
      const s = buf.toString(); if (s[0] !== '{') return
      let m; try { m = JSON.parse(s) } catch { return }
      if (m.ModeCode === 'heart_beat') return
      deepMerge(this.raw, m); dumpRaw(this.p.name, this.raw)
    })
    ws.on('error', (e) => { this.err = viErr(e) })
    ws.on('close', () => {
      clearInterval(this.timer); if (this.online) log(`[${this.p.name}] Mất kết nối, sẽ thử lại…`); this.online = false; if (!this.err) this.err = 'Mất kết nối với máy'
      if (!this.stopped) setTimeout(() => this.connect(), 15000)
    })
  }

  stop() { this.stopped = true; clearInterval(this.timer); try { this.client?.terminate() } catch {} this.client = null; this.online = false }

  snapshot() {
    const r = this.raw, has = Object.keys(r).length > 0
    let st = ST[num(r.state)] ?? (has ? 'idle' : null)
    const busy = st === 'printing' || st === 'paused'
    const ec = num(r.err?.errcode)
    if (ec && st !== 'printing') st = 'error'
    const left = num(pick(r, ['printLeftTime', 'leftTime']))
    return {
      kind: this.kind, model: r.model || '', online: this.online && has, err: this.err || (this.online && !has ? 'Đã kết nối, đang chờ máy gửi số liệu…' : ''),
      st, nz: round(num(r.nozzleTemp)), nzT: round(num(r.targetNozzleTemp)), bed: round(num(pick(r, ['bedTemp0', 'bedTemp']))), bedT: round(num(pick(r, ['targetBedTemp0', 'targetBedTemp']))),
      ch: num(r.boxTemp) > 0 ? round(num(r.boxTemp)) : null,
      pct: busy ? clampPct(num(r.printProgress)) : null, left: busy && left != null ? Math.round(left / 60) : null,
      layer: busy ? num(r.layer) : null, layers: busy ? num(pick(r, ['TotalLayer', 'totalLayer'])) : null,
      file: busy ? String(r.printFileName || '').split('/').pop() : '', fan: clampPct(num(r.modelFanPct)), spd: num(r.curFeedratePct) ? `${r.curFeedratePct}%` : null,
      code: ec ? `Mã lỗi ${ec}` : '', warn: 0, slots: [],
    }
  }
}
