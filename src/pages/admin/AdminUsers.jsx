import { useEffect, useState } from 'react'
import { useAuth } from '../../context/AuthContext.jsx'
import { logNote, supa, useStore } from '../../lib/store.js'
import { AREAS, LEVELS, lv, permSummary, PRESETS, ROLE_LABEL } from '../../lib/perms.js'
import { btn, btn2, DataTable, inp, Modal, td } from '../../components/ui.jsx'

const LV_CLS = ['border-white/10 text-zinc-500', 'border-sky-400/50 bg-sky-500/15 text-sky-200', 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200']

/** Bảng chọn quyền: mỗi khu 3 mức (Không vào / Chỉ xem / Được sửa) + mẫu chọn nhanh */
function PermModal({ u, onSave, onClose }) {
  const [p, setP] = useState(() => ({ ...(u.perms || {}) }))
  const set = (k, v) => setP((c) => ({ ...c, [k]: v }))
  return (
    <Modal title={`Quyền của ${u.name || u.email}`} onClose={onClose} wide>
      <div className="space-y-4 text-sm">
        <div className="flex flex-wrap items-center gap-2"><span className="text-zinc-400">Chọn nhanh:</span>
          {PRESETS.map(([n, v]) => <button key={n} type="button" onClick={() => setP({ ...v })} className="rounded-full border border-white/15 px-3 py-1 text-xs text-white hover:border-accent hover:text-accent">{n}</button>)}
          <button type="button" onClick={() => setP({})} className="rounded-full px-3 py-1 text-xs text-zinc-500 hover:text-red-400">Bỏ hết</button></div>
        <div className="divide-y divide-white/5 rounded-xl border border-white/10">
          {AREAS.map((a) => (
            <div key={a.key} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <div className="min-w-48 flex-1"><p className="font-medium text-white">{a.label}</p><p className="text-xs text-zinc-500">{a.hint}</p></div>
              <div className="flex gap-1">{LEVELS.map(([v, l]) => (
                <button key={v} type="button" onClick={() => set(a.key, v)} className={`rounded-lg border px-3 py-1.5 text-xs ${lv(p, a.key) === v ? LV_CLS[v] + ' font-semibold' : 'border-white/10 text-zinc-400 hover:text-white'}`}>{l}</button>))}</div>
            </div>))}
        </div>
        <ul className="list-disc space-y-1 pl-5 text-xs text-zinc-500">
          <li>Người dùng, Cài đặt và Nhật ký thao tác luôn chỉ admin vào được.</li>
          <li>Không có quyền Tài chính thì không xem được Tổng quan, thu chi, báo cáo, giá vốn. Các khoản tự động (tiền thu khi in xong, tiền mua nhựa khi nhập kho) vẫn được ghi vào sổ.</li>
          <li>Thao tác tự động đụng sang khu khác vẫn chạy, ví dụ thợ in bấm Hoàn thành thì kho tự trừ nhựa.</li>
          <li>Thành viên cần tải lại trang để nhận quyền mới.</li>
        </ul>
        <div className="flex justify-end gap-2"><button className={btn2} onClick={onClose}>Hủy</button>
          <button className={btn} onClick={() => onSave(Object.fromEntries(AREAS.map((a) => [a.key, lv(p, a.key)]).filter(([, v]) => v > 0)))}>Lưu quyền</button></div>
      </div>
    </Modal>
  )
}

const Row = ({ u, self, orders, onRole, onBan, onPerm, onDel }) => (
  <tr>
    <td className={`${td} font-medium text-white`}>{u.name || '—'}</td><td className={td}>{u.email}</td><td className={td}>{u.phone || '—'}</td>
    <td className={td}>{orders}</td>
    <td className={td}><select disabled={self} value={u.role} onChange={(e) => onRole(e.target.value)} className={`${inp} w-44`}>{Object.entries(ROLE_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></td>
    <td className={`${td} max-w-xs`}>{u.role === 'staff' ? <button onClick={onPerm} className="text-left text-xs text-accent hover:underline">{permSummary(u.perms)} ✎</button> : <span className="text-xs text-zinc-500">{u.role === 'admin' ? 'Toàn quyền' : '—'}</span>}</td>
    <td className={td}><button disabled={self} onClick={onBan} className={`rounded-full px-3 py-1 text-xs ${u.banned ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/20 text-emerald-300'}`}>{u.banned ? 'Đã khóa' : 'Hoạt động'}</button></td>
    <td className={td}>{!self && onDel && <button onClick={onDel} className="text-xs text-zinc-500 hover:text-red-400">Xóa</button>}</td>
  </tr>
)

/** Khung chung: lọc theo vai trò, tìm kiếm, hướng dẫn thêm thành viên, bảng chọn quyền */
function Users({ list, me, orders, patch, onDel }) {
  const [tab, setTab] = useState('all'), [q, setQ] = useState(''), [edit, setEdit] = useState(null)
  const cnt = (r) => list.filter((u) => u.role === r).length
  const shown = list.filter((u) => (tab === 'all' || u.role === tab) && (!q || `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q.toLowerCase())))
  const who = (u) => u.name || u.email
  const setRoleOf = (u, role) => {
    if (role === 'admin' && !confirm(`Cho ${who(u)} làm Admin? Admin vào được mọi thứ kể cả thu chi, cài đặt và phân quyền.`)) return
    patch(u, { role }, `Đổi vai trò ${who(u)}: ${ROLE_LABEL[u.role] || u.role} → ${ROLE_LABEL[role]}`)
    if (role === 'staff') setEdit({ ...u, role })
  }
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl font-bold text-white">Người dùng & quyền ({list.length})</h1>
      <div className="rounded-xl border border-white/10 bg-ink-900 p-4 text-sm text-zinc-300">
        <b className="text-white">Thêm thành viên xưởng:</b> nhờ người đó tự <b>đăng ký tài khoản</b> trên web (như khách). Sau đó tìm email của họ ở bảng dưới, đổi vai trò sang <b>Thành viên xưởng</b> rồi tick quyền. Mọi thao tác của admin và thành viên được ghi ở <b>Hệ thống → Nhật ký thao tác</b>.
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[['all', `Tất cả (${list.length})`], ['staff', `Thành viên (${cnt('staff')})`], ['admin', `Admin (${cnt('admin')})`], ['customer', `Khách (${cnt('customer')})`]].map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 text-sm ${tab === k ? 'bg-accent font-semibold text-onaccent' : 'bg-white/5 text-zinc-300 hover:bg-white/10'}`}>{l}</button>))}
        <div className="ml-auto w-64"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, email, SĐT…" className={inp} /></div>
      </div>
      <DataTable heads={['Tên', 'Email', 'SĐT', 'Đơn', 'Vai trò', 'Quyền', 'Trạng thái', '']} empty="Không có ai trong bộ lọc.">
        {shown.map((u) => <Row key={u.id} u={u} self={u.id === me.id} orders={orders.filter((o) => o.userId === u.id).length}
          onRole={(role) => setRoleOf(u, role)} onPerm={() => setEdit(u)}
          onBan={() => patch(u, { banned: !u.banned }, `${u.banned ? 'Mở khóa' : 'Khóa'} tài khoản ${who(u)}`)}
          onDel={onDel && (() => confirm(`Xóa ${u.email}?`) && onDel(u))} />)}
      </DataTable>
      {edit && <PermModal u={edit} onClose={() => setEdit(null)} onSave={(perms) => { patch(edit, { perms }, `Đặt quyền ${who(edit)}: ${permSummary(perms)}`); setEdit(null) }} />}
    </div>
  )
}

/** Chế độ server: đọc/sửa bảng profiles (xóa hẳn tài khoản làm trong Supabase → Authentication; ở đây dùng Khóa) */
function RemoteUsers() {
  const { user: me } = useAuth(), [orders] = useStore('orders'), [list, setList] = useState([])
  const load = async () => { const { data } = await supa.from('profiles').select('*').order('created_at'); setList(data || []) }
  useEffect(() => { load() }, [])
  const patch = async (u, d, note) => {
    const { error } = await supa.from('profiles').update(d).eq('id', u.id)
    if (error) return alert(/perms/.test(error.message) ? 'Chưa có cột quyền: hãy chạy supabase/migrations/008_staff_permissions.sql trong Supabase → SQL Editor.' : error.message)
    logNote('profiles', note); load()
  }
  return <Users list={list} me={me} orders={orders} patch={patch} />
}

function LocalUsers() {
  const { user: me } = useAuth(), [users, setUsers] = useStore('users'), [orders] = useStore('orders')
  const patch = (u, d, note) => { setUsers((c) => c.map((x) => (x.id === u.id ? { ...x, ...d } : x))); logNote('profiles', note) }
  return <Users list={users} me={me} orders={orders} patch={patch} onDel={(u) => setUsers((c) => c.filter((x) => x.id !== u.id))} />
}
export default supa ? RemoteUsers : LocalUsers
