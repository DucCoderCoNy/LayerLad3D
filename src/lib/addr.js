/** Địa chỉ Việt Nam theo đơn vị hành chính mới (34 tỉnh/thành, 3.321 phường/xã – public/vn-dvhc.json: [[tỉnh, [phường/xã…]]…], nguồn provinces.open-api.vn v2).
 *  Địa chỉ vẫn lưu 1 chuỗi như cũ: "số nhà đường, Phường/Xã, Tỉnh/Thành phố" – đơn cũ, sổ địa chỉ cũ không phải đổi. */
let data = null, wait = null
export const dvhc = () => data
export const loadDvhc = () => (data ? Promise.resolve(data) : (wait ||= fetch('/vn-dvhc.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((d) => (data = d)).catch(() => { wait = null; return null })))

/** Tách chuỗi địa chỉ (từ cuối) → { street, ward, prov }. Không nhận ra tỉnh thì cả chuỗi là street (địa chỉ cũ gõ tay) */
export function parseAddr(s, d = data) {
  s = String(s || '')
  const p = d?.find((x) => s === x[0] || s.endsWith(', ' + x[0]))
  if (!p) return { street: s, ward: '', prov: '' }
  const before = s.slice(0, -p[0].length).replace(/, $/, ''), w = p[1].find((x) => before === x || before.endsWith(', ' + x))
  return { street: w ? before.slice(0, -w.length).replace(/, $/, '') : before, ward: w || '', prov: p[0] }
}
export const joinAddr = (street, ward, prov) => [street, ward, prov].filter((x) => x && x.trim()).join(', ')

/** Lỗi địa chỉ để hiện dưới ô ('' = được). Địa chỉ cũ gõ tay đủ dài (có ≥ 2 dấu phẩy) vẫn cho qua */
export function addrErr(s, d = data) {
  const a = parseAddr(s, d)
  if (a.prov && !a.ward) return 'Chọn phường / xã'
  if (a.prov) return a.street.trim().length < 3 ? 'Nhập số nhà, tên đường' : ''
  if (d && (String(s).match(/,/g) || []).length < 2) return 'Chọn tỉnh / thành phố, phường / xã rồi nhập số nhà, tên đường'
  return String(s).trim().length < 8 ? 'Nhập đủ số nhà, đường, phường/xã, tỉnh/thành' : ''
}
/** Khu vực ship theo tỉnh: khu vực có tỉnh này trong danh sách → khu vực đó; không có thì khu vực chưa gán tỉnh nào (vd "Tỉnh khác") */
export const zoneFor = (zones = [], prov) => !prov ? '' : (zones.find((z) => z.provs?.includes(prov)) || (zones.some((z) => z.provs?.length) ? zones.find((z) => !z.provs?.length) : null))?.id || ''

if (import.meta.env?.DEV) {
  const d = [['Thành phố Hà Nội', ['Phường Ba Đình', 'Phường Ngọc Hà']]]
  const a = parseAddr('12 Kim Mã, Phường Ngọc Hà, Thành phố Hà Nội', d), b = parseAddr('Phường Ba Đình, Thành phố Hà Nội', d), c = parseAddr('12 Lê Lợi, Q1, TP HCM', d)
  const z = [{ id: 'hn', provs: ['Thành phố Hà Nội'] }, { id: 'xa' }]
  console.assert(a.street === '12 Kim Mã' && a.ward === 'Phường Ngọc Hà' && a.prov === 'Thành phố Hà Nội' && b.street === '' && b.ward === 'Phường Ba Đình' && c.prov === '' && c.street === '12 Lê Lợi, Q1, TP HCM'
    && joinAddr('12 Kim Mã', '', 'Thành phố Hà Nội') === '12 Kim Mã, Thành phố Hà Nội' && addrErr('12 Kim Mã, Thành phố Hà Nội', d) === 'Chọn phường / xã' && addrErr('12 Kim Mã, Phường Ngọc Hà, Thành phố Hà Nội', d) === ''
    && addrErr('12 Lê Lợi, Q1, TP HCM', d) === '' && addrErr('12 Lê Lợi', d) !== '' && zoneFor(z, 'Thành phố Hà Nội') === 'hn' && zoneFor(z, 'Tỉnh Cà Mau') === 'xa' && zoneFor([{ id: 'a' }], 'Tỉnh Cà Mau') === '', 'addr sai')
}
