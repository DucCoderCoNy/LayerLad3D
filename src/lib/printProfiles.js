// Thư viện thông số in: tìm thông số phù hợp với cuộn nhựa, kiểm tra giá trị, soạn văn bản tóm tắt.
const n = (x) => (x === '' || x == null || !Number.isFinite(Number(x)) ? null : Number(x))
const norm = (s) => String(s || '').trim().toLowerCase()

/** Tìm thông số cho một cuộn nhựa (mục kho): ưu tiên đúng hãng + loại nhựa (và dòng/màu nếu khớp), nếu không có thì dùng thông số chung của loại nhựa đó.
 *  Nếu truyền printerId và hồ sơ có thông số riêng cho máy đó thì dùng giá trị riêng. Trả về null nếu chưa có thông số nào. */
export function profileFor(spool, profiles = [], printerId = '') {
  if (!spool || !spool.material) return null
  const mat = norm(spool.material), brand = norm(spool.brand), name = norm(spool.name), color = norm(spool.color)
  const same = profiles.filter((p) => norm(p.material) === mat)
  const score = (p) => (norm(p.brand) && norm(p.brand) === brand ? 10 : 0) + (norm(p.name) && name.includes(norm(p.name)) ? 3 : 0) + (norm(p.color) && norm(p.color) === color ? 2 : 0) - (norm(p.brand) && norm(p.brand) !== brand ? 100 : 0) - (norm(p.color) && norm(p.color) !== color ? 100 : 0)
  const best = [...same].sort((a, b) => score(b) - score(a))[0]
  if (!best || score(best) < -50) return null
  const ov = printerId ? (best.overrides || []).find((o) => o.printer === printerId) : null
  const pick = (k) => (ov && n(ov[k]) != null ? n(ov[k]) : n(best[k]))
  return { profile: best, nozzle: pick('nozzle'), bed: pick('bed'), speed: pick('speed'), fan: n(best.fan), source: norm(best.brand) ? 'brand' : 'generic', override: !!ov }
}

/** Văn bản ngắn gọn để copy / in lên phiếu xưởng */
export function summaryText(p, ov = null) {
  const v = (k) => (ov && n(ov[k]) != null ? n(ov[k]) : n(p[k])), parts = []
  if (v('nozzle') != null) parts.push(`đầu phun ${v('nozzle')}°C${n(p.nozzleMin) != null && n(p.nozzleMax) != null ? ` (${p.nozzleMin}–${p.nozzleMax})` : ''}`)
  if (v('bed') != null) parts.push(`bàn ${v('bed')}°C`)
  if (n(p.fan) != null) parts.push(`quạt ${p.fan}%`)
  if (v('speed') != null) parts.push(`tốc độ ${v('speed')} mm/s`)
  if (n(p.retractDist) != null) parts.push(`retract ${p.retractDist}mm${n(p.retractSpeed) != null ? `@${p.retractSpeed}` : ''}`)
  if (n(p.flow) != null && n(p.flow) !== 100) parts.push(`flow ${p.flow}%`)
  return [`${[p.material, p.brand, p.name].filter(Boolean).join(' ')}: ${parts.join(' · ')}`, n(p.dryTemp) != null ? `Sấy ${p.dryTemp}°C ${p.dryHours || '?'} giờ` : ''].filter(Boolean).join('. ')
}

/** Kiểm tra giá trị; trả về danh sách lỗi (chặn lưu) */
export function validateProfile(p) {
  const e = [], rng = (k, l, lo, hi) => { const v = n(p[k]); if (v != null && (v < lo || v > hi)) e.push(`${l} phải trong khoảng ${lo}–${hi}`) }
  if (!p.material) e.push('Chọn loại nhựa')
  rng('nozzle', 'Nhiệt độ đầu phun', 150, 450); rng('nozzleMin', 'Nhiệt độ đầu phun tối thiểu', 150, 450); rng('nozzleMax', 'Nhiệt độ đầu phun tối đa', 150, 450)
  rng('bed', 'Nhiệt độ bàn', 0, 150); rng('chamber', 'Nhiệt độ buồng', 0, 100); rng('fan', 'Quạt', 0, 100); rng('flow', 'Flow', 50, 150); rng('speed', 'Tốc độ', 1, 1000)
  rng('retractDist', 'Retract', 0, 15); rng('retractSpeed', 'Tốc độ retract', 1, 200); rng('dryTemp', 'Nhiệt độ sấy', 30, 120); rng('dryHours', 'Thời gian sấy', 0, 48)
  const lo = n(p.nozzleMin), mid = n(p.nozzle), hi = n(p.nozzleMax)
  if (lo != null && hi != null && lo > hi) e.push('Nhiệt độ tối thiểu không được lớn hơn tối đa')
  if (mid != null && lo != null && mid < lo) e.push('Nhiệt độ khuyến nghị thấp hơn mức tối thiểu')
  if (mid != null && hi != null && mid > hi) e.push('Nhiệt độ khuyến nghị cao hơn mức tối đa')
  for (const o of p.overrides || []) { if (n(o.nozzle) != null && (n(o.nozzle) < 150 || n(o.nozzle) > 450)) e.push('Nhiệt độ đầu phun theo máy phải trong khoảng 150–450'); if (n(o.bed) != null && (n(o.bed) < 0 || n(o.bed) > 150)) e.push('Nhiệt độ bàn theo máy phải trong khoảng 0–150') }
  return [...new Set(e)]
}

/** Các máy không đạt được nhiệt độ yêu cầu (so với nhiệt độ tối đa khai báo trong hồ sơ máy) – cảnh báo an toàn, không chặn lưu */
export function printerWarnings(p, printers = []) {
  const w = []
  for (const pr of printers.filter((x) => x.active)) {
    const ov = (p.overrides || []).find((o) => o.printer === pr.id), noz = (ov && n(ov.nozzle) != null ? n(ov.nozzle) : n(p.nozzle)), bed = (ov && n(ov.bed) != null ? n(ov.bed) : n(p.bed))
    if (noz != null && n(pr.maxNozzle) > 0 && noz > n(pr.maxNozzle)) w.push(`${pr.name}: đầu phun tối đa ${pr.maxNozzle}°C, thấp hơn ${noz}°C`)
    if (bed != null && n(pr.maxBed) > 0 && bed > n(pr.maxBed)) w.push(`${pr.name}: bàn tối đa ${pr.maxBed}°C, thấp hơn ${bed}°C`)
    if (p.enclosure === 'required' && pr.enclosed === false) w.push(`${pr.name}: không có buồng kín nhưng ${p.material} cần buồng kín`)
  }
  return w
}

/** Văn bản thông số in gợi ý cho cuộn nhựa trên một máy (rỗng nếu chưa có thông số) – dùng cho chi tiết đơn và phiếu xưởng */
export function profileText(spool, profiles = [], printerId = '') {
  const r = profileFor(spool, profiles, printerId)
  if (!r) return ''
  const ov = printerId ? (r.profile.overrides || []).find((o) => o.printer === printerId) : null
  return summaryText(r.profile, ov) + (r.source === 'generic' ? ' (thông số chung, chưa theo hãng)' : '')
}
