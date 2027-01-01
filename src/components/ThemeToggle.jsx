import { Moon, Sun, SunMoon } from 'lucide-react'
import { cycleTheme, useThemeChoice } from '../lib/theme.js'

const MODES = { auto: ['Tự động (theo máy)', SunMoon, 'sáng'], light: ['Giao diện sáng', Sun, 'tối'], dark: ['Giao diện tối', Moon, 'tự động theo máy'] }

/** Nút đổi giao diện: bấm xoay vòng Tự động (theo máy) → Sáng → Tối (dùng chung cho trang khách và Admin) */
export default function ThemeToggle({ className = '', label }) {
  const [text, Icon, next] = MODES[useThemeChoice()]
  return (
    <button type="button" onClick={cycleTheme} aria-label={`${text}. Bấm để chuyển sang ${next}`} title={`${text} – bấm để chuyển sang ${next}`}
      className={`flex items-center gap-2 rounded-lg p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white ${className}`}>
      <Icon size={19} />{label && <span className="text-sm">{text}</span>}
    </button>
  )
}
