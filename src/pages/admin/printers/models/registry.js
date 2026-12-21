// Danh sách mô hình 3D riêng theo dòng máy (file nhẹ, không tải thư viện 3D).
// Máy có tên / hãng / model khớp `match` sẽ dùng mô hình riêng; máy khác dùng hình máy in đơn giản.
// Thêm dòng máy mới: dựng file models/<ten>.js (hàm build… giống kobraX.js), khai báo ở đây và trong models/PrinterModel.jsx.
export const MODELS = [
  { id: 'kobraX', label: 'Anycubic Kobra X', match: /kobra\s*-?\s*x\b/i },
  { id: 'a1Mini', label: 'Bambu Lab A1 Mini', match: /\ba1\b/i },
  { id: 'sparkxI7', label: 'SparkX i7', match: /sparkx|\bi7\b/i },
]
export const modelFor = (p = {}) => MODELS.find((m) => m.match.test(`${p.brand || ''} ${p.model || ''} ${p.name || ''}`)) || null
