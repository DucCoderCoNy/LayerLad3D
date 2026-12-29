// Video đóng hàng: điện thoại quay xong gửi lên Cloudflare R2 (web /api/pack) → cầu nối tải về máy tính, chia thư mục theo tháng,
// tải đủ dung lượng mới xoá bản trên Cloudflare, rồi đánh dấu "đã về máy tính" trong danh sách packvid trên web.
// Thư mục mặc định: <Videos của máy>/Video đóng hàng – đổi bằng "videoDir" trong config.json. Địa chỉ web: "site" (mặc định layerlab3d.io.vn).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { log } from './util.js'

export class PackVideo {
  constructor(supa, cfg) {
    this.supa = supa; this.busy = false
    this.site = String(cfg.site || 'https://layerlab3d.io.vn').replace(/\/$/, '')
    this.dir = cfg.videoDir || path.join(os.homedir(), 'Videos', 'Video đóng hàng')
    this.state = { dir: this.dir, n: 0 } // gửi kèm tín hiệu sống _bridge.pv để web biết
  }
  async api(q = '', method = 'GET') {
    const tok = (await this.supa.auth.getSession()).data.session?.access_token
    if (!tok) throw new Error('chưa đăng nhập web')
    const r = await fetch(`${this.site}/api/pack${q}`, { method, headers: { authorization: `Bearer ${tok}` }, signal: AbortSignal.timeout(method === 'GET' && q ? 30 * 60000 : 30000) })
    if (!r.ok) throw new Error(`web trả lỗi ${r.status}: ${(await r.text()).slice(0, 200)}`)
    return r
  }
  /** Chỗ lưu: <thư mục>/<YYYY-MM>/<tên>; trùng tên thì thêm -2, -3… */
  target(name) {
    const m = /_(\d{4}-\d{2})-\d{2}_/.exec(name), dir = path.join(this.dir, m ? m[1] : 'khac')
    fs.mkdirSync(dir, { recursive: true })
    let f = path.join(dir, name), i = 2
    while (fs.existsSync(f)) f = path.join(dir, name.replace(/(\.\w+)$/, `-${i++}$1`))
    return f
  }
  async run() {
    if (this.busy) return; this.busy = true
    try {
      const { items } = await (await this.api()).json()
      for (const it of items) {
        const f = this.target(it.name || it.key), part = f + '.dang-tai'
        const r = await this.api(`?key=${encodeURIComponent(it.key)}`)
        await pipeline(Readable.fromWeb(r.body), fs.createWriteStream(part))
        if (fs.statSync(part).size !== it.size) { fs.rmSync(part, { force: true }); throw new Error(`tải thiếu ${it.name}`) } // giữ bản trên Cloudflare, lần sau tải lại
        fs.renameSync(part, f)
        await this.api(`?key=${encodeURIComponent(it.key)}`, 'DELETE')
        await this.mark(it.id, { state: 'pc', pcAt: Date.now(), file: path.relative(this.dir, f) })
        this.state = { ...this.state, n: this.state.n + 1, at: Date.now(), last: it.name, err: '' }
        log(`🎥 Đã tải video ${path.relative(this.dir, f)} (${(it.size / 1048576).toFixed(1)} MB)`)
      }
    } catch (e) { const err = String(e.message || e).slice(0, 200); if (err !== this.state.err) log('🎥 Chưa tải được video đóng hàng (thử lại sau):', err); this.state = { ...this.state, err } } // cùng 1 lỗi thì chỉ ghi nhật ký 1 lần
    this.busy = false
  }
  /** Đánh dấu trong danh sách packvid trên web (giữ nguyên các thông tin khác) */
  async mark(id, patch) {
    if (!id) return
    const { data } = await this.supa.from('records').select('data').eq('collection', 'packvid').eq('id', id).maybeSingle()
    const { error } = await this.supa.from('records').upsert({ collection: 'packvid', id, data: { ...(data?.data || { id }), ...patch }, owner: null })
    if (error) log('🎥 Không đánh dấu được video trên web:', error.message)
  }
}
