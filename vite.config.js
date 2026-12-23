import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Lúc dựng web: ghi dist/api-cfg.json (địa chỉ Supabase + khóa công khai anon – vốn đã có trong mã web) cho worker/index.js đọc khi SePay gọi /api/sepay */
const apiCfg = (env) => ({
  name: 'll3d-api-cfg', apply: 'build',
  generateBundle() { if (env.VITE_SUPABASE_URL && env.VITE_SUPABASE_ANON_KEY) this.emitFile({ type: 'asset', fileName: 'api-cfg.json', source: JSON.stringify({ url: env.VITE_SUPABASE_URL, key: env.VITE_SUPABASE_ANON_KEY }) }) },
})

export default defineConfig(({ mode }) => ({
  plugins: [react(), apiCfg(loadEnv(mode, process.cwd(), 'VITE_'))],
  build: { rollupOptions: { output: { manualChunks: { supabase: ['@supabase/supabase-js'], react: ['react', 'react-dom', 'react-router-dom'] } } } },
}))
