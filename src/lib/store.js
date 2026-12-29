// Kho dữ liệu dùng chung. Không có .env -> lưu localStorage (1 máy). Có .env -> lưu Supabase (nhiều máy, realtime).
// API không đổi: const [items, setItems] = useStore('products')
import { useSyncExternalStore } from 'react'
import { createClient } from '@supabase/supabase-js'
import { PRODUCTS, CATEGORIES } from '../data/products.js'
import { POSTS } from '../data/posts.js'
import { DEFSET } from './workshop.js'
import { slugify } from './slug.js'
import { DEFAULT_COLORS } from '../data/colors.js'
import { evalPromo, withPromo } from './promo.js'
import { comboOf, qtyOf, tierOnOf, withComboStock, withTiers } from './product.js'
import { applyGift } from './gift.js'
import { applyLoyal, loyalCfg } from './loyalty.js'
import { areaOf, canWriteCol, FIN_KEYS, lv } from './perms.js'

const URL = import.meta.env.VITE_SUPABASE_URL, KEY = import.meta.env.VITE_SUPABASE_ANON_KEY
export const supa = URL && KEY ? createClient(URL, KEY) : null

const PFX = 'll3d:'
const SEED = {
  products: PRODUCTS.map((p) => ({ ...p, slug: slugify(p.name), stock: 50, active: true, image: '', images: [], colorIds: [] })),
  categories: CATEGORIES.filter((c) => c.id !== 'all'),
  posts: POSTS,
  showcase: [], // thư viện ảnh + đánh giá khách (quản lý trong Admin)
  colors: DEFAULT_COLORS,   // màu nhựa dùng chung (Admin: Quản lý màu)
  printers: [{ id: 'pr-1', name: 'Anycubic Kobra X', model: 'Kobra X', status: 'idle', note: '', active: true }], // máy in (Admin: Máy in)
  ptel: [],                 // số liệu máy in thật do cầu nối ở xưởng gửi lên (cau-noi-may-in/) – web chỉ đọc
  pjobs: [],                // lần in máy thật báo xong/hủy/lỗi + số gram nhựa đã dùng (cầu nối tự trừ kho, hoặc chờ xác nhận)
  printprofiles: [],        // thư viện thông số in theo loại nhựa / hãng (Admin: Xưởng in → Thông số in nhựa)
  wmove: [],                // nhật ký xuất nhập kho (nhựa, vật tư, thành phẩm)
  suppliers: [],            // nhà cung cấp (Admin: Kho → Tổng quan kho)
  recurring: [],            // chi phí định kỳ hàng tháng (thuê chỗ, internet…) – Admin: Thu chi → Chi phí định kỳ
  wlog: [],                 // nhật ký in lỗi / phế phẩm của xưởng (Admin: Tổng quan xưởng)
  packvid: [],              // danh sách video đóng hàng (mã đơn, giờ, đã về máy tính chưa) – video nằm trên điện thoại / máy tính xưởng, không trên web (lib/packvideo.js)
  mkt: [],                  // tiền sàn thực trả từ báo cáo Shopee / TikTok Shop { ch, oid, date, net, gross, kind, batch } – Admin: Tài chính → Tiền từ sàn (lib/marketplace.js), chỉ admin ghi
  banktx: [],               // tiền vào tài khoản do SePay báo (migration 015): đã tự khớp đơn / chưa khớp – Admin: Đơn hàng
  promos: [],               // chương trình / mã khuyến mãi (Admin: Bán hàng → Khuyến mãi); khách chỉ thấy mã công khai qua promo_list()
  customers: [],            // ghi chú nội bộ theo khách (id = số điện thoại chuẩn hóa); lịch sử mua tính từ đơn hàng
  orders: [],
  reviews: [],              // đánh giá của khách { pid, order, name, stars, text, imgs, t, state: wait|ok|hide, reply } – ghi qua RPC review_submit (019), admin duyệt → chép sang sản phẩm
  restock: [],              // khách chờ báo có hàng lại { pid, pname, name, phone, t, state: wait|done } – ghi qua RPC restock_request (017), chỉ admin xem
  stats: [],                // lượt truy cập: 1 bản ghi / ngày 'd-YYYY-MM-DD' chỉ chứa bộ đếm (src/lib/stats.js, migration 016) – Admin: Bán hàng → Lượt truy cập
  requests: [],
  wo: [], ws: [], wc: [], wset: { ...DEFSET }, // xưởng: đơn, kho, thu chi, thông số giá vốn
  alog: [],                 // nhật ký thao tác: ai làm gì, lúc nào (chỉ admin xem – Admin: Hệ thống → Nhật ký thao tác)
  users: [{ id: 'u-admin', name: 'Quản trị viên', email: 'admin@layerlab3d.vn', password: 'admin123', phone: '', role: 'admin', banned: false, createdAt: Date.now() }],
  settings: {
    storeName: 'LayerLab 3D', phone: '0900 000 000', email: 'hello@layerlab3d.vn',
    bankId: '970422', bankAccount: '0123456789', bankHolder: 'NGUYEN VAN A', // 970422 = MB Bank
    pricePerGram: 1500, pricePerHour: 8000, designFee: 50000, shipFee: 25000, freeShipOver: 300000,
    zalo: 'https://zalo.me/0900000000', messenger: '', address: '', hours: '8:00 – 21:00 (T2 – CN)',
    keychainBase: 25000, keychainPerChar: 3000, ttBase: 10000, ttPerCell: 3400, // công cụ tùy biến (server tự tính lại giá)
    shipZones: [{ id: 'z1', name: 'Nội thành Hà Nội / TP.HCM', fee: 20000 }, { id: 'z2', name: 'Các tỉnh/thành khác', fee: 30000 }, { id: 'z3', name: 'Vùng xa, hải đảo', fee: 45000 }],
  },
}
const OBJ = ['settings', 'wset']                 // bộ sưu tập dạng 1 object (lưu id 'main')
const DESC = ['orders', 'requests', 'wo', 'wc', 'pjobs', 'alog', 'banktx', 'packvid']  // mới nhất lên đầu
export const KEYS = Object.keys(SEED).filter((k) => !(supa && k === 'users')) // users chỉ có ở chế độ local
// Chế độ server: khách chỉ tải dữ liệu công khai; đơn/yêu cầu của chính mình khi đã đăng nhập; phần còn lại chỉ admin (tránh tải thừa + RLS vẫn chặn ở server)
const PUBLIC_KEYS = ['products', 'categories', 'posts', 'showcase', 'colors', 'settings']
const USER_KEYS = ['orders', 'requests']
let role = null, perms = {}, actor = null // role: null = chưa đăng nhập, 'customer', 'staff' (thành viên xưởng, quyền theo perms – src/lib/perms.js), 'admin'
// Thành viên xưởng tải mọi dữ liệu xưởng, trừ sổ thu chi khi không có quyền Tài chính và trừ nhật ký thao tác (server cũng chặn y vậy – migration 008)
const staffKeys = () => KEYS.filter((k) => k !== 'alog' && (!FIN_KEYS.includes(k) || lv(perms, 'finance') >= 1))
const keysFor = () => (!supa ? KEYS : role === 'admin' ? KEYS : role === 'staff' ? staffKeys() : role ? [...PUBLIC_KEYS, ...USER_KEYS] : PUBLIC_KEYS)
/** Gọi từ AuthContext khi đăng nhập/đăng xuất: r = vai trò, p = quyền (thành viên), who = { id, name } để ghi nhật ký */
export function setRole(r, p, who) {
  const np = r === 'staff' ? p || {} : {}, changed = role !== (r || null) || JSON.stringify(perms) !== JSON.stringify(np)
  role = r || null; perms = np; actor = role === 'admin' || role === 'staff' ? who || null : null
  if (changed && supa) { Object.keys(cache).forEach((k) => { if (!keysFor().includes(k)) delete cache[k] }); reloadAll() }
}
const listeners = new Set(), cache = {}
let loaded = !supa
const emit = () => listeners.forEach((f) => f())

function read(k) {
  if (!(k in cache)) {
    if (supa) cache[k] = OBJ.includes(k) ? SEED[k] : []
    else { try { const v = localStorage.getItem(PFX + k); cache[k] = v ? (OBJ.includes(k) ? { ...SEED[k], ...JSON.parse(v) } : JSON.parse(v)) : SEED[k] } catch { cache[k] = SEED[k] } }
  }
  return cache[k]
}

/* ---------- Supabase: ghi theo từng bản ghi (so sánh cũ/mới) ---------- */
const rowOf = (k, it) => ({ collection: k, id: OBJ.includes(k) ? 'main' : it.id, data: it, owner: OBJ.includes(k) ? null : it.userId || null })
async function persist(k, old, nv) {
  try {
    if (OBJ.includes(k)) { const { error } = await supa.from('records').upsert(rowOf(k, nv)); if (error) throw error; return }
    const oldMap = new Map(old.map((x) => [x.id, JSON.stringify(x)])), ids = new Set(nv.map((x) => x.id))
    const adds = nv.filter((x) => !oldMap.has(x.id))
    const upd = nv.filter((x) => oldMap.has(x.id) && oldMap.get(x.id) !== JSON.stringify(x))
    const del = old.filter((x) => !ids.has(x.id)).map((x) => x.id)
    if (adds.length) { const { error } = await supa.from('records').insert(adds.map((x) => rowOf(k, x))); if (error) throw error }
    for (const x of upd) { const { error } = await supa.from('records').update({ data: x, updated_at: new Date().toISOString() }).eq('collection', k).eq('id', x.id); if (error) throw error }
    if (del.length) { const { error } = await supa.from('records').delete().eq('collection', k).in('id', del); if (error) throw error }
  } catch (e) {
    console.error(e); alert('Lưu lên server thất bại: ' + (e.message || e) + '\nDữ liệu sẽ được tải lại từ server.'); loadCollection(k)
  }
}
export async function loadCollection(k) {
  const { data, error } = await supa.from('records').select('id,data').eq('collection', k).order('created_at', { ascending: !DESC.includes(k) }).limit(5000)
  if (error) return console.error(error)
  if (OBJ.includes(k)) { if (data[0]) cache[k] = { ...SEED[k], ...data[0].data } } else cache[k] = data.map((r) => r.data)
  emit()
}
export async function reloadAll() { if (!supa) return; await Promise.all(keysFor().map(loadCollection)); loaded = true; emit() }

/** Hàm được gọi sau mỗi lần ghi (k, cũ, mới) – dùng để đồng bộ đơn Bán hàng ↔ đơn xưởng (src/lib/bridge.js).
 *  Chỉ chạy với thay đổi do máy này ghi, không chạy với cập nhật realtime từ máy khác (máy kia đã tự đồng bộ). */
const writeHooks = new Set()
export const onWrite = (fn) => { writeHooks.add(fn); return () => writeHooks.delete(fn) }
/** Hàm được gọi khi máy chủ báo một bộ sưu tập đổi (realtime) – vd máy chủ tự ghi tiền SePay vào đơn, không qua máy nào (k, cũ, mới) */
const remoteHooks = new Set()
export const onRemote = (fn) => { remoteHooks.add(fn); return () => remoteHooks.delete(fn) }

/** Ghi giá trị mới cho 1 bộ sưu tập (cập nhật giao diện ngay, rồi đồng bộ lên server) */
export function write(k, v) {
  const old = read(k)
  // Thành viên: không có quyền ghi bộ sưu tập này, hoặc đang ở trang chỉ được xem → không lưu (ghi kèm từ trang được sửa vẫn chạy, vd in xong tự trừ kho)
  if (role === 'staff' && k !== 'alog' && (!canWriteCol(perms, k, insertOnly(old, v)) || (location.pathname.startsWith('/admin') && lv(perms, areaOf(location.pathname)) < 2))) { deny(); emit(); return false }
  if (actor && STAMP.includes(k) && Array.isArray(v)) { const ids = new Set(old.map((x) => x.id)); v = v.map((x) => (ids.has(x.id) || x.by ? x : { ...x, by: actor.name })) } // ghi tên người làm
  cache[k] = v; emit()
  if (supa) persist(k, old, v); else localStorage.setItem(PFX + k, JSON.stringify(v))
  if (actor && !NO_LOG.includes(k)) logDiff(k, old, v)
  writeHooks.forEach((fn) => { try { fn(k, old, v) } catch (e) { console.error(e) } })
  return true
}
const insertOnly = (old, v) => Array.isArray(old) && Array.isArray(v) && v.length > old.length && (() => { const m = new Map(v.map((x) => [x.id, x])); return old.every((x) => m.get(x.id) === x) })()
let denyAt = 0
const deny = () => { if (Date.now() - denyAt > 3000) { denyAt = Date.now(); setTimeout(() => alert('Bạn chưa được cấp quyền sửa phần này (chỉ xem). Thay đổi không được lưu.\nNhờ admin cấp quyền ở Hệ thống → Người dùng.'), 0) } }
export const myRole = () => role

/* ---------- Nhật ký thao tác: gom các lần ghi trong ~1 giây (1 lần bấm thường ghi nhiều bộ sưu tập) thành 1 dòng ---------- */
const STAMP = ['wmove', 'wc', 'wlog'], NO_LOG = ['alog', 'ptel', 'users']
const FIELDS = { status: 'trạng thái', qty: 'số lượng', paid: 'đã thu', price: 'giá', total: 'tổng', amount: 'số tiền', stock: 'tồn', cond: 'tình trạng', loc: 'vị trí', spool: 'cuộn', active: 'đang dùng', banned: 'khóa', role: 'vai trò' }
const lbl = (x) => String(x.code || x.name || x.title || x.cust || x.label || x.note || x.cat || x.id || '').slice(0, 60) + (typeof x.amount === 'number' && x.amount ? ` (${x.amount.toLocaleString('vi-VN')}đ)` : '')
const fv = (v) => (v == null || v === '' ? '—' : typeof v === 'number' ? v.toLocaleString('vi-VN') : typeof v === 'boolean' ? (v ? 'có' : 'không') : typeof v === 'object' ? '…' : String(v).slice(0, 30))
let pend = null
function logDiff(k, old, v) {
  let part
  if (OBJ.includes(k)) { const ch = [...new Set([...Object.keys(old || {}), ...Object.keys(v || {})])].filter((f) => JSON.stringify(old?.[f]) !== JSON.stringify(v?.[f])); if (!ch.length) return; part = { k, upd: [`sửa: ${ch.slice(0, 8).join(', ')}`], n: 1 } }
  else {
    const om = new Map(old.map((x) => [x.id, x])), ids = new Set(v.map((x) => x.id))
    const add = v.filter((x) => !om.has(x.id)).map(lbl), del = old.filter((x) => !ids.has(x.id)).map(lbl)
    const upd = v.filter((x) => om.has(x.id) && om.get(x.id) !== x && JSON.stringify(om.get(x.id)) !== JSON.stringify(x)).map((x) => {
      const o = om.get(x.id), ch = Object.keys(FIELDS).filter((f) => JSON.stringify(o[f]) !== JSON.stringify(x[f])).map((f) => `${FIELDS[f]} ${fv(o[f])} → ${fv(x[f])}`)
      return lbl(x) + (ch.length ? ': ' + ch.join(', ') : '')
    })
    const n = add.length + upd.length + del.length; if (!n) return
    part = { k, add: add.slice(0, 15), upd: upd.slice(0, 15), del: del.slice(0, 15), n }
  }
  logPart(part)
}
function logPart(part) { if (!actor) return; if (!pend) { pend = []; setTimeout(flushLog, 1000) } pend.push(part) }
/** Ghi 1 dòng nhật ký tự viết (vd đổi quyền thành viên ở bảng profiles, không đi qua write) */
export const logNote = (k, text) => logPart({ k, upd: [text], n: 1 })
function flushLog() {
  const parts = pend; pend = null; if (!actor || !parts?.length) return
  const e = { id: uid('al'), t: Date.now(), uid: actor.id, by: actor.name, role, page: location.pathname, parts }
  const cur = read('alog'); write('alog', supa ? [e, ...cur] : [e, ...cur].slice(0, 3000))
}
export const getStore = read
export function useStore(k) {
  const v = useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => read(k))
  return [v, (nv) => write(k, typeof nv === 'function' ? nv(read(k)) : nv)]
}
export const useLoaded = () => useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb) }, () => loaded)
export const uid = (p) => p + '-' + Math.random().toString(36).slice(2, 8)

/** Đặt hàng: remote -> hàm place_order trên server (tính lại giá, trừ kho). local -> ghi trực tiếp */
export async function placeOrder(o) {
  if (!supa) {
    // Giảm mua nhiều → mã khuyến mãi → mã giới thiệu + điểm: tính lại như các trigger 017 / 014 – không tin số giảm gửi lên
    if (!o.manual && !o.external && !['admin', 'staff'].includes(role)) {
      const ps = read('products'), items = withTiers(o.items, ps, tierOnOf(read('settings'))), subtotal = items.reduce((t, i) => t + i.price * i.qty, 0)
      o = { ...o, items, subtotal, total: subtotal + (+o.ship || 0) }
      o = withPromo(o, evalPromo({ items: o.items, ship: o.ship, phone: o.customer?.phone, codes: o.promoCodes, strict: true }))
      o = applyLoyal(o, loyalCfg(read('settings')))
    } else if (!o.manual && !o.external) { const items = withTiers(o.items, read('products'), false), subtotal = items.reduce((t, i) => t + i.price * i.qty, 0); o = { ...o, items, subtotal, total: subtotal + (+o.ship || 0) } } // tài khoản shop: chỉ flash sale (place_order áp cho mọi người)
    if (!o.manual && !o.external) o = applyGift(o, read('settings')) // gói quà: giống orders_2gift (019)
    { const ps = read('products'); o = { ...o, items: o.items.map((i) => { const c = comboOf(ps.find((p) => p.id === i.id)); return c.length ? { ...i, combo: c.map((x) => ({ ...x, name: ps.find((p) => p.id === x.id)?.name || '' })) } : i }) } } // combo: ghi món bên trong để trừ / hoàn kho
    const st = read('settings'), pct = st.depositPct == null || st.depositPct === '' ? 20 : Math.max(0, Math.min(100, +st.depositPct || 0)) // giống trigger orders_deposit (012)
    if (o.status === 'new' && (o.customer?.payment || 'cod') === 'cod' && !o.manual && !o.external && pct > 0 && !['admin', 'staff'].includes(role)) {
      const due = Math.min(o.total, Math.ceil((o.total * pct) / 100 / 1000) * 1000), until = o.createdAt + (+st.depositHours > 0 ? +st.depositHours : 24) * 3600000
      if (due > 0) o = { ...o, status: 'deposit', depositDue: due, depositUntil: until, history: [{ t: o.createdAt, text: `Chờ khách chuyển cọc ${due.toLocaleString('vi-VN')}₫` }] }
    }
    write('orders', [o, ...read('orders')])
    write('products', withComboStock(read('products').map((p) => { // trừ tồn kho (cả phân loại, món trong combo, suất flash sale) – giống place_order trên server
      const mine = o.items.filter((i) => i.id === p.id), q = qtyOf(o, p.id), sq = mine.filter((i) => i.salePct).reduce((s, i) => s + i.qty, 0)
      if (sq) p = { ...p, sale: { ...p.sale, sold: (+p.sale?.sold || 0) + sq } }
      if (!q) return p
      const variants = p.variants?.length ? p.variants.map((v) => { const n = mine.filter((i) => i.variant === v.id).reduce((s, i) => s + i.qty, 0); return n ? { ...v, stock: Math.max(0, (+v.stock || 0) - n) } : v }) : p.variants
      return { ...p, stock: Math.max(0, p.stock - q), ...(variants && { variants }) }
    })))
    return o
  }
  // place_order_v2 (migration 012) trả về đơn đã lưu, có trạng thái "Chờ đặt cọc" + tiền cọc; máy chủ chưa chạy 012 thì dùng bản cũ
  let { data, error } = await supa.rpc('place_order_v2', { o })
  if (error && /place_order_v2|PGRST202|schema cache/i.test(error.message + error.code)) ({ data, error } = await supa.rpc('place_order', { o }))
  if (error) throw new Error(error.message)
  const mine = JSON.parse(localStorage.getItem(PFX + 'mine') || '[]') // khách chưa đăng nhập vẫn xem lại được đơn của mình
  localStorage.setItem(PFX + 'mine', JSON.stringify([data, ...mine].slice(0, 20)))
  loadCollection('products'); loadCollection('orders')
  return data
}
export const findOrder = (id) => read('orders').find((x) => x.id === id) || JSON.parse(localStorage.getItem(PFX + 'mine') || '[]').find((x) => x.id === id)

/** Nạp sản phẩm mẫu + cài đặt mặc định lên server (chỉ admin, dùng 1 lần đầu) */
export async function seedRemote() {
  if (read('products').length && !confirm('Server đã có sản phẩm. Vẫn nạp thêm sản phẩm mẫu?')) return
  const have = new Set(read('products').map((p) => p.id))
  write('products', [...read('products'), ...SEED.products.filter((p) => !have.has(p.id))])
  const hc = new Set(read('categories').map((c) => c.id)), hp = new Set(read('posts').map((c) => c.id))
  write('categories', [...read('categories'), ...SEED.categories.filter((c) => !hc.has(c.id))])
  write('posts', [...read('posts'), ...SEED.posts.filter((c) => !hp.has(c.id))])
  write('settings', { ...SEED.settings, ...read('settings') }); write('wset', { ...SEED.wset, ...read('wset') })
}
export function resetAll() { Object.keys(SEED).forEach((k) => localStorage.removeItem(PFX + k)); localStorage.removeItem('ll3d:session'); localStorage.removeItem('ll3d:cart'); location.href = '/' }

/* ---------- Khởi động chế độ server: tải dữ liệu + nhận cập nhật realtime từ máy khác ---------- */
if (supa) {
  reloadAll()
  supa.channel('records').on('postgres_changes', { event: '*', schema: 'public', table: 'records' }, (p) => {
    const row = p.eventType === 'DELETE' ? p.old : p.new, k = row?.collection
    if (!k || !keysFor().includes(k)) return
    const before = read(k)
    if (OBJ.includes(k)) { if (p.eventType !== 'DELETE') cache[k] = { ...SEED[k], ...p.new.data } }
    else {
      const arr = [...read(k)], i = arr.findIndex((x) => x.id === row.id)
      if (p.eventType === 'DELETE') { if (i >= 0) arr.splice(i, 1) }
      else if (i >= 0) arr[i] = p.new.data
      else DESC.includes(k) ? arr.unshift(p.new.data) : arr.push(p.new.data)
      cache[k] = arr
    }
    emit()
    remoteHooks.forEach((fn) => { try { fn(k, before, read(k)) } catch (e) { console.error(e) } })
  }).subscribe()
  document.addEventListener('visibilitychange', () => !document.hidden && reloadAll())
}
