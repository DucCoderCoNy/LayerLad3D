// TRỪ KHO NHỰA khi 1 lần in kết thúc (cầu nối làm – chỉ 1 nơi làm nên không bao giờ trừ 2 lần).
//  - Khớp chắc (cuộn đang lắp trên máy, hoặc kho có cuộn đúng loại + đúng màu) và số gram tin cậy → trừ ngay, ghi nhật ký kho.
//  - Không chắc → lưu "chờ xác nhận" (status 'pending') để bạn chọn cuộn / sửa số gram trên web.
//  - Đơn xưởng đang "Đang in" trên máy đó → đánh dấu đã trừ kho (bấm "In xong" sẽ không trừ thêm).
// Ghi vào: ws (số gram còn của cuộn), wmove (nhật ký xuất nhập), pjobs (lịch sử lần in), wo (đơn xưởng).
import { log } from './util.js'
import { DENSITY, matOf } from './jobs.js'

const rid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
const rgb = (h) => { const m = String(h || '').match(/^#?([0-9a-f]{6})/i); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null }
const dist = (a, b) => Math.sqrt(a.reduce((t, x, i) => t + (x - b[i]) ** 2, 0))
/** Tên màu trong bảng màu gần nhất với mã màu máy báo. Chỉ nhận khi đủ gần VÀ không lẫn với màu thứ 2 (lưng chừng giữa 2 màu → '' để hỏi lại) */
export function colorName(hex, colors) {
  const c = rgb(hex); if (!c) return ''
  const ds = colors.map((x) => ({ name: x.name, d: rgb(x.hex) ? dist(c, rgb(x.hex)) : Infinity })).sort((a, b) => a.d - b.d)
  if (!ds.length || ds[0].d > 110) return ''
  return ds[0].d < 25 || !ds[1] || ds[1].d >= ds[0].d * 1.3 ? ds[0].name : ''
}
/** Màu bạn đã chọn tay cho mã màu máy báo ở các lần xác nhận trước (trên web) → nhớ để lần sau tự trừ */
export function learned(jobs, ws) {
  const m = {}
  for (const j of jobs.filter((x) => x.status === 'done').sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0))) for (const u of j.uses || []) { const sp = u.picked && ws.find((s) => s.id === u.picked); if (u.hex && sp?.color) m[`${matOf(u.type)}|${u.hex.toLowerCase()}`] = sp.color }
  return m
}
const sameMat = (s, u) => matOf(s.material || s.name) === matOf(u.type)

/** Gợi ý cuộn cho 1 loại nhựa đã dùng. sure = chắc chắn đúng cuộn */
export function suggest(u, ws, colors, printer, nUses, woSpool, memo = {}) {
  const live = ws.filter((s) => s.kind === 'filament' && s.qty > 0)
  for (const [sid, why] of [[printer?.loadedSpool, 'Cuộn đang lắp trên máy'], [woSpool, 'Cuộn đã chọn trong đơn xưởng']]) {
    const sp = sid && ws.find((s) => s.id === sid && s.kind === 'filament')
    if (sp && nUses === 1 && (!matOf(u.type) || u.mm || sameMat(sp, u))) return { spool: sp.id, color: sp.color || '', sure: true, why }
  }
  const mine = u.hex && memo[`${matOf(u.type)}|${u.hex.toLowerCase()}`], name = mine || colorName(u.hex, colors)
  const exact = live.filter((s) => sameMat(s, u) && name && s.color === name).sort((a, b) => a.qty - b.qty)
  if (exact.length) return { spool: exact[0].id, color: name, sure: true, why: `Đúng loại ${matOf(u.type)} + màu ${name}${mine ? ' (màu bạn đã chọn lần trước)' : ''}` }
  return { spool: '', color: name, sure: false, why: !u.hex ? 'Máy không báo màu – chọn “cuộn đang lắp” cho máy này để tự trừ' : name ? `Kho không có cuộn ${matOf(u.type)} màu ${name}` : `Màu máy báo (${u.hex}) chưa rõ là màu nào trong bảng màu – chọn cuộn 1 lần, lần sau cầu nối tự nhớ` }
}

export async function handleJob(supa, job, p) {
  // Đã ghi lần in này rồi (gửi lại sau khi rớt mạng) → bỏ qua, không bao giờ trừ 2 lần
  const { data: had } = await supa.from('records').select('id').eq('collection', 'pjobs').eq('id', job.id)
  if (had?.length) return
  const all = async (col) => { const { data, error } = await supa.from('records').select('id,data').eq('collection', col); if (error) throw error; return data.map((r) => r.data) }
  const wset = (await all('wset'))[0] || {}, auto = wset.autoFil !== false
  const ws = await all('ws'), colors = await all('colors'), memo = learned(await all('pjobs'), ws), printer = (await all('printers')).find((x) => x.id === p.id) || p
  const wo = (await all('wo')).find((o) => o.status === 'Đang in' && o.printer === p.id && !o.deducted)
  job.uses = job.uses.map((u) => {
    const x = { ...u, ...suggest(u, ws, colors, printer, job.uses.length, wo?.spool, memo) }, sp = ws.find((s) => s.id === x.spool)
    if (u.mm && sp && DENSITY[matOf(sp.material || sp.name)]) { x.type = matOf(sp.material || sp.name); x.grams = Math.round((u.mm / 1000) * 2.405 * DENSITY[x.type] * 10) / 10 } // Klipper: đổi mm → gram theo đúng loại nhựa của cuộn
    return x
  })
  if (wo) { job.woId = wo.id; job.woName = `${wo.cust || ''} · ${wo.name || ''}` }
  const reason = job.result === 'finished' ? 'Xuất cho đơn xưởng' : 'In lỗi'
  const note = `${job.printerName} · ${job.file || 'không rõ file'}${job.result !== 'finished' ? ` (${job.result === 'failed' ? 'lỗi' : 'hủy'} ở ${job.pct ?? 0}%)` : ''}`

  // Đủ điều kiện tự trừ: bật tự trừ + số gram tin cậy + mọi loại nhựa đều khớp chắc + đủ nhựa trong (các) cuộn khớp
  const plan = [], cur = Object.fromEntries(ws.map((s) => [s.id, { ...s }]))
  let ok = auto && job.sure && job.uses.length > 0
  for (const u of ok ? job.uses : []) {
    if (!u.sure) { ok = false; break }
    const first = cur[u.spool], pool = [first, ...Object.values(cur).filter((s) => s.id !== first.id && s.kind === 'filament' && s.qty > 0 && s.material === first.material && s.color === first.color).sort((a, b) => a.qty - b.qty)]
    let need = u.grams
    for (const s of pool) { if (need <= 0.05) break; const g = Math.min(s.qty, need); if (g <= 0) continue; s.qty = Math.round((s.qty - g) * 10) / 10; need -= g; plan.push({ s, g: Math.round(g * 10) / 10 }) }
    if (need > 0.5) { ok = false; break }
  }

  const now = Date.now(), up = (col, d) => supa.from('records').update({ data: d, updated_at: new Date().toISOString() }).eq('collection', col).eq('id', d.id)
  job.at = now; job.status = ok ? 'applied' : auto ? 'pending' : 'off'
  if (ok) job.log = plan.map(({ s, g }) => ({ spool: s.id, name: [s.brand, s.name].filter(Boolean).join(' ') || s.name, g }))
  { const { error } = await supa.from('records').insert({ collection: 'pjobs', id: job.id, data: job, owner: null }); if (error) throw error } // ghi lần in TRƯỚC, rồi mới trừ kho
  if (ok) {
    const fail = (what, e) => log(`[${p.name}] Lỗi khi ${what}:`, e?.message || e)
    for (const { s } of plan) { const { error } = await up('ws', s); if (error) fail('trừ kho', error) }
    const moves = plan.map(({ s, g }) => ({ id: rid('mv'), t: now, kind: 'filament', item: s.id, name: [s.brand, s.name].filter(Boolean).join(' ') || s.name, group: `${s.material || ''}|${s.color || ''}`, unit: 'g', delta: -g, after: s.qty, reason, ref: job.woId || job.id, note: `Tự trừ theo máy · ${note}` }))
    { const { error } = await supa.from('records').insert(moves.map((m) => ({ collection: 'wmove', id: m.id, data: m, owner: null }))); if (error) fail('ghi nhật ký kho', error) }
    if (wo && job.result === 'finished') {
      const total = Math.round(plan.reduce((t, x) => t + x.g, 0) * 10) / 10
      const d = { ...wo, deducted: true, gAuto: total, autoJob: job.id, history: [...(wo.history || []), { t: now, text: `Máy ${job.printerName} báo in xong: dùng ${total}g nhựa – đã tự trừ kho` }].slice(-60) }
      const { error } = await up('wo', d); if (error) fail('đánh dấu đơn xưởng', error)
    }
    log(`[${p.name}] Đã tự trừ kho: ${job.log.map((l) => `${l.name} −${l.g}g`).join(', ')}`)
  } else if (auto) log(`[${p.name}] Chờ xác nhận trừ kho trên web (${job.how})`)
}
