import { useEffect, useId, useState } from 'react'
import { joinAddr, loadDvhc, dvhc, parseAddr } from '../lib/addr.js'
import { inp } from './ui.jsx'

/** Ô địa chỉ: chọn Tỉnh/Thành phố → gõ tìm Phường/Xã → số nhà, tên đường. value / onChange là 1 chuỗi địa chỉ như cũ.
 *  Không tải được danh sách tỉnh thì quay về ô gõ tay. */
export default function AddressInput({ value, onChange, id, invalid, describedBy, onBlur }) {
  const [d, setD] = useState(dvhc), lid = useId()
  useEffect(() => { if (!d) loadDvhc().then((x) => x && setD(x)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const a = parseAddr(value, d), wards = d?.find((p) => p[0] === a.prov)?.[1] || []
  const [wt, setWt] = useState(a.ward) // chữ đang gõ ở ô phường/xã (chưa khớp tên nào thì chưa ghi vào địa chỉ)
  useEffect(() => setWt(a.ward), [a.ward, a.prov])
  const cls = `${inp} ${invalid ? '!border-red-500' : ''}`
  if (!d) return <textarea id={id} rows={2} autoComplete="street-address" value={value} onChange={(e) => onChange(e.target.value)} onBlur={onBlur} aria-invalid={invalid} aria-describedby={describedBy} placeholder="Số nhà, tên đường, phường/xã, tỉnh/thành phố" className={cls} />
  const old = !a.prov && value.trim().length > 0
  return (
    <div className="space-y-2" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onBlur?.()}>
      <div className="grid gap-2 sm:grid-cols-2">
        <select id={id} value={a.prov} onChange={(e) => onChange(joinAddr(a.street, '', e.target.value))} aria-label="Tỉnh / Thành phố" aria-invalid={invalid} aria-describedby={describedBy} className={cls}>
          <option value="">– Tỉnh / Thành phố –</option>{d.map((p) => <option key={p[0]} value={p[0]}>{p[0]}</option>)}
        </select>
        <input list={lid} value={wt} disabled={!a.prov} onChange={(e) => { const t = e.target.value; setWt(t); if (wards.includes(t)) onChange(joinAddr(a.street, t, a.prov)); else if (a.ward) onChange(joinAddr(a.street, '', a.prov)) }}
          placeholder={a.prov ? 'Gõ tên phường / xã để chọn' : 'Chọn tỉnh trước'} aria-label="Phường / Xã" aria-invalid={invalid && !!a.prov && !a.ward} className={cls} />
        <datalist id={lid}>{wards.map((w) => <option key={w} value={w} />)}</datalist>
      </div>
      <input value={a.street} onChange={(e) => onChange(joinAddr(e.target.value, a.ward, a.prov) || e.target.value)} autoComplete="address-line1" aria-label="Số nhà, tên đường" aria-invalid={invalid} placeholder="Số nhà, tên đường (vd 12 Kim Mã, ngõ 5)" className={cls} />
      {old && <p className="text-xs text-amber-300">Địa chỉ cũ – chọn lại tỉnh / thành phố và phường / xã theo đơn vị hành chính mới để giao chính xác hơn.</p>}
    </div>
  )
}
