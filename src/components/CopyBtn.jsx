import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyText } from '../lib/clipboard.js'

/** Nút nhỏ "Sao chép" cạnh mã đơn / số tài khoản / số tiền */
export default function CopyBtn({ text, label = 'Sao chép' }) {
  const [ok, setOk] = useState(false)
  const go = async () => { if (await copyText(String(text))) { setOk(true); setTimeout(() => setOk(false), 2000) } }
  return (
    <button type="button" onClick={go} aria-label={`${label} ${text}`} className="ml-1.5 inline-flex items-center gap-1 rounded-md border border-white/15 px-1.5 py-0.5 align-middle text-[11px] font-medium text-zinc-300 hover:border-accent hover:text-accent">
      {ok ? <><Check size={12} />Đã chép</> : <><Copy size={12} />Chép</>}
    </button>)
}
