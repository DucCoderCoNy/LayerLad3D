// Sao lưu tự động: mỗi ngày 1 lần (từ 2 giờ sáng, máy tắt qua đêm thì làm bù khi bật lên) tải TOÀN BỘ dữ liệu web
// (bảng records, trừ số liệu máy in ptel) về thư mục sao-luu/, giữ 30 bản gần nhất.
// File cùng định dạng với nút "Xuất file sao lưu" trên web → lấy lại bằng Tài chính → Giá vốn & sao lưu → "Nhập file sao lưu".
import fs from 'node:fs'
import path from 'node:path'
import { DIR, log } from './util.js'

export const BK_DIR = path.join(DIR, 'sao-luu')
const KEEP = 30, FROM_HOUR = 2, OBJ = ['settings', 'wset'], PAGE = 1000
const RE = /^sao-luu-layerlab-(\d{4}-\d{2}-\d{2})\.json$/
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const files = () => { try { return fs.readdirSync(BK_DIR).filter((f) => RE.test(f)).sort() } catch { return [] } }

export class Backup {
  constructor(supa) {
    this.supa = supa; this.busy = false
    const last = files().at(-1)
    this.state = last ? { at: fs.statSync(path.join(BK_DIR, last)).mtimeMs, file: last, size: fs.statSync(path.join(BK_DIR, last)).size, files: files().length } : { files: 0 }
  }
  /** Đến lúc làm chưa: hôm nay chưa có file và đã qua 2 giờ sáng */
  due() { return !this.busy && new Date().getHours() >= FROM_HOUR && !fs.existsSync(path.join(BK_DIR, `sao-luu-layerlab-${today()}.json`)) }
  async run() {
    if (this.busy) return; this.busy = true
    try {
      const out = {}; let n = 0
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await this.supa.from('records').select('collection,id,data').neq('collection', 'ptel').order('collection').order('created_at').order('id').range(from, from + PAGE - 1)
        if (error) throw new Error(error.message)
        for (const r of data) { if (OBJ.includes(r.collection)) out[r.collection] = r.data; else (out[r.collection] ||= []).push(r.data) }
        n += data.length; if (data.length < PAGE) break
      }
      if (!n) throw new Error('Không đọc được bản ghi nào (tài khoản trong config.json có phải admin không?)')
      out._saoLuu = { at: new Date().toISOString(), records: n, from: 'cau-noi-may-in' }
      fs.mkdirSync(BK_DIR, { recursive: true })
      const file = `sao-luu-layerlab-${today()}.json`, full = path.join(BK_DIR, file), tmp = full + '.tmp'
      fs.writeFileSync(tmp, JSON.stringify(out)); fs.renameSync(tmp, full) // ghi xong mới đổi tên → không bao giờ có file dở dang
      const all = files(); for (const f of all.slice(0, Math.max(0, all.length - KEEP))) fs.rmSync(path.join(BK_DIR, f), { force: true })
      this.state = { at: Date.now(), file, size: fs.statSync(full).size, n, files: Math.min(all.length, KEEP) }
      log(`Đã sao lưu ${n} bản ghi → sao-luu\\${file} (${(this.state.size / 1048576).toFixed(1)} MB)`)
    } catch (e) {
      this.state = { ...this.state, err: e.message || String(e), errAt: Date.now() }
      log('Sao lưu lỗi (thử lại sau):', e.message || e)
    } finally { this.busy = false }
  }
}
