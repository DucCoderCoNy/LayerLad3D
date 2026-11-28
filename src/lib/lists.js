/** Chuyển văn bản "mỗi dòng một mục" (từ ô nhập ở Cài đặt) thành danh sách: bỏ dòng trống, cắt khoảng trắng, bỏ trùng (không phân biệt hoa thường), tối đa 30 mục, mỗi mục ≤ 40 ký tự */
export const parseList = (text) => {
  const seen = new Set(), out = []
  for (const raw of String(text || '').split(/\r?\n/)) {
    const v = raw.trim().slice(0, 40), k = v.toLowerCase()
    if (v && !seen.has(k)) { seen.add(k); out.push(v) }
    if (out.length >= 30) break
  }
  return out
}
/** Ghép danh sách mặc định với mục tự thêm, bỏ trùng với mặc định */
export const mergeUnique = (defaults, extras) => { const seen = new Set(defaults.map((d) => String(d).toLowerCase())); return [...defaults, ...extras.filter((e) => !seen.has(e.toLowerCase()))] }
