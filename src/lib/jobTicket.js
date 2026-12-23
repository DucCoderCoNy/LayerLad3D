// PHIẾU VIỆC CẦN LÀM: in sản phẩm cần làm của đơn ra máy in nhiệt (76 × 130 mm) hoặc khổ A6 / A7, có ô ☐ để tích khi xong từng dòng.
// Dùng chung cho đơn Bán hàng và đơn Xưởng. Đơn xưởng nối với đơn Bán hàng thì lấy danh sách sản phẩm + dấu tích từ đơn Bán hàng
// (tích ở bên nào cũng thấy ở bên kia). Đơn xưởng tạo riêng thì cả đơn là 1 dòng. Phiếu KHÔNG in tiền.
import { getStore, write } from './store.js'
import { noteText } from './product.js'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
const dmy = (s) => (s ? s.split('-').reverse().join('/') : '')
export const SIZES = { t76: ['Giấy nhiệt 76 × 130 mm', 76, 130], a7: ['A7 (74 × 105 mm)', 74, 105], a6: ['A6 (105 × 148 mm)', 105, 148] }

/** Khoá của 1 dòng sản phẩm (để lưu dấu tích) */
export const lineKey = (i) => i.key || `${i.id || ''}|${i.name}|${i.color || ''}`
const cfgText = (c = {}) => [c.material, c.layer && `layer ${c.layer}mm`, c.infill != null && c.infill !== '' && `infill ${c.infill}%`, c.dims?.length && `${c.dims.join('×')}mm`, c.design && 'cần thiết kế'].filter(Boolean).join(' · ')
const linesOf = (o) => (o.items || []).map((i) => ({ key: lineKey(i), name: i.name, color: i.color || '', qty: i.qty, opt: cfgText(i.cfg), note: [noteText(i), i.cfg?.note].filter(Boolean).join(' · '), file: i.cfg?.fileName || '' }))

/** Phiếu từ đơn Bán hàng. wo = danh sách đơn xưởng (lấy hạn giao, gấp, máy nếu đơn đã chuyển xưởng) */
export function ticketOfWeb(o, wo = [], printerName = () => '') {
  const c = o.customer || {}, w = o.woId ? wo.find((x) => x.id === o.woId) : null
  return {
    id: o.id, store: 'orders', storeId: o.id, date: new Date(o.createdAt).toLocaleDateString('vi-VN'), cust: c.name || 'Khách lẻ', phone: c.phone || '', address: c.address || '',
    src: o.manual || o.external ? o.source || 'Đơn ngoài' : 'Website', due: dmy(w?.due), rush: w?.prio == 1, printer: w ? printerName(w) : '', note: c.note || '', lines: linesOf(o), done: o.done || [],
  }
}
/** Phiếu từ đơn Xưởng. orders = đơn Bán hàng (đơn xưởng nối với đơn bán thì dùng sản phẩm + dấu tích của đơn bán) */
export function ticketOfWo(w, orders = [], printerName = '') {
  const o = w.webId ? orders.find((x) => x.id === w.webId && x.woId === w.id) : null
  const opt = [w.layer && `layer ${w.layer}mm`, w.infill != null && w.infill !== '' && `infill ${w.infill}%`, w.g && `~${w.g}g`, w.h && `~${w.h}h`].filter(Boolean).join(' · ')
  return {
    id: o ? o.id : w.id, store: o ? 'orders' : 'wo', storeId: o ? o.id : w.id, date: dmy(w.date), cust: w.cust || 'Khách lẻ', phone: w.phone || '', address: o?.customer?.address || '',
    src: w.src || '', due: dmy(w.due), rush: w.prio == 1, printer: printerName, file: w.file || '', note: [o?.customer?.note, /^Đơn bán hàng /.test(w.note || '') ? '' : w.note].filter(Boolean).join(' · '),
    lines: o ? linesOf(o) : [{ key: 'main', name: w.name, color: w.colors || '', qty: null, opt, note: '', file: '' }], done: (o ? o.done : w.done) || [],
  }
}
/** Tiến độ: số dòng đã tích / tổng số dòng */
export const progressOf = (t) => ({ done: t.lines.filter((l) => t.done.includes(l.key)).length, total: t.lines.length })
/** Tích / bỏ tích 1 dòng (lưu vào bản ghi đơn, đồng bộ lên server như mọi dữ liệu khác) */
export function toggleLine(t, key) {
  write(t.store, getStore(t.store).map((x) => (x.id === t.storeId ? { ...x, done: (x.done || []).includes(key) ? x.done.filter((k) => k !== key) : [...(x.done || []), key] } : x)))
}

/* ---------- In ---------- */
const box = (on) => `<span class="box">${on ? '✓' : ''}</span>`
function ticketHtml(t, shop) {
  const p = progressOf(t)
  return `<section class="t">
    <div class="hd"><b>${esc(shop)}</b><span>Nhận ${esc(t.date)}</span></div>
    <div class="ttl">PHIẾU VIỆC CẦN LÀM</div>
    <div class="id">${esc(t.id)}</div>
    ${t.rush ? '<div class="rush">★ GẤP ★</div>' : ''}
    ${t.due ? `<div class="due">HẠN GIAO: <b>${esc(t.due)}</b></div>` : ''}
    <div class="cust"><b>${esc(t.cust)}</b>${t.phone ? ` · ${esc(t.phone)}` : ''}${t.address ? `<br><small>${esc(t.address)}</small>` : ''}<br><small>${[t.src && `Nguồn: ${esc(t.src)}`, t.printer && `Máy: ${esc(t.printer)}`].filter(Boolean).join(' · ')}</small></div>
    <ol class="items">${t.lines.map((l) => `<li>${box(t.done.includes(l.key))}<div><b>${esc(l.name)}</b>${l.qty ? ` <b class="q">×${l.qty}</b>` : ''}${l.color || l.opt ? `<br><small>${[l.color && `Màu: ${esc(l.color)}`, esc(l.opt)].filter(Boolean).join(' · ')}</small>` : ''}${l.file ? `<br><small>File: ${esc(l.file)}</small>` : ''}${l.note ? `<br><i>${esc(l.note)}</i>` : ''}</div></li>`).join('')}</ol>
    ${t.file ? `<p class="sm">File: ${esc(t.file)}</p>` : ''}
    ${t.note ? `<p class="note">Ghi chú: ${esc(t.note)}</p>` : ''}
    <div class="ft">Đã xong: ${p.done ? p.done : '___'} / ${p.total} dòng<br>Người làm: ....................</div>
  </section>`
}
function summaryHtml(tickets, shop) {
  const g = new Map()
  for (const t of tickets) for (const l of t.lines) {
    if (t.done.includes(l.key)) continue
    const k = `${l.name}|${l.color}`, x = g.get(k) || { name: l.name, color: l.color, qty: 0, ids: [] }
    x.qty += l.qty || 1; if (!x.ids.includes(t.id)) x.ids.push(t.id); g.set(k, x)
  }
  const rows = [...g.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.color.localeCompare(b.color, 'vi'))
  return `<section class="t">
    <div class="hd"><b>${esc(shop)}</b><span>${new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span></div>
    <div class="ttl">TỔNG HỢP VIỆC CẦN LÀM</div>
    <div class="cust">${tickets.length} đơn · ${rows.length} loại sản phẩm (đã bỏ dòng đã tích xong)</div>
    <ol class="items">${rows.length ? rows.map((r) => `<li>${box(false)}<div><b>${esc(r.name)}</b> <b class="q">×${r.qty}</b>${r.color ? `<br><small>Màu: ${esc(r.color)}</small>` : ''}<br><small>Đơn: ${r.ids.map(esc).join(', ')}</small></div></li>`).join('') : '<li>Không còn sản phẩm nào cần làm 🎉</li>'}</ol>
  </section>`
}

/** Mở cửa sổ xem trước + in. Chọn khổ giấy ngay trên cửa sổ (nhớ cho lần sau). Dùng chung cho tem QR kho (sizes, key, css riêng) */
export function openPrint(title, body, { sizes = SIZES, key = 'll3d:ui:ticketSize', css = '' } = {}) {
  const w = window.open('', '_blank'); if (!w) return alert('Trình duyệt đang chặn cửa sổ in. Hãy cho phép popup rồi thử lại.')
  const first = Object.keys(sizes)[0]
  let size = first; try { size = localStorage.getItem(key) || first } catch { /* bỏ qua */ }
  if (!sizes[size]) size = first
  w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>${esc(title)}</title><style id="pg"></style><style>
    *{box-sizing:border-box} body{margin:0;background:#e5e7eb;font-family:system-ui,Arial,sans-serif;color:#000}
    .bar{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px 14px;background:#111827;color:#fff;font-size:13px}
    .bar select,.bar button{font:inherit;padding:6px 10px;border-radius:8px;border:0} .bar button{background:#ff6a13;color:#111;font-weight:700;cursor:pointer} .bar small{color:#9ca3af;flex-basis:100%}
    .wrap{display:flex;flex-wrap:wrap;gap:14px;padding:16px;justify-content:center}
    .t{width:var(--w);min-height:var(--h);background:#fff;padding:3mm;font-size:var(--fs);line-height:1.3;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.2)}
    .hd{display:flex;justify-content:space-between;gap:6px;font-size:.85em;border-bottom:.4mm solid #000;padding-bottom:1mm}
    .ttl{margin-top:1.5mm;font-weight:800;font-size:.9em;letter-spacing:.04em;text-align:center} .id{text-align:center;font-weight:900;font-size:1.55em;word-break:break-all}
    .rush{margin:1mm 0;background:#000;color:#fff;text-align:center;font-weight:900;font-size:1.15em;padding:.6mm} .due{margin:1mm 0;border:.5mm solid #000;text-align:center;padding:.8mm;font-size:1.05em}
    .cust{margin:1.2mm 0;font-size:.95em} small{font-size:.82em} .items{list-style:none;margin:1.5mm 0 0;padding:0;border-top:.4mm dashed #000}
    .items li{display:flex;gap:2mm;padding:1.4mm 0;border-bottom:.3mm dashed #000;break-inside:avoid} .q{font-size:1.15em}
    .box{flex:0 0 auto;width:4.6mm;height:4.6mm;border:.5mm solid #000;display:inline-flex;align-items:center;justify-content:center;font-weight:900;font-size:1em;margin-top:.2mm}
    .note{margin:1.5mm 0 0;font-style:italic;font-size:.9em} .sm{margin:1mm 0 0;font-size:.85em} .ft{margin-top:2mm;font-size:.9em;line-height:1.7}
    @media print{body{background:#fff}.bar{display:none}.wrap{display:block;padding:0}.t{box-shadow:none;width:auto;min-height:0;padding:0;page-break-after:always}.t:last-child{page-break-after:auto}}
    ${css}
  </style></head><body>
  <div class="bar"><b>${esc(title)}</b><label>Khổ giấy <select id="sz">${Object.entries(sizes).map(([k, [l]]) => `<option value="${k}">${l}</option>`).join('')}</select></label><button id="go">🖨 In</button>
    <small>Trong hộp thoại in: chọn máy in nhiệt, “Khổ giấy” đúng cỡ (vd 76 × 130 mm), “Lề”: Không có / Mặc định, “Tỷ lệ”: Mặc định. Muốn lưu PDF thì chọn “Lưu dưới dạng PDF”.</small></div>
  <div class="wrap">${body}</div>
  <script>
    var S=${JSON.stringify(sizes)};
    function setSize(k){var s=S[k];document.body.classList.toggle('tall',s[2]>60);document.getElementById('pg').textContent='@page{size:'+s[1]+'mm '+s[2]+'mm;margin:2.5mm} :root{--w:'+s[1]+'mm;--h:'+s[2]+'mm;--fs:'+(s[1]>90?'13px':s[1]<=55?'8px':'11.5px')+'}';try{localStorage.setItem(${JSON.stringify(key)},k)}catch(e){}}
    var sel=document.getElementById('sz');sel.value=${JSON.stringify(size)};setSize(sel.value);sel.onchange=function(){setSize(sel.value)};document.getElementById('go').onclick=function(){window.print()};
  <\/script></body></html>`)
  w.document.close()
}

/** In mỗi đơn 1 phiếu (liền nhau) */
export function printTickets(tickets, shop = 'LayerLab 3D') {
  if (!tickets.length) return alert('Chưa có đơn nào để in')
  openPrint(tickets.length > 1 ? `Phiếu việc · ${tickets.length} đơn` : `Phiếu việc ${tickets[0].id}`, tickets.map((t) => ticketHtml(t, shop)).join(''))
}
/** 1 phiếu gộp mọi sản phẩm chưa tích xong của các đơn (cộng dồn số lượng theo tên + màu) */
export function printSummary(tickets, shop = 'LayerLab 3D') {
  if (!tickets.length) return alert('Không có đơn nào đang cần làm')
  openPrint(`Tổng hợp việc cần làm · ${tickets.length} đơn`, summaryHtml(tickets, shop))
}
