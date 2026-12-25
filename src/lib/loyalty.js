import { useEffect, useState } from 'react'
import { getStore, supa, useStore } from './store.js'
import { formatVND } from '../data/products.js'

/** Khách thân thiết (điểm thưởng) + mã giới thiệu bạn bè – máy chủ tính thật ở migration 017 (trigger orders_1loyal, RPC loyal_info).
 *  File này: cài đặt mặc định, bản tính giống hệt cho chế độ chạy trên máy (không có Supabase), và hook cho trang thanh toán / tài khoản. */
const n = (v, d) => (v === '' || v == null || !Number.isFinite(+v) ? d : +v)
export const loyalCfg = (st = {}) => ({
  ptOn: st.ptOn !== false, ptPer: Math.max(1000, n(st.ptPer, 10000)), ptVal: Math.max(0, n(st.ptVal, 200)), ptMax: Math.min(100, Math.max(0, n(st.ptMax, 50))),
  refOn: st.refOn !== false, refOff: Math.max(0, n(st.refOff, 20000)), refPts: Math.max(0, Math.floor(n(st.refPts, 50))),
})
const phoneKey = (p) => String(p || '').replace(/\D/g, '').replace(/^84/, '0')
export const normRef = (c) => String(c || '').replace(/\s/g, '').toUpperCase()
/** Mã giới thiệu ở chế độ máy (server dùng md5 của id tài khoản) */
export const localRefCode = (uid) => { let h = 7; for (const c of String(uid)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return 'LL' + h.toString(36).toUpperCase().padStart(6, '0').slice(-6) }

/** Điểm hiện có = điểm đơn đã hoàn thành + thưởng giới thiệu (đơn của bạn đã hoàn thành) − điểm đã dùng ở đơn chưa hủy */
export const pointsOf = (uid, orders) => orders.reduce((t, o) => t
  + (o.userId === uid ? (o.status === 'done' ? +o.ptEarn || 0 : 0) - (o.status !== 'cancelled' ? +o.pointsUsed || 0 : 0) : 0)
  + (o.ref === uid && o.status === 'done' ? +o.refPts || 0 : 0), 0)

/** Lịch sử điểm cho trang tài khoản: [{ t, text, pts, wait }] mới nhất trước */
export function pointsLog(uid, orders) {
  const out = []
  for (const o of orders) {
    if (o.userId === uid && +o.ptEarn > 0 && o.status !== 'cancelled') out.push({ t: o.createdAt, text: `Đơn ${o.id}`, pts: +o.ptEarn, wait: o.status !== 'done' })
    if (o.userId === uid && +o.pointsUsed > 0 && o.status !== 'cancelled') out.push({ t: o.createdAt, text: `Dùng cho đơn ${o.id}`, pts: -o.pointsUsed })
    if (o.ref === uid && +o.refPts > 0 && o.status !== 'cancelled') out.push({ t: o.createdAt, text: 'Thưởng giới thiệu bạn bè', pts: +o.refPts, wait: o.status !== 'done' })
  }
  return out.sort((a, b) => (b.t || 0) - (a.t || 0))
}

/** Kiểm tra mã giới thiệu (chế độ máy) – giống ref_check_core: đơn đầu tiên của SĐT, không phải mã của chính mình */
export function refCheckLocal(code, phone, uid, orders = getStore('orders'), users = getStore('users')) {
  const c = normRef(code), ph = phoneKey(phone)
  if (!c) return { ok: false }
  const r = users.find((u) => localRefCode(u.id) === c && !u.banned)
  if (!r) return { ok: false, msg: 'Mã giới thiệu không đúng' }
  if (r.id === uid || (ph && ph === phoneKey(r.phone))) return { ok: false, msg: 'Không dùng được mã giới thiệu của chính bạn' }
  if (orders.some((o) => o.status !== 'cancelled' && ((ph && phoneKey(o.customer?.phone) === ph) || (uid && o.userId === uid)))) return { ok: false, msg: 'Mã giới thiệu chỉ dùng cho đơn đầu tiên' }
  return { ok: true, rid: r.id }
}

/** Áp mã giới thiệu + điểm vào đơn (chế độ máy) – giống trigger orders_1loyal; luôn bỏ số tự gửi lên */
export function applyLoyal(o, cfg, orders = getStore('orders'), users = getStore('users')) {
  const { refCode, pointsUse, pointsUsed, pointsOff, ref, refOff, refPts, ptEarn, ...d } = o // eslint-disable-line no-unused-vars
  let total = +d.total || 0, off = 0
  const note = []
  if (cfg.refOn && normRef(refCode)) {
    const chk = refCheckLocal(refCode, d.customer?.phone, d.userId, orders, users), x = Math.min(cfg.refOff, total)
    if (chk.ok && x > 0) { total -= x; off += x; note.push(`Mã giới thiệu ${normRef(refCode)} −${formatVND(x)}`); Object.assign(d, { ref: chk.rid, refOff: x, refPts: cfg.refPts }) }
  }
  if (d.userId && cfg.ptOn && +pointsUse > 0 && cfg.ptVal > 0) {
    const use = Math.max(0, Math.min(Math.floor(+pointsUse), pointsOf(d.userId, orders), Math.floor((total * cfg.ptMax) / 100 / cfg.ptVal)))
    if (use > 0) { const x = use * cfg.ptVal; total -= x; off += x; note.push(`Dùng ${use} điểm −${formatVND(x)}`); Object.assign(d, { pointsUsed: use, pointsOff: x }) }
  }
  if (d.userId && cfg.ptOn) { const e = Math.floor(Math.max(0, total - (+d.ship || 0)) / cfg.ptPer); if (e > 0) d.ptEarn = e }
  if (off > 0) Object.assign(d, { discount: (+d.discount || 0) + off, total, discountNote: [d.discountNote, ...note].filter(Boolean).join(' · ') })
  return d
}

/** Thông tin cho trang thanh toán / tài khoản: { ptOn, ptPer, ptVal, ptMax, refOn, refOff, refPts, points?, code?, refDone?, refWait?, ref?: { ok, msg, off } } */
export function useLoyalty(user, code = '', phone = '') {
  const [st] = useStore('settings'), [orders] = useStore('orders'), [users] = useStore('users'), [srv, setSrv] = useState(null)
  const c = normRef(code), ph = phoneKey(phone)
  useEffect(() => {
    if (!supa) return
    let off = false
    const t = setTimeout(async () => { const { data, error } = await supa.rpc('loyal_info', { p_code: c, p_phone: ph }); if (!off) setSrv(error ? { ...loyalCfg({ ...st, ptOn: false, refOn: false }), missing: true } : data) }, c ? 400 : 0)
    return () => { off = true; clearTimeout(t) }
  }, [c, ph, user?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (supa) return srv || { ...loyalCfg({ ptOn: false, refOn: false }), loading: true }
  const cfg = loyalCfg(st), r = { ...cfg }
  if (user) Object.assign(r, { points: pointsOf(user.id, orders), code: localRefCode(user.id), refDone: orders.filter((o) => o.ref === user.id && o.status === 'done').length, refWait: orders.filter((o) => o.ref === user.id && !['done', 'cancelled'].includes(o.status)).length })
  if (c && cfg.refOn) { const k = refCheckLocal(c, ph, user?.id, orders, users); r.ref = { ...k, off: k.ok ? cfg.refOff : 0 } }
  return r
}

/** Link giới thiệu ?ref=MÃ: nhớ trên máy 30 ngày để tự điền ở trang thanh toán */
export const captureRef = (search) => { const c = normRef(new URLSearchParams(search).get('ref')); if (/^LL[0-9A-Z]{6}$/.test(c)) try { localStorage.setItem('ll3d:ref', JSON.stringify({ c, t: Date.now() })) } catch { /* bỏ qua */ } }
export const savedRef = () => { try { const x = JSON.parse(localStorage.getItem('ll3d:ref')); return x && Date.now() - x.t < 30 * 864e5 ? x.c : '' } catch { return '' } }

if (import.meta.env?.DEV) {
  const cfg = loyalCfg({}), os = [{ userId: 'u1', status: 'done', ptEarn: 30 }, { userId: 'u1', status: 'new', pointsUsed: 5 }, { userId: 'u1', status: 'cancelled', pointsUsed: 9 }, { ref: 'u1', status: 'done', refPts: 50 }]
  console.assert(pointsOf('u1', os) === 75, 'pointsOf sai')
  const us = [{ id: 'u1', phone: '0900000001' }], code = localRefCode('u1')
  const o = applyLoyal({ userId: 'u2', customer: { phone: '0900000002' }, total: 125000, ship: 25000, refCode: code, pointsUse: 999, ptEarn: 99999 }, cfg, os, us)
  console.assert(o.refOff === 20000 && o.total === 105000 && o.ref === 'u1' && !o.pointsUsed && o.ptEarn === 8 && o.discount === 20000, 'applyLoyal sai')
  console.assert(!refCheckLocal(code, '0900000001', 'u3', [], us).ok && !refCheckLocal(code, '', 'u1', [], us).ok, 'refCheckLocal sai')
  const o2 = applyLoyal({ userId: 'u1', customer: { phone: '0911' }, total: 100000, ship: 0, pointsUse: 75 }, cfg, os, us)
  console.assert(o2.pointsUsed === 75 && o2.total === 85000, 'dùng điểm sai')
}
