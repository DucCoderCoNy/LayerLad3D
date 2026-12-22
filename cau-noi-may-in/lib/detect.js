// Chỉ cần IP: tự dò máy thuộc loại nào rồi chọn bộ đọc phù hợp
import { AnycubicDriver } from './anycubic.js'
import { BambuDriver } from './bambu.js'
import { CrealityDriver } from './creality.js'
import { MoonrakerDriver } from './moonraker.js'
import { getJson, portOpen } from './util.js'

const tryAnycubic = async (p, ip) => { try { const i = await getJson(`http://${ip}:18910/info`, {}, 3000); if (i && (i.token || i.ctrlType || i.modelName)) return new AnycubicDriver(p, ip) } catch {} }
const tryMoonraker = async (p, ip) => {
  for (const base of [`http://${ip}:7125`, `http://${ip}`, `http://${ip}:4408`]) {
    try { const r = await getJson(`${base}/printer/info`, {}, 3000); if (r?.result?.state) return new MoonrakerDriver(p, ip, base) } catch {}
  }
}
const tryCreality = async (p, ip) => ((await portOpen(ip, 9999)) ? new CrealityDriver(p, ip) : null)
const tryBambu = async (p, ip) => ((await portOpen(ip, 8883)) ? new BambuDriver(p, ip) : null)

/** Trả về bộ đọc (chưa start) hoặc ném lỗi tiếng Việt */
export async function detect(p, ip) {
  const hint = `${p.brand || ''} ${p.model || ''} ${p.name || ''}`
  const order = p.lanCode || /bambu|\ba1\b|a1 ?mini|p1[sp]|x1/i.test(hint) ? [tryBambu, tryAnycubic, tryMoonraker, tryCreality]
    : /anycubic|kobra/i.test(hint) ? [tryAnycubic, tryMoonraker, tryCreality, tryBambu]
      : [tryMoonraker, tryAnycubic, tryCreality, tryBambu]
  for (const f of order) { const d = await f(p, ip); if (d) return d }
  const alive = (await portOpen(ip, 80, 2000)) || (await portOpen(ip, 443, 2000))
  throw new Error(alive ? 'Có thiết bị ở IP này nhưng không nhận ra loại máy in – kiểm tra đã bật chế độ LAN trên máy chưa'
    : 'Không liên lạc được với IP này (máy tắt, sai IP, hoặc máy tính cầu nối khác mạng wifi với máy in)')
}
