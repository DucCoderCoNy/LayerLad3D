// "Cài ứng dụng": giữ sự kiện beforeinstallprompt (Android / Chrome) để menu hiện nút cài; iPhone thì hướng dẫn thêm vào màn hình chính.
import { useSyncExternalStore } from 'react'

let prompt = null
const subs = new Set(), emit = () => subs.forEach((f) => f())
if (typeof window !== 'undefined') {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; emit() })
  addEventListener('appinstalled', () => { prompt = null; emit() })
}
const standalone = () => typeof window !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || navigator.standalone === true)
export const isIOS = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone()
/** 'prompt' = cài được bằng 1 chạm, 'ios' = cần hướng dẫn, null = đã cài / không hỗ trợ */
export const useInstall = () => useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => (standalone() ? null : prompt ? 'prompt' : isIOS() ? 'ios' : null))
export async function install() { if (!prompt) return false; prompt.prompt(); const r = await prompt.userChoice.catch(() => null); prompt = null; emit(); return r?.outcome === 'accepted' }
