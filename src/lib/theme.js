// GIAO DIỆN SÁNG / TỐI cho cả trang khách và Admin.
// Lựa chọn lưu ở localStorage 'll3d:theme' ('light' | 'dark'); chưa chọn → theo cài đặt máy của người xem.
// Thẻ <html> có class "light" (Tailwind dùng) và data-mode="light|dark" (chủ đề lễ hội dùng).
// index.html có đoạn script nhỏ áp dụng trước khi trang hiện để không bị nháy màu.
import { useSyncExternalStore } from 'react'

const KEY = 'll3d:theme', mq = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-color-scheme: light)') : null
const subs = new Set()
const saved = () => { try { return localStorage.getItem(KEY) } catch { return null } }
export const currentTheme = () => saved() || (mq?.matches ? 'light' : 'dark')

function apply(anim) {
  const t = currentTheme(), el = document.documentElement
  if (anim) { el.classList.add('theme-anim'); setTimeout(() => el.classList.remove('theme-anim'), 300) }
  el.classList.toggle('light', t === 'light')
  el.dataset.mode = t // data-mode="light" | "dark" – dùng cho bảng màu chủ đề lễ hội (index.css)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f4f5f7' : '#0a0c0f')
  subs.forEach((f) => f())
}
export function setTheme(t) { try { localStorage.setItem(KEY, t) } catch {} apply(true) }
export const toggleTheme = () => setTheme(currentTheme() === 'light' ? 'dark' : 'light')
mq?.addEventListener?.('change', () => !saved() && apply(true))
if (typeof document !== 'undefined') apply()

export const useTheme = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, currentTheme)
