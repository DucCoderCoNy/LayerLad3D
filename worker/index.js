// Cloudflare Worker chạy cùng web (wrangler.jsonc). Chỉ nhận các đường /api/*, mọi trang khác do Cloudflare trả thẳng file trong dist/.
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

export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (url.pathname === '/api/sepay' || url.pathname === '/api/sepay/') return sepay(req, env, url)
    if (url.pathname.startsWith('/api/')) return json({ error: 'Không có' }, 404)
    return env.ASSETS.fetch(req)
  },
}
