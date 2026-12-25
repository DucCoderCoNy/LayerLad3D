import { useEffect, useState } from 'react'
import { supa, useStore } from '../../lib/store.js'
import { findChats, getConfig, saveConfig, sendTest } from '../../lib/telegram.js'
import { Field, btn, btn2, inp } from '../../components/ui.jsx'

const HOURS = [...Array(24)].map((_, h) => h)

/** Cài đặt "Báo về Telegram" (Cài đặt → Thông báo & mở bán). Lưu riêng lên máy chủ – không nằm trong nút "Lưu cài đặt" chung, vì cài đặt chung khách đọc được. */
export default function TelegramBox() {
  const [cfg, setCfg] = useState(null), [loadErr, setLoadErr] = useState('')
  const [f, setF] = useState({ token: '', chat: '', orders: true, contact: true, daily: true, hour: 21, low: true, lowsup: true })
  const [busy, setBusy] = useState(''), [note, setNote] = useState(null), [chats, setChats] = useState(null)
  const set = (k, v) => setF((c) => ({ ...c, [k]: v }))
  const [st, setSt] = useStore('settings'), period = (k) => run(k, async () => { const { error } = await supa.rpc('tg_admin_period', { kind: k }); if (error) throw new Error(/tg_admin_period/.test(error.message) ? 'Cần chạy migration 019 trên Supabase trước' : error.message); return `Đã gửi báo cáo ${k === 'week' ? 'tuần trước' : 'tháng trước'} về Telegram.` })
  const apply = (c) => { setCfg(c); setF((x) => ({ ...x, token: '', chat: c.chat || '', orders: c.orders ?? true, contact: c.contact ?? true, daily: c.daily ?? true, hour: c.hour ?? 21, low: c.low ?? true, lowsup: c.lowsup ?? true })) }
  useEffect(() => { if (supa) getConfig().then(apply).catch((e) => setLoadErr(e.message)) }, [])

  const run = async (key, fn) => { setBusy(key); setNote(null); try { const m = await fn(); if (m) setNote({ ok: true, text: m }) } catch (e) { setNote({ ok: false, text: e.message }) } finally { setBusy('') } }
  const save = (extra = {}) => saveConfig({ ...f, ...extra, site: window.location.origin, token: (extra.token ?? f.token).trim() }).then((c) => { apply(c); return c })

  if (!supa) return <Box><p className="text-sm text-zinc-400">Chỉ dùng được khi web chạy với máy chủ Supabase (bản online). Ở chế độ demo trên máy này không gửi được tin.</p></Box>
  if (loadErr) return <Box><p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-200">{loadErr}</p></Box>
  if (!cfg) return <Box><p className="text-sm text-zinc-500">Đang tải…</p></Box>
  const ready = cfg.hasToken && cfg.chat

  return (
    <Box>
      <div className={`rounded-lg p-3 text-sm ${ready ? 'bg-emerald-500/10 text-emerald-200' : 'bg-ink-900 text-zinc-300'}`}>
        {ready ? <>✅ Đã kết nối: bot …{cfg.tokenTail} → cuộc trò chuyện <b>{cfg.chat}</b>{cfg.daily !== false && <> · báo cáo lúc <b>{cfg.hour ?? 21}:00</b></>}</> : 'Chưa kết nối. Làm theo 3 bước bên dưới.'}
      </div>

      <details className="rounded-lg bg-ink-900 p-3 text-sm text-zinc-300" open={!cfg.hasToken}>
        <summary className="cursor-pointer font-medium text-white">Bước 1 – Tạo bot Telegram (khoảng 3 phút)</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-400">
          <li>Mở Telegram, tìm <b className="text-zinc-200">@BotFather</b> (có dấu tích xanh), bấm <b>Start</b>.</li>
          <li>Gõ <code className="rounded bg-ink-800 px-1">/newbot</code> rồi gửi.</li>
          <li>Nhập <b>tên hiển thị</b> cho bot, ví dụ <i>LayerLab Báo Đơn</i>.</li>
          <li>Nhập <b>tên đăng nhập</b> cho bot, phải kết thúc bằng <i>bot</i>, ví dụ <i>layerlab_baodon_bot</i>.</li>
          <li>BotFather gửi lại một dòng dạng <code className="rounded bg-ink-800 px-1">123456789:AAE…</code> – đó là <b>mã bot</b>. Copy và dán vào ô dưới. <span className="text-amber-300">Không gửi mã này cho ai.</span></li>
        </ol>
      </details>
      <div className="flex flex-wrap items-end gap-2">
        <Field label={cfg.hasToken ? `Mã bot (đã lưu …${cfg.tokenTail} – để trống nếu không đổi)` : 'Mã bot'}><input type="password" autoComplete="off" value={f.token} onChange={(e) => set('token', e.target.value)} placeholder="123456789:AAE…" className={`${inp} w-80`} /></Field>
        <button type="button" disabled={!!busy || !f.token.trim()} onClick={() => run('token', async () => { await save(); setF((x) => ({ ...x, token: '' })); return 'Đã lưu mã bot trên máy chủ. Sang bước 2.' })} className={btn2}>{busy === 'token' ? 'Đang lưu…' : 'Lưu mã bot'}</button>
      </div>

      <details className="rounded-lg bg-ink-900 p-3 text-sm text-zinc-300" open={cfg.hasToken && !cfg.chat}>
        <summary className="cursor-pointer font-medium text-white">Bước 2 – Cho bot biết gửi tin về đâu</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-zinc-400">
          <li><b>Nhận riêng:</b> trong Telegram mở bot vừa tạo (bấm link BotFather gửi), bấm <b>Start</b> rồi nhắn 1 chữ bất kỳ.</li>
          <li><b>Nhận trong nhóm</b> (sau này): tạo nhóm, thêm bot vào nhóm, rồi nhắn 1 tin trong nhóm.</li>
          <li>Bấm nút <b>"Tìm mã cuộc trò chuyện"</b> bên dưới và chọn đúng tên.</li>
        </ol>
      </details>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Mã cuộc trò chuyện (chat ID)"><input value={f.chat} onChange={(e) => set('chat', e.target.value)} placeholder="vd 123456789 hoặc -100123… (nhóm)" className={`${inp} w-64`} /></Field>
        <button type="button" disabled={!!busy || !cfg.hasToken} onClick={() => run('find', async () => { const l = await findChats(); setChats(l); return l.length ? '' : 'Chưa thấy ai nhắn cho bot. Hãy mở bot trong Telegram, bấm Start, nhắn 1 chữ rồi bấm lại nút này.' })} className={btn2}>{busy === 'find' ? 'Đang tìm…' : 'Tìm mã cuộc trò chuyện'}</button>
      </div>
      {chats?.length > 0 && <div className="flex flex-wrap gap-2">{chats.map((c) => (
        <button key={c.id} type="button" onClick={() => run('chat', async () => { await save({ chat: c.id }); setChats(null); return `Đã chọn "${c.name}". Sang bước 3: bấm "Gửi tin thử".` })} className="rounded-lg border border-accent/40 bg-accent/10 px-3 py-2 text-sm text-accent">
          {c.type === 'private' ? '👤' : '👥'} {c.name} <span className="text-xs text-zinc-400">({c.id})</span></button>))}</div>}

      <div className="space-y-2 rounded-lg bg-ink-900 p-3 text-sm">
        <p className="font-medium text-white">Bước 3 – Chọn loại tin rồi lưu</p>
        <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={f.orders} onChange={(e) => set('orders', e.target.checked)} className="accent-orange-500" />Báo ngay khi khách đặt đơn trên web (gồm đơn in theo yêu cầu cần chốt giá)</label>
        <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={f.contact} onChange={(e) => set('contact', e.target.checked)} className="accent-orange-500" />Báo tin nhắn khách gửi ở trang Liên hệ <span className="text-xs text-zinc-500">(trang Liên hệ hiện chưa có ô gửi tin)</span></label>
        <div className="flex flex-wrap items-center gap-2 text-zinc-200"><label className="flex items-center gap-2"><input type="checkbox" checked={f.daily} onChange={(e) => set('daily', e.target.checked)} className="accent-orange-500" />Báo cáo cuối ngày lúc</label>
          <select value={f.hour} onChange={(e) => set('hour', +e.target.value)} disabled={!f.daily} aria-label="Giờ gửi báo cáo" className={`${inp} !w-24`}>{HOURS.map((h) => <option key={h} value={h}>{h}:00</option>)}</select><span className="text-xs text-zinc-500">(giờ Việt Nam)</span></div>
        <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={f.low} onChange={(e) => set('low', e.target.checked)} className="accent-orange-500" />Báo ngay khi nhựa sắp hết <span className="text-xs text-zinc-500">(tổng 1 loại + màu vừa xuống dưới mức tối thiểu ở Tổng quan kho, và khi hết hẳn)</span></label>
        <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={f.lowsup} onChange={(e) => set('lowsup', e.target.checked)} className="accent-orange-500" />Báo ngay khi vật tư sắp hết <span className="text-xs text-zinc-500">(món có ô "Cảnh báo khi còn ≤")</span></label>
        <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={st.tgWeekly !== false} onChange={(e) => setSt({ ...st, tgWeekly: e.target.checked })} className="accent-orange-500" />Báo cáo tuần <span className="text-xs text-zinc-500">(8:00 sáng thứ Hai – doanh thu, đơn, món bán chạy, khách mới / quay lại, lượt truy cập so với tuần trước; lưu ngay)</span></label>
        <label className="flex items-center gap-2 text-zinc-200"><input type="checkbox" checked={st.tgMonthly !== false} onChange={(e) => setSt({ ...st, tgMonthly: e.target.checked })} className="accent-orange-500" />Báo cáo tháng <span className="text-xs text-zinc-500">(8:00 sáng ngày 1 – tổng kết tháng trước; lưu ngay)</span></label>
        <p className="text-xs text-zinc-500">Đơn do admin tự tạo (thủ công / ngoài web) không báo. Link trong tin mở về: {window.location.origin}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!!busy} onClick={() => run('save', async () => { await save(); return 'Đã lưu cài đặt Telegram.' })} className={btn}>{busy === 'save' ? 'Đang lưu…' : 'Lưu cài đặt Telegram'}</button>
        <button type="button" disabled={!!busy || !ready} onClick={() => run('msg', () => sendTest('msg'))} className={btn2}>{busy === 'msg' ? 'Đang gửi…' : 'Gửi tin thử'}</button>
        <button type="button" disabled={!!busy || !ready} onClick={() => run('order', () => sendTest('order'))} className={btn2}>{busy === 'order' ? 'Đang gửi…' : 'Gửi thử đơn mới nhất'}</button>
        <button type="button" disabled={!!busy || !ready} onClick={() => run('report', () => sendTest('report'))} className={btn2}>{busy === 'report' ? 'Đang gửi…' : 'Gửi thử báo cáo hôm nay'}</button>
        <button type="button" disabled={!!busy || !ready} onClick={() => period('week')} className={btn2}>{busy === 'week' ? 'Đang gửi…' : 'Gửi thử báo cáo tuần'}</button>
        <button type="button" disabled={!!busy || !ready} onClick={() => period('month')} className={btn2}>{busy === 'month' ? 'Đang gửi…' : 'Gửi thử báo cáo tháng'}</button>
        <button type="button" disabled={!!busy || !ready} onClick={() => run('low', () => sendTest('low'))} className={btn2}>{busy === 'low' ? 'Đang gửi…' : 'Gửi thử nhựa sắp hết'}</button>
      </div>
      {note && <p className={`rounded-lg p-3 text-sm ${note.ok ? 'bg-emerald-500/10 text-emerald-200' : 'bg-red-500/10 text-red-200'}`}>{note.text}</p>}
    </Box>
  )
}

const Box = ({ children }) => (
  <fieldset className="space-y-3 rounded-2xl border border-sky-500/30 bg-ink-800 p-5">
    <legend className="px-2 font-semibold text-sky-300">📱 Báo về Telegram</legend>
    {children}
    <p className="text-xs text-zinc-500">Máy chủ tự gửi tin, không cần mở trang Admin. Mã bot cất trên máy chủ, không hiện lại trên web. Nút này lưu riêng, không cần bấm "Lưu cài đặt" ở dưới.</p>
  </fieldset>
)
