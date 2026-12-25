/** Gói quà + thiệp: settings.giftOn (mặc định bật), giftFee (mặc định 15.000₫) – giống trigger orders_2gift (019) */
export const giftOnOf = (st) => st?.giftOn !== false
export const giftFeeOf = (st) => (st?.giftFee === '' || st?.giftFee == null ? 15000 : Math.max(0, +st.giftFee || 0))
export const GIFT_MSG_MAX = 200
/** Chế độ máy: cộng phí gói quà vào đơn, bỏ số tự gửi lên */
export function applyGift(o, st) {
  const { gift, giftFee, ...d } = o // eslint-disable-line no-unused-vars
  if (!gift?.on || !giftOnOf(st)) return d
  const fee = giftFeeOf(st)
  return { ...d, gift: { on: true, msg: String(gift.msg || '').trim().slice(0, GIFT_MSG_MAX), noPrice: !!gift.noPrice }, giftFee: fee, total: (+d.total || 0) + fee }
}
if (import.meta.env?.DEV) {
  const o = applyGift({ total: 100, gift: { on: true, msg: ' Chúc mừng ', noPrice: 1 }, giftFee: 1 }, {})
  console.assert(o.total === 15100 && o.gift.msg === 'Chúc mừng' && o.gift.noPrice === true && applyGift({ total: 5, gift: { on: true } }, { giftOn: false }).total === 5, 'applyGift sai')
}
