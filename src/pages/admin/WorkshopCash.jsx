import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { formatVND as $ } from '../../data/products.js'
import { useStore } from '../../lib/store.js'
import { downloadCSV } from '../../lib/export.js'
import { FIXED_CATS, inRange, presetRange } from '../../lib/finance.js'
import { EQUIPMENT_CATS, EQUITY_CAT, FINANCING_IN, LOAN_CAT, REPAY_CAT, loansOf } from '../../lib/loans.js'
import { ACCOUNTS, accountLabel, buildLedger, dueRecurring } from '../../lib/ledger.js'
import { num, today, uid } from '../../lib/workshop.js'
import DateRange from '../../components/DateRange.jsx'
import Rank from '../../components/Rank.jsx'
import { DataTable, Field, Modal, btn, btn2, inp, td } from '../../components/ui.jsx'

const CATS = { in: ['Thu đơn hàng', 'Thu khác', LOAN_CAT, EQUITY_CAT], out: ['Mua nhựa', 'Vật tư', 'Tiền điện', 'Phí sàn / ship', 'Thiết bị / linh kiện', 'Bảo trì máy', 'Quảng cáo', ...FIXED_CATS, REPAY_CAT, 'Khác'] }
// Gợi ý hiện dưới ô Danh mục để người dùng biết khoản đó được tính thế nào
const CAT_HINT = { [LOAN_CAT]: 'Tiền vay là tiền vào tài khoản nhưng KHÔNG tính vào doanh thu. Khoản vay được theo dõi ở tab "Khoản vay".', [EQUITY_CAT]: 'Vốn tự bổ sung (bạn bỏ thêm tiền vào kinh doanh) KHÔNG tính vào doanh thu.', [REPAY_CAT]: 'Chỉ nhập tiền GỐC. Trả nợ KHÔNG tính vào chi phí kinh doanh. Tiền lãi vay hãy ghi vào danh mục "Khác".', 'Thiết bị / linh kiện': 'Mua máy móc, thiết bị được thống kê RIÊNG, không tính vào chi phí kinh doanh / lợi nhuận.' }
const dmy = (d) => (d ? d.split('-').reverse().join('/') : '')
export const sumC = (a) => a.reduce((s, c) => s + c.amount, 0)
const monthNow = () => today().slice(0, 7)

/** Thu chi: sổ tiền (lọc theo ngày/loại/danh mục/tài khoản, sửa, nhân bản, xuất CSV, gồm tiền thu từ đơn web) và Chi phí định kỳ hàng tháng. */
export default function WorkshopCash() {
  const [wc, setCash] = useStore('wc'), [orders] = useStore('orders'), [recurring, setRec] = useStore('recurring')
  const [sp] = useSearchParams(), [tab, setTab] = useState(sp.get('tab') === 'loans' ? 'loans' : 'ledger'), [range, setRange] = useState(() => presetRange('month'))
  const [type, setType] = useState(''), [cat, setCat] = useState(''), [acc, setAcc] = useState(''), [q, setQ] = useState(''), [web, setWeb] = useState(true)
  const [f, setF] = useState(null), [r, setR] = useState(null), [msg, setMsg] = useState('')
  const set = (k, v) => setF((c) => ({ ...c, [k]: v }))

  const all = useMemo(() => buildLedger({ orders, wc }), [orders, wc])
  const loans = useMemo(() => loansOf(wc), [wc]), loanById = useMemo(() => Object.fromEntries(loans.map((l) => [l.id, l])), [loans]), activeLoans = loans.filter((l) => l.remaining > 0)
  const rows = useMemo(() => all.filter((x) => inRange(x.date, range[0], range[1]) && (web || x.src !== 'web') && (!type || x.type === type) && (!cat || x.cat === cat) && (!acc || x.account === acc)
    && (!q.trim() || `${x.cat} ${x.note}`.toLowerCase().includes(q.trim().toLowerCase()))), [all, range, web, type, cat, acc, q])
  const inn = sumC(rows.filter((x) => x.type === 'in')), out = sumC(rows.filter((x) => x.type === 'out'))
  const byCat = useMemo(() => { const m = {}; rows.filter((x) => x.type === 'out').forEach((x) => { m[x.cat] = (m[x.cat] || 0) + x.amount }); return Object.entries(m).map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v).slice(0, 6) }, [rows])
  const catOptions = [...new Set([...CATS.in, ...CATS.out, 'Thu đơn web', 'Hoàn tiền khách', ...all.map((x) => x.cat).filter(Boolean)])]

  const add = (t, cat, loanId) => setF({ type: t, date: today(), cat: cat || CATS[t][0], amount: '', note: '', account: 'cash', lender: '', loanId: loanId || (cat === REPAY_CAT ? activeLoans[0]?.id || '' : '') })
  // Đổi danh mục trong form: dọn các trường chỉ dùng cho vay/trả nợ; vào "Trả nợ vay" thì tự chọn khoản vay còn nợ đầu tiên (tên khác `setCat` vì trang đã có bộ lọc danh mục dùng tên đó)
  const chooseCat = (c) => setF((cur) => ({ ...cur, cat: c, lender: c === LOAN_CAT ? cur.lender || '' : '', loanId: c === REPAY_CAT ? (cur.loanId && loanById[cur.loanId] ? cur.loanId : activeLoans[0]?.id || '') : '' }))
  const edit = (x) => setF({ ...x.raw, account: x.raw.account || 'cash', amount: x.raw.amount })
  const save = () => {
    if (!(num(f.amount) > 0)) return alert('Nhập số tiền lớn hơn 0.')
    if (!f.date) return alert('Chọn ngày.')
    const before = f.id ? wc.find((y) => y.id === f.id) : null, amt = num(f.amount)
    if (f.type === 'in' && f.cat === LOAN_CAT) {   // khoản vay: cần người cho vay; không được sửa số tiền vay thấp hơn số đã trả
      if (!(f.lender || '').trim()) return alert('Nhập tên người cho vay.')
      const l = f.id ? loanById[f.id] : null
      if (l && amt < l.repaid) return alert(`Khoản vay này đã trả ${$(l.repaid)}, không thể sửa số tiền vay thấp hơn số đã trả.`)
    }
    if (before && before.cat === LOAN_CAT && f.cat !== LOAN_CAT && loanById[before.id]?.repayments.length) return alert('Khoản vay này đã có lần trả nợ nên không thể đổi sang danh mục khác. Hãy xóa các lần trả nợ trước.')
    if (f.type === 'out' && f.cat === REPAY_CAT) {   // trả nợ: phải chọn khoản vay; không trả quá số còn nợ
      const l = loanById[f.loanId]; if (!l) return alert('Chọn khoản vay cần trả nợ. Nếu chưa có khoản vay nào, hãy thêm ở danh mục Thu → Vốn vay trước.')
      const own = before && before.loanId === f.loanId ? num(before.amount) : 0, room = l.remaining + own
      if (amt > room) return alert(`Số tiền trả (${$(amt)}) lớn hơn số còn nợ của khoản vay này (${$(room)}).\nChỉ nhập tiền gốc; tiền lãi vay hãy ghi vào danh mục "Khác".`)
    }
    const e = { ...f, amount: amt, note: f.note.trim() }
    if (!(e.type === 'in' && e.cat === LOAN_CAT)) delete e.lender; else e.lender = e.lender.trim()
    if (!(e.type === 'out' && e.cat === REPAY_CAT)) delete e.loanId
    setCash((c) => (e.id ? c.map((y) => (y.id === e.id ? { ...y, ...e } : y)) : [...c, { ...e, id: uid('c') }])); setF(null)
  }
  const clone = (x) => setF({ ...x.raw, id: undefined, date: today(), recurId: undefined, recurMonth: undefined, orderId: undefined })
  const del = (x) => {
    const l = loanById[x.id]
    if (l && l.repayments.length) return alert(`Khoản vay của "${l.lender}" đã có ${l.repayments.length} lần trả nợ. Hãy xóa các lần trả nợ trước rồi mới xóa khoản vay.`)
    if (confirm(l ? `Xóa khoản vay ${$(l.amount)} của "${l.lender}"?` : 'Xoá khoản này?')) setCash((c) => c.filter((y) => y.id !== x.id))
  }
  const exportCsv = () => downloadCSV('thu-chi.csv', [['Ngày', 'Loại', 'Danh mục', 'Tài khoản', 'Ghi chú', 'Số tiền', 'Nguồn'], ...rows.map((x) => [x.date, x.type === 'in' ? 'Thu' : 'Chi', x.cat, accountLabel(x.account), x.note, x.amount, x.src === 'web' ? 'Đơn web (tự động)' : 'Nhập tay'])])

  /* ---- Chi phí định kỳ ---- */
  const due = useMemo(() => dueRecurring(recurring, wc), [recurring, wc])
  const monthly = recurring.filter((x) => x.active).reduce((t, x) => t + num(x.amount), 0)
  const postDue = () => { setCash((c) => [...c, ...due.map(({ r: x, m, date }) => ({ id: uid('c'), date, type: 'out', cat: x.cat, amount: num(x.amount), note: `${x.name} (định kỳ ${m})`, account: x.account || 'bank', recurId: x.id, recurMonth: m }))]); setMsg(`Đã ghi ${due.length} khoản chi định kỳ vào sổ.`) }
  const newRec = () => setR({ name: '', cat: FIXED_CATS[0], amount: '', day: 1, account: 'bank', from: monthNow(), active: true })
  const saveRec = () => {
    if (!r.name.trim()) return alert('Nhập tên khoản chi.'); if (!(num(r.amount) > 0)) return alert('Nhập số tiền lớn hơn 0.')
    const e = { ...r, name: r.name.trim(), amount: num(r.amount), day: Math.min(28, Math.max(1, Math.round(num(r.day)) || 1)) }
    setRec((c) => (e.id ? c.map((y) => (y.id === e.id ? e : y)) : [...c, { ...e, id: uid('r') }])); setR(null)
  }
  const chip = (on) => `rounded-full px-4 py-1.5 text-sm ${on ? 'bg-accent font-semibold text-ink-950' : 'bg-white/10 text-zinc-300 hover:bg-white/20'}`

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto font-display text-3xl font-bold text-white">Thu chi</h1>
        <button onClick={() => add('in')} className={btn}>+ Khoản thu</button><button onClick={() => add('out')} className={btn2}>+ Khoản chi</button>
      </div>
      <div className="flex gap-2"><button onClick={() => setTab('ledger')} className={chip(tab === 'ledger')}>Sổ thu chi</button><button onClick={() => setTab('loans')} className={chip(tab === 'loans')}>Khoản vay{activeLoans.length > 0 && <b className="ml-1.5 rounded-full bg-amber-500 px-1.5 text-xs text-ink-950">{activeLoans.length}</b>}</button><button onClick={() => setTab('recurring')} className={chip(tab === 'recurring')}>Chi phí định kỳ{due.length > 0 && <b className="ml-1.5 rounded-full bg-red-500 px-1.5 text-xs text-white">{due.length}</b>}</button></div>
      {msg && <p className="rounded-lg bg-accent/10 p-3 text-sm text-accent">{msg}</p>}

      {tab === 'ledger' && (
        <>
          <div className="space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-4">
            <DateRange value={range} onChange={setRange} />
            <div className="flex flex-wrap items-center gap-2">
              <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Lọc theo loại" className={`${inp} w-32`}><option value="">Thu + Chi</option><option value="in">Chỉ thu</option><option value="out">Chỉ chi</option></select>
              <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Lọc theo danh mục" className={`${inp} w-48`}><option value="">Mọi danh mục</option>{catOptions.map((c) => <option key={c}>{c}</option>)}</select>
              <select value={acc} onChange={(e) => setAcc(e.target.value)} aria-label="Lọc theo tài khoản" className={`${inp} w-40`}><option value="">Mọi tài khoản</option>{ACCOUNTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm ghi chú…" aria-label="Tìm trong sổ" className={`${inp} w-48`} />
              <label className="flex items-center gap-1.5 text-xs text-zinc-300"><input type="checkbox" checked={web} onChange={(e) => setWeb(e.target.checked)} className="accent-orange-500" />Gồm tiền thu từ đơn web (tự động)</label>
              <button onClick={exportCsv} className={`${btn2} ml-auto`}>Xuất Excel (CSV)</button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[['Tổng thu', $(inn), 'text-emerald-400'], ['Tổng chi', $(out), 'text-red-400'], ['Chênh lệch', $(inn - out), inn - out < 0 ? 'text-red-400' : 'text-white'], ['Số khoản', rows.length, 'text-white']].map(([l, v, c]) => <div key={l} className="rounded-xl border border-white/10 bg-ink-800 p-4"><p className="text-sm text-zinc-400">{l}</p><p className={`mt-1 font-display text-2xl font-bold ${c}`}>{v}</p></div>)}
          </div>
          {(() => { const sumR = (f) => rows.filter(f).reduce((t, x) => t + x.amount, 0), fin = sumR((x) => x.type === 'in' && FINANCING_IN.includes(x.cat)), rep = sumR((x) => x.type === 'out' && x.cat === REPAY_CAT), eq = sumR((x) => x.type === 'out' && EQUIPMENT_CATS.includes(x.cat)); return (fin || rep || eq) ? <p className="rounded-xl bg-ink-800 p-3 text-xs leading-relaxed text-zinc-400">Trong số trên: <b className="text-zinc-200">vay & vốn tự bổ sung {$(fin)}</b> · <b className="text-zinc-200">trả nợ vay {$(rep)}</b> · <b className="text-zinc-200">mua máy móc, thiết bị {$(eq)}</b>. Các khoản này <b>không tính vào doanh thu và lợi nhuận</b> (xem Tổng quan tài chính).</p> : null })()}
          {byCat.length > 0 && <div className="rounded-2xl border border-white/10 bg-ink-800 p-5"><p className="mb-3 text-sm text-zinc-400">Chi nhiều nhất theo danh mục</p><Rank rows={byCat} fmt={$} /></div>}
          <DataTable heads={['Ngày', 'Loại', 'Danh mục', 'Tài khoản', 'Ghi chú', 'Số tiền', '']} empty="Không có khoản nào trong bộ lọc.">
            {rows.map((x) => (
              <tr key={x.id}><td className={td}>{x.date.split('-').reverse().join('/')}</td><td className={`${td} ${x.type === 'in' ? 'text-emerald-400' : 'text-red-400'}`}>{x.type === 'in' ? 'Thu' : 'Chi'}</td>
                <td className={td}>{x.cat}{x.src === 'web' && <small className="block text-zinc-500">tự động từ đơn web</small>}{x.recur && <small className="block text-zinc-500">định kỳ</small>}{x.by && <small className="block text-zinc-500">ghi bởi {x.by}</small>}</td>
                <td className={td}>{accountLabel(x.account)}</td><td className={`${td} max-w-64 truncate`} title={x.note}>{x.cat === LOAN_CAT && x.raw?.lender ? <b className="text-sky-300">Vay của {x.raw.lender}{x.note ? ' · ' : ''}</b> : null}{x.cat === REPAY_CAT && loanById[x.raw?.loanId] ? <b className="text-sky-300">Trả nợ {loanById[x.raw.loanId].lender} (còn nợ {$(loanById[x.raw.loanId].remaining)}){x.note ? ' · ' : ''}</b> : null}{x.note}</td>
                <td className={`${td} whitespace-nowrap ${x.type === 'in' ? 'text-emerald-400' : 'text-red-400'}`}>{x.type === 'in' ? '+' : '−'}{$(x.amount)}</td>
                <td className={`${td} whitespace-nowrap text-right`}>{x.src === 'manual' ? <><button onClick={() => edit(x)} className="px-1.5 text-sm text-accent">Sửa</button><button onClick={() => clone(x)} className="px-1.5 text-sm text-zinc-400 hover:text-white">Nhân bản</button><button onClick={() => del(x)} className="px-1.5 text-sm text-zinc-500 hover:text-red-400">Xoá</button></> : <span className="text-xs text-zinc-600">sửa trong đơn</span>}</td></tr>))}
          </DataTable>
        </>)}

      {tab === 'loans' && (() => {
        const totAmount = loans.reduce((t, l) => t + l.amount, 0), totPaid = loans.reduce((t, l) => t + l.repaid, 0), totRem = loans.reduce((t, l) => t + l.remaining, 0)
        return (
          <div className="space-y-4">
            <p className="text-sm text-zinc-400">Mỗi khoản vay ghi rõ người cho vay, số tiền và ngày vay. Khi trả nợ, chọn đúng khoản vay ở danh mục <b className="text-white">Chi → Trả nợ vay</b> – số nợ còn lại tự cập nhật. Tiền vay và tiền trả nợ <b className="text-white">không tính vào doanh thu / chi phí kinh doanh</b>.</p>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[['Tổng đã vay', $(totAmount), 'text-white'], ['Đã trả', $(totPaid), 'text-emerald-400'], ['Nợ còn phải trả', $(totRem), totRem ? 'text-amber-300' : 'text-white'], ['Khoản đang vay', activeLoans.length, 'text-white']].map(([l, v, c]) => <div key={l} className="rounded-xl border border-white/10 bg-ink-800 p-4"><p className="text-sm text-zinc-400">{l}</p><p className={`mt-1 font-display text-2xl font-bold ${c}`}>{v}</p></div>)}
            </div>
            <div className="flex flex-wrap gap-2"><button onClick={() => add('in', LOAN_CAT)} className={btn}>+ Thêm khoản vay</button>{activeLoans.length > 0 && <button onClick={() => add('out', REPAY_CAT)} className={btn2}>+ Trả nợ</button>}</div>
            {loans.length === 0 ? <p className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-zinc-500">Chưa có khoản vay nào. Bấm “+ Thêm khoản vay” để ghi người cho vay, số tiền và ngày vay.</p> : (
              <ul className="space-y-3">{loans.map((l) => { const pct = l.amount ? Math.min(100, Math.round((l.repaid / l.amount) * 100)) : 0; return (
                <li key={l.id} className="rounded-2xl border border-white/10 bg-ink-800 p-5">
                  <div className="flex flex-wrap items-center gap-3"><h3 className="font-semibold text-white">{l.lender}</h3><span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${l.status === 'paid' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>{l.status === 'paid' ? 'Đã tất toán' : 'Đang vay'}</span><span className="text-xs text-zinc-500">Vay ngày {dmy(l.date)} · {accountLabel(l.account)}{l.note && ` · ${l.note}`}</span>
                    <span className="ml-auto flex gap-1">{l.remaining > 0 && <button onClick={() => add('out', REPAY_CAT, l.id)} className={`${btn} !px-3 !py-1.5 text-xs`}>Trả nợ</button>}<button onClick={() => edit({ raw: l.raw })} className="px-2 text-sm text-accent">Sửa</button><button onClick={() => del({ id: l.id })} className="px-2 text-sm text-zinc-500 hover:text-red-400">Xóa</button></span></div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-sm"><div><p className="text-xs text-zinc-500">Số tiền vay</p><b className="text-white">{$(l.amount)}</b></div><div><p className="text-xs text-zinc-500">Đã trả</p><b className="text-emerald-400">{$(l.repaid)}</b></div><div><p className="text-xs text-zinc-500">Còn nợ</p><b className={l.remaining ? 'text-amber-300' : 'text-zinc-400'}>{$(l.remaining)}</b></div></div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${l.status === 'paid' ? 'bg-emerald-400' : 'bg-accent'}`} style={{ width: `${pct}%` }} /></div><p className="mt-1 text-[11px] text-zinc-500">Đã trả {pct}%</p>
                  {l.repayments.length > 0 && (
                    <details className="mt-2 text-sm"><summary className="cursor-pointer text-zinc-400">Lịch sử trả nợ ({l.repayments.length} lần)</summary>
                      <ul className="mt-2 space-y-1">{l.repayments.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-lg bg-ink-900 px-3 py-2"><span className="text-zinc-400">{dmy(r.date)}</span><b className="text-red-300">−{$(r.amount)}</b><span className="text-xs text-zinc-500">{accountLabel(r.account)}{r.note && ` · ${r.note}`}</span><span className="ml-auto"><button onClick={() => edit({ raw: r })} className="px-1.5 text-accent">Sửa</button><button onClick={() => del({ id: r.id })} className="px-1.5 text-zinc-500 hover:text-red-400">Xóa</button></span></li>)}</ul></details>)}
                  {l.over && <p className="mt-2 text-xs text-red-300">Đã trả nhiều hơn số tiền vay – hãy kiểm tra lại các lần trả nợ.</p>}
                </li>) })}</ul>)}
          </div>) })()}

      {tab === 'recurring' && (
        <div className="space-y-4">
          <p className="text-sm text-zinc-400">Khai báo các khoản chi cố định mỗi tháng (thuê chỗ, internet, phần mềm, lương…). Khi tới ngày, bấm một nút để ghi vào sổ – hệ thống không tự ghi để tránh sai số. Các khoản này được tính vào <b className="text-white">chi phí cố định</b> và điểm hòa vốn ở Tổng quan tài chính.</p>
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-ink-800 p-4"><div><p className="text-xs text-zinc-500">Tổng chi phí cố định / tháng</p><b className="font-display text-2xl text-white">{$(monthly)}</b></div><button onClick={newRec} className={`${btn} ml-auto`}>+ Thêm khoản định kỳ</button></div>
          {due.length > 0 && (
            <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-100">
              <p className="font-semibold">Có {due.length} khoản đến hạn chưa ghi vào sổ ({$(due.reduce((t, d) => t + num(d.r.amount), 0))}):</p>
              <ul className="mt-1 space-y-0.5">{due.map((d) => <li key={d.r.id + d.m}>• {d.r.name} – {$(d.r.amount)} – {d.date.split('-').reverse().join('/')}</li>)}</ul>
              <button onClick={postDue} className={`${btn} mt-3`}>Ghi {due.length} khoản vào sổ</button>
            </div>)}
          <DataTable heads={['Khoản chi', 'Nhóm', 'Mỗi tháng', 'Ngày', 'Tài khoản', 'Từ tháng', 'Trạng thái', '']} empty="Chưa có khoản định kỳ nào. Thêm tiền thuê chỗ, internet… để biết điểm hòa vốn.">
            {recurring.map((x) => (
              <tr key={x.id} className={x.active ? '' : 'opacity-50'}><td className={`${td} font-medium text-white`}>{x.name}</td><td className={td}>{x.cat}</td><td className={td}>{$(x.amount)}</td><td className={td}>Ngày {x.day}</td><td className={td}>{accountLabel(x.account)}</td><td className={td}>{x.from || '—'}</td><td className={td}>{x.active ? 'Đang chạy' : 'Tạm dừng'}</td>
                <td className={`${td} whitespace-nowrap text-right`}><button onClick={() => setR(x)} className="px-1.5 text-sm text-accent">Sửa</button><button onClick={() => confirm(`Xóa khoản "${x.name}"? Các khoản đã ghi vào sổ vẫn giữ nguyên.`) && setRec((c) => c.filter((y) => y.id !== x.id))} className="px-1.5 text-sm text-zinc-500 hover:text-red-400">Xoá</button></td></tr>))}
          </DataTable>
        </div>)}

      {f && (
        <Modal title={`${f.id ? 'Sửa' : 'Thêm'} ${f.type === 'in' ? 'khoản thu' : 'khoản chi'}`} onClose={() => setF(null)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={f.type === 'in' && f.cat === LOAN_CAT ? 'Ngày vay' : 'Ngày'}><input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} className={inp} /></Field>
            <Field label="Loại"><select value={f.type} onChange={(e) => { set('type', e.target.value); chooseCat(CATS[e.target.value][0]) }} className={inp}><option value="in">Thu</option><option value="out">Chi</option></select></Field>
            <Field label="Danh mục"><select value={f.cat} onChange={(e) => chooseCat(e.target.value)} className={inp}>{[...new Set([...CATS[f.type], f.cat])].map((c) => <option key={c}>{c}</option>)}</select></Field>
            {CAT_HINT[f.cat] && <p className="rounded-lg bg-sky-500/10 p-2 text-xs text-sky-200 sm:col-span-2">{CAT_HINT[f.cat]}</p>}
            {f.type === 'in' && f.cat === LOAN_CAT && <div className="sm:col-span-2"><Field label="Người cho vay"><input list="lenders" value={f.lender || ''} onChange={(e) => set('lender', e.target.value)} placeholder="Tên người / tổ chức cho vay" className={inp} /></Field><datalist id="lenders">{[...new Set(loans.map((l) => l.lender))].map((n) => <option key={n} value={n} />)}</datalist></div>}
            {f.type === 'out' && f.cat === REPAY_CAT && (() => { const sel = loanById[f.loanId], own = f.id && wc.find((y) => y.id === f.id)?.loanId === f.loanId ? num(wc.find((y) => y.id === f.id).amount) : 0, room = sel ? sel.remaining + own : 0; return (
              <div className="space-y-1 sm:col-span-2"><Field label="Trả cho khoản vay nào"><select value={f.loanId || ''} onChange={(e) => set('loanId', e.target.value)} className={inp}><option value="">— chọn khoản vay —</option>{loans.filter((l) => l.remaining > 0 || l.id === f.loanId).map((l) => <option key={l.id} value={l.id}>{l.lender} · vay {dmy(l.date)} · {$(l.amount)} · còn nợ {$(l.remaining)}</option>)}</select></Field>
                {loans.length === 0 && <p className="text-xs text-amber-300">Chưa có khoản vay nào. Hãy thêm khoản vay ở Thu → Vốn vay trước.</p>}
                {sel && <p className="text-xs text-zinc-400">Còn nợ <b className="text-white">{$(room)}</b>{num(f.amount) > 0 && <> → sau khi trả còn <b className={room - num(f.amount) < 0 ? 'text-red-400' : 'text-emerald-400'}>{$(Math.max(0, room - num(f.amount)))}</b>{room - num(f.amount) < 0 && ' (trả quá số còn nợ!)'}</>}</p>}</div>) })()}
            <Field label="Tài khoản (tiền vào/ra ở đâu)"><select value={f.account || 'cash'} onChange={(e) => set('account', e.target.value)} className={inp}>{ACCOUNTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Số tiền (đ)"><input type="number" min="0" step="1000" value={f.amount} onChange={(e) => set('amount', e.target.value)} className={inp} autoFocus /></Field>
            <Field label="Ghi chú"><input value={f.note} onChange={(e) => set('note', e.target.value)} className={inp} /></Field>
          </div>
          <div className="mt-4 flex gap-2"><button onClick={save} className={btn}>Lưu</button><button onClick={() => setF(null)} className={btn2}>Đóng</button></div>
        </Modal>)}
      {r && (
        <Modal title={r.id ? 'Sửa khoản định kỳ' : 'Thêm khoản định kỳ'} onClose={() => setR(null)}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2"><Field label="Tên khoản chi"><input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="VD: Thuê mặt bằng, Gói internet" className={inp} autoFocus /></Field></div>
            <Field label="Nhóm"><select value={r.cat} onChange={(e) => setR({ ...r, cat: e.target.value })} className={inp}>{[...FIXED_CATS, 'Bảo trì máy', 'Quảng cáo', 'Khác'].map((c) => <option key={c}>{c}</option>)}</select></Field>
            <Field label="Số tiền mỗi tháng (đ)"><input type="number" min="0" step="1000" value={r.amount} onChange={(e) => setR({ ...r, amount: e.target.value })} className={inp} /></Field>
            <Field label="Ngày trả trong tháng (1–28)"><input type="number" min="1" max="28" value={r.day} onChange={(e) => setR({ ...r, day: e.target.value })} className={inp} /></Field>
            <Field label="Tài khoản"><select value={r.account || 'bank'} onChange={(e) => setR({ ...r, account: e.target.value })} className={inp}>{ACCOUNTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
            <Field label="Bắt đầu từ tháng"><input type="month" value={r.from || ''} onChange={(e) => setR({ ...r, from: e.target.value })} className={inp} /></Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-zinc-300"><input type="checkbox" checked={r.active} onChange={(e) => setR({ ...r, active: e.target.checked })} className="accent-orange-500" />Đang chạy</label>
          </div>
          <div className="mt-4 flex gap-2"><button onClick={saveRec} className={btn}>Lưu</button><button onClick={() => setR(null)} className={btn2}>Đóng</button></div>
        </Modal>)}
    </div>
  )
}
