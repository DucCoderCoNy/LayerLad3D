import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BANKS } from '../../data/banks.js'
import { resetAll, seedRemote, supa, getStore, write, useStore } from '../../lib/store.js'
import { qrUrl } from '../../lib/payments.js'
import { checkImageStorage } from '../../lib/upload.js'
import StorageErrorHelp from '../../components/StorageErrorHelp.jsx'
import TelegramBox from './TelegramBox.jsx'
import SepayBox from './SepayBox.jsx'
import { RULE_DEFAULTS } from '../../lib/rules.js'
import { CHANNELS } from '../../lib/channelOrders.js'
import { SHIPPING_PROVIDERS } from '../../lib/payments.js'
import { parseList } from '../../lib/lists.js'
import { TEMPLATE_DEFS, TEMPLATE_VARS, fillTemplate, templateVars } from '../../lib/orderTools.js'
import { useAuth } from '../../context/AuthContext.jsx'
import { Field, btn, btn2, inp } from '../../components/ui.jsx'
import { formatVND } from '../../data/products.js'
import { PRINT_NOTE_DEFAULT } from '../../lib/product.js'
import SeasonSettings from './SeasonSettings.jsx'
import LoyalStats from './LoyalStats.jsx'
import { dvhc, loadDvhc } from '../../lib/addr.js'

const TABS = [['shop', 'Cửa hàng'], ['price', 'Giá in'], ['rules', 'Quy tắc & cảnh báo'], ['msg', 'Tin nhắn mẫu'], ['account', 'Tài khoản & dữ liệu']]
// Các phần của trang bán hàng: mở riêng từ menu "Quản lý trang bán hàng" (<AdminSettings only="look" />…)
export const SHOP_PARTS = { look: 'Giao diện trang bán hàng', notice: 'Thông báo & mở bán', pay: 'Thanh toán & giao hàng', loyal: 'Khách thân thiết & mua nhiều' }
const tabName = (k) => SHOP_PARTS[k] || TABS.find((t) => t[0] === k)?.[1] || k

// Khóa lồng nhau viết dạng "nhóm|khóa" (vì tên khóa con có thể chứa dấu chấm, vd layerMult|0.12)
const getK = (o, k) => { const [a, b] = k.split('|'); return b === undefined ? o[a] : o[a]?.[b] }
const setK = (o, k, v) => { const [a, b] = k.split('|'); return b === undefined ? { ...o, [a]: v } : { ...o, [a]: { ...(o[a] || {}), [b]: v } } }
const noAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toUpperCase()
const isUrl = (u) => { try { return /^https?:$/.test(new URL(u).protocol) } catch { return false } }

const SAMPLE = { id: 'DH123ABC', createdAt: Date.now(), status: 'new', total: 185000, subtotal: 160000, ship: 25000, discount: 0, customer: { name: 'Minh', phone: '0900000000', payment: 'bank' }, items: [{ name: 'Móc khóa tên Alex', color: 'Đen', qty: 2 }, { name: 'In theo yêu cầu: gia-do.stl', color: 'Trắng', qty: 1, cfg: { estimate: true } }], trackingCode: 'GHN123456', shipProvider: 'GHN', trackingUrl: 'https://donhang.ghn.vn/?order_code=GHN123456' }

// Phải khai báo NGOÀI hàm render, nếu không mỗi lần gõ phím ô nhập bị tạo lại và mất con trỏ
const Group = ({ title, hint, children, wide }) => <fieldset className={`space-y-3 rounded-2xl border border-white/10 bg-ink-800 p-5 ${wide ? 'xl:col-span-2' : ''}`}><legend className="px-2 font-semibold text-accent">{title}</legend>{children}{hint && <p className="text-xs text-zinc-500">{hint}</p>}</fieldset>

/** Cài đặt hệ thống chia thành các tab. Mọi thay đổi chỉ áp dụng khi bấm "Lưu cài đặt"; có kiểm tra dữ liệu trước khi lưu và cảnh báo nếu rời trang khi chưa lưu. */
export default function AdminSettings({ only }) {
  const [st, setSt] = useStore('settings'), [users, setUsers] = useStore('users')
  const { user, logout } = useAuth()
  const [f, setF] = useState(st), [tab, setTab] = useState(only || 'shop'), [errs, setErrs] = useState([]), [saved, setSaved] = useState(false)
  const dirty = useMemo(() => JSON.stringify(f) !== JSON.stringify(st), [f, st])
  const set = (k, v) => { setSaved(false); setF((c) => setK(c, k, v)) }
  useEffect(() => { if (!dirty) return; const h = (e) => { e.preventDefault(); e.returnValue = '' }; window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h) }, [dirty])

  const validate = () => {
    const e = [], add = (tab, msg) => e.push({ tab, msg })
    if (!f.storeName?.trim()) add('shop', 'Chưa nhập tên cửa hàng')
    if (f.phone && !/^[0-9 +().-]{8,20}$/.test(f.phone)) add('shop', 'Số điện thoại không hợp lệ')
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) add('shop', 'Email không hợp lệ')
    for (const [k, l] of [['extraChannels', 'kênh bán'], ['extraCarriers', 'đơn vị vận chuyển']]) { const lines = String(f[k] || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean); if (lines.length > 30) add('shop', `Tối đa 30 ${l} tự thêm`); if (lines.some((x) => x.length > 40)) add('shop', `Tên ${l} tự thêm tối đa 40 ký tự`) }
    if (f.zalo && !isUrl(f.zalo)) add('shop', 'Link Zalo phải bắt đầu bằng https://')
    if (f.messenger && !isUrl(f.messenger)) add('shop', 'Link Messenger phải bắt đầu bằng https://')
    if (f.bankId && !/^\d{6}$/.test(f.bankId)) add('pay', 'Mã ngân hàng (BIN) gồm đúng 6 chữ số')
    if (f.bankAccount && !/^\d{6,19}$/.test(f.bankAccount)) add('pay', 'Số tài khoản chỉ gồm 6–19 chữ số')
    for (const [k, l] of [['shipFee', 'Phí giao hàng'], ['freeShipOver', 'Miễn phí ship từ'], ['pricePerGram', 'Giá / gram'], ['pricePerHour', 'Giá / giờ in'], ['designFee', 'Phí thiết kế'], ['minCustomPrice', 'Giá tối thiểu']]) if (f[k] != null && !(Number(f[k]) >= 0)) add(k.includes('ship') || k.includes('Ship') ? 'pay' : 'price', `${l} không được âm`)
    if (f.depositPct !== '' && f.depositPct != null && !(+f.depositPct >= 0 && +f.depositPct <= 100)) add('pay', 'Tiền cọc phải từ 0 đến 100%')
    if (f.ptMax !== '' && f.ptMax != null && !(+f.ptMax >= 0 && +f.ptMax <= 100)) add('loyal', 'Điểm trả tối đa phải từ 0 đến 100%')
    if (f.ptPer !== '' && f.ptPer != null && +f.ptPer < 1000) add('loyal', 'Số tiền để được 1 điểm phải từ 1.000₫')
    if (f.depositHours !== '' && f.depositHours != null && !(+f.depositHours >= 1 && +f.depositHours <= 720)) add('pay', 'Hạn chuyển cọc phải từ 1 đến 720 giờ')
    for (const z of f.shipZones || []) { if (!z.name.trim()) add('pay', 'Có khu vực giao hàng chưa đặt tên'); if (!(Number(z.fee) >= 0)) add('pay', `Phí khu vực "${z.name}" không hợp lệ`) }
    for (const [g, o] of [['materialMult', f.materialMult || {}], ['layerMult', f.layerMult || {}]]) for (const [k, v] of Object.entries(o)) if (!(Number(v) > 0 && Number(v) <= 10)) add('price', `Hệ số ${g === 'layerMult' ? 'layer ' + k : k} phải trong khoảng 0–10`)
    if (f.announceLink && !(f.announceLink.startsWith('/') || isUrl(f.announceLink))) add('look', 'Link thông báo phải bắt đầu bằng https:// hoặc /')
    if (f.announceOn && !f.announceText?.trim()) add('look', 'Đã bật thanh thông báo nhưng chưa nhập nội dung')
    for (const [id, d] of Object.entries(f.season?.dates || {})) if (!!d.from !== !!d.to) add('notice', `Dịp lễ "${id}": cần nhập đủ cả ngày bắt đầu và ngày kết thúc`)
    for (const [k, l] of [['bankHours', 'Nhắc chuyển khoản'], ['shippingDays', 'Đơn đang giao quá'], ['lapsedDays', 'Khách lâu chưa mua'], ['lowStock', 'Sản phẩm sắp hết']]) { const v = f.rules?.[k]; if (v != null && v !== '' && !(Number.isInteger(+v) && +v >= 1 && +v <= 3650)) add('rules', `"${l}" phải là số nguyên từ 1 đến 3650`) }
    const vis = only ? [only] : TABS.map((t) => t[0]) // chỉ báo lỗi của phần đang mở
    return e.filter((x) => vis.includes(x.tab))
  }
  const save = () => { const e = validate(); setErrs(e); if (e.length) return setTab(e[0].tab); setSt(f); setSaved(true) }

  const input = (k, label, o = {}) => {
    const v = getK(f, k) ?? o.def ?? ''
    return <Field key={k} label={label}><input type={o.num ? 'number' : o.type || 'text'} min={o.num ? 0 : undefined} step={o.step} value={v} placeholder={o.ph} onChange={(e) => set(k, o.num ? (e.target.value === '' ? '' : +e.target.value) : e.target.value)} className={inp} /></Field>
  }

  /* ---- Thanh toán: ngân hàng + QR thử ---- */
  const [qr, setQr] = useState(null), [qrAmt, setQrAmt] = useState(50000), [qrErr, setQrErr] = useState(false)
  const bankSel = BANKS.some(([b]) => b === f.bankId) ? f.bankId : 'other'
  const [dv, setDv] = useState(dvhc); useEffect(() => { if (!dv && tab === 'pay') loadDvhc().then((x) => x && setDv(x)) }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ---- Tin nhắn mẫu ---- */
  const [act, setAct] = useState('confirm')
  const preview = (k) => { const def = TEMPLATE_DEFS.find((x) => x[0] === k)[2], tpl = f.msgTemplates?.[k]?.trim() ? f.msgTemplates[k] : def; return fillTemplate(tpl, templateVars(SAMPLE, f)) }

  /* ---- Tài khoản ---- */
  const [pw, setPw] = useState({ cur: '', n1: '', n2: '' }), [pwMsg, setPwMsg] = useState(null), [busy, setBusy] = useState(false), [dataMsg, setDataMsg] = useState('')
  const changePw = async () => {
    setPwMsg(null)
    if (pw.n1.length < 8) return setPwMsg(['err', 'Mật khẩu mới cần ít nhất 8 ký tự'])
    if (pw.n1 !== pw.n2) return setPwMsg(['err', 'Hai lần nhập mật khẩu mới chưa khớp'])
    setBusy(true)
    try {
      if (supa) { const { error } = await supa.auth.updateUser({ password: pw.n1 }); if (error) throw error }
      else { const me = getStore('users').find((u) => u.id === user?.id); if (!me || me.password !== pw.cur) throw new Error('Mật khẩu hiện tại không đúng'); setUsers((c) => c.map((u) => (u.id === me.id ? { ...u, password: pw.n1 } : u))) }
      setPw({ cur: '', n1: '', n2: '' }); setPwMsg(['ok', 'Đã đổi mật khẩu.'])
    } catch (x) { setPwMsg(['err', x.message || 'Không đổi được mật khẩu']) }
    setBusy(false)
  }
  const [chk, setChk] = useState(null)
  const runCheck = async () => { setChk('run'); try { setChk(await checkImageStorage()) } catch (x) { setChk([{ ok: false, label: 'Kiểm tra bị gián đoạn', detail: x.message }]) } }
  const exportSettings = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ settings: st, wset: getStore('wset') }, null, 1)], { type: 'application/json' })); a.download = `cai-dat-layerlab-${new Date().toISOString().slice(0, 10)}.json`; a.click() }
  const importSettings = (e) => {
    const file = e.target.files?.[0]; e.target.value = ''; if (!file) return
    const r = new FileReader()
    r.onload = () => { try { const d = JSON.parse(r.result); if (!d.settings || typeof d.settings !== 'object' || !('storeName' in d.settings)) throw 0; if (!confirm('Thay cài đặt hiện tại bằng file này? (không ảnh hưởng sản phẩm, đơn hàng)')) return; setSt(d.settings); setF(d.settings); if (d.wset) write('wset', d.wset); setDataMsg('Đã nhập cài đặt.') } catch { setDataMsg('File không đúng định dạng cài đặt.') } }
    r.readAsText(file)
  }

  return (
    <div className="max-w-7xl space-y-5 pb-24">
      <h1 className="font-display text-3xl font-bold text-white">{only ? SHOP_PARTS[only] : 'Cài đặt hệ thống'}</h1>
      {!only && <p className="-mt-3 text-sm text-zinc-500">Giao diện, thông báo & mở bán, thanh toán & giao hàng, khách thân thiết nằm ở menu <b className="text-zinc-300">Quản lý trang bán hàng</b>.</p>}
      {!only && <div className="flex gap-1 overflow-x-auto border-b border-white/10" role="tablist">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`whitespace-nowrap px-4 py-2 text-sm ${tab === k ? 'border-b-2 border-accent font-semibold text-white' : 'text-zinc-400 hover:text-white'}`}>{l}{errs.some((e) => e.tab === k) && <i className="ml-1.5 inline-block h-2 w-2 rounded-full bg-red-400" />}</button>)}
      </div>}
      {errs.length > 0 && <ul className="space-y-1 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{errs.map((e, i) => <li key={i}><button type="button" onClick={() => setTab(e.tab)} className="text-left underline-offset-2 hover:underline">• {e.msg} <span className="text-red-300/60">({tabName(e.tab)})</span></button></li>)}</ul>}

      {tab === 'shop' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Group title="Thông tin cửa hàng">{input('storeName', 'Tên cửa hàng')}{input('phone', 'Số điện thoại')}{input('email', 'Email', { type: 'email' })}{input('address', 'Địa chỉ (tùy chọn)')}{input('hours', 'Giờ làm việc')}</Group>
          <Group title="Liên hệ nhanh (nút nổi, trang Liên hệ)">{input('zalo', 'Link Zalo', { ph: 'https://zalo.me/số-điện-thoại' })}{input('messenger', 'Link Messenger – để trống nếu không dùng', { ph: 'https://m.me/tên-trang' })}</Group>
          <Group title="Kênh bán & đơn vị vận chuyển riêng" hint="Mỗi dòng một tên. Hiện thêm ở form Lên đơn ngoài web, bộ lọc đơn và ô Vận chuyển của đơn. Không cần nhập lại các mục mặc định ở dưới.">
            <Field label="Kênh bán tự thêm"><textarea rows={3} value={f.extraChannels || ''} onChange={(e) => set('extraChannels', e.target.value)} placeholder={'Lemon8\nChợ Tốt'} className={inp} /></Field>
            <p className="text-xs text-zinc-500">Có sẵn: {CHANNELS.join(', ')}.{parseList(f.extraChannels).length > 0 && <span className="text-emerald-400"> Đang thêm: {parseList(f.extraChannels).length} kênh.</span>}</p>
            <Field label="Đơn vị vận chuyển tự thêm"><textarea rows={3} value={f.extraCarriers || ''} onChange={(e) => set('extraCarriers', e.target.value)} placeholder={'Nhà xe Thành Bưởi\nShop giao nội thành'} className={inp} /></Field>
            <p className="text-xs text-zinc-500">Có sẵn: {SHIPPING_PROVIDERS.filter((p) => p.id).map((p) => p.id).join(', ')}.{parseList(f.extraCarriers).length > 0 && <span className="text-emerald-400"> Đang thêm: {parseList(f.extraCarriers).length} đơn vị.</span>}</p>
          </Group>
          <Group title="Phiếu giao hàng in ra" hint="Dòng chữ này in ở cuối mỗi phiếu giao hàng (ví dụ lời cảm ơn, chính sách đổi trả ngắn gọn)."><Field label="Lời nhắn cuối phiếu"><textarea rows={2} maxLength={200} value={f.slipFooter || ''} onChange={(e) => set('slipFooter', e.target.value)} className={inp} placeholder="Cảm ơn bạn đã ủng hộ LayerLab 3D! Đổi trả trong 7 ngày nếu lỗi do nhà sản xuất." /></Field></Group>
        </div>)}

      {tab === 'pay' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Group title="Tài khoản nhận chuyển khoản (VietQR)" hint="Số tài khoản và tên chủ tài khoản phải đúng thì mã QR mới nhận tiền. Luôn bấm “Xem thử QR” rồi quét bằng app ngân hàng để kiểm tra trước khi bán.">
            <Field label="Ngân hàng"><select value={bankSel} onChange={(e) => set('bankId', e.target.value === 'other' ? '' : e.target.value)} className={inp}>{BANKS.map(([b, n]) => <option key={b} value={b}>{n} ({b})</option>)}<option value="other">Khác – nhập mã BIN</option></select></Field>
            {bankSel === 'other' && input('bankId', 'Mã ngân hàng (BIN, 6 chữ số)', { ph: '970xxx' })}
            {input('bankAccount', 'Số tài khoản')}
            <Field label="Tên chủ tài khoản (không dấu, viết hoa)"><div className="flex gap-2"><input value={f.bankHolder || ''} onChange={(e) => set('bankHolder', e.target.value)} className={inp} /><button type="button" onClick={() => set('bankHolder', noAccent(f.bankHolder || ''))} className={`${btn2} whitespace-nowrap`}>Bỏ dấu + viết hoa</button></div></Field>
            <div className="flex flex-wrap items-end gap-3 rounded-xl bg-ink-900 p-3">
              <Field label="Số tiền thử (₫)"><input type="number" min="1000" step="1000" value={qrAmt} onChange={(e) => setQrAmt(+e.target.value || 1000)} className={`${inp} w-36`} /></Field>
              <button type="button" onClick={() => { setQrErr(false); setQr(qrUrl(f, qrAmt, 'DHTEST')) }} className={btn2}>Xem thử QR</button>
              {qr && (qrErr ? <p className="text-sm text-red-300">Không tải được QR. Kiểm tra mã ngân hàng, số tài khoản và kết nối mạng.</p> : <img src={qr} alt="QR chuyển khoản thử" onError={() => setQrErr(true)} className="w-44 rounded-lg bg-paper" />)}
            </div>
          </Group>
          <Group title="Đặt cọc đơn thanh toán khi nhận hàng (COD)">
            {input('depositPct', 'Tiền cọc (% tổng đơn, 0 = không cần cọc)', { num: true, def: 20 })}{input('depositHours', 'Hạn chuyển cọc (giờ)', { num: true, def: 24 })}
            <p className="text-xs text-zinc-500">Khách chọn COD sẽ thấy mã QR chuyển cọc (làm tròn lên nghìn đồng). Đơn ở trạng thái "Chờ đặt cọc" cho tới khi bạn bấm "Đã nhận cọc" trong chi tiết đơn (hoặc SePay tự xác nhận khi tiền về – khung bên dưới); quá hạn chưa cọc thì đơn tự hủy và hoàn tồn kho. Đơn tạo thủ công không cần cọc.</p>
          </Group>
          <Group title="Gói quà + thiệp">
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={f.giftOn !== false} onChange={(e) => set('giftOn', e.target.checked)} className="accent-orange-500" />Cho khách chọn "Gói quà" khi thanh toán</label>
            {input('giftFee', 'Phí gói quà (₫, 0 = miễn phí)', { num: true, def: 15000 })}
            <p className="text-xs text-zinc-500">Khách viết lời nhắn trên thiệp (tối đa 200 chữ, thiệp miễn phí) và có thể chọn "Không in giá trên phiếu giao" khi gửi tặng. Thông tin hiện trong chi tiết đơn và trên phiếu giao hàng.</p>
          </Group>
          <Group title="Tự xác nhận chuyển khoản (SePay · MB Bank)" wide hint="Khách chuyển khoản đúng nội dung (mã đơn) → SePay báo về web → đơn tự ghi tiền: đơn chờ cọc đủ tiền tự chuyển sang “Mới”, đơn chuyển khoản đủ tiền thành “Đã thanh toán”. Khoản nào không tìm thấy đơn hiện ở Đơn hàng → Tiền vào chưa khớp đơn.">
            <SepayBox on={f.autoBank} setOn={(v) => set('autoBank', v)} account={f.bankAccount} />
          </Group>
          <Group title="Phí giao hàng">
            {input('shipFee', 'Phí giao hàng chung (₫)', { num: true })}{input('freeShipOver', 'Miễn phí ship từ (₫)', { num: true })}
            <p className="pt-1 text-sm text-zinc-300">Phí theo khu vực</p>
            {(f.shipZones || []).map((z, i) => (
              <div key={z.id} className="flex gap-2"><input aria-label="Tên khu vực" value={z.name} onChange={(e) => set('shipZones', f.shipZones.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} className={inp} /><input aria-label="Phí" type="number" min="0" value={z.fee} onChange={(e) => set('shipZones', f.shipZones.map((x, k) => (k === i ? { ...x, fee: +e.target.value } : x)))} className={`${inp} w-32`} /><button type="button" onClick={() => set('shipZones', f.shipZones.filter((_, k) => k !== i))} className="px-2 text-zinc-500 hover:text-red-400">Xóa</button></div>))}
            <button type="button" onClick={() => set('shipZones', [...(f.shipZones || []), { id: 'z' + Date.now().toString(36), name: 'Khu vực mới', fee: 30000 }])} className={btn2}>+ Thêm khu vực</button>
            {dv && (f.shipZones || []).length > 1 && <details className="rounded-xl bg-ink-900 p-3 text-sm"><summary className="cursor-pointer text-zinc-300">Tự chọn khu vực theo tỉnh khách chọn (không bắt buộc)</summary>
              <p className="mt-2 text-xs text-zinc-500">Tick tỉnh / thành cho từng khu vực. Tỉnh không thuộc khu vực nào → dùng khu vực chưa tick tỉnh nào (vd "Tỉnh khác"). Khách vẫn đổi được khu vực.</p>
              {(f.shipZones || []).map((z, i) => <div key={z.id} className="mt-3"><p className="mb-1 text-zinc-200">{z.name} <span className="text-xs text-zinc-500">({z.provs?.length || 0} tỉnh)</span></p>
                <div className="flex flex-wrap gap-1.5">{dv.map(([p]) => { const on = z.provs?.includes(p), used = !on && f.shipZones.some((x) => x.provs?.includes(p)); return <button type="button" key={p} disabled={used} onClick={() => set('shipZones', f.shipZones.map((x, k) => (k === i ? { ...x, provs: on ? x.provs.filter((y) => y !== p) : [...(x.provs || []), p] } : x)))} className={`rounded-full border px-2 py-0.5 text-xs ${on ? 'border-accent bg-accent/15 text-accent' : 'border-white/10 text-zinc-400 disabled:opacity-30'}`}>{p.replace(/^(Thành phố|Tỉnh) /, '')}</button> })}</div></div>)}
            </details>}
            <p className="text-xs text-zinc-500">Đơn đạt mức "Miễn phí ship từ" vẫn được miễn phí. Nếu xóa hết khu vực, hệ thống dùng phí chung.</p>
          </Group>
        </div>)}

      {tab === 'loyal' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Group title="Đăng nhập bằng Google" wide hint="Khách bấm 1 nút là có tài khoản (tích điểm, xem đơn, đánh giá) – không cần nhớ mật khẩu. Chỉ bật sau khi đã cài Google trong Supabase, nếu không khách bấm sẽ gặp trang lỗi.">
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={!!f.googleOn} onChange={(e) => set('googleOn', e.target.checked)} className="accent-orange-500" />Hiện nút "Tiếp tục với Google" ở trang Đăng nhập / Đăng ký</label>
            <details className="text-xs text-zinc-400"><summary className="cursor-pointer text-zinc-300">Cách cài (làm 1 lần, khoảng 10 phút)</summary>
              <ol className="mt-2 list-decimal space-y-1 pl-5">
                <li>Vào console.cloud.google.com → tạo dự án → <b>APIs & Services → OAuth consent screen</b>: chọn External, điền tên shop, email, bấm Publish.</li>
                <li><b>Credentials → Create credentials → OAuth client ID</b>, loại <i>Web application</i>. Ở <i>Authorized redirect URIs</i> dán: <code className="select-all rounded bg-ink-900 px-1">{(import.meta.env.VITE_SUPABASE_URL || 'https://<dự-án>.supabase.co') + '/auth/v1/callback'}</code></li>
                <li>Copy <b>Client ID</b> và <b>Client secret</b> → Supabase → <b>Authentication → Sign In / Providers → Google</b>: bật, dán 2 mã, Save.</li>
                <li>Supabase → <b>Authentication → URL Configuration</b>: Site URL = <code className="select-all rounded bg-ink-900 px-1">{location.origin}</code>, thêm Redirect URL <code className="select-all rounded bg-ink-900 px-1">{location.origin + '/**'}</code>.</li>
                <li>Quay lại đây tick ô trên → Lưu cài đặt → mở tab ẩn danh thử đăng nhập.</li>
              </ol></details>
          </Group>
          <Group title="Khuyến mãi & khách thân thiết" hint="Máy chủ tự tính lại khi khách đặt đơn (migration 017, 018). Để trống ô số = dùng số mặc định.">
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={f.tierOn !== false} onChange={(e) => set('tierOn', e.target.checked)} className="accent-orange-500" />Bật giảm giá khi mua nhiều</label>
            <p className="-mt-1 text-xs text-zinc-500">Mức giảm đặt riêng từng món ở Sản phẩm → sửa → Giá & tồn kho. Tắt ở đây thì mọi món thôi giảm, các mức đã đặt vẫn giữ để bật lại.</p>
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={f.ptOn !== false} onChange={(e) => set('ptOn', e.target.checked)} className="accent-orange-500" />Bật tích điểm (chỉ khách có tài khoản, cộng khi đơn Hoàn thành)</label>
            {f.ptOn !== false && <div className="grid gap-3 sm:grid-cols-3">{input('ptPer', 'Mua bao nhiêu ₫ được 1 điểm', { num: true, def: 10000 })}{input('ptVal', '1 điểm = bao nhiêu ₫', { num: true, def: 200 })}{input('ptMax', 'Điểm trả tối đa (% đơn)', { num: true, def: 50 })}</div>}
            <label className="flex items-center gap-2 pt-2 text-sm text-white"><input type="checkbox" checked={f.refOn !== false} onChange={(e) => set('refOn', e.target.checked)} className="accent-orange-500" />Bật mã giới thiệu bạn bè (mỗi tài khoản có 1 mã, xem ở Tài khoản → Điểm thưởng)</label>
            {f.refOn !== false && <div className="grid gap-3 sm:grid-cols-2">{input('refOff', 'Bạn mới được giảm (₫, đơn đầu tiên)', { num: true, def: 20000 })}{input('refPts', 'Người giới thiệu được (điểm)', { num: true, def: 50 })}</div>}
            <p className="text-xs text-zinc-500">Mặc định: 10.000₫ = 1 điểm, 1 điểm = 200₫ (≈ hoàn 2%), trả bằng điểm tối đa 50% đơn. Mã giới thiệu chỉ dùng cho đơn đầu tiên của số điện thoại đó, không dùng được mã của chính mình; người giới thiệu nhận điểm khi đơn của bạn mới giao xong.</p>
          </Group>
          <LoyalStats />
        </div>)}

      {tab === 'price' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Group title="Giá in theo yêu cầu" hint="Server tự tính lại giá theo các số này khi khách đặt hàng.">{input('pricePerGram', 'Giá / gram nhựa (₫)', { num: true })}{input('pricePerHour', 'Giá / giờ in (₫)', { num: true })}{input('designFee', 'Phí thiết kế / chỉnh file (₫)', { num: true })}{input('minCustomPrice', 'Giá tối thiểu / 1 món in theo yêu cầu (₫)', { num: true })}</Group>
          <Group title="Hệ số theo vật liệu & layer" hint="1 = giá gốc; 1.1 = đắt hơn 10%; 0.85 = rẻ hơn 15%.">
            <div className="grid gap-3 sm:grid-cols-2">{[['materialMult|PLA', 'Nhựa PLA', 1], ['materialMult|PETG', 'Nhựa PETG', 1.1], ['materialMult|ABS', 'Nhựa ABS', 1.2], ['layerMult|0.12', 'Layer 0.12 mm', 1.3], ['layerMult|0.16', 'Layer 0.16 mm', 1.15], ['layerMult|0.2', 'Layer 0.20 mm', 1], ['layerMult|0.28', 'Layer 0.28 mm', 0.85]].map(([k, l, d]) => input(k, l, { num: true, step: '0.05', def: d }))}</div>
          </Group>
          <Group title="Công cụ tùy biến">{input('keychainBase', 'Móc khóa: giá đế (₫)', { num: true })}{input('keychainPerChar', 'Móc khóa: giá mỗi ký tự (₫)', { num: true })}{input('ttBase', 'Thời khóa biểu: giá nền (₫)', { num: true })}{input('ttPerCell', 'Thời khóa biểu: giá mỗi ô (₫)', { num: true })}</Group>
          <p className="text-sm text-zinc-500 xl:col-span-2">Giá vốn và thông số máy/điện của xưởng nằm ở <Link to="/admin/costing" className="text-accent">Giá vốn & sao lưu</Link>.</p>
        </div>)}

      {tab === 'look' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <p className="text-sm text-zinc-400 xl:col-span-2">Mọi thứ thay đổi cách trang khách hiển thị: thanh thông báo, khung lưu ý ở trang sản phẩm, hiệu ứng dịp lễ (Tết, Noel…). Khách tự chọn giao diện sáng / tối bằng nút mặt trời ở đầu trang. Nhớ bấm “Lưu cài đặt”.</p>
          <Group title="Thanh thông báo / khuyến mãi đầu trang">
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={!!f.announceOn} onChange={(e) => set('announceOn', e.target.checked)} className="accent-orange-500" />Hiện thanh thông báo</label>
            <Field label="Nội dung"><input value={f.announceText || ''} maxLength={160} onChange={(e) => set('announceText', e.target.value)} placeholder="Giảm 10% cho đơn in từ 200k đến hết 30/10" className={inp} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Kiểu"><select value={f.announceTone || 'info'} onChange={(e) => set('announceTone', e.target.value)} className={inp}><option value="info">Thông tin (xanh)</option><option value="promo">Khuyến mãi (cam)</option><option value="warn">Quan trọng (đỏ)</option></select></Field>
              <Field label="Link khi bấm (tùy chọn)"><input value={f.announceLink || ''} onChange={(e) => set('announceLink', e.target.value)} placeholder="/shop hoặc https://…" className={inp} /></Field>
              <Field label="Hiển thị đến ngày"><input type="date" value={f.announceUntil || ''} onChange={(e) => set('announceUntil', e.target.value)} className={inp} /></Field>
            </div>
            {f.announceText && <div className={`rounded-lg px-4 py-2 text-center text-sm font-medium ${{ info: 'bg-sky-600 text-paper', promo: 'bg-accent text-onaccent', warn: 'bg-red-600 text-paper' }[f.announceTone || 'info']}`}>{f.announceText}{f.announceLink && <span className="ml-2 underline">Xem ngay →</span>}</div>}
          </Group>
          <Group title="Lưu ý hàng in 3D (trang sản phẩm)" hint="Khung nhỏ cạnh mô tả sản phẩm. Mỗi dòng là 1 ý. Để trống = dùng nội dung mẫu.">
            <label className="flex items-center gap-2 text-sm text-zinc-300"><input type="checkbox" checked={!f.printNoteOff} onChange={(e) => set('printNoteOff', !e.target.checked)} className="accent-orange-500" />Hiện khung lưu ý ở trang sản phẩm</label>
            {!f.printNoteOff && <Field label="Nội dung (mỗi dòng 1 ý, tối đa 8 dòng)"><textarea rows={4} maxLength={800} value={f.printNote || ''} onChange={(e) => set('printNote', e.target.value)} placeholder={PRINT_NOTE_DEFAULT} className={inp} /></Field>}
          </Group>
          <Group title="Lượt bán & giao hàng (trang sản phẩm)" hint="Lượt bán = bán thực tế tự đếm từ đơn + số “đã bán ngoài hệ thống” bạn ghi trong từng sản phẩm. Chưa đủ ngưỡng thì ẩn để sản phẩm mới không hiện “Đã bán 1”.">
            {input('soldMin', 'Hiện lượt bán khi đạt từ (lượt, 0 = luôn hiện)', { num: true, def: 10 })}
            {input('shipEta', 'Thời gian giao dự kiến', { ph: '2–4 ngày' })}
          </Group>
          <div className="xl:col-span-2"><SeasonSettings value={f.season || {}} onChange={(v) => set('season', v)} /></div>
        </div>)}

      {tab === 'notice' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <div className="xl:col-span-2"><TelegramBox /></div>
          <Group title="Tạm ngưng nhận đơn" hint="Khi bật: thanh đỏ hiện trên mọi trang, nút Đặt hàng bị khóa. Khách vẫn xem web và thêm vào giỏ được. Lưu ý: đây là khóa trên giao diện web, chưa chặn ở phía server.">
            <label className="flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={!!f.shopClosed} onChange={(e) => set('shopClosed', e.target.checked)} className="accent-orange-500" />Tạm ngưng nhận đơn mới</label>
            <Field label="Lời nhắn cho khách"><input value={f.closedMessage || ''} maxLength={200} onChange={(e) => set('closedMessage', e.target.value)} placeholder="Xưởng nghỉ Tết, tạm ngưng nhận đơn mới." className={inp} /></Field>
            <Field label="Dự kiến mở lại"><input type="date" value={f.reopenDate || ''} onChange={(e) => set('reopenDate', e.target.value)} className={inp} /></Field>
          </Group>
        </div>)}

      {tab === 'rules' && (
        <Group wide title="Ngưỡng cảnh báo" hint="Các cảnh báo này hiện ở “Việc cần làm hôm nay” (Tổng quan) và danh sách khách hàng. Để trống = dùng mặc định.">
          <div className="grid gap-3 md:grid-cols-2">{[['rules|bankHours', 'Nhắc đơn chuyển khoản chưa thấy tiền sau (giờ)', RULE_DEFAULTS.bankHours], ['rules|shippingDays', 'Cảnh báo đơn “Đang giao” quá (ngày)', RULE_DEFAULTS.shippingDays], ['rules|lapsedDays', 'Khách “lâu chưa mua” sau (ngày)', RULE_DEFAULTS.lapsedDays], ['rules|lowStock', 'Sản phẩm “sắp hết hàng” khi tồn kho ≤', RULE_DEFAULTS.lowStock]].map(([k, l, d]) => input(k, l, { num: true, ph: `Mặc định ${d}` }))}</div>
        </Group>)}

      {tab === 'msg' && (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          <p className="text-sm text-zinc-400 xl:col-span-2">Mẫu tin nhắn dùng ở chi tiết đơn hàng (nút Copy / Zalo). Dùng <b className="text-white">{'{biến}'}</b> để tự điền thông tin đơn. Để trống hoặc bấm “Khôi phục” để dùng mẫu mặc định.</p>
          <div className="flex flex-wrap gap-1.5 xl:col-span-2">{TEMPLATE_VARS.map(([k, l]) => <button type="button" key={k} title={l} onClick={() => set(`msgTemplates|${act}`, `${f.msgTemplates?.[act] ?? TEMPLATE_DEFS.find((x) => x[0] === act)[2]}{${k}}`)} className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-zinc-300 hover:bg-white/20">{`{${k}}`}</button>)}</div>
          {TEMPLATE_DEFS.map(([k, label, def]) => (
            <Group key={k} title={label}>
              <textarea rows={4} value={f.msgTemplates?.[k] ?? def} onFocus={() => setAct(k)} onChange={(e) => set(`msgTemplates|${k}`, e.target.value)} className={`${inp} font-mono text-xs`} aria-label={`Mẫu ${label}`} />
              <div className="flex items-center justify-between"><button type="button" onClick={() => setF((c) => { const m = { ...(c.msgTemplates || {}) }; delete m[k]; return { ...c, msgTemplates: m } })} className="text-xs text-zinc-400 hover:text-white">Khôi phục mặc định</button><span className="text-[11px] text-zinc-600">Biến lạ sẽ giữ nguyên chữ</span></div>
              <p className="whitespace-pre-line rounded-lg bg-ink-900 p-3 text-xs text-zinc-400"><b className="text-zinc-300">Xem thử:</b> {preview(k)}</p>
            </Group>))}
        </div>)}

      {tab === 'account' && (
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <Group title="Tài khoản đang đăng nhập"><p className="text-sm text-zinc-300">{user?.name || '—'} · {user?.email || '—'} · vai trò <b className="text-white">{user?.role === 'admin' ? 'Quản trị' : user?.role || '—'}</b></p>
            {supa && <button type="button" onClick={async () => { await supa.auth.signOut({ scope: 'global' }); logout() }} className={btn2}>Đăng xuất khỏi mọi thiết bị</button>}</Group>
          <Group title="Đổi mật khẩu" hint={supa ? 'Mật khẩu mới có hiệu lực ngay. Nên dùng mật khẩu dài, không trùng với tài khoản khác.' : 'Chế độ demo (1 máy): mật khẩu chỉ lưu trong trình duyệt này.'}>
            {!supa && <Field label="Mật khẩu hiện tại"><input type="password" autoComplete="current-password" value={pw.cur} onChange={(e) => setPw({ ...pw, cur: e.target.value })} className={inp} /></Field>}
            <Field label="Mật khẩu mới (≥ 8 ký tự)"><input type="password" autoComplete="new-password" value={pw.n1} onChange={(e) => setPw({ ...pw, n1: e.target.value })} className={inp} /></Field>
            <Field label="Nhập lại mật khẩu mới"><input type="password" autoComplete="new-password" value={pw.n2} onChange={(e) => setPw({ ...pw, n2: e.target.value })} className={inp} /></Field>
            {pwMsg && <p className={`text-sm ${pwMsg[0] === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>{pwMsg[1]}</p>}
            <button type="button" disabled={busy} onClick={changePw} className={btn}>{busy ? 'Đang đổi…' : 'Đổi mật khẩu'}</button>
          </Group>
          {supa && (
            <Group title="Kiểm tra kho ảnh" hint="Dùng khi không thêm được ảnh sản phẩm / bài viết trên web online. Công cụ tải thử một ảnh nhỏ rồi xóa đi và cho biết lỗi ở bước nào.">
              <button type="button" onClick={runCheck} disabled={chk === 'run'} className={btn2}>{chk === 'run' ? 'Đang kiểm tra…' : 'Kiểm tra kho ảnh'}</button>
              {Array.isArray(chk) && chk.some((s) => !s.ok) && <StorageErrorHelp message={'kho ảnh'} />}
              {Array.isArray(chk) && <ul className="space-y-2 text-sm">{chk.map((s, i) => <li key={i} className={s.ok ? 'text-emerald-400' : 'text-red-300'}>{s.ok ? '✓' : '✗'} {s.label}{s.detail && <span className="block text-xs text-zinc-400">{s.detail}</span>}</li>)}</ul>}
            </Group>)}
          <Group title="Sao lưu & khôi phục" hint="Sao lưu toàn bộ dữ liệu (sản phẩm, đơn hàng, kho…) ở trang Giá vốn & sao lưu. Tại đây chỉ xuất/nhập riêng phần cài đặt.">
            <div className="flex flex-wrap gap-2"><button type="button" onClick={exportSettings} className={btn2}>Xuất cài đặt (JSON)</button><label className={`${btn2} cursor-pointer`}>Nhập cài đặt<input type="file" accept="application/json,.json" onChange={importSettings} className="hidden" /></label><Link to="/admin/costing" className={btn2}>Sao lưu toàn bộ dữ liệu →</Link></div>
            {dataMsg && <p className="text-sm text-accent">{dataMsg}</p>}
            <div className="border-t border-white/10 pt-3">{supa ? <button type="button" onClick={seedRemote} className={btn2}>Nạp sản phẩm mẫu lên server</button> : <button type="button" onClick={() => confirm('Xóa TOÀN BỘ dữ liệu (sản phẩm, đơn, người dùng) và khôi phục mặc định?') && resetAll()} className={`${btn2} text-red-400`}>Khôi phục dữ liệu mẫu</button>}</div>
          </Group>
        </div>)}

      <div className="fixed inset-x-0 bottom-[var(--tabbar,0px)] z-30 border-t border-white/10 bg-ink-900/95 px-5 py-3 backdrop-blur md:left-60">
        <div className="flex max-w-7xl items-center gap-3">
          <span className={`text-sm ${dirty ? 'text-amber-300' : saved ? 'text-emerald-400' : 'text-zinc-500'}`}>{dirty ? '● Có thay đổi chưa lưu' : saved ? '✓ Đã lưu' : 'Chưa có thay đổi'}</span>
          <button type="button" disabled={!dirty} onClick={() => { setF(st); setErrs([]) }} className={`${btn2} ml-auto disabled:opacity-40`}>Hoàn tác</button>
          <button type="button" disabled={!dirty} onClick={save} className={`${btn} disabled:opacity-40`}>Lưu cài đặt</button>
        </div>
      </div>
    </div>
  )
}
