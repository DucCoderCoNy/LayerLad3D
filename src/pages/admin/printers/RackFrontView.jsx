import { memo } from 'react'
import { Plus } from 'lucide-react'
import { STATE, levelLabel, posOf, spoolHex } from '../../../lib/printerFleet.js'
import PrinterArt from './PrinterArt.jsx'
import PrinterStatusCard from './PrinterStatusCard.jsx'

// Cột thép đục lỗ (kệ trung tải) – vẽ bằng CSS
const upright = { backgroundColor: '#9ca3af', backgroundImage: 'repeating-linear-gradient(to bottom, transparent 0 10px, #4b5563 10px 16px)', backgroundSize: '6px 100%', backgroundPosition: 'center', backgroundRepeat: 'repeat-y' }
const wood = { background: 'linear-gradient(180deg,#e7c79a 0%,#d6b07c 55%,#b98e57 100%)' }

/** Kệ nhìn trực diện: các máy theo tầng & ô thật. Bấm máy để mở panel; chế độ "Sắp xếp kệ": bấm máy rồi bấm ô để chuyển (ô có máy → đổi chỗ). */
function RackFrontView({ fleet, rack, colors, selectedId, onSelect, arrange = false, picked, onPick, onDrop }) {
  const at = new Map(fleet.map((f) => [posOf(f.p, rack), f]).filter(([pos]) => pos).map(([pos, f]) => [`${pos.row}:${pos.slot}`, f]))
  const rows = [...Array(rack.levels).keys()], slots = [...Array(rack.slots).keys()]
  const click = (row, slot, f) => {
    if (!arrange) return f && onSelect(f.p.id)
    if (picked) return onDrop(picked, { row, slot })
    if (f) onPick(f.p.id)
  }
  return (
    <div className="overflow-x-auto pb-2">
      <div className="relative mx-auto flex w-max min-w-full justify-center rounded-2xl bg-gradient-to-b from-zinc-800/60 to-zinc-900/40 px-6 pb-6 pt-4">
        <div className="relative flex" style={{ minWidth: rack.slots * 236 + 40 }}>
          <div className="w-4 shrink-0 rounded-sm shadow-[inset_-2px_0_0_rgba(0,0,0,.35)]" style={upright} aria-hidden />
          <div className="flex-1">
            {rows.map((row) => { const n = slots.filter((sl) => at.has(`${row}:${sl}`)).length, slim = !n && !arrange
              return (
              <div key={row}>
                {/* nhãn tầng đặt TRÊN các máy của tầng đó (máy đứng trên mặt ván ngay bên dưới) */}
                <div className="flex items-center gap-2 px-3 pt-3"><span className="rounded bg-orange-500 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-onaccent">Tầng {levelLabel(row, rack)}</span><span className="text-[11px] text-zinc-500">{n ? `${n} máy` : 'trống'}</span></div>
                <div className="grid gap-3 px-3 pt-2" style={{ gridTemplateColumns: `repeat(${rack.slots}, minmax(210px, 1fr))` }}>
                  {slots.map((slot) => {
                    const f = at.get(`${row}:${slot}`), sel = f && f.p.id === selectedId, pk = f && f.p.id === picked, s = f && STATE[f.state]
                    const target = arrange && picked && !pk
                    return (
                      <button key={slot} type="button" onClick={() => click(row, slot, f)} aria-label={f ? `Máy ${f.p.name}` : `Tầng ${levelLabel(row, rack)} ô ${slot + 1} trống`}
                        className={`group relative flex ${slim ? 'min-h-[28px]' : 'min-h-[214px]'} flex-col justify-end rounded-xl p-2 transition outline-none focus-visible:ring-2 focus-visible:ring-accent
                          ${f ? 'hover:-translate-y-0.5' : ''} ${sel ? `bg-white/[.06] ring-2 ${s.ring} shadow-[0_0_28px_-4px_rgba(255,106,19,.55)]` : ''} ${pk ? 'border-2 border-dashed border-accent bg-accent/10' : ''}
                          ${!f && target ? 'border-2 border-dashed border-accent/60 bg-accent/5' : ''} ${!f && !target ? (arrange ? 'border border-dashed border-white/10' : '') : ''}`}>
                        {f ? <>
                          <div className="mx-auto h-28 w-40"><PrinterArt image={f.p.image} state={f.state} spool={spoolHex(f.run?.o, colors)} pct={f.prog?.pct} /></div>
                          <div className={`mt-1 rounded-lg border bg-ink-950/85 p-2 backdrop-blur ${sel ? 'border-accent/50' : 'border-white/10'}`}><PrinterStatusCard f={f} /></div>
                        </> : <span className="m-auto flex flex-col items-center gap-1 text-xs text-zinc-600">{target ? <><Plus size={18} className="text-accent" /><span className="text-accent">Đặt máy vào đây</span></> : arrange ? 'Ô trống' : ''}</span>}
                      </button>)
                  })}
                </div>
                {/* mặt ván gỗ + dầm cam */}
                <div className="relative mt-1">
                  <div className="h-2" style={wood} />
                  <div className="h-4 bg-gradient-to-b from-orange-500 to-orange-600 shadow-[0_6px_10px_-4px_rgba(0,0,0,.6)]" />
                </div>
              </div>) })}
          </div>
          <div className="w-4 shrink-0 rounded-sm shadow-[inset_2px_0_0_rgba(0,0,0,.35)]" style={upright} aria-hidden />
        </div>
      </div>
    </div>
  )
}
export default memo(RackFrontView)
