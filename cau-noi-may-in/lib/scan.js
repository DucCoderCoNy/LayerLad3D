// Tự dò máy in trong mạng LAN của máy tính này: gõ cửa các cổng đặc trưng của từng hãng trên mọi địa chỉ x.x.x.1–254
// Chỉ "hỏi thăm" (mở kết nối rồi đóng), không đăng nhập, không gửi lệnh.
import os from 'node:os'
import tls from 'node:tls'
import WebSocket from 'ws'
import { getJson, portOpen } from './util.js'

const PORTS = [18910, 8883, 7125, 9999]
/** Mã model nội bộ của Creality → tên bán ra (F022 = SparkX i7, đã kiểm tra trên máy thật; mã khác thì hiện nguyên mã) */
const CREALITY = { F022: 'SparkX i7' }
/** Đầu số serial Bambu → tên model */
const BAMBU = [['0300', 'A1 mini'], ['039', 'A1'], ['01S', 'P1P'], ['01P', 'P1S'], ['00M', 'X1 Carbon'], ['00W', 'X1'], ['03W', 'X1E'], ['094', 'H2D']]

/** Các dải mạng /24 của máy tính này (bỏ mạng ảo của VirtualBox/WSL…) */
export function subnets() {
  const out = []
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (/vEthernet|VirtualBox|VMware|WSL|Hyper-V|Loopback|docker/i.test(name)) continue
    for (const a of list || []) if (a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')) out.push({ base: a.address.split('.').slice(0, 3).join('.'), me: a.address })
  }
  return [...new Map(out.map((x) => [x.base, x])).values()].slice(0, 3)
}

const bambuSN = (host) => new Promise((res) => {
  const s = tls.connect({ host, port: 8883, rejectUnauthorized: false }); const done = (v) => { s.destroy(); res(v) }
  s.setTimeout(4000, () => done(null)); s.once('error', () => done(null)); s.once('secureConnect', () => done(s.getPeerCertificate()?.subject?.CN || null))
})
const crealityModel = (host) => new Promise((res) => {
  let ws; const done = (v) => { try { ws.terminate() } catch {} res(v) }; const t = setTimeout(() => done(null), 4000)
  try { ws = new WebSocket(`ws://${host}:9999`, { handshakeTimeout: 3000 }) } catch { clearTimeout(t); return res(null) }
  ws.on('message', (b) => { try { const m = JSON.parse(b.toString()); if (m.model || m.hostname) { clearTimeout(t); done(m.model || m.hostname) } } catch {} })
  ws.on('error', () => { clearTimeout(t); done(null) })
})

/** Nhận diện 1 thiết bị theo các cổng đang mở */
async function identify(ip, open) {
  if (open.has(18910)) {
    try { const i = await getJson(`http://${ip}:18910/info`, {}, 3000); return { ip, kind: 'anycubic', brand: 'Anycubic', model: String(i.modelName || 'Anycubic').replace(/^Anycubic\s+/i, ''), name: i.deviceName || i.modelName || '', lan: i.ctrlType !== 'cloud' } } catch {}
  }
  if (open.has(8883)) {
    const sn = await bambuSN(ip), m = sn && BAMBU.find(([k]) => sn.startsWith(k))
    return { ip, kind: 'bambu', brand: 'Bambu Lab', model: m ? m[1] : '', sn: sn || '', needCode: true }
  }
  if (open.has(7125) || open.has(9999)) {
    const model = open.has(9999) ? await crealityModel(ip) : null
    let host = ''; try { host = (await getJson(`http://${ip}:7125/printer/info`, {}, 3000))?.result?.hostname || '' } catch {}
    const code = String(model || '').toUpperCase()
    return { ip, kind: open.has(7125) ? 'moonraker' : 'creality', brand: model || open.has(9999) ? 'Creality' : '', model: CREALITY[code] || model || '', name: host }
  }
  return null
}

/** Dò toàn bộ mạng, trả về danh sách máy in tìm thấy */
export async function scanLan() {
  const nets = subnets(), found = []
  for (const { base, me } of nets) {
    const hosts = []
    for (let i = 1; i < 255; i++) { const ip = `${base}.${i}`; if (ip !== me) hosts.push(ip) }
    // chia nhóm 64 địa chỉ / lượt cho nhẹ mạng
    for (let k = 0; k < hosts.length; k += 64) {
      await Promise.all(hosts.slice(k, k + 64).map(async (ip) => {
        const open = new Set((await Promise.all(PORTS.map(async (p) => ((await portOpen(ip, p, 1200)) ? p : 0)))).filter(Boolean))
        if (open.size) { const d = await identify(ip, open); if (d) found.push(d) }
      }))
    }
  }
  return { nets: nets.map((n) => `${n.base}.x`), found: found.sort((a, b) => a.ip.localeCompare(b.ip, undefined, { numeric: true })) }
}
