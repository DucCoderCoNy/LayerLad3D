// Đơn bán ngoài web (TikTok, Facebook, Zalo, bán trực tiếp…). Tạo trong Admin → Bán hàng → Đơn ngoài web.
// QUY TẮC DOANH THU: đơn ngoài web chỉ được ghi nhận doanh thu khi chuyển sang "Hoàn thành" (đã giao), theo ngày hoàn thành.
// Đơn đặt qua website vẫn ghi nhận ngay khi đặt (như trước).
import { mergeUnique, parseList } from './lists.js'
export const CHANNELS = ['TikTok Shop', 'TikTok (nhắn tin / livestream)', 'Facebook / Messenger', 'Zalo', 'Instagram', 'Threads', 'YouTube', 'Shopee', 'Lazada', 'Trực tiếp', 'Khách quen', 'Khác']
/** Kênh bán mặc định + các kênh bạn tự thêm ở Cài đặt (đặt "Khác" luôn ở cuối) */
export const channelsOf = (st = {}) => [...mergeUnique(CHANNELS.filter((c) => c !== 'Khác'), parseList(st.extraChannels).filter((c) => c.toLowerCase() !== 'khác')), 'Khác']
export const isChannelOrder = (o) => !!(o && (o.external || o.manual))
