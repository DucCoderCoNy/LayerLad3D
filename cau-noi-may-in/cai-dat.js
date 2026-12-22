// Cài đặt cầu nối: hỏi thông tin web (1 lần), kiểm tra đăng nhập, lưu config.json, cho tự chạy khi bật máy tính
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline/promises'
import { createClient } from '@supabase/supabase-js'
import { DIR } from './lib/util.js'

const CFG = path.join(DIR, 'config.json')
const old = fs.existsSync(CFG) ? JSON.parse(fs.readFileSync(CFG, 'utf8')) : {}
// Nếu thư mục nằm trong code web có file .env thì lấy sẵn địa chỉ Supabase
const env = {}
try { for (const l of fs.readFileSync(path.join(DIR, '..', '.env'), 'utf8').split(/\r?\n/)) { const m = l.match(/^\s*(VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY)\s*=\s*(.+)\s*$/); if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '') } } catch {}

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const ask = async (q, def) => (await rl.question(def ? `${q}\n  [Enter = giữ: ${def.length > 40 ? def.slice(0, 18) + '…' + def.slice(-10) : def}]: ` : `${q}: `)).trim() || def || ''

console.log('\n=== CÀI ĐẶT CẦU NỐI MÁY IN – LayerLab 3D ===\n')
console.log('Địa chỉ và khoá Supabase: vào supabase.com/dashboard → dự án → ⚙ Project Settings')
console.log('→ Data API: copy "Project URL" · → API Keys (tab Legacy): copy khoá "anon public" (KHÔNG dùng service_role).\n')
const url = (await ask('1) Địa chỉ Supabase (https://xxxx.supabase.co)', old.url || env.VITE_SUPABASE_URL)).replace(/\/(rest|auth)\/v1.*$/i, '').replace(/\/+$/, '') // lỡ dán cả đuôi /rest/v1/ thì tự cắt
const key = (await ask('2) Khoá anon (anon public key)', old.key || env.VITE_SUPABASE_ANON_KEY)).replace(/\s+/g, '')
console.log('\nTài khoản dùng để cầu nối ghi số liệu: dùng tài khoản QUẢN TRỊ (admin) bạn đăng nhập trang /admin.')
const email = await ask('3) Email đăng nhập admin', old.email)
const password = await ask('4) Mật khẩu', old.password)

console.log('\nĐang kiểm tra đăng nhập…')
try {
  const supa = createClient(url, key, { auth: { persistSession: false } })
  const { data, error } = await supa.auth.signInWithPassword({ email, password })
  if (error) throw new Error(error.message)
  const { data: pr } = await supa.from('profiles').select('role').eq('id', data.user.id).maybeSingle()
  if (pr?.role !== 'admin') throw new Error('Tài khoản này không phải quản trị (admin) – cầu nối sẽ không ghi được số liệu')
  const { data: ps } = await supa.from('records').select('id,data').eq('collection', 'printers')
  console.log(`✓ Đăng nhập OK. Có ${ps?.length || 0} máy in, trong đó ${(ps || []).filter((x) => x.data?.ip).length} máy đã nhập IP.`)
} catch (e) { console.log(`✗ Lỗi: ${e.message}\nKiểm tra lại thông tin rồi chạy lại cai-dat.bat.`); rl.close(); process.exit(1) }

fs.writeFileSync(CFG, JSON.stringify({ url, key, email, password }, null, 2))
console.log(`✓ Đã lưu cấu hình vào ${CFG} (chỉ nằm trên máy tính này)`)

// go2rtc: cần để xem camera WebRTC (Creality SparkX i7, K2). Tải bản chính thức từ GitHub của dự án go2rtc (AlexxIT/go2rtc)
const G2 = path.join(DIR, 'go2rtc', 'go2rtc.exe')
if (process.platform === 'win32' && !fs.existsSync(G2)) {
  const yes = (await ask('\nTải go2rtc (khoảng 8 MB) để xem camera máy Creality SparkX i7 / K2? (c = có / k = không)', 'c')).toLowerCase()
  if (yes.startsWith('c')) {
    try {
      console.log('Đang tải go2rtc…')
      const r = await fetch('https://github.com/AlexxIT/go2rtc/releases/latest/download/go2rtc_win64.zip'); if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const dir = path.join(DIR, 'go2rtc'), zip = path.join(dir, 'go2rtc.zip'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(zip, Buffer.from(await r.arrayBuffer()))
      const { spawnSync } = await import('node:child_process')
      spawnSync('powershell', ['-NoProfile', '-Command', `Expand-Archive -Force -LiteralPath '${zip}' -DestinationPath '${dir}'`], { stdio: 'inherit' })
      const exe = fs.readdirSync(dir).find((f) => /^go2rtc.*\.exe$/i.test(f)); if (!exe) throw new Error('không thấy file go2rtc sau khi giải nén')
      if (exe !== 'go2rtc.exe') fs.renameSync(path.join(dir, exe), G2); fs.unlinkSync(zip)
      console.log('✓ Đã tải go2rtc')
    } catch (e) { console.log(`✗ Tải go2rtc lỗi: ${e.message} (bỏ qua – các máy khác vẫn xem camera bình thường)`) }
  }
}

// Tự chạy khi bật máy tính (Windows): đặt 1 file nhỏ vào thư mục Startup của tài khoản đang dùng
if (process.platform === 'win32') {
  const yes = (await ask('\nCho cầu nối TỰ CHẠY mỗi khi bật máy tính? (c = có / k = không)', 'c')).toLowerCase()
  const su = path.join(os.homedir(), 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'LayerLab3D-cau-noi-may-in.vbs')
  if (yes.startsWith('c')) {
    fs.writeFileSync(su, `CreateObject("WScript.Shell").Run """${path.join(DIR, 'chay-an.vbs')}""", 0, False\r\n`)
    console.log('✓ Đã bật tự chạy. Cầu nối chạy ẩn (không hiện cửa sổ) mỗi khi đăng nhập Windows.')
  } else if (fs.existsSync(su)) { fs.unlinkSync(su); console.log('✓ Đã tắt tự chạy.') }
}
rl.close()
console.log('\nXONG. Bấm đúp "chay-an.vbs" để chạy ngay (chạy ẩn), hoặc "chay-cau-noi.bat" để xem cửa sổ nhật ký.')
console.log('Xem nhanh trạng thái: mở trình duyệt vào http://localhost:47913\n')
