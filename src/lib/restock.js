import { getStore, supa, write } from './store.js'

export const normPhone = (s) => String(s || '').replace(/\D/g, '').replace(/^84/, '0')
/** Khách đăng ký "Báo tôi khi có hàng" – server: RPC restock_request (017, kiểm tra SĐT, 1 dòng / SĐT / sản phẩm); máy này: ghi thẳng */
export async function requestRestock(p, name, phone) {
  const ph = normPhone(phone)
  if (!/^0\d{9}$/.test(ph)) throw new Error('Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)')
  if (supa) {
    const { data, error } = await supa.rpc('restock_request', { p_pid: p.id, p_name: name, p_phone: ph })
    if (error) throw new Error(/restock_request|PGRST202/.test(error.message + error.code) ? 'Tính năng chưa sẵn sàng, vui lòng nhắn Zalo cho shop' : error.message)
    if (!data?.ok) throw new Error(data?.error || 'Không gửi được')
    return
  }
  const id = 'rs-' + p.id + '-' + ph, cur = getStore('restock').filter((x) => x.id !== id)
  write('restock', [{ id, pid: p.id, pname: p.name, name: String(name || '').trim().slice(0, 60), phone: ph, t: Date.now(), state: 'wait' }, ...cur])
}
/** Tin nhắn gợi ý gửi khách qua Zalo khi có hàng lại */
export const restockMsg = (r, url) => `Chào ${r.name || 'bạn'}, LayerLab 3D báo: "${r.pname}" đã có hàng lại rồi ạ. Bạn đặt tại đây nhé: ${url}`
