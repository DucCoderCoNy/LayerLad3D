// Đọc mã vạch (Code 128) trên phiếu giao hàng bằng thư viện ZXing – chỉ tải khi trang Quay video đóng hàng cần (import động).
// Safari trên iPhone chưa có bộ đọc mã vạch sẵn. Dùng để DỪNG quay khi phiếu đã dán lên hộp, cong / chỉ thấy phần mã vạch.
import { BinaryBitmap, BitArray, Code128Reader, HybridBinarizer, NotFoundException, RGBLuminanceSource } from '@zxing/library'

// Mã vạch TikTok / J&T có ô "COD" đen sát bên trái (gần như không có lề trắng) nên ZXing nhận nhầm điểm bắt đầu:
// thử bắt đầu từ từng vạch đen trong 14 vạch đầu hàng, cả 2 chiều (phiếu cầm lộn đầu), bỏ kiểm tra lề trắng.
// Vẫn an toàn: Code 128 có số kiểm tra, và trang chỉ dừng khi đọc ra đúng mã đơn đang quay.
class LooseCode128 extends Code128Reader {
  decodeRow(n, row, hints) {
    const W = row.getSize()
    for (const rev of [false, true]) {
      const src = new BitArray(W)
      for (let i = 0; i < W; i++) if (row.get(rev ? W - 1 - i : i)) src.set(i)
      for (let x = 0, k = 0; x < W && k < 14; x++) {
        if (!src.get(x) || (x && src.get(x - 1))) continue
        k++
        const r = new BitArray(W)
        for (let i = x; i < W; i++) if (src.get(i)) r.set(i)
        r.isRange = () => true
        try { return super.decodeRow(n, r, hints) } catch { /* thử vạch kế tiếp */ }
      }
    }
    throw new NotFoundException()
  }
}
const reader = new LooseCode128()

/** Đọc mã vạch từ ImageData (RGBA). Trả về chữ đọc được hoặc '' */
export function readBarcode({ data, width, height }) {
  const g = new Uint8ClampedArray(width * height)
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (data[j] * 77 + data[j + 1] * 150 + data[j + 2] * 29) >> 8
  try { return reader.decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(g, width, height)))).getText().trim() } catch { return '' }
}
