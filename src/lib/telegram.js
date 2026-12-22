// Báo về Telegram (tin đơn mới + báo cáo cuối ngày). Việc gửi do máy chủ Supabase làm – xem supabase/migrations/006_telegram.sql.
// Trình duyệt chỉ gọi các hàm admin trên máy chủ; mã bot được cất trên máy chủ và không bao giờ gửi ngược về trình duyệt.
import { supa } from './store.js'

const call = async (fn, args) => { const { data, error } = await supa.rpc(fn, args); if (error) throw new Error(explain(error.message)); return data }
/** Đổi lỗi kỹ thuật thành câu dễ hiểu */
export function explain(m = '') {
  if (/tg_low_text/i.test(m)) return 'Máy chủ chưa có chức năng báo nhựa sắp hết: hãy chạy file supabase/migrations/007_telegram_low_stock.sql trong Supabase → SQL Editor.'
  if (/could not find the function|schema cache|does not exist/i.test(m)) return 'Máy chủ chưa có chức năng Telegram: hãy chạy file supabase/migrations/006_telegram.sql trong Supabase → SQL Editor.'
  return m
}

export const getConfig = () => call('tg_admin_get')
export const saveConfig = (p) => call('tg_admin_save', { p })

/** Chờ Telegram trả lời một yêu cầu (tối đa ~10 giây) */
async function waitResult(req) {
  for (let i = 0; i < 10; i++) {
    await new Promise((r) => setTimeout(r, i ? 1000 : 1500))
    const r = await call('tg_admin_result', { req })
    if (r) {
      let body = null; try { body = JSON.parse(r.body || 'null') } catch { /* không phải JSON */ }
      return { status: r.status, body, error: r.error }
    }
  }
  return { status: 0, body: null, error: 'Telegram chưa trả lời sau 10 giây – thử lại sau.' }
}

/** Lỗi Telegram → câu dễ hiểu */
function tgError(res) {
  const d = res.body?.description || res.error || ''
  if (res.status === 401 || /unauthorized/i.test(d)) return 'Mã bot không đúng (Telegram từ chối). Hãy copy lại mã từ @BotFather.'
  if (/chat not found/i.test(d)) return 'Không tìm thấy cuộc trò chuyện: hãy mở bot trong Telegram, bấm Start (hoặc nhắn 1 chữ), rồi kiểm tra lại mã cuộc trò chuyện.'
  if (/bot was blocked/i.test(d)) return 'Bạn đã chặn bot trong Telegram – hãy bỏ chặn rồi thử lại.'
  if (/kicked|not a member/i.test(d)) return 'Bot chưa ở trong nhóm này – hãy thêm bot vào nhóm rồi thử lại.'
  return d ? `Telegram báo lỗi: ${d}` : 'Không gửi được tin.'
}

/** Gửi thử: 'msg' | 'report' | 'order'. Trả về câu kết quả; lỗi thì ném Error */
export async function sendTest(kind = 'msg') {
  const req = await call('tg_admin_test', { kind })
  const res = await waitResult(req)
  if (res.status === 200 && res.body?.ok) return 'Đã gửi – mở Telegram trên điện thoại để xem.'
  throw new Error(tgError(res))
}

/** Tìm các cuộc trò chuyện vừa nhắn cho bot → [{ id, name, type }] (người nhắn riêng hoặc nhóm có thêm bot) */
export async function findChats() {
  const req = await call('tg_admin_updates')
  const res = await waitResult(req)
  if (!(res.status === 200 && res.body?.ok)) throw new Error(tgError(res))
  const m = new Map()
  for (const u of res.body.result || []) {
    const c = (u.message || u.edited_message || u.channel_post || u.my_chat_member || {}).chat
    if (c?.id != null) m.set(String(c.id), { id: String(c.id), type: c.type, name: c.title || [c.first_name, c.last_name].filter(Boolean).join(' ') || c.username || String(c.id) })
  }
  return [...m.values()]
}
