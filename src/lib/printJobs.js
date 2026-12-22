// LẦN IN TỪ MÁY THẬT (bộ sưu tập pjobs, do cầu nối ở xưởng ghi khi máy in xong / hủy / lỗi).
//  status: 'applied' = đã tự trừ kho · 'pending' = chờ bạn xác nhận cuộn + số gram · 'done' = bạn đã xác nhận trừ · 'skipped' = bạn bỏ qua · 'off' = đang tắt tự trừ
// Cầu nối trừ kho khi khớp chắc. Trên web chỉ xử lý các lần "chờ xác nhận".
import { getStore, write } from './store.js'
import { logMoves, stockMove } from './warehouse.js'

export const RESULT = { finished: 'In xong', cancelled: 'Đã hủy', failed: 'In lỗi' }
export const JOB_ST = { applied: 'Đã tự trừ kho', pending: 'Chờ xác nhận', done: 'Đã trừ (bạn xác nhận)', skipped: 'Đã bỏ qua', off: 'Không trừ (đang tắt tự trừ)' }
/** Tự trừ kho theo máy đang bật? (mặc định bật) */
export const autoFilOn = (wset = getStore('wset')) => wset?.autoFil !== false
export const spoolName = (s) => (s ? [s.brand, s.name].filter(Boolean).join(' ') || s.name : '')
const r1 = (x) => Math.round((Number(x) || 0) * 10) / 10

/** Xác nhận trừ kho cho 1 lần in. picks = [{ spool, grams }] (cùng thứ tự với job.uses) */
export function applyJob(job, picks) {
  const ws = getStore('ws').map((s) => ({ ...s })), moves = [], logs = [], reason = job.result === 'finished' ? 'Xuất cho đơn xưởng' : 'In lỗi'
  const note = `${job.printerName} · ${job.file || 'không rõ file'}${job.result !== 'finished' ? ` (${RESULT[job.result] || ''} ở ${job.pct ?? 0}%)` : ''}`
  for (const pk of picks) {
    const s = ws.find((x) => x.id === pk.spool), g = Math.min(r1(pk.grams), r1(s?.qty))
    if (!s || g <= 0) continue
    s.qty = Math.max(0, r1(s.qty - g)); moves.push(stockMove(s, -g, reason, s.qty, { ref: job.woId || job.id, note: `Theo máy (bạn xác nhận) · ${note}` })); logs.push({ spool: s.id, name: spoolName(s), g })
  }
  if (logs.length) { write('ws', ws); logMoves(moves) }
  write('pjobs', getStore('pjobs').map((j) => (j.id === job.id ? { ...j, status: 'done', log: logs, doneAt: Date.now(), uses: (j.uses || []).map((u, i) => ({ ...u, picked: picks[i]?.spool || '', grams: Number(picks[i]?.grams) || u.grams })) } : j)))
  const total = r1(logs.reduce((t, l) => t + l.g, 0))
  if (job.woId && job.result === 'finished' && total) write('wo', getStore('wo').map((o) => (o.id === job.woId && !o.deducted ? { ...o, deducted: true, gAuto: total, autoJob: job.id, history: [...(o.history || []), { t: Date.now(), text: `Máy ${job.printerName} in xong: dùng ${total}g nhựa – đã trừ kho (xác nhận trên web)` }].slice(-60) } : o)))
  return total
}
export const skipJob = (job) => write('pjobs', getStore('pjobs').map((j) => (j.id === job.id ? { ...j, status: 'skipped', doneAt: Date.now() } : j)))
