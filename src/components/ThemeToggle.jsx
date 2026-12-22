import { Moon, Sun } from 'lucide-react'
import { toggleTheme, useTheme } from '../lib/theme.js'

/** Nút đổi giao diện sáng / tối (dùng chung cho trang khách và Admin) */
export default function ThemeToggle({ className = '', label }) {
  const t = useTheme(), light = t === 'light'
  return (
    <button type="button" onClick={toggleTheme} aria-label={light ? 'Chuyển sang giao diện tối' : 'Chuyển sang giao diện sáng'} title={light ? 'Giao diện tối' : 'Giao diện sáng'}
      className={`flex items-center gap-2 rounded-lg p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white ${className}`}>
      {light ? <Moon size={19} /> : <Sun size={19} />}{label && <span className="text-sm">{light ? 'Giao diện tối' : 'Giao diện sáng'}</span>}
    </button>
  )
}
