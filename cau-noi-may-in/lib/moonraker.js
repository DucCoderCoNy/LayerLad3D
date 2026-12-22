// Máy chạy Klipper (có Moonraker – Mainsail/Fluidd): hỏi số liệu qua HTTP, mỗi 5 giây.
import { clampPct, dumpRaw, getJson, log, num, portOpen, round, viErr } from './util.js'

const ST = { printing: 'printing', paused: 'paused', complete: 'finished', error: 'error', standby: 'idle', cancelled: 'idle' }
const Q = 'extruder&heater_bed&print_stats&display_status&virtual_sdcard&fan&gcode_move'
const EXTRA = ['filament_rack', 'box'] // Creality (SparkX i7, K2…): giá treo cuộn + hộp đa màu CFS – loại/màu nhựa khai trên màn hình máy
/** Màu Creality "0FFFFFF" / "FFFFFF" → "#ffffff" ("-1" = chưa có) */
const crHex = (v) => { const m = String(v ?? '').match(/([0-9a-f]{6})$/i); return m && String(v) !== '-1' ? `#${m[1].toLowerCase()}` : null }

export class MoonrakerDriver {
  kind = 'moonraker'
  constructor(p, ip, base) { this.p = p; this.ip = ip; this.base = base; this.s = null; this.online = false; this.err = ''; this.client = null; this.miss = 0 }

  async start() {
    try { const have = (await getJson(`${this.base}/printer/objects/list`))?.result?.objects || []; this.q = [Q, ...EXTRA.filter((x) => have.includes(x))].join('&') } catch { this.q = Q }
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
      const r = await getJson(`${this.base}/printer/objects/query?${this.q || Q}`)
      this.s = r.result?.status || {}; if (!this.online) log(`[${this.p.name}] Đã kết nối Klipper/Moonraker`)
      this.online = true; this.err = ''; this.miss = 0; dumpRaw(this.p.name, this.s)
    } catch (e) { if (++this.miss >= 3) { if (this.online) log(`[${this.p.name}] Mất kết nối`); this.online = false; this.err = viErr(e) } }
  }

  /** Nhựa đang lắp: giá treo cuộn ngoài + các ô hộp CFS (bỏ ô trống). Loại nhựa máy ghi bằng mã riêng nên để trống, lấy loại theo file in */
  slots() {
    const s = this.s || {}, out = [], r = s.filament_rack
    if (r && crHex(r.color_value)) out.push({ type: '', hex: crHex(r.color_value), pct: null, ext: true })
    for (const t of ['T1', 'T2', 'T3', 'T4']) { const b = s.box?.[t]; if (b?.color_value) b.color_value.forEach((c, i) => crHex(c) && out.push({ type: '', hex: crHex(c), pct: null, slot: `${t}${'ABCD'[i]}` })) }
    return out
  }

  /** Đọc phần cuối file gcode (phần mềm cắt lớp ghi loại nhựa, màu, số gram từng nhựa) */
  async fileInfo(file) {
    if (!file) return null
    const path = String(this.s?.virtual_sdcard?.file_path || '').split('/gcodes/')[1] || file
    const res = await fetch(`${this.base}/server/files/gcodes/${path.split('/').map(encodeURIComponent).join('/')}`, { headers: { Range: 'bytes=-160000' }, signal: AbortSignal.timeout(15000) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const txt = await res.text(), get = (k) => txt.match(new RegExp(`^; ${k.replace(/[[\]]/g, '\\$&')} = (.+)$`, 'm'))?.[1]?.trim()
    const list = (v, sep = /;/) => (v ? v.split(sep).map((x) => x.trim().replace(/^"|"$/g, '')) : [])
    const info = { types: list(get('filament_type')), colors: list(get('filament_colour')), grams: list(get('filament used [g]'), /,/).map(Number), mm: list(get('filament used [mm]'), /,/).map(Number) }
    return info.types.length || info.grams.length ? info : null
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
      spd: s.gcode_move?.speed_factor ? `${Math.round(s.gcode_move.speed_factor * 100)}%` : null, code: st === 'error' ? String(ps.message || 'Lỗi').slice(0, 80) : '', warn: 0, slots: this.slots(),
    }
  }
}
