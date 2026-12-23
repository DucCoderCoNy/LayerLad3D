import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'

// Biểu tượng (emoji) ở đầu dòng: 🎄 ✨ 1️⃣ 👍🏻 …
const EMO = /^((?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\u200d\ufe0f\u20e3]|[#*0-9]\ufe0f?\u20e3)+)\s*/u
const letters = (t) => t.replace(/[^\p{L}]/gu, '')
/** Dòng tiêu đề: "## Tiêu đề", hoặc dòng ngắn viết HOA ("🎀 THÔNG TIN SẢN PHẨM"), hoặc dòng ngắn kết thúc bằng ":" */
const isHead = (t) => {
  if (/^#{1,3}\s+/.test(t)) return true
  const L = letters(t)
  return t.length <= 90 && L.length >= 3 && ((L === L.toLocaleUpperCase('vi') && L !== L.toLocaleLowerCase('vi')) || (/:$/.test(t) && t.length <= 60))
}

/** Tách mô tả thành khối: tiêu đề, đoạn văn, danh sách gạch đầu dòng, danh sách có biểu tượng */
export function parseDetails(text) {
  const out = []
  for (const raw of String(text || '').split('\n')) {
    const t = raw.trim(), last = out[out.length - 1]
    if (!t) { out.push(null); continue }
    if (isHead(t)) { const m = t.replace(/^#{1,3}\s+/, '').match(EMO); out.push({ h: (m ? t.replace(/^#{1,3}\s+/, '').slice(m[0].length) : t.replace(/^#{1,3}\s+/, '')).replace(/:$/, ''), icon: m?.[1] || '' }); continue }
    if (/^[-•*+]\s+/.test(t)) { const li = { text: t.replace(/^[-•*+]\s+/, '') }; last?.ul ? last.ul.push(li) : out.push({ ul: [li] }); continue }
    const m = t.match(EMO)
    if (m && t.length > m[0].length) { const li = { icon: m[1], text: t.slice(m[0].length) }; last?.ul ? last.ul.push(li) : out.push({ ul: [li] }); continue }
    last?.p != null ? (last.p += ' ' + t) : out.push({ p: t })
  }
  return out.filter(Boolean)
}

export function RichText({ text }) {
  const blocks = parseDetails(text)
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-zinc-200">
      {blocks.map((x, i) => x.h != null ? (
        <h3 key={i} className={`flex items-center gap-2 border-l-4 border-accent pl-3 font-display font-bold text-white ${i === 0 ? 'text-xl' : 'pt-2 text-lg'}`}>{x.icon && <span aria-hidden="true" className="shrink-0 whitespace-nowrap">{x.icon}</span>}<span>{x.h}</span></h3>
      ) : x.ul ? (
        <ul key={i} className="space-y-2">{x.ul.map((li, k) => (
          <li key={k} className="flex gap-3">{li.icon ? <span className="w-6 shrink-0 text-center" aria-hidden="true">{li.icon}</span> : <span className="mt-[0.55rem] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />}<span>{li.text}</span></li>))}
        </ul>
      ) : <p key={i}>{x.p}</p>)}
    </div>
  )
}

/** Khung mô tả nổi bật trên nền trang; dài quá thì thu gọn, có nút Xem thêm */
export default function ProductDescription({ text, max = 560 }) {
  const ref = useRef(null), [long, setLong] = useState(false), [open, setOpen] = useState(false)
  useLayoutEffect(() => { const el = ref.current; if (el) setLong(el.scrollHeight > max + 120) }, [text, max])
  return (
    <div className="rounded-3xl border border-white/10 bg-ink-800 p-6 shadow-xl shadow-black/10 md:p-8">
      <h2 className="mb-5 flex items-center gap-3 font-display text-2xl font-bold text-white"><span className="h-7 w-1.5 rounded-full bg-accent" />Mô tả sản phẩm</h2>
      <div ref={ref} className="relative overflow-hidden transition-[max-height] duration-500" style={{ maxHeight: long && !open ? max : undefined }}>
        <RichText text={text} />
        {long && !open && <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-ink-800 to-transparent" />}
      </div>
      {long && (
        <button type="button" onClick={() => { if (open) ref.current?.closest('section')?.scrollIntoView({ behavior: 'smooth' }); setOpen(!open) }} aria-expanded={open}
          className="mx-auto mt-4 flex items-center gap-1.5 rounded-full border border-accent/50 px-5 py-2 text-sm font-semibold text-accent hover:bg-accent/10">
          {open ? 'Thu gọn' : 'Xem thêm'}<ChevronDown size={16} className={`transition ${open ? 'rotate-180' : ''}`} />
        </button>)}
    </div>
  )
}
