import { ExternalLink } from 'lucide-react'
import { FX, SEASONS, pickSeason, rangeOf } from '../../lib/season.js'
import { inp } from '../../components/ui.jsx'
import { useStore } from '../../lib/store.js'
import { offText, promoState } from '../../lib/promo.js'

const dm = (mmdd) => (mmdd ? mmdd.split('-').reverse().join('/') : '?')

/** Cài đặt hiệu ứng dịp lễ cho trang khách (lưu ở settings.season, áp dụng khi bấm "Lưu cài đặt") */
export default function SeasonSettings({ value: c, onChange }) {
  const set = (k, v) => onChange({ ...c, [k]: v })
  const y = new Date().getFullYear(), now = pickSeason(c)
  const off = c.off || [], fx = c.fx || {}, [promos] = useStore('promos')
  const setDate = (id, k, v) => { const d = { ...(c.dates?.[id] || {}), [k]: v ? v.slice(5) : '' }; const all = { ...(c.dates || {}) }; if (!d.from && !d.to) delete all[id]; else all[id] = d; set('dates', all) }
  const box = (k, l) => <label key={k} className="flex items-center gap-2 text-white"><input type="checkbox" checked={fx[k] !== false} onChange={(e) => set('fx', { ...fx, [k]: e.target.checked })} className="accent-orange-500" />{l}</label>
  const codeSel = (k, label, hint) => (
    <label className="block text-sm text-zinc-300">{label}
      <select value={c[k] || ''} onChange={(e) => set(k, e.target.value)} className={`${inp} mt-1`}>
        <option value="">Không tặng mã – chỉ có lời chúc</option>
        {promos.filter((p) => p.code && promoState(p) !== 'off').map((p) => <option key={p.id} value={p.code}>{p.code} · {offText(p)}{promoState(p) === 'ended' ? ' (đã hết hạn)' : ''}</option>)}
      </select>
      <span className="mt-1 block text-xs text-zinc-500">{hint}</span>
    </label>)
  const toInput = (mmdd, next) => (mmdd ? `${y + (next ? 1 : 0)}-${mmdd}` : '')
  return (
    <fieldset className="space-y-4 rounded-2xl border border-white/10 bg-ink-800 p-5">
      <legend className="px-2 font-semibold text-accent">Hiệu ứng dịp lễ (trang khách)</legend>
      <p className="text-sm text-zinc-400">Tới dịp lễ, trang khách tự đổi màu nền + màu nhấn (riêng cho giao diện sáng và tối), có họa tiết góc ở đầu trang chủ, vật rơi nhẹ, lời chúc và hình trang trí cạnh logo. Tết và Noel có thêm trang trí lớn trên máy tính, nút quà may mắn, hoạt cảnh… Trang Admin không đổi.
        {' '}Hiện tại: <b className="text-white">{now ? now.name : 'không có dịp nào'}</b>.</p>
      <div className="grid gap-4 rounded-xl bg-ink-900 p-4 md:grid-cols-2">
        <label className="block text-sm text-zinc-300">Chế độ
          <select value={c.mode || 'auto'} onChange={(e) => set('mode', e.target.value)} className={`${inp} mt-1`}>
            <option value="auto">Tự động theo ngày (khuyên dùng)</option>
            <option value="off">Tắt hết</option>
            <optgroup label="Luôn bật một dịp">{SEASONS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          </select>
        </label>
        <div className="text-sm text-zinc-300">Hiệu ứng chung (mọi dịp)
          <div className="mt-2 grid gap-x-3 gap-y-1.5 sm:grid-cols-2">{FX.filter((x) => !x[2]).map(([k, l]) => box(k, l))}</div>
        </div>
      </div>
      <div className="grid gap-4 rounded-xl bg-ink-900 p-4 md:grid-cols-2">
        <div className="text-sm text-zinc-300">Riêng dịp Tết 🧧 và Noel 🎄
          <div className="mt-2 space-y-1.5">{FX.filter((x) => x[2]).map(([k, l]) => box(k, l))}</div>
        </div>
        {fx.lixi !== false && <div className="space-y-3">
          {codeSel('lixi', '🧧 Mã giảm giá trong bao lì xì (Tết)', 'Nên đặt hạn dùng hết Tết.')}
          {codeSel('gift', '🎁 Mã giảm giá trong hộp quà (Noel)', 'Nên đặt hạn dùng hết 1/1.')}
          <p className="text-xs text-zinc-500">Khách bấm nút quà sẽ thấy lời chúc ngẫu nhiên + mã (bấm Sao chép là mã tự điền lúc thanh toán). Tạo mã ở Bán hàng → Khuyến mãi.</p>
        </div>}
      </div>
      <ul className="space-y-2">{SEASONS.map((s) => {
        const r = rangeOf(s, y, c), own = c.dates?.[s.id] || {}, on = !off.includes(s.id), cur = now?.id === s.id
        return (
          <li key={s.id} className={`grid items-center gap-3 rounded-xl border p-3 lg:grid-cols-[minmax(230px,1fr)_auto_minmax(280px,1.6fr)_auto] ${cur ? 'border-accent/50 bg-accent/5' : 'border-white/10 bg-ink-900'} ${on ? '' : 'opacity-60'}`}>
            <label className="flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={on} onChange={(e) => set('off', e.target.checked ? off.filter((x) => x !== s.id) : [...off, s.id])} className="h-4 w-4 accent-orange-500" />
              <span className="text-2xl leading-none">{s.deco === 'flag' ? '🚩' : s.deco}</span>
              <span><b className="block text-white">{s.name}{cur && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-semibold text-onaccent">Đang chạy</span>}</b>
                <span className="text-xs text-zinc-500">{r ? `Năm ${y}: ${dm(r.from)} – ${dm(r.to)}` : <span className="text-amber-400">Chưa có ngày âm lịch năm {y}, hãy nhập</span>}{own.from && ' (ngày tự đặt)'}</span></span>
            </label>
            <div>
              <p className="mb-1 text-xs text-zinc-500">Đổi ngày (để trống = mặc định)</p>
              <div className="flex items-center gap-1.5">
                <input type="date" value={toInput(own.from)} onChange={(e) => setDate(s.id, 'from', e.target.value)} className={`${inp} !w-40`} aria-label={`${s.name}: từ ngày`} />
                <span className="text-zinc-500">→</span>
                <input type="date" value={toInput(own.to, own.from && own.to && own.to < own.from)} onChange={(e) => setDate(s.id, 'to', e.target.value)} className={`${inp} !w-40`} aria-label={`${s.name}: đến ngày`} />
              </div>
            </div>
            <div>
              <p className="mb-1 text-xs text-zinc-500">Lời chúc (để trống = dùng câu gợi ý)</p>
              <input value={c.greet?.[s.id] || ''} maxLength={120} placeholder={s.greet} onChange={(e) => set('greet', { ...(c.greet || {}), [s.id]: e.target.value })} className={inp} aria-label={`${s.name}: lời chúc`} />
            </div>
            <a href={`/?season=${s.id}`} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 px-3 py-2 text-sm text-white transition hover:border-accent hover:text-accent lg:mt-5">Xem thử<ExternalLink size={14} /></a>
          </li>)
      })}</ul>
      <p className="text-xs text-zinc-500">"Xem thử" chỉ hiện trên máy của bạn (mở tab mới). Muốn thôi xem thử, mở trang với <code>?season=auto</code>. Ngày Tết và Trung thu theo âm lịch đã có sẵn đến năm 2035.</p>
    </fieldset>
  )
}
