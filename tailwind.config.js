/** Bảng màu & font của toàn site – sửa tại đây để đổi giao diện.
 *  Màu nền (ink), chữ (white, zinc) và neon đọc từ biến CSS trong src/index.css → đổi giao diện SÁNG / TỐI chỉ bằng class "light" trên thẻ <html>.
 *  Ở giao diện sáng: "white" là màu chữ đậm, các lớp phủ bg-white/5, border-white/10 thành lớp phủ tối nhạt – nên code cũ tự hợp cả 2 giao diện. */
const v = (name) => `rgb(var(--${name}) / <alpha-value>)`
const zinc = Object.fromEntries([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((k) => [k, v(`zinc-${k}`)]))

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        white: v('white'),
        paper: '#ffffff', // trắng thật ở mọi giao diện (nền ảnh QR…)
        onaccent: v('onaccent'), // chữ trên nền màu nhấn (đổi theo dịp lễ)
        zinc,
        ink: { 950: v('ink-950'), 900: v('ink-900'), 800: v('ink-800'), 700: v('ink-700') },
        accent: { DEFAULT: v('accent'), soft: v('accent-soft') }, // cam thương hiệu; trang khách đổi màu theo dịp lễ (src/lib/season.js)
        neon: v('neon'),
      },
      maxWidth: { site: '88rem' }, // độ rộng nội dung trang khách (~1400px)
      fontFamily: {
        display: ['"Space Grotesk"', '"Be Vietnam Pro"', 'sans-serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
