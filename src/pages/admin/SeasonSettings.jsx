import { ExternalLink } from 'lucide-react'
import { FX, SEASONS, pickSeason, rangeOf } from '../../lib/season.js'
import { inp } from '../../components/ui.jsx'

const dm = (mmdd) => (mmdd ? mmdd.split('-').reverse().join('/') : '?')

/** Cài đặt hiệu ứng dịp lễ cho trang khách (lưu ở settings.season, áp dụng khi bấm "Lưu cài đặt") */
export default function SeasonSettings({ value: c, onChange }) {
  const set = (k, v) => onChange({ ...c, [k]: v })
  const y = new Date().getFullYear(), now = pickSeason(c)
  const off = c.off || [], fx = c.fx || {}
  const setDate = (id, k, v) => { const d = { ...(c.dates?.[id] || {}), [k]: v ? v.slice(5) : '' }; const all = { ...(c.dates || {}) }; if (!d.from && !d.to) delete all[id]; else all[id] = d; set('dates', all) }
  const toInput = (mmdd, next) => (mmdd ? `${y + (next ? 1 : 0)}-${mmdd}` : '')
  return (
    <fieldset className="space-y-4 rounded-2xl border border-white/10 bg-ink-800 p-5">
      <legend className="px-2 font-semibold text-accent">Hiệu ứng dịp lễ (trang khách)</legend>
      <p className="text-sm text-zinc-400">Tới dịp lễ, trang khách tự đổi màu, có vật rơi nhẹ, lời chúc ở trang chủ và hình trang trí cạnh logo. Trang Admin không đổi.
        {' '}Hiện tại: <b className="text-white">{now ? now.name : 'không có dịp nào'}</b>.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-zinc-300">Chế độ
          <select value={c.mode || 'auto'} onChange={(e) => set('mode', e.target.value)} className={`${inp} mt-1`}>
            <option value="auto">Tự động theo ngày (khuyên dùng)</option>
            <option value="off">Tắt hết</option>
            <optgroup label="Luôn bật một dịp">{SEASONS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          </select>
        </label>
        <div className="text-sm text-zinc-300">Hiệu ứng được dùng
          <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">{FX.map(([k, l]) => (
            <label key={k} className="flex items-center gap-2 text-white"><input type="checkbox" checked={fx[k] !== false} onChange={(e) => set('fx', { ...fx, [k]: e.target.checked })} className="accent-orange-500" />{l}</label>))}</div>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="bg-white/5 text-left text-xs text-zinc-400"><tr><th className="p-2.5">Bật</th><th className="p-2.5">Dịp</th><th className="p-2.5">Ngày năm {y}</th><th className="p-2.5">Đổi ngày (để trống = mặc định)</th><th className="p-2.5">Lời chúc riêng</th><th className="p-2.5" /></tr></thead>
          <tbody>{SEASONS.map((s) => {
            const r = rangeOf(s, y, c), own = c.dates?.[s.id] || {}, on = !off.includes(s.id)
            return (
              <tr key={s.id} className="border-t border-white/10">
                <td className="p-2.5"><input type="checkbox" checked={on} onChange={(e) => set('off', e.target.checked ? off.filter((x) => x !== s.id) : [...off, s.id])} className="accent-orange-500" aria-label={`Bật ${s.name}`} /></td>
                <td className="whitespace-nowrap p-2.5 text-white"><span className="mr-1.5">{s.deco === 'flag' ? '🚩' : s.deco}</span>{s.name}</td>
                <td className="whitespace-nowrap p-2.5 text-zinc-400">{r ? `${dm(r.from)} – ${dm(r.to)}` : <span className="text-amber-400">chưa có ngày âm lịch, hãy nhập</span>}</td>
                <td className="p-2.5"><div className="flex items-center gap-1">
                  <input type="date" value={toInput(own.from)} onChange={(e) => setDate(s.id, 'from', e.target.value)} className={`${inp} !w-36 !py-1.5`} aria-label="Từ ngày" />
                  <span className="text-zinc-500">→</span>
                  <input type="date" value={toInput(own.to, own.from && own.to && own.to < own.from)} onChange={(e) => setDate(s.id, 'to', e.target.value)} className={`${inp} !w-36 !py-1.5`} aria-label="Đến ngày" />
                </div></td>
                <td className="p-2.5"><input value={c.greet?.[s.id] || ''} maxLength={120} placeholder={s.greet} onChange={(e) => set('greet', { ...(c.greet || {}), [s.id]: e.target.value })} className={`${inp} !py-1.5`} /></td>
                <td className="p-2.5"><a href={`/?season=${s.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-accent hover:underline">Xem thử<ExternalLink size={12} /></a></td>
              </tr>)
          })}</tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500">"Xem thử" chỉ hiện trên máy của bạn (mở tab mới). Muốn thôi xem thử, mở trang với <code>?season=auto</code>. Ngày Tết và Trung thu theo âm lịch đã có sẵn đến năm 2035.</p>
    </fieldset>
  )
}
