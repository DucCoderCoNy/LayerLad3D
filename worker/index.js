// Cloudflare Worker chạy cùng web (wrangler.jsonc). Chỉ nhận các đường /api/*, mọi trang khác do Cloudflare trả thẳng file trong dist/.
// /api/hit: web gửi bộ đếm lượt truy cập (src/lib/stats.js) → thêm tỉnh/thành do Cloudflare đoán từ IP (không lưu IP) → hàm stats_hit (migration 016).
// /api/sepay: SePay báo có tiền vào tài khoản MB Bank → chuyển nguyên văn sang hàm sepay_webhook trên Supabase (migration 015).
// Worker KHÔNG giữ bí mật nào: dùng địa chỉ Supabase + khóa công khai anon (giống web), lấy từ biến SUPABASE_URL / SUPABASE_ANON_KEY
// nếu có, không thì từ file /api-cfg.json do vite.config.js tạo lúc dựng web. Khóa API của SePay được kiểm tra trên máy chủ Supabase.
let cfg = null
async function config(env, url) {
  if (env.SUPABASE_URL && env.SUPABASE_ANON_KEY) return { url: env.SUPABASE_URL, key: env.SUPABASE_ANON_KEY }
  if (cfg) return cfg
  const r = await env.ASSETS.fetch(new Request(url.origin + '/api-cfg.json'))
  const j = r.ok && /json/.test(r.headers.get('content-type') || '') ? await r.json().catch(() => null) : null
  if (j?.url && j?.key) cfg = j
  return cfg
}
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

async function sepay(req, env, url) {
  if (req.method === 'GET') return json({ ok: true, note: 'LayerLab 3D: địa chỉ nhận tin SePay đang chạy. SePay gửi bằng POST.' })
  if (req.method !== 'POST') return json({ success: false, error: 'Chỉ nhận POST' }, 405)
  const raw = await req.text()
  if (raw.length > 20000) return json({ success: false, error: 'Dữ liệu quá lớn' }, 413)
  let body; try { body = JSON.parse(raw) } catch { return json({ success: false, error: 'Không phải JSON' }, 400) }
  const c = await config(env, url)
  if (!c) return json({ success: false, error: 'Web chưa nối máy chủ Supabase' }, 503)
  const r = await fetch(`${c.url.replace(/\/$/, '')}/rest/v1/rpc/sepay_webhook`, {
    method: 'POST', signal: AbortSignal.timeout(25000),
    headers: { apikey: c.key, authorization: `Bearer ${c.key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ p_auth: req.headers.get('authorization') || '', p_body: body }),
  }).catch((e) => ({ ok: false, status: 504, text: async () => String(e) }))
  if (!r.ok) return json({ success: false, error: 'Máy chủ lỗi: ' + (await r.text()).slice(0, 300) }, 502) // SePay sẽ gửi lại sau
  const d = await r.json().catch(() => null)
  if (d?.success) return json({ success: true })
  return json({ success: false, error: d?.error || 'Không ghi nhận được' }, /khóa/i.test(d?.error || '') ? 401 : 400)
}

// Tên tỉnh/thành Cloudflare trả bằng tiếng Anh → tiếng Việt cho các nơi hay gặp, còn lại giữ nguyên
const REG = { Hanoi: 'Hà Nội', 'Ho Chi Minh': 'TP.HCM', 'Da Nang': 'Đà Nẵng', Haiphong: 'Hải Phòng', 'Hai Phong': 'Hải Phòng', 'Can Tho': 'Cần Thơ', 'Dong Nai': 'Đồng Nai', 'Binh Duong': 'Bình Dương', 'Khanh Hoa': 'Khánh Hòa', 'Bac Ninh': 'Bắc Ninh', 'Quang Ninh': 'Quảng Ninh', 'Thanh Hoa': 'Thanh Hóa', 'Nghe An': 'Nghệ An', 'Thua Thien Hue': 'Huế', 'Lam Dong': 'Lâm Đồng', 'Ba Ria-Vung Tau': 'Bà Rịa – Vũng Tàu' }
const BOT = /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|zalo.*preview|preview|headless|lighthouse|pingdom|uptime|curl|wget|python|axios|node-fetch/i
async function hit(req, env, url) {
  if (req.method !== 'POST') return new Response(null, { status: 204 })
  if (BOT.test(req.headers.get('user-agent') || '')) return new Response(null, { status: 204 }) // robot / máy quét link: không đếm
  const raw = await req.text()
  if (raw.length > 2000) return new Response(null, { status: 413 })
  let d; try { d = JSON.parse(raw) } catch { return new Response(null, { status: 400 }) }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return new Response(null, { status: 400 })
  delete d.reg
  const cf = req.cf || {}
  if (d.uv && cf.country) d.reg = { [cf.country === 'VN' ? REG[cf.region] || cf.region || 'Việt Nam (không rõ tỉnh)' : 'Nước ngoài · ' + cf.country]: 1 }
  const c = await config(env, url)
  if (!c) return new Response(null, { status: 204 })
  await fetch(`${c.url.replace(/\/$/, '')}/rest/v1/rpc/stats_hit`, {
    method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { apikey: c.key, authorization: `Bearer ${c.key}`, 'content-type': 'application/json' }, body: JSON.stringify({ p: d }),
  }).catch(() => null)
  return new Response(null, { status: 204 })
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (url.pathname === '/api/sepay' || url.pathname === '/api/sepay/') return sepay(req, env, url)
    if (url.pathname === '/api/hit') return hit(req, env, url)
    if (url.pathname.startsWith('/api/')) return json({ error: 'Không có' }, 404)
    return env.ASSETS.fetch(req)
  },
}
