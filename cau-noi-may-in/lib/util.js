// Hàm dùng chung cho cầu nối
import fs from 'node:fs'
import path from 'node:path'
import net from 'node:net'
import { fileURLToPath } from 'node:url'

export const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const LOG = path.join(DIR, 'nhat-ky.txt')

/** Ghi nhật ký ra màn hình + file nhat-ky.txt (tự cắt khi quá 2 MB) */
export function log(...a) {
  const line = `[${new Date().toLocaleString('vi-VN')}] ${a.map((x) => (typeof x === 'string' ? x : x instanceof Error ? x.message : JSON.stringify(x))).join(' ')}`
  console.log(line)
  try { if (fs.existsSync(LOG) && fs.statSync(LOG).size > 2e6) fs.renameSync(LOG, LOG.replace('.txt', '-cu.txt')); fs.appendFileSync(LOG, line + '\n') } catch {}
}

/** Số hoặc null (máy hay gửi số dạng chuỗi "25.000000") */
export const num = (v) => { if (v == null || v === '') return null; const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null }
/** Giá trị đầu tiên có trong o theo danh sách tên trường */
export const pick = (o, keys) => { if (!o) return undefined; for (const k of keys) if (o[k] != null && o[k] !== '') return o[k] }
export const round = (v) => (v == null ? null : Math.round(v))
export const clampPct = (v) => (v == null ? null : Math.max(0, Math.min(100, Math.round(v))))
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Trộn sâu b vào a (máy Bambu / Creality chỉ gửi phần thay đổi) */
export function deepMerge(a, b) {
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v)) { if (!a[k] || typeof a[k] !== 'object' || Array.isArray(a[k])) a[k] = {}; deepMerge(a[k], v) } else a[k] = v
  }
  return a
}

/** Kiểm tra cổng TCP có mở không */
export const portOpen = (host, port, ms = 2500) => new Promise((res) => {
  const s = net.connect({ host, port }); const done = (v) => { s.destroy(); res(v) }
  s.setTimeout(ms, () => done(false)); s.once('connect', () => done(true)); s.once('error', () => done(false))
})

/** fetch JSON có giới hạn thời gian */
export async function getJson(url, opt = {}, ms = 4000) {
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(ms), redirect: 'manual' })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

/** Lưu số liệu gốc gần nhất của máy vào thư mục debug/ – để chỉnh bộ đọc nếu máy gửi tên trường khác */
const lastDump = {}
export function dumpRaw(name, raw, force = false) {
  const now = Date.now(); if (!force && now - (lastDump[name] || 0) < 60000) return; lastDump[name] = now
  try { const d = path.join(DIR, 'debug'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, `${String(name).replace(/[^\w.-]+/g, '_')}.json`), JSON.stringify(raw, null, 2)) } catch {}
}

/** Lỗi kết nối → câu tiếng Việt dễ hiểu */
export function viErr(e) {
  const m = String(e?.message || e || '')
  if (/not authorized|bad user ?name|bad username/i.test(m)) return 'Máy từ chối: sai mã truy cập (Access Code) hoặc chưa bật chế độ LAN'
  if (/ECONNREFUSED/.test(m)) return 'Máy từ chối kết nối (chưa bật chế độ LAN?)'
  if (/EHOSTUNREACH|ENETUNREACH|ETIMEDOUT|timeout|aborted/i.test(m)) return 'Không liên lạc được với máy (máy tắt, sai IP hoặc khác mạng wifi)'
  return m.slice(0, 160) || 'Lỗi không rõ'
}
