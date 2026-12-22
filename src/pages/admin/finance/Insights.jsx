// Khung "Nhận xét tự động": mỗi dòng có biểu tượng + chữ (không chỉ dựa vào màu)
const TONE = { bad: ['✕', 'Cần xử lý', 'border-red-500/30 bg-red-500/10 text-red-200'], warn: ['!', 'Chú ý', 'border-amber-500/30 bg-amber-500/10 text-amber-100'], good: ['✓', 'Tốt', 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'], info: ['i', 'Thông tin', 'border-white/10 bg-ink-900 text-zinc-300'] }

export default function Insights({ list, max = 8 }) {
  if (!list.length) return null
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-800 p-5">
      <h2 className="mb-3 font-semibold text-white">Nhận xét tự động</h2>
      <ul className="space-y-2">{list.slice(0, max).map((x, i) => { const [ic, lb, cls] = TONE[x.tone]; return (
        <li key={i} className={`flex items-start gap-3 rounded-lg border px-3 py-2 text-sm ${cls}`}><b className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/10 text-[11px]" aria-label={lb} title={lb}>{ic}</b><span>{x.text}</span></li>) })}</ul>
      {list.length > max && <p className="mt-2 text-xs text-zinc-500">và {list.length - max} nhận xét khác.</p>}
    </div>
  )
}
