// Đơn bán ngoài web (TikTok, Facebook, Zalo, bán trực tiếp…). Tạo trong Admin → Bán hàng → Đơn ngoài web.
// QUY TẮC DOANH THU: mọi đơn Bán hàng (web, ngoài web, thủ công) được ghi nhận doanh thu ngay theo ngày tạo đơn; đơn hủy hoặc bị xóa thì không tính.
import { mergeUnique, parseList } from './lists.js'
export const CHANNELS = ['TikTok Shop', 'TikTok (nhắn tin / livestream)', 'Facebook / Messenger', 'Zalo', 'Instagram', 'Threads', 'YouTube', 'Shopee', 'Lazada', 'Trực tiếp', 'Khách quen', 'Khác']
/** Kênh bán mặc định + các kênh bạn tự thêm ở Cài đặt (đặt "Khác" luôn ở cuối) */
export const channelsOf = (st = {}) => [...mergeUnique(CHANNELS.filter((c) => c !== 'Khác'), parseList(st.extraChannels).filter((c) => c.toLowerCase() !== 'khác')), 'Khác']
export const isChannelOrder = (o) => !!(o && (o.external || o.manual))
/** Đơn chuyển sang xưởng theo CÁCH CŨ (trước khi có đồng bộ, không có woId): tiền và doanh thu của đơn này nằm ở đơn xưởng nên bên Bán hàng bỏ qua (giữ nguyên số liệu cũ). */
export const legacyWo = (o) => !!(o && o.wo && !o.woId)
