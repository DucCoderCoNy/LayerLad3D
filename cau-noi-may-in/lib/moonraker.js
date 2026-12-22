// Máy chạy Klipper (có Moonraker – Mainsail/Fluidd): hỏi số liệu qua HTTP, mỗi 5 giây.
import { clampPct, dumpRaw, getJson, log, num, portOpen, round, viErr } from './util.js'

const ST = { printing: 'printing', paused: 'paused', complete: 'finished', error: 'error', standby: 'idle', cancelled: 'idle' }
const Q = 'extruder&heater_bed&print_stats&display_status&virtual_sdcard&fan&gcode_move'

export class MoonrakerDriver {
  kind = 'moonraker'
  constructor(p, ip, base) { this.p = p; this.ip = ip; this.base = base; this.s = null; this.online = false; this.err = ''; this.client = null; this.miss = 0 }

  async start() {
    this.client = setInterval(() => this.poll(), 5000); this.poll()
    // Tìm camera: webcam khai trong Moonraker (có ảnh chụp) – hoặc camera WebRTC kiểu Creality (cổng 8000, chưa hỗ trợ)
    try {
      const w = (await getJson(`${this.base}/server/webcams/list`))?.result?.webcams?.find((c) => c.enabled !== false && c.snapshot_url)
      if (w) this.snapshotUrl = new URL(w.snapshot_url, `http://${this.ip}`).href
    } catch {}
    if (!this.snapshotUrl) this.webrtc = await portOpen(this.ip, 8000, 2000)
  }

  async poll() {
    try {
      const r = await getJson(`${this.base}/printer/objects/query?${Q}`)
      this.s = r.result?.status || {}; if (!this.online) log(`[${this.p.name}] Đã kết nối Klipper/Moonraker`)
      this.online = true; this.err = ''; this.miss = 0; dumpRaw(this.p.name, this.s)
    } catch (e) { if (++this.miss >= 3) { if (this.online) log(`[${this.p.name}] Mất kết nối`); this.online = false; this.err = viErr(e) } }
  }

  stop() { clearInterval(this.client); this.client = null; this.online = false }

  snapshot() {
    const s = this.s || {}, ps = s.print_stats || {}, st = this.s ? ST[ps.state] || 'idle' : null, busy = st === 'printing' || st === 'paused'
    const prog = num(s.display_status?.progress) ?? num(s.virtual_sdcard?.progress), dur = num(ps.print_duration)
    const left = busy && prog > 0.01 && dur ? Math.round((dur / prog - dur) / 60) : null
    return {
      kind: this.kind, online: this.online, err: this.err, st,
      nz: round(num(s.extruder?.temperature)), nzT: round(num(s.extruder?.target)), bed: round(num(s.heater_bed?.temperature)), bedT: round(num(s.heater_bed?.target)), ch: null,
      pct: busy && prog != null ? clampPct(prog * 100) : null, left, layer: busy ? num(ps.info?.current_layer) : null, layers: busy ? num(ps.info?.total_layer) : null,
      file: busy ? String(ps.filename || '').split('/').pop() : '', fan: s.fan ? clampPct(num(s.fan.speed) * 100) : null,
      spd: s.gcode_move?.speed_factor ? `${Math.round(s.gcode_move.speed_factor * 100)}%` : null, code: st === 'error' ? String(ps.message || 'Lỗi').slice(0, 80) : '', warn: 0, slots: [],
    }
  }
}
