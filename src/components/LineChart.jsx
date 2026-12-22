import { useRef, useState } from 'react'

const niceStep = (range) => { const raw = range / 4, p = 10 ** Math.floor(Math.log10(raw || 1)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p }

/** Biểu đồ đường nhiều chuỗi (1 trục), có đường 0, đường tham chiếu nét đứt, tên + số ở cuối mỗi đường, rê chuột/chạm để xem từng ngày.
 *  points: [{ label, values: [v1, v2…] }], series: [{ name, color, dash }], refs: [{ v, label }], fmt: định dạng số, fmtShort: số ngắn cho trục */
export default function LineChart({ points, series, refs = [], fmt = String, fmtShort = fmt, height = 240 }) {
  const box = useRef(null), [hi, setHi] = useState(null)
  if (!points.length) return null
  const W = 760, H = height, L = 64, R = 128, T = 12, B = 26, pw = W - L - R, ph = H - T - B
  const all = [...points.flatMap((p) => p.values), ...refs.map((r) => r.v), 0]
  let lo = Math.min(...all), up = Math.max(...all); if (lo === up) up = lo + 1
  const step = niceStep(up - lo); lo = Math.floor(lo / step) * step; up = Math.ceil(up / step) * step
  const x = (i) => L + (points.length > 1 ? (i / (points.length - 1)) * pw : pw / 2), y = (v) => T + ph - ((v - lo) / (up - lo)) * ph
  const ticks = []; for (let v = lo; v <= up + step / 2; v += step) ticks.push(v)
  const every = Math.max(1, Math.ceil(points.length / 7))
  const path = (si) => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.values[si]).toFixed(1)}`).join('')
  // tên ở cuối đường: dời nhau ra nếu quá gần
  const ends = series.map((s, si) => ({ si, y: y(points.at(-1).values[si]) })).sort((a, b) => a.y - b.y)
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 28) ends[k].y = ends[k - 1].y + 28
  const move = (e) => { const r = box.current.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; setHi(Math.max(0, Math.min(points.length - 1, Math.round(((px - L) / pw) * (points.length - 1))))) }
  const h = hi != null ? points[hi] : null
  return (
    <div className="relative">
      <div className="mb-2 flex flex-wrap gap-4 text-xs text-zinc-300">{series.map((s) => <span key={s.name} className="flex items-center gap-1.5"><svg width="22" height="8"><line x1="1" y1="4" x2="21" y2="4" stroke={s.color} strokeWidth="2" strokeDasharray={s.dash ? '5 3' : undefined} strokeLinecap="round" /></svg>{s.name}</span>)}</div>
      <svg ref={box} viewBox={`0 0 ${W} ${H}`} className="w-full touch-none select-none" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHi(null)} role="img" aria-label={`Biểu đồ: ${series.map((s) => s.name).join(', ')}`}>
        {ticks.map((v) => <g key={v}><line x1={L} x2={L + pw} y1={y(v)} y2={y(v)} className={v === 0 ? 'stroke-zinc-500' : 'stroke-white/10'} strokeWidth="1" /><text x={L - 8} y={y(v) + 4} textAnchor="end" className="fill-zinc-500 text-[11px]">{fmtShort(v)}</text></g>)}
        {points.map((p, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="fill-zinc-500 text-[11px]">{p.label}</text>)}
        {refs.map((r) => <g key={r.label}><line x1={L} x2={L + pw} y1={y(r.v)} y2={y(r.v)} className="stroke-zinc-400" strokeWidth="1.5" strokeDasharray="6 4" /><text x={L + pw + 6} y={y(r.v) + 4} className="fill-zinc-400 text-[11px]">{r.label}</text></g>)}
        {series.map((s, si) => <path key={s.name} d={path(si)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dash ? '7 4' : undefined} />)}
        {ends.map(({ si, y: ey }) => { const s = series[si], v = points.at(-1).values[si]; return <g key={si}><circle cx={x(points.length - 1)} cy={y(v)} r="4" fill={s.color} className="stroke-ink-800" strokeWidth="2" /><text x={L + pw + 10} y={ey} className="fill-zinc-200 text-[11px] font-semibold">{fmtShort(v)}</text><text x={L + pw + 10} y={ey + 13} className="fill-zinc-500 text-[10px]">{s.name}</text></g> })}
        {h && <g><line x1={x(hi)} x2={x(hi)} y1={T} y2={T + ph} className="stroke-zinc-400" strokeWidth="1" />{series.map((s, si) => <circle key={si} cx={x(hi)} cy={y(h.values[si])} r="4.5" fill={s.color} className="stroke-ink-800" strokeWidth="2" />)}</g>}
      </svg>
      {h && <div className="pointer-events-none absolute top-8 z-10 rounded-lg border border-white/10 bg-ink-900/95 px-3 py-2 text-xs shadow-xl" style={{ left: `${Math.min(70, (x(hi) / W) * 100)}%` }}>
        <p className="font-semibold text-white">{h.tip || h.label}</p>
        {series.map((s, si) => <p key={s.name} className="flex items-center gap-1.5 text-zinc-300"><i className="inline-block h-2 w-2 rounded-full" style={{ background: s.color }} />{s.name}: <b className="text-white">{fmt(h.values[si])}</b></p>)}
        {h.note && <p className="mt-1 text-zinc-400">{h.note}</p>}
      </div>}
    </div>
  )
}
