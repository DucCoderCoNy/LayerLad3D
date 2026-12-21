// "Bộ chuyển đổi" kết nối cho từng dòng máy in – CHUẨN BỊ cho tích hợp LAN / camera / ESP32 về sau.
// Hiện CHƯA có cầu nối nào: mọi máy ở chế độ Thủ công, mọi khả năng (camera, điều khiển, thông số) = chưa hỗ trợ.
// Không giả lập kết nối. Khi có cầu nối (chương trình chạy ở xưởng đọc máy rồi gửi lên Supabase), chỉ cần:
//   1) bật khả năng (caps) cho đúng dòng máy, 2) cho status() đọc dữ liệu thật (vd bảng printer_telemetry), 3) gửi lệnh qua cầu nối.
// Giao diện (thẻ máy, panel Camera / Điều khiển / Thông số) đã đọc theo caps + status nên không phải làm lại.

const NONE = { camera: false, control: false, telemetry: false }
const manual = () => ({ mode: 'manual', online: false, label: 'Thủ công', note: 'Chưa có cầu nối LAN – trạng thái do bạn cập nhật' })

/** Mỗi dòng máy một bộ chuyển đổi. match: nhận diện theo hãng / model / tên máy */
export const ADAPTERS = [
  { id: 'bambu', label: 'Bambu Lab', match: /bambu|\ba1\b|a1 mini|p1s|p1p|x1/i, caps: NONE, status: manual, how: 'Bambu Lab có chế độ kết nối LAN riêng – cần cầu nối tại xưởng để đọc trạng thái và camera.' },
  { id: 'anycubic', label: 'Anycubic', match: /anycubic|kobra/i, caps: NONE, status: manual, how: 'Cần tìm hiểu cách kết nối của dòng máy này (firmware gốc hoặc Klipper) rồi viết cầu nối tương ứng.' },
  { id: 'sparkx', label: 'SparkX', match: /sparkx|\bi7\b/i, caps: NONE, status: manual, how: 'Cần tìm hiểu cách kết nối của dòng máy này rồi viết cầu nối tương ứng.' },
  { id: 'generic', label: 'Máy khác', match: /.*/, caps: NONE, status: manual, how: 'Chưa có bộ kết nối cho dòng máy này.' },
]
export const adapterFor = (p = {}) => ADAPTERS.find((a) => a.match.test(`${p.brand || ''} ${p.model || ''} ${p.name || ''}`)) || ADAPTERS[ADAPTERS.length - 1]
