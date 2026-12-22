// THEO DÕI LẦN IN để tự trừ nhựa trong kho.
// Mỗi máy: thấy bắt đầu in (có tên file) → mở "lần in"; thấy hết in (xong / hủy / lỗi) → tính gram đã dùng theo loại + màu → gọi onDone(job).
// Lần in đang dở được lưu vào file lan-in-dang-chay.json để cầu nối tắt/bật lại (hoặc mất điện) vẫn không bỏ sót.
// Nguồn số gram:
//  - Bambu Lab: file .3mf trên thẻ nhớ máy (đọc qua FTPS cổng 990) ghi sẵn gram từng màu → × % đã in nếu bị hủy. Tin cậy.
//  - Klipper (SparkX i7): máy báo số mm nhựa đã đùn thật → gram theo loại nhựa. Loại nhựa đọc ở cuối file gcode, màu lấy theo cuộn khai trên máy
//    (giá treo cuộn Creality), máy không báo thì theo màu trong file. File in nhiều màu: chia theo số gram từng nhựa ghi trong file. Tin cậy.
//  - Anycubic (Kobra X): máy báo số mm nhựa đã đùn (supplies_usage) + ô đang nạp trong hộp ACE (loaded_slot) → cộng mm cho từng ô → gram theo loại. Tin cậy.
//    Máy không báo mm thì mới ước tính theo % còn lại của cuộn (luôn hỏi lại trên web).
import fs from 'node:fs'
import path from 'node:path'
import { DIR, log, num } from './util.js'

const FILE = path.join(DIR, 'lan-in-dang-chay.json')
const BUSY = ['printing', 'preparing', 'paused']
/** Khối lượng riêng (g/cm³) – nhựa 1,75 mm: 1 m = 2,405 cm³ */
export const DENSITY = { PLA: 1.24, PETG: 1.27, ABS: 1.04, ASA: 1.07, TPU: 1.21, PA: 1.14, PC: 1.2, PVA: 1.23, HIPS: 1.04 }
export const matOf = (s) => { const m = String(s || '').toUpperCase().match(/(?<![A-Z])(PETG|PLA|ABS|ASA|TPU|PA|PC|PVA|HIPS)(?![A-Z])/); return m ? m[1] : '' }
const gPerM = (mat) => 2.405 * (DENSITY[matOf(mat)] || 1.24)
const id = () => `pj-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export class JobTracker {
  constructor(onDone) { this.onDone = onDone; this.cur = {}; try { this.cur = JSON.parse(fs.readFileSync(FILE, 'utf8')) } catch {} this.savedAt = 0 }
  save(force) { const t = Date.now(); if (!force && t - this.savedAt < 30000) return; this.savedAt = t; try { fs.writeFileSync(FILE, JSON.stringify(this.cur, null, 1)) } catch {} }

  /** Gọi mỗi vài giây cho từng máy đang kết nối. p = máy trên web, d = bộ đọc, s = số liệu chuẩn hoá */
  update(p, d, s) {
    if (!s?.online) return
    const j = this.cur[p.id], busy = BUSY.includes(s.st), file = s.file || ''
    if (busy && j && file && j.file && file !== j.file) this.finish(p, d, j, 'cancelled') // đổi file giữa chừng → lần trước coi như dừng
    if (busy && !this.cur[p.id]) return this.start(p, d, s)
    const c = this.cur[p.id]; if (!c) return
    if (busy) { // cập nhật tiến độ + số liệu cuối cùng biết được
      delete c.idleAt
      if (s.pct != null) c.pct = s.pct; c.lastAt = Date.now(); if (!c.file && file) c.file = file
      if (d.kind === 'moonraker') {
        const mm = num(d.s?.print_stats?.filament_used); if (mm != null) c.mm = Math.max(c.mm || 0, mm)
        const sl = d.slots?.() || []; if (sl.length === 1 && sl[0].hex) c.rackHex = sl[0].hex
        if (!c.finfo && !c.fetching && d.fileInfo && Date.now() - (c.fetchedAt || 0) > 120000) this.fetchFile(d, c)
      }
      if (d.kind === 'anycubic') { c.slotsEnd = slotsOf(d); aceMm(d, c) }
      if (d.kind === 'bambu' && !c.uses && !c.fetching && Date.now() - (c.fetchedAt || 0) > 120000) this.fetchBambu(d, c)
      this.save()
    } else { // máy phải báo "không in" liên tục 45 giây mới coi là hết in (1 tin lạ thoáng qua không được tính là in xong → không trừ kho lặp)
      c.idleAt = c.idleAt || Date.now()
      if (Date.now() - c.idleAt >= 45000) this.finish(p, d, c, s.st === 'finished' || (c.pct ?? 0) >= 99 ? 'finished' : s.st === 'error' ? 'failed' : 'cancelled')
    }
  }

  start(p, d, s) {
    const c = this.cur[p.id] = { id: id(), printer: p.id, printerName: p.name, kind: d.kind, file: s.file || '', startAt: Date.now(), lastAt: Date.now(), pct: s.pct ?? 0 }
    if (d.kind === 'anycubic') { c.slotsStart = slotsOf(d); aceMm(d, c) }
    if (d.kind === 'bambu') this.fetchBambu(d, c)
    if (d.kind === 'moonraker' && d.fileInfo) this.fetchFile(d, c)
    log(`[${p.name}] Bắt đầu in: ${c.file || '(chưa rõ tên file)'}`); this.save(true)
  }

  async fetchBambu(d, c) {
    c.fetching = true
    try { const u = await d.fileUsage(); if (u?.length) { c.uses = u; log(`[${c.printerName}] Đọc file in: ${u.map((x) => `${x.type} ${x.hex} ${x.grams}g`).join(', ')}`) } } catch (e) { log(`[${c.printerName}] Không đọc được file in để lấy số gram:`, e.message) }
    c.fetching = false; c.fetchedAt = Date.now(); this.save(true)
  }

  async fetchFile(d, c) {
    c.fetching = true
    try { const f = await d.fileInfo(c.file); if (f) { c.finfo = f; log(`[${c.printerName}] Đọc file in: ${f.types.map((t, i) => `${t} ${f.colors[i] || ''} ${f.grams[i] ?? '?'}g`).join(', ')}`) } } catch (e) { log(`[${c.printerName}] Không đọc được file in để lấy loại nhựa:`, e.message) }
    c.fetching = false; c.fetchedAt = Date.now(); this.save(true)
  }

  finish(p, d, c, result) {
    delete this.cur[p.id]; this.save(true)
    const k = result === 'finished' ? 1 : Math.max(0, Math.min(1, (c.pct || 0) / 100)), job = { ...c, endAt: Date.now(), result }
    delete job.fetching; delete job.fetchedAt; delete job.idleAt
    if (c.kind === 'bambu') { job.uses = (c.uses || []).map((u) => ({ ...u, grams: Math.round(u.grams * k * 10) / 10 })); job.sure = !!c.uses?.length; job.how = c.uses ? `Theo file in${k < 1 ? ` × ${Math.round(k * 100)}% đã in` : ''}` : 'Không đọc được file in' }
    else if (c.kind === 'moonraker') {
      const f = c.finfo, many = f && f.grams.filter((g) => g > 0).length > 1, fileMm = f ? f.mm.reduce((t, x) => t + (x || 0), 0) : 0
      if (many) { // in nhiều màu: số gram từng nhựa theo file × phần đã in (theo số mm máy đã đùn)
        const k = result === 'finished' ? 1 : c.mm && fileMm ? Math.min(1, c.mm / fileMm) : Math.min(1, (c.pct || 0) / 100)
        job.uses = f.grams.map((g, i) => ({ type: matOf(f.types[i]) || 'PLA', hex: f.colors[i] || null, grams: Math.round(g * k * 10) / 10 })).filter((u) => u.grams > 0)
        job.sure = true; job.how = `Theo file in (${job.uses.length} màu)${k < 1 ? ` × ${Math.round(k * 100)}% đã in` : ''}`
      } else {
        const mat = matOf(f?.types[0]) || matOf(c.file) || matOf(p.loadedMat) || 'PLA', hex = c.rackHex || f?.colors[0] || null
        job.uses = c.mm ? [{ type: mat, hex, grams: Math.round((c.mm / 1000) * gPerM(mat) * 10) / 10, mm: Math.round(c.mm) }] : []
        job.sure = !!c.mm; job.how = c.mm ? `Máy báo đã đùn ${(c.mm / 1000).toFixed(2)} m nhựa · loại ${mat}${f ? ' theo file in' : ''}${hex ? ` · màu ${c.rackHex ? 'khai trên máy' : 'theo file in'}` : ''}` : 'Máy không báo số nhựa đã dùng'
      }
    }
    else if (c.kind === 'anycubic' && c.slotMm) {
      const info = c.slotsEnd || c.slotsStart || [], sum = Object.values(c.slotMm).reduce((t, x) => t + x, 0)
      if (c.maxU && sum > 0) for (const k in c.slotMm) c.slotMm[k] = (c.slotMm[k] * c.maxU) / sum // tổng = số máy báo, từng ô chỉ để chia tỉ lệ màu
      job.uses = Object.entries(c.slotMm).map(([i, mm]) => { const sl = info.find((x) => String(x.i) === i), type = matOf(sl?.type) || matOf(c.file) || 'PLA'; return { type, hex: sl?.hex || null, grams: Math.round((mm / 1000) * gPerM(type) * 10) / 10, mm: Math.round(mm), ...(sl && { slot: sl.i + 1 }) } })
      job.sure = true; job.how = `Máy báo đã đùn ${(Object.values(c.slotMm).reduce((t, x) => t + x, 0) / 1000).toFixed(2)} m nhựa (theo ô đang nạp trong hộp ACE)`
    }
    else if (c.kind === 'anycubic') { job.uses = aceDelta(c.slotsStart, c.slotsEnd || c.slotsStart); job.sure = false; job.how = 'Ước tính theo % còn lại của cuộn trong hộp ACE (cần bạn xác nhận)' }
    else { job.uses = []; job.sure = false; job.how = 'Loại máy này chưa đo được số nhựa' }
    job.uses = job.uses.filter((u) => u.grams > 0.4)
    delete job.slotsStart; delete job.slotsEnd; delete job.mm; delete job.slotMm; delete job.lastU; delete job.maxU; delete job.finfo; delete job.rackHex; delete job.kind
    log(`[${p.name}] Kết thúc in (${result}): ${job.uses.map((u) => `${u.type} ${u.grams}g`).join(', ') || 'không rõ số gram'}`)
    if (Date.now() - c.startAt < 60000 && !job.uses.length) return // bấm in rồi hủy ngay – bỏ qua
    this.onDone(job, p)
  }
}

/** Kobra X: cộng số mm máy báo đã đùn cho ô đang nạp. Mở cầu nối giữa lúc đang in → phần đã đùn trước đó tính cho ô đang nạp lúc đó */
function aceMm(d, c) {
  const u = num(d.parts?.print?.supplies_usage ?? d.parts?.info?.supplies_usage); if (u == null) return
  const b = (d.box || []).find((x) => num(x.loaded_slot) >= 0), slot = b ? String(b.loaded_slot) : '?'
  c.slotMm = c.slotMm || {}
  // Chỉ cộng phần TĂNG hợp lý: máy thỉnh thoảng báo số nhỏ hơn / về 0 rồi lại lên → không được cộng lại từ đầu (sẽ đếm trùng)
  if (c.lastU == null) { if (u > 0) c.slotMm[slot] = (c.slotMm[slot] || 0) + u; c.lastU = u; c.maxU = u; return }
  const delta = u - c.lastU
  if (delta > 0 && delta < 3000) c.slotMm[slot] = (c.slotMm[slot] || 0) + delta // 1 lần đọc (vài giây) không thể đùn quá 3 m
  if (u >= c.lastU || u < c.lastU * 0.5) c.lastU = Math.max(u, c.lastU) // bỏ qua số tụt bất thường
  c.maxU = Math.max(c.maxU || 0, u)
}
/** Cuộn trong hộp ACE: loại, màu, % còn, khối lượng cuộn */
function slotsOf(d) { return (d.box || []).flatMap((b) => (b.slots || []).map((s, i) => ({ i, type: s.type || '', hex: Array.isArray(s.color) ? `#${s.color.slice(0, 3).map((x) => (+x || 0).toString(16).padStart(2, '0')).join('')}` : null, pct: num(s.consumables_percent), w: num(s.weight) || 1000 }))) }
function aceDelta(a = [], b = []) {
  return b.map((e) => { const s = a.find((x) => x.i === e.i && x.type === e.type); return s && s.pct != null && e.pct != null && s.pct > e.pct ? { type: e.type, hex: e.hex, grams: Math.round(((s.pct - e.pct) / 100) * e.w), slot: e.i + 1 } : null }).filter(Boolean)
}
