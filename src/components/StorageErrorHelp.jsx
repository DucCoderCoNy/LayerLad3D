import { useState } from 'react'
import { STORAGE_FIX_SQL } from '../lib/upload.js'
import { copyText } from '../lib/clipboard.js'

/** Hiện ngay dưới thông báo lỗi tải ảnh: hướng dẫn 3 bước + nút copy lệnh SQL sửa kho ảnh. Chỉ hiện khi lỗi liên quan tới kho ảnh. */
export default function StorageErrorHelp({ message = '' }) {
  const [done, setDone] = useState(null)
  if (!/public-images|bucket|row-level|quyền tải ảnh|kho ảnh/i.test(message)) return null
  return (
    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
      <p className="font-semibold">Cách sửa (khoảng 1 phút):</p>
      <ol className="mt-1 list-decimal space-y-0.5 pl-4">
        <li>Bấm nút bên dưới để copy lệnh SQL.</li>
        <li>Mở <b>Supabase → SQL Editor → New query</b>, dán vào rồi bấm <b>Run</b>.</li>
        <li>Quay lại đây, thêm ảnh lại (nếu còn lỗi, tải lại trang bằng Ctrl+F5).</li>
      </ol>
      <button type="button" onClick={async () => setDone(await copyText(STORAGE_FIX_SQL))} className="mt-2 rounded-lg bg-amber-400 px-3 py-1.5 font-semibold text-onaccent hover:bg-amber-300">Copy lệnh SQL sửa kho ảnh</button>
      {done === true && <span className="ml-2 text-emerald-300">✓ Đã copy</span>}
      {done === false && <span className="ml-2 text-red-300">Không copy được – hãy mở file supabase/migrations/004_fix_image_storage.sql</span>}
      <p className="mt-2 text-amber-200/70">Nếu sau đó vẫn báo lỗi về quyền, tài khoản của bạn cần có role = admin trong bảng profiles (xem cuối file SQL).</p>
    </div>
  )
}
