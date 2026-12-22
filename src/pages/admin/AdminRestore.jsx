import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { logNote, supa, useStore } from '../../lib/store.js'
import { COL_LABEL } from '../../lib/perms.js'
import { btn, btn2, inp } from '../../components/ui.jsx'
import { Card } from './wui.jsx'

// Khôi phục dữ liệu (chỉ admin, chỉ bản online): đọc bảng records_history do migration 009 tạo; máy chủ tự giữ bản cũ 30 ngày.
const labelOf = (d = {}) => String(d.code || d.name || d.title || d.cust || d.customer?.name || d.label || d.note || d.cat || d.id || '').slice(0, 70)
const when = (t) => new Date(t).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })
const ago = (t) => { const m = Math.round((Date.now() - t) / 6e4); return m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : `${Math.round(m / 1440)} ngày trước` }
const KEYF = { status: 'trạng thái', qty: 'số lượng', total: 'tổng', price: 'giá', amount: 'số tiền', paid: 'đã thu', stock: 'tồn' }
const brief = (d = {}) => Object.entries(KEYF).filter(([k]) => d[k] != null && typeof d[k] !== 'object').map(([k, l]) => `${l}: ${typeof d[k] === 'number' ? d[k].toLocaleString('vi-VN') : d[k]}`).join(' · ')
const localInput = (t) => { const d = new Date(t - new Date().getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16) }
const need009 = (e) => (/records_history|rec_restore|schema cache|does not exist/i.test(e?.message || '') ? 'Chưa bật lịch sử thay đổi: hãy chạy supabase/migrations/009_records_history.sql trong Supabase → SQL Editor.' : e?.message || String(e))

/** Bản sao lưu trên máy tính xưởng (cầu nối tự tải mỗi đêm, báo về trong bản ghi _bridge) */
function BridgeBackup() {
  const [ptel] = useStore('ptel'), b = ptel.find((x) => x.id === '_bridge'), bk = b?.bk
  return (
    <Card title="Bản sao lưu trên máy tính xưởng">
      {!b ? <p className="text-sm text-zinc-400">Chưa thấy cầu nối máy in chạy. Cầu nối (trên máy tính xưởng) tự tải toàn bộ dữ liệu về máy mỗi đêm và giữ 30 bản gần nhất.</p>
        : !bk ? <p className="text-sm text-amber-300">Cầu nối đang chạy (bản {b.v}) nhưng chưa báo sao lưu – cần cập nhật cầu nối lên bản mới (chạy lại cai-dat hoặc khởi động lại).</p>
        : <div className="space-y-1 text-sm text-zinc-300">
          <p>Lần gần nhất: <b className={bk.err ? 'text-red-400' : 'text-white'}>{bk.at ? `${when(bk.at)} (${ago(bk.at)})` : '—'}</b>{bk.err ? <span className="text-red-300"> · lỗi: {bk.err}</span> : bk.n ? <> · {bk.n.toLocaleString('vi-VN')} bản ghi · {(bk.size / 1048576).toFixed(1)} MB</> : null}</p>
          <p className="text-xs text-zinc-500">Máy {b.host} · thư mục <code className="text-zinc-300">cau-noi-may-in\sao-luu\</code> · đang giữ {bk.files ?? '—'} bản. Muốn lấy lại: Tài chính → Giá vốn & sao lưu → "Nhập file sao lưu" rồi chọn file trong thư mục đó.</p>
          {bk.at && Date.now() - bk.at > 2 * 864e5 && <p className="text-xs text-amber-300">Đã hơn 2 ngày chưa có bản mới – kiểm tra máy tính xưởng có bật và cầu nối có chạy không.</p>}
        </div>}
    </Card>
  )
}

/** Hệ thống → Khôi phục dữ liệu */
export default function AdminRestore() {
  const [tab, setTab] = useState('delete'), [col, setCol] = useState(''), [q, setQ] = useState(''), [rows, setRows] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState('')
  const [names, setNames] = useState({}), [open, setOpen] = useState(null)
  const [at, setAt] = useState(() => localInput(Date.now() - 36e5)), [atCol, setAtCol] = useState(''), [prev, setPrev] = useState(null), [busy, setBusy] = useState(false)
  const load = async () => {
    if (!supa) return
    let qy = supa.from('records_history').select('hid,collection,id,op,data,changed_at,changed_by').eq('op', tab === 'delete' ? 'delete' : 'update').order('changed_at', { ascending: false }).limit(300)
    if (col) qy = qy.eq('collection', col)
    const { data, error } = await qy
    if (error) { setErr(need009(error)); setRows([]) } else { setErr(''); setRows(data) }
  }
  useEffect(() => { if (tab !== 'time') load() }, [tab, col])
  useEffect(() => { supa?.from('profiles').select('id,name,email').then(({ data }) => setNames(Object.fromEntries((data || []).map((p) => [p.id, p.name || p.email])))) }, [])
  const shown = useMemo(() => (rows || []).filter((r) => !q || `${labelOf(r.data)} ${r.id}`.toLowerCase().includes(q.toLowerCase())), [rows, q])
  const restoreOne = async (r) => {
    if (!confirm(`${r.op === 'delete' ? 'Tạo lại' : 'Đưa về bản cũ'}: ${COL_LABEL[r.collection] || r.collection} "${labelOf(r.data)}" (lưu lúc ${when(r.changed_at)})?`)) return
    const { error } = await supa.rpc('rec_restore_version', { p_hid: r.hid })
    if (error) return alert(need009(error))
    logNote('records', `Khôi phục ${COL_LABEL[r.collection] || r.collection} "${labelOf(r.data)}" về bản lúc ${when(r.changed_at)}`)
    setMsg(`Đã khôi phục "${labelOf(r.data)}". Mọi máy đang mở web sẽ tự cập nhật.`); load()
  }
  const runAt = async (dry) => {
    const t = new Date(at); if (isNaN(t)) return alert('Chọn ngày giờ.')
    if (!dry && !confirm(`Đưa ${atCol ? `"${COL_LABEL[atCol]}"` : 'TOÀN BỘ dữ liệu'} về đúng lúc ${t.toLocaleString('vi-VN')}?\n\nSẽ lấy lại ${prev?.restore ?? '?'} món và xóa ${prev?.delete ?? '?'} món tạo sau thời điểm đó. Làm xong vẫn có thể khôi phục ngược lại.`)) return
    setBusy(true)
    const { data, error } = await supa.rpc('rec_restore_at', { p_col: atCol || null, p_at: t.toISOString(), p_dry: dry }); setBusy(false)
    if (error) return alert(need009(error))
    if (dry) return setPrev(data)
    logNote('records', `Đưa ${atCol ? COL_LABEL[atCol] : 'toàn bộ dữ liệu'} về lúc ${t.toLocaleString('vi-VN')} (lấy lại ${data.restore}, xóa ${data.delete})`)
    setPrev(null); setMsg(`Xong: lấy lại ${data.restore} món, xóa ${data.delete} món tạo sau thời điểm đó.`)
  }
  const chip = (on) => `rounded-full px-4 py-1.5 text-sm ${on ? 'bg-accent font-semibold text-onaccent' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`
  const colSelect = (v, set, all) => <select value={v} onChange={(e) => set(e.target.value)} className={inp}><option value="">{all}</option>{Object.entries(COL_LABEL).filter(([k]) => k !== 'profiles' && k !== 'records').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>

  if (!supa) return (
    <div className="space-y-4"><h1 className="font-display text-3xl font-bold text-white">Khôi phục dữ liệu</h1>
      <p className="text-zinc-400">Chế độ 1 máy (demo) lưu dữ liệu trong trình duyệt nên không có lịch sử trên máy chủ. Hãy dùng <Link to="/admin/costing" className="text-accent">Giá vốn & sao lưu → Xuất file sao lưu</Link> thường xuyên.</p></div>)
  return (
    <div className="space-y-5">
      <div><h1 className="font-display text-3xl font-bold text-white">Khôi phục dữ liệu</h1>
        <p className="mt-1 text-sm text-zinc-400">Máy chủ tự giữ bản cũ mỗi khi dữ liệu bị sửa hoặc xóa, trong <b className="text-white">30 ngày</b>. Khôi phục cũng được ghi lại, nên lỡ khôi phục nhầm vẫn lấy lại được.</p></div>
      {msg && <p className="rounded-lg bg-emerald-500/10 p-3 text-sm text-emerald-300">{msg}</p>}
      {err && <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-200">{err}</p>}
      <BridgeBackup />
      <div className="flex flex-wrap gap-2">{[['delete', 'Vừa bị xóa'], ['update', 'Lịch sử sửa'], ['time', 'Đưa về một thời điểm']].map(([k, l]) => <button key={k} onClick={() => { setTab(k); setOpen(null) }} className={chip(tab === k)}>{l}</button>)}</div>

      {tab !== 'time' ? (<>
        <div className="flex flex-wrap items-center gap-2"><div className="w-52">{colSelect(col, setCol, 'Mọi phần')}</div><div className="w-64"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, mã đơn…" className={inp} /></div><button onClick={load} className={btn2}>Tải lại</button></div>
        {rows == null ? <p className="text-sm text-zinc-500">Đang tải…</p> : !shown.length ? <p className="rounded-xl border border-white/10 bg-ink-900 p-6 text-center text-zinc-500">{tab === 'delete' ? 'Không có gì bị xóa trong 30 ngày qua (theo bộ lọc).' : 'Chưa có lần sửa nào (theo bộ lọc).'}</p> : (
          <ul className="space-y-2">{shown.map((r) => (
            <li key={r.hid} className="rounded-xl border border-white/10 bg-ink-900 px-4 py-3 text-sm">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-zinc-300">{COL_LABEL[r.collection] || r.collection}</span>
                <b className="text-white">{labelOf(r.data)}</b>
                <span className="text-xs text-zinc-500">{tab === 'delete' ? 'bị xóa' : 'bản trước khi sửa'} lúc {when(r.changed_at)} ({ago(new Date(r.changed_at).getTime())}){r.changed_by ? ` · bởi ${names[r.changed_by] || 'tài khoản khác'}` : ' · bởi cầu nối / hệ thống'}</span>
                <span className="ml-auto flex gap-2"><button onClick={() => setOpen(open === r.hid ? null : r.hid)} className="text-xs text-zinc-400 hover:text-white">{open === r.hid ? 'Ẩn' : 'Xem'}</button><button onClick={() => restoreOne(r)} className={`${btn} !px-3 !py-1.5 text-xs`}>{tab === 'delete' ? 'Khôi phục' : 'Lấy lại bản này'}</button></span>
              </div>
              {brief(r.data) && <p className="mt-1 text-xs text-zinc-400">{brief(r.data)}</p>}
              {open === r.hid && <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-black/40 p-3 text-[11px] text-zinc-300">{JSON.stringify(r.data, null, 1)}</pre>}
            </li>))}</ul>)}
        {rows?.length === 300 && <p className="text-xs text-zinc-500">Đang hiện 300 dòng mới nhất – chọn một phần cụ thể để xem thêm.</p>}
      </>) : (
        <Card title="Đưa dữ liệu về đúng một thời điểm">
          <p className="mb-3 text-sm text-zinc-400">Dùng khi lỡ tay làm hỏng nhiều thứ một lúc (nhập nhầm file, xóa hàng loạt…). Chọn phần dữ liệu và thời điểm <b className="text-white">trước khi</b> xảy ra sự cố. Bấm "Xem trước" để biết sẽ thay đổi bao nhiêu món rồi mới làm thật.</p>
          <div className="grid gap-3 sm:grid-cols-[14rem_14rem_auto] sm:items-end">
            <label className="text-sm text-zinc-400">Phần dữ liệu{colSelect(atCol, (v) => { setAtCol(v); setPrev(null) }, 'Tất cả (trừ số liệu máy in)')}</label>
            <label className="text-sm text-zinc-400">Thời điểm<input type="datetime-local" value={at} min={localInput(Date.now() - 30 * 864e5)} max={localInput(Date.now())} onChange={(e) => { setAt(e.target.value); setPrev(null) }} className={inp} /></label>
            <div className="flex gap-2"><button disabled={busy} onClick={() => runAt(true)} className={btn2}>Xem trước</button>{prev && <button disabled={busy || !(prev.restore + prev.delete)} onClick={() => runAt(false)} className={btn}>Khôi phục</button>}</div>
          </div>
          {prev && <p className="mt-3 rounded-lg bg-sky-500/10 p-3 text-sm text-sky-200">{prev.restore + prev.delete ? <>Sẽ <b>lấy lại {prev.restore} món</b> về như lúc đó và <b>xóa {prev.delete} món</b> được tạo sau thời điểm đó. Những thay đổi hợp lệ sau thời điểm này (đơn mới, tiền mới thu…) cũng sẽ bị đưa về – nên chọn đúng phần dữ liệu bị hỏng.</> : 'Không có gì thay đổi sau thời điểm này.'}</p>}
        </Card>)}
    </div>
  )
}
