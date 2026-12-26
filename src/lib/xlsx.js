// Đọc file Excel .xlsx ngay trên trình duyệt (không cần thư viện): giải nén zip bằng DecompressionStream rồi đọc XML.
// Trả về [{ name, rows: [[ô, ô…], …] }] – mọi ô là chuỗi (số để nguyên dạng chữ, tự Number() khi cần).
// shortcut: bỏ qua định dạng ngày kiểu số của Excel và ô công thức chưa có giá trị, đủ cho báo cáo Shopee/TikTok (đều ghi chữ); cần hơn thì dùng thư viện SheetJS.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
const unesc = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m))
const texts = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => unesc(m[1])).join('')
const colNo = (ref) => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1 }

async function unzip(buf) {
  const v = new DataView(buf), u8 = new Uint8Array(buf), out = {}
  let e = buf.byteLength - 22
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error('Không phải file .xlsx')
  let p = v.getUint32(e + 16, true)
  for (let i = v.getUint16(e + 10, true); i > 0; i--) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), el = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), off = v.getUint32(p + 42, true)
    const name = new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl))
    if (/\.(xml|rels)$/.test(name)) {
      const start = off + 30 + v.getUint16(off + 26, true) + v.getUint16(off + 28, true), raw = u8.slice(start, start + size)
      const data = method === 8 ? await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() : raw
      out[name] = new TextDecoder().decode(data)
    }
    p += 46 + nl + el + cl
  }
  return out
}

/** buf: ArrayBuffer của file .xlsx */
export async function readXlsx(buf) {
  const f = await unzip(buf)
  const shared = [...(f['xl/sharedStrings.xml'] || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texts(m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '')))
  const rels = Object.fromEntries([...(f['xl/_rels/workbook.xml.rels'] || '').matchAll(/<Relationship\b[^>]*>/g)].map((m) => [m[0].match(/Id="([^"]+)"/)?.[1], m[0].match(/Target="([^"]+)"/)?.[1]]))
  return [...(f['xl/workbook.xml'] || '').matchAll(/<sheet\b[^>]*>/g)].map((m) => {
    const name = unesc(m[0].match(/name="([^"]*)"/)?.[1] || ''), t = rels[m[0].match(/r:id="([^"]+)"/)?.[1]] || ''
    const xml = f[t.startsWith('/') ? t.slice(1) : 'xl/' + t] || '', rows = []
    for (const c of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = c[1].match(/r="([A-Z]+)(\d+)"/), type = c[1].match(/t="(\w+)"/)?.[1], inner = c[2] || ''
      if (!ref) continue
      const val = type === 'inlineStr' ? texts(inner) : unesc(inner.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '')
      ;(rows[+ref[2] - 1] ||= [])[colNo(ref[1])] = type === 's' ? shared[+val] ?? '' : val
    }
    return { name, rows: Array.from(rows, (r) => Array.from(r || [], (x) => x ?? '')) }
  })
}
