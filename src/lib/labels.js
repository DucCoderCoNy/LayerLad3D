// TEM QR cho kho: dán lên cuộn nhựa, hộp / ngăn vật tư, dụng cụ. Quét bằng điện thoại → mở trang /admin/q/<mã> để cân lại, lấy dùng, lắp vào máy…
import qrcode from 'qrcode-generator'
import { openPrint } from './jobTicket.js'
import { SUP_CAT, catOf } from './supplies.js'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
export const LABEL_SIZES = { l5030: ['Tem dán 50 × 30 mm', 50, 30], t76: ['Giấy nhiệt 76 × 130 mm', 76, 130], a7: ['A7 (74 × 105 mm)', 74, 105], l4030: ['Tem dán 40 × 30 mm', 40, 30] }
/** Đường dẫn quét tem */
export const qrUrl = (id) => `${location.origin}/admin/q/${encodeURIComponent(id)}`
/** Mã QR dạng SVG (co giãn theo khung) */
export function qrSvg(text) {
  const q = qrcode(0, 'M'); q.addData(text); q.make()
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })
}
const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')
const kindLine = (s) => (s.kind === 'filament' ? [s.material, s.color, s.brand].filter(Boolean).join(' · ') : s.kind === 'tool' ? ['Dụng cụ', s.group].filter(Boolean).join(' · ') : [SUP_CAT[catOf(s)], s.group].filter(Boolean).join(' · '))
const sub = (s) => (s.kind === 'filament' ? `Cuộn ${Math.round((s.cap || 1000) / 10) / 100} kg${s.at ? ` · nhập ${new Date(s.at).toLocaleDateString('vi-VN')}` : ''}` : s.kind === 'tool' ? [s.buyDate && `Mua ${dmy(s.buyDate)}`, s.warranty && `BH đến ${dmy(s.warranty)}`].filter(Boolean).join(' · ') : `Đơn vị: ${s.unit || 'cái'}`)

const CSS = `
  .lb{display:flex;gap:2mm;align-items:center;min-height:0} .lb .qr{flex:0 0 auto;width:calc(min(var(--w),var(--h)) - 6mm);aspect-ratio:1} .lb .qr svg{width:100%;height:100%;display:block}
  .lb .tx{min-width:0;flex:1;line-height:1.15} .lb .nm{font-weight:900;font-size:1.05em;word-break:break-word} .lb .k{font-size:.85em;margin-top:.6mm} .lb .lc{margin-top:.8mm;font-weight:800;font-size:.9em;border:.35mm solid #000;padding:.2mm .8mm;display:inline-block} .lb .id{margin-top:.6mm;font-size:.7em;color:#333;word-break:break-all}
  .tall .lb{flex-direction:column;align-items:stretch;text-align:center} .tall .lb .qr{width:calc(var(--w) - 14mm);margin:0 auto} .tall .lb .nm{font-size:1.5em} .tall .lb .k{font-size:1.05em}
  .lb .hint{font-size:.7em;margin-top:.6mm}
  @media print{.t.lb-t{padding:0}}`

/** In tem cho các mục kho (mỗi tem 1 trang theo khổ đã chọn). Khổ cao (76×130, A7) thì QR to ở trên, tem nhỏ thì QR bên trái */
export function printLabels(items) {
  if (!items.length) return alert('Chưa chọn món nào để in tem')
  const body = items.map((s) => `<section class="t lb-t"><div class="lb">
      <div class="qr">${qrSvg(qrUrl(s.id))}</div>
      <div class="tx"><div class="nm">${esc(s.name)}</div><div class="k">${esc(kindLine(s))}</div>${sub(s) ? `<div class="k">${esc(sub(s))}</div>` : ''}${s.loc ? `<div class="lc">📍 ${esc(s.loc)}</div>` : ''}<div class="id">${esc(s.id)}</div><div class="hint">Quét để cập nhật kho</div></div>
    </div></section>`).join('')
  // Khổ cao (> 60 mm): cửa sổ in gắn class "tall" vào body → bố cục dọc, QR to
  openPrint(items.length > 1 ? `Tem QR · ${items.length} món` : `Tem QR · ${items[0].name}`, body, { sizes: LABEL_SIZES, key: 'll3d:ui:labelSize', css: CSS })
}
