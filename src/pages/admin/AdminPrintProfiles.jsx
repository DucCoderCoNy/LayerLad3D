import { useMemo, useState } from 'react'
import { Trash2 } from 'lucide-react'
import { ENCLOSURE, MATERIALS, PRESETS } from '../../data/printPresets.js'
import { copyText } from '../../lib/clipboard.js'
import { downloadCSV } from '../../lib/export.js'
import { printerWarnings, summaryText, validateProfile } from '../../lib/printProfiles.js'
import { uid, useStore } from '../../lib/store.js'
import { Field, Modal, btn, btn2, inp, td } from '../../components/ui.jsx'

const MAT_STYLE = { PLA: 'bg-emerald-500/20 text-emerald-300', PETG: 'bg-sky-500/20 text-sky-300', ABS: 'bg-orange-500/20 text-orange-300', ASA: 'bg-amber-500/20 text-amber-300', TPU: 'bg-violet-500/20 text-violet-300', 'PA (Nylon)': 'bg-rose-500/20 text-rose-300', PC: 'bg-teal-500/20 text-teal-300' }
const NUM = ['nozzleMin', 'nozzle', 'nozzleMax', 'bed', 'chamber', 'fan', 'speed', 'retractDist', 'retractSpeed', 'flow', 'dryTemp', 'dryHours', 'density']
const BLANK = { material: 'PLA', brand: '', name: '', color: '', diameter: '1.75', nozzleMin: '', nozzle: '', nozzleMax: '', bed: '', chamber: '', fan: '', speed: '', retractDist: '', retractSpeed: '', flow: 100, dryTemp: '', dryHours: '', density: '', enclosure: 'none', plate: '', tested: false, overrides: [], notes: '', log: [] }
const toNum = (p) => ({ ...p, ...Object.fromEntries(NUM.map((k) => [k, p[k] === '' || p[k] == null ? '' : Number(p[k])])), overrides: (p.overrides || []).map((o) => ({ ...o, nozzle: o.nozzle === '' ? '' : Number(o.nozzle), bed: o.bed === '' ? '' : Number(o.bed), speed: o.speed === '' ? '' : Number(o.speed) })) })

/** Thanh nhiệt độ đầu phun: vùng min–max và vạch khuyến nghị (thang 180–320°C) để nhìn nhanh */
function TempBar({ min, rec, max }) {
  const lo = 180, hi = 320, pos = (v) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo)) * 100))}%`
  if (rec === '' || rec == null) return <span className="text-zinc-600">—</span>
  return (
    <div className="w-32"><div className="relative h-2 rounded-full bg-white/10">
      {min !== '' && max !== '' && <div className="absolute h-full rounded-full bg-accent/30" style={{ left: pos(min), width: `calc(${pos(max)} - ${pos(min)})` }} />}
      <div className="absolute -top-0.5 h-3 w-1 rounded bg-accent" style={{ left: pos(rec) }} /></div>
      <p className="mt-1 text-xs"><b className="text-white">{rec}°C</b>{min !== '' && max !== '' && <span className="text-zinc-500"> ({min}–{max})</span>}</p></div>
  )
}

/** Thông số in nhựa: nhiệt độ, tốc độ, quạt, retract, sấy… cho từng loại nhựa của từng hãng (có thể chỉnh riêng theo máy), kèm nhật ký tinh chỉnh. */
export default function AdminPrintProfiles() {
  const [profiles, setProfiles] = useStore('printprofiles'), [ws] = useStore('ws'), [printers] = useStore('printers'), [colors] = useStore('colors')
  const [mat, setMat] = useState(''), [brand, setBrand] = useState(''), [q, setQ] = useState(''), [onlyTested, setOnlyTested] = useState(false)
  const [f, setF] = useState(null), [errs, setErrs] = useState([]), [logText, setLogText] = useState(''), [msg, setMsg] = useState('')
  const set = (k, v) => setF((c) => ({ ...c, [k]: v }))

  const brands = useMemo(() => [...new Set([...profiles.map((p) => p.brand), ...ws.filter((s) => s.kind === 'filament').map((s) => s.brand)].map((b) => (b || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b)), [profiles, ws])
  const counts = useMemo(() => Object.fromEntries(MATERIALS.map((m) => [m, profiles.filter((p) => p.material === m).length])), [profiles])
  const list = profiles.filter((p) => (!mat || p.material === mat) && (!brand || (brand === '__none' ? !p.brand : p.brand === brand)) && (!onlyTested || p.tested)
    && (!q.trim() || `${p.material} ${p.brand} ${p.name} ${p.color} ${p.notes}`.toLowerCase().includes(q.trim().toLowerCase()))).sort((a, b) => MATERIALS.indexOf(a.material) - MATERIALS.indexOf(b.material) || (a.brand || '').localeCompare(b.brand || ''))

  const open = (p) => { setErrs([]); setLogText(''); setF(p ? { ...BLANK, ...p, overrides: [...(p.overrides || [])], log: [...(p.log || [])] } : { ...BLANK, brand: brand && brand !== '__none' ? brand : '', material: mat || 'PLA' }) }
  const cur = f ? toNum(f) : null
  const warns = cur ? printerWarnings(cur, printers) : []
  const save = () => {
    const p = toNum(f), e = validateProfile(p)
    if (e.length) return setErrs(e)
    const dup = profiles.find((x) => x.id !== p.id && x.material === p.material && (x.brand || '').trim().toLowerCase() === (p.brand || '').trim().toLowerCase() && (x.name || '').trim().toLowerCase() === (p.name || '').trim().toLowerCase() && (x.color || '').trim().toLowerCase() === (p.color || '').trim().toLowerCase())
    if (dup && !confirm('Đã có thông số cùng loại nhựa / hãng / dòng / màu này. Vẫn lưu thêm một bản nữa?')) return
    const out = { ...p, brand: (p.brand || '').trim(), name: (p.name || '').trim(), color: (p.color || '').trim(), updated: Date.now() }
    setProfiles((c) => (out.id ? c.map((x) => (x.id === out.id ? out : x)) : [{ ...out, id: uid('pp') }, ...c])); setF(null)
  }
  const del = (p) => confirm(`Xóa thông số "${[p.material, p.brand, p.name].filter(Boolean).join(' ')}"?`) && setProfiles((c) => c.filter((x) => x.id !== p.id))
  const clone = (p) => { setProfiles((c) => [{ ...p, id: uid('pp'), name: `${p.name || 'Bản sao'} (bản sao)`, tested: false, log: [], updated: Date.now() }, ...c]); setMsg('Đã nhân bản – bấm vào dòng mới để chỉnh.') }
  const copy = (p) => copyText(`${summaryText(p)}${p.notes ? `\nGhi chú: ${p.notes}` : ''}`).then((ok) => setMsg(ok ? 'Đã copy thông số – dán vào ghi chú slicer hoặc gửi Zalo.' : 'Không copy được. Hãy bôi đen nội dung và copy thủ công.'))
  const loadPresets = () => {
    const add = PRESETS.filter((x) => !profiles.some((p) => p.material === x.material && !p.brand)).map((x) => ({ ...x, id: uid('pp'), updated: Date.now() }))
    if (!add.length) return setMsg('Các loại nhựa chung đã có sẵn, không thêm gì.')
    setProfiles((c) => [...c, ...add]); setMsg(`Đã thêm ${add.length} bộ thông số tham khảo chung. Hãy chỉnh theo thực tế rồi nhân bản cho từng hãng.`)
  }
  const exportCsv = () => downloadCSV('thong-so-in.csv', [['Loại nhựa', 'Hãng', 'Dòng', 'Màu', 'Đầu phun min', 'Đầu phun khuyến nghị', 'Đầu phun max', 'Bàn', 'Quạt %', 'Tốc độ mm/s', 'Retract mm', 'Retract tốc độ', 'Flow %', 'Sấy °C', 'Sấy giờ', 'Buồng kín', 'Đã thử thực tế', 'Ghi chú'],
    ...list.map((p) => [p.material, p.brand, p.name, p.color, p.nozzleMin, p.nozzle, p.nozzleMax, p.bed, p.fan, p.speed, p.retractDist, p.retractSpeed, p.flow, p.dryTemp, p.dryHours, ENCLOSURE[p.enclosure] || '', p.tested ? 'Có' : 'Chưa', p.notes])])
  const chip = (on, cls = '') => `rounded-full px-3 py-1.5 text-xs ${on ? 'bg-accent font-semibold text-onaccent' : `bg-white/10 text-zinc-300 hover:bg-white/20 ${cls}`}`
  const N = (k, label, ph = '', o = {}) => <Field key={k} label={label}><input type="number" step={o.step || 1} value={f[k] ?? ''} placeholder={ph} onChange={(e) => set(k, e.target.value)} className={inp} /></Field>

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto font-display text-3xl font-bold text-white">Thông số in nhựa</h1>
        <button onClick={exportCsv} className={btn2}>Xuất Excel (CSV)</button><button onClick={loadPresets} className={btn2}>Nạp bộ mẫu tham khảo</button><button onClick={() => open()} className={btn}>+ Thêm thông số</button>
      </div>
      <p className="text-sm text-zinc-400">Lưu nhiệt độ đầu phun, nhiệt độ bàn, tốc độ, quạt, retract, thông số sấy… cho từng loại nhựa của từng hãng. Cùng một cuộn có thể in khác nhau trên mỗi máy, nên bạn chỉnh riêng được theo từng máy. Thông số tự hiện ở Kho nhựa và phiếu xưởng khi cuộn nhựa trùng hãng và loại.</p>
      {msg && <p className="rounded-lg bg-accent/10 p-3 text-sm text-accent">{msg}</p>}

      <div className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo loại nhựa">
          <button onClick={() => setMat('')} className={chip(!mat)}>Tất cả ({profiles.length})</button>
          {MATERIALS.map((m) => <button key={m} onClick={() => setMat(mat === m ? '' : m)} className={chip(mat === m)}>{m} ({counts[m]})</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={brand} onChange={(e) => setBrand(e.target.value)} aria-label="Lọc theo hãng" className={`${inp} w-44`}><option value="">Mọi hãng</option>{brands.map((b) => <option key={b}>{b}</option>)}<option value="__none">Thông số chung (không hãng)</option></select>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm loại nhựa, hãng, ghi chú…" aria-label="Tìm thông số" className={`${inp} w-60`} />
          <label className="flex items-center gap-1.5 text-xs text-zinc-300"><input type="checkbox" checked={onlyTested} onChange={(e) => setOnlyTested(e.target.checked)} className="accent-orange-500" />Chỉ thông số đã thử thực tế</label>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="bg-ink-800 text-zinc-400"><tr>{['Nhựa', 'Đầu phun', 'Bàn', 'Quạt', 'Tốc độ', 'Sấy', 'Tình trạng', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-white/5">
            {list.map((p) => (
              <tr key={p.id} onClick={() => open(p)} className="cursor-pointer hover:bg-white/5">
                <td className={td}><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${MAT_STYLE[p.material] || 'bg-white/10 text-zinc-300'}`}>{p.material}</span> <span className="ml-1 font-medium text-white">{p.brand || 'Chung'}</span>
                  <small className="block text-zinc-500">{[p.name, p.color, p.diameter && `${p.diameter}mm`].filter(Boolean).join(' · ')}</small></td>
                <td className={td}><TempBar min={p.nozzleMin} rec={p.nozzle} max={p.nozzleMax} /></td>
                <td className={td}>{p.bed !== '' && p.bed != null ? `${p.bed}°C` : '—'}</td><td className={td}>{p.fan !== '' && p.fan != null ? `${p.fan}%` : '—'}</td><td className={td}>{p.speed !== '' && p.speed != null ? `${p.speed} mm/s` : '—'}</td>
                <td className={td}>{p.dryTemp ? `${p.dryTemp}°C · ${p.dryHours || '?'}h` : '—'}</td>
                <td className={td}>{p.tested ? <span className="text-emerald-400">✓ Đã thử</span> : <span className="text-zinc-500">Tham khảo</span>}{p.overrides?.length > 0 && <small className="block text-sky-300">+{p.overrides.length} theo máy</small>}</td>
                <td className={`${td} whitespace-nowrap text-right`} onClick={(e) => e.stopPropagation()}><button onClick={() => copy(p)} className="px-1.5 text-sm text-zinc-400 hover:text-white">Copy</button><button onClick={() => clone(p)} className="px-1.5 text-sm text-zinc-400 hover:text-white">Nhân bản</button><button onClick={() => del(p)} aria-label="Xóa" className="px-1.5 text-zinc-500 hover:text-red-400"><Trash2 size={15} /></button></td>
              </tr>))}
            {list.length === 0 && <tr><td colSpan={8} className="px-4 py-12 text-center text-zinc-500">{profiles.length === 0 ? <>Chưa có thông số nào. Bấm <b className="text-zinc-300">“Nạp bộ mẫu tham khảo”</b> để có sẵn thông số chung cho PLA, PETG, ABS, ASA, TPU, PA, PC rồi chỉnh theo thực tế.</> : 'Không có thông số phù hợp bộ lọc.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-zinc-500">Bộ mẫu chỉ là giá trị tham khảo chung, không thay hướng dẫn của nhà sản xuất in trên cuộn nhựa. Luôn thử một mẫu nhỏ khi đổi hãng hoặc đổi máy.</p>

      {f && (
        <Modal title={f.id ? 'Sửa thông số in' : 'Thêm thông số in'} onClose={() => setF(null)} wide>
          <div className="space-y-5 text-sm">
            <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-3"><legend className="px-2 text-zinc-300">Nhựa</legend>
              <Field label="Loại nhựa"><select value={f.material} onChange={(e) => set('material', e.target.value)} className={inp}>{MATERIALS.map((m) => <option key={m}>{m}</option>)}</select></Field>
              <Field label="Hãng (trống = dùng chung)"><input list="pp-brands" value={f.brand} onChange={(e) => set('brand', e.target.value)} placeholder="eSUN, Bambu Lab…" className={inp} /></Field>
              <Field label="Dòng sản phẩm"><input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="PLA+, Basic, Silk…" className={inp} /></Field>
              <Field label="Màu (trống = mọi màu)"><select value={f.color} onChange={(e) => set('color', e.target.value)} className={inp}><option value="">— mọi màu —</option>{colors.map((c) => <option key={c.id}>{c.name}</option>)}</select></Field>
              <Field label="Đường kính sợi (mm)"><select value={f.diameter} onChange={(e) => set('diameter', e.target.value)} className={inp}><option>1.75</option><option>2.85</option></select></Field>
              {N('density', 'Tỉ trọng (g/cm³)', '1.24', { step: 0.01 })}
              <datalist id="pp-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>
            </fieldset>

            <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-3"><legend className="px-2 text-zinc-300">Nhiệt độ (°C)</legend>
              {N('nozzleMin', 'Đầu phun – tối thiểu')}{N('nozzle', 'Đầu phun – khuyến nghị')}{N('nozzleMax', 'Đầu phun – tối đa')}{N('bed', 'Bàn in')}{N('chamber', 'Buồng (nếu có)')}
              <Field label="Buồng kín"><select value={f.enclosure} onChange={(e) => set('enclosure', e.target.value)} className={inp}>{Object.entries(ENCLOSURE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            </fieldset>

            <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-3"><legend className="px-2 text-zinc-300">Tốc độ, làm mát, retract</legend>
              {N('speed', 'Tốc độ in (mm/s)')}{N('fan', 'Quạt làm mát (%)')}{N('flow', 'Flow (%)')}{N('retractDist', 'Retract – khoảng (mm)', '', { step: 0.1 })}{N('retractSpeed', 'Retract – tốc độ (mm/s)')}
              <Field label="Mặt bàn / keo"><input value={f.plate || ''} onChange={(e) => set('plate', e.target.value)} placeholder="PEI, keo…" className={inp} /></Field>
            </fieldset>

            <fieldset className="grid gap-3 rounded-xl border border-white/10 p-4 sm:grid-cols-3"><legend className="px-2 text-zinc-300">Sấy nhựa (chống ẩm)</legend>{N('dryTemp', 'Nhiệt độ sấy (°C)')}{N('dryHours', 'Thời gian sấy (giờ)', '', { step: 0.5 })}<label className="flex items-center gap-2 self-end pb-2 text-zinc-300"><input type="checkbox" checked={!!f.tested} onChange={(e) => set('tested', e.target.checked)} className="accent-orange-500" />Đã thử in thực tế</label></fieldset>

            <fieldset className="space-y-2 rounded-xl border border-white/10 p-4"><legend className="px-2 text-zinc-300">Chỉnh riêng theo máy (tuỳ chọn)</legend>
              {(f.overrides || []).map((o, i) => (
                <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  <select aria-label="Máy" value={o.printer} onChange={(e) => set('overrides', f.overrides.map((x, j) => (j === i ? { ...x, printer: e.target.value } : x)))} className={`${inp} sm:col-span-2`}>{printers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
                  {[['nozzle', 'Đầu phun °C'], ['bed', 'Bàn °C'], ['speed', 'Tốc độ']].map(([k, l]) => <input key={k} type="number" aria-label={`${l} theo máy`} placeholder={l} value={o[k] ?? ''} onChange={(e) => set('overrides', f.overrides.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} className={inp} />)}
                  <button type="button" onClick={() => set('overrides', f.overrides.filter((_, j) => j !== i))} className="text-zinc-500 hover:text-red-400">Xóa</button>
                </div>))}
              <button type="button" disabled={printers.length === 0 || (f.overrides || []).length >= printers.length} onClick={() => set('overrides', [...(f.overrides || []), { printer: printers.find((p) => !(f.overrides || []).some((o) => o.printer === p.id))?.id || printers[0]?.id, nozzle: '', bed: '', speed: '', note: '' }])} className="text-accent disabled:opacity-40">+ Thêm thông số riêng cho một máy</button>
              <p className="text-xs text-zinc-500">Ô để trống sẽ dùng thông số chung ở trên.</p>
            </fieldset>

            <Field label="Ghi chú"><textarea rows={2} value={f.notes || ''} onChange={(e) => set('notes', e.target.value)} placeholder="Dễ bị stringing, nên sấy trước khi in, dùng keo cho mẫu lớn…" className={inp} /></Field>

            <fieldset className="space-y-2 rounded-xl border border-white/10 p-4"><legend className="px-2 text-zinc-300">Nhật ký tinh chỉnh</legend>
              <div className="flex gap-2"><input value={logText} onChange={(e) => setLogText(e.target.value)} placeholder="VD: giảm nhiệt 5°C hết stringing, tăng quạt lên 70%" aria-label="Ghi chú tinh chỉnh" className={inp} />
                <button type="button" onClick={() => { if (!logText.trim()) return; set('log', [...(f.log || []), { t: Date.now(), text: logText.trim() }].slice(-50)); setLogText('') }} className={`${btn2} whitespace-nowrap`}>Ghi lại</button></div>
              {(f.log || []).length > 0 && <ul className="space-y-1 text-xs text-zinc-400">{[...f.log].reverse().map((l, i) => <li key={i} className="flex gap-2"><span className="shrink-0 text-zinc-600">{new Date(l.t).toLocaleDateString('vi-VN')}</span>{l.text}</li>)}</ul>}
            </fieldset>

            {warns.length > 0 && <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-amber-100"><p className="font-semibold">⚠ Lưu ý với máy của bạn:</p><ul className="mt-1 space-y-0.5 text-xs">{warns.map((w) => <li key={w}>• {w}</li>)}</ul></div>}
            {errs.length > 0 && <ul className="space-y-0.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{errs.map((e) => <li key={e}>• {e}</li>)}</ul>}
            <div className="flex justify-end gap-2"><button onClick={() => setF(null)} className={btn2}>Hủy</button><button onClick={save} className={btn}>Lưu thông số</button></div>
          </div>
        </Modal>)}
    </div>
  )
}
