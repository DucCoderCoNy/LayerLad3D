import { useLocation } from 'react-router-dom'
import { countdown, useSeason } from '../lib/season.js'

/* Họa tiết góc màn hình theo dịp lễ (trang khách) – vẽ bằng SVG, rất nhẹ, không bắt chuột.
   Chỉ hiện ở đầu TRANG CHỦ (các trang khác có tiêu đề, bộ lọc sát góc nên dễ rối), nằm sau nội dung, cuộn đi theo trang.
   Thêm dịp mới: viết 1 hàm vẽ góc trái (khung 360×300) rồi thêm vào CORNER bên dưới; góc phải tự lật gương. */

const GOLD = '#d4a017', rad = (a) => (a * Math.PI) / 180

// ---------- Các mảnh vẽ dùng chung ----------
const Sparkle = ({ x, y, s = 1, c = GOLD, o = 0.9 }) => <g className="fd-twinkle" style={{ animationDelay: `${-((x + y) % 7) * 0.45}s` }}><path transform={`translate(${x} ${y}) scale(${s})`} d="M0-9 1.8-1.8 9 0 1.8 1.8 0 9-1.8 1.8-9 0-1.8-1.8z" fill={c} opacity={o} /></g>

const Flower = ({ x, y, r = 7, c = '#facc15', core = '#b45309' }) => (
  <g transform={`translate(${x} ${y})`}>
    {[0, 72, 144, 216, 288].map((a) => <circle key={a} cx={Math.cos(rad(a - 90)) * r * 0.85} cy={Math.sin(rad(a - 90)) * r * 0.85} r={r * 0.6} fill={c} />)}
    <circle r={r * 0.32} fill={core} />
  </g>
)

/** Đèn lồng treo: dây từ (x, top) dài len rồi tới thân đèn */
const Lantern = ({ x, top = 0, len = 40, s = 1, c = '#dc2626', glow = '#fde047' }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 5)}s`, animationDuration: `${4 + (x % 3)}s` }}>
    <line x1={x} y1={top} x2={x} y2={top + len} stroke="#92400e" strokeWidth="1.2" opacity=".75" />
    <g transform={`translate(${x} ${top + len}) scale(${s})`}>
      <ellipse cx="0" cy="25" rx="30" ry="26" fill={glow} opacity=".18" />
      <rect x="-9" y="0" width="18" height="5" rx="1.5" fill="#f59e0b" />
      <ellipse cx="0" cy="25" rx="21" ry="20" fill={c} />
      <ellipse cx="0" cy="25" rx="13" ry="20" fill="none" stroke="#7f1d1d" strokeOpacity=".35" />
      <ellipse cx="0" cy="25" rx="5" ry="20" fill="none" stroke="#7f1d1d" strokeOpacity=".35" />
      <ellipse cx="-4" cy="21" rx="9" ry="10" fill={glow} opacity=".45" />
      <rect x="-9" y="44" width="18" height="5" rx="1.5" fill="#f59e0b" />
      <path d="M0 49v5M-3 54h6l-1 15h-4z" stroke="#f59e0b" strokeWidth="1" fill="#dc2626" />
    </g>
  </g>
)

/** Mây cát tường (nét cong) */
const Cloud = ({ x, y, s = 1, c = GOLD, o = 0.55 }) => (
  <g className="fd-bob" style={{ animationDuration: '9s' }}><g transform={`translate(${x} ${y}) scale(${s})`} fill="none" stroke={c} strokeWidth="2" strokeLinecap="round" opacity={o}>
    <path d="M-38 10h76M-30 10a12 12 0 0 1 4-20 15 15 0 0 1 28-6 13 13 0 0 1 24 8 10 10 0 0 1 8 18" />
    <path d="M-12 -2a6 6 0 1 1 8 4M14 0a5 5 0 1 0-6-4" />
  </g></g>
)

/** Cành cây cong + hoa */
const Branch = ({ flowers, c1, c2 }) => (
  <g>
    <path d="M-10 46C40 40 70 70 120 62S200 30 250 52 320 78 350 70" fill="none" stroke="#5b2b1a" strokeWidth="5" strokeLinecap="round" />
    <path d="M70 60c10-22 28-30 46-34M160 50c6 24 22 36 40 42M230 50c10-18 24-24 38-24M110 64c-4 22 4 40 18 50" fill="none" stroke="#5b2b1a" strokeWidth="2.6" strokeLinecap="round" />
    {flowers.map(([x, y, r], i) => <Flower key={i} x={x} y={y} r={r} c={i % 3 === 1 ? c2 : c1} core="#9a3412" />)}
  </g>
)
const BLOSSOM = [[30, 42, 8], [62, 52, 6], [96, 64, 9], [116, 26, 7], [128, 112, 6], [150, 54, 8], [186, 40, 6], [200, 92, 8], [228, 50, 9], [266, 26, 6], [290, 64, 7], [330, 72, 6], [176, 70, 5]]

/** Lá kim + cành thông */
function Pine({ x1, y1, cx, cy, x2, y2, w = 1 }) {
  const pts = []
  for (let t = 0; t <= 1.0001; t += 0.025) {
    const x = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * cx + t * t * x2, y = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * cy + t * t * y2
    const L = (14 - t * 6 + ((t * 97) % 1) * 4) * w
    pts.push(<path key={t} d={`M${x} ${y}l${L * 0.55} ${-L * 0.75}M${x} ${y}l${L * 0.55} ${L * 0.75}M${x} ${y}l${-L * 0.2} ${L * 0.9}`} stroke={Math.round(t * 40) % 2 ? '#166534' : '#16a34a'} strokeWidth="2.2" strokeLinecap="round" />)
  }
  return <g><path d={`M${x1} ${y1}Q${cx} ${cy} ${x2} ${y2}`} fill="none" stroke="#3f2a1d" strokeWidth="3" />{pts}</g>
}
const Bauble = ({ x, y, len, r = 9, c = '#dc2626' }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 4)}s`, animationDuration: `${3.5 + (x % 3)}s` }}><line x1={x} y1={y} x2={x} y2={y + len} stroke={GOLD} strokeWidth="1" /><rect x={x - 3} y={y + len - 2} width="6" height="4" fill={GOLD} />
    <circle cx={x} cy={y + len + r} r={r} fill={c} /><circle cx={x - r * 0.35} cy={y + len + r * 0.6} r={r * 0.28} fill="#fff" opacity=".6" /></g>
)

/** Bông tuyết 6 cánh */
const Flake = ({ x, y, s = 1, c = '#e0f2fe', o = 0.9 }) => (
  <g className="fd-twinkle" style={{ animationDelay: `${-((x + y) % 7) * 0.4}s` }}><g transform={`translate(${x} ${y}) scale(${s})`} stroke={c} strokeWidth="1.6" strokeLinecap="round" opacity={o} fill="none">
    {[0, 60, 120].map((a) => <path key={a} transform={`rotate(${a})`} d="M0-10V10M0-6l-3-3M0-6l3-3M0 6l-3 3M0 6l3 3" />)}</g></g>
)
/** Chuông vàng treo */
const Bell = ({ x, y, len, s = 1 }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 5) * 0.6}s`, animationDuration: '3s' }}><line x1={x} y1={y} x2={x} y2={y + len} stroke="#dc2626" strokeWidth="2" />
    <g transform={`translate(${x} ${y + len}) scale(${s})`}><path d="M-14 22C-14 4-9-2 0-2S14 4 14 22l4 4h-36z" fill="#eab308" stroke="#a16207" /><circle cy="28" r="4" fill="#a16207" /><path d="M-6 4q2-3 5-3" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" fill="none" /><path d="M-8-4q8 6 16 0" stroke="#dc2626" strokeWidth="3" fill="none" /></g></g>
)
/** Kẹo gậy sọc đỏ trắng treo */
const Cane = ({ x, y, len, s = 1 }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 4)}s`, animationDuration: '4.4s' }}><line x1={x} y1={y} x2={x} y2={y + len} stroke={GOLD} strokeWidth="1" />
    <g transform={`translate(${x} ${y + len}) scale(${s})`}><path d="M0 0a9 9 0 0 1 18 0v40" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><path d="M0 0a9 9 0 0 1 18 0v40" fill="none" stroke="#dc2626" strokeWidth="6" strokeLinecap="round" strokeDasharray="5 5" /></g></g>
)

/** Đường ngôi sao 5 cánh tâm (0,0) – dùng cho đèn ông sao, sao vàng */
export const starPath = (R, r = R * 0.42) => Array.from({ length: 10 }, (_, i) => { const a = rad(i * 36 - 90), d = i % 2 ? r : R; return `${i ? 'L' : 'M'}${(Math.cos(a) * d).toFixed(1)} ${(Math.sin(a) * d).toFixed(1)}` }).join('') + 'Z'
/** Đèn ông sao treo */
export const StarLantern = ({ x, y = 0, len = 40, s = 1 }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 5) * 0.7}s`, animationDuration: '4.6s' }}><line x1={x} y1={y} x2={x} y2={y + len} stroke="#92400e" strokeWidth="1.2" opacity=".8" />
    <g transform={`translate(${x} ${y + len + 26 * s}) scale(${s})`}>
      <circle r="34" fill="#fde047" opacity=".16" /><path d={starPath(26)} fill="#dc2626" stroke="#facc15" strokeWidth="2.2" strokeLinejoin="round" />
      <path d={starPath(13)} fill="#fde047" opacity=".55" /><circle r="4" fill="#fff7ae" />
      <path d="M-15 21l-4 16M15 21l4 16" stroke="#facc15" strokeWidth="2" strokeLinecap="round" /></g></g>
)
/** Đèn cá chép treo */
const Carp = ({ x, y = 0, len = 40, s = 1 }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 4)}s`, animationDuration: '5.2s' }}><line x1={x} y1={y} x2={x} y2={y + len} stroke="#92400e" strokeWidth="1.2" opacity=".8" />
    <g transform={`translate(${x} ${y + len}) scale(${s})`}>
      <ellipse cx="0" cy="22" rx="32" ry="24" fill="#fde047" opacity=".14" />
      <path d="M-26 22Q-8 2 18 14L34 4 30 22 34 40 18 30Q-8 42-26 22Z" fill="#f97316" stroke="#9a3412" strokeWidth="1.2" />
      <path d="M-8 14q4 8 0 16M2 12q4 10 0 20M12 14q3 8 0 16" stroke="#fde047" strokeWidth="1.4" fill="none" opacity=".8" />
      <circle cx="-16" cy="19" r="3" fill="#1e1b18" /><circle cx="-17" cy="18" r="1" fill="#fff" /><path d="M-4 30l-4 9 9-5z" fill="#ef4444" /></g></g>
)
const BLUE_FLAG = '#1d6fd1' // xanh cờ Mặt trận Giải phóng
/** Chim bồ câu hòa bình */
export const Dove = ({ x, y, s = 1, d = 0 }) => <g transform={`translate(${x} ${y}) scale(${s})`}><g className="fd-bob" style={{ animationDelay: `${d}s`, animationDuration: '3.2s' }}><path d="M0 8Q8 0 18 6 24 2 30 4 26 8 22 9 16 16 4 13Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth=".8" /><g className="fd-flap" style={{ animationDelay: `${d}s` }}><path d="M10 6Q12-6 22-4 16 2 16 6" fill="#e2e8f0" stroke="#94a3b8" strokeWidth=".8" /></g><circle cx="25" cy="5" r=".9" fill="#1e293b" /></g></g>
/** Lá cờ tung bay 164×104 (lib = cờ Mặt trận: nửa đỏ nửa xanh) */
export const WaveFlag = ({ lib }) => (
  <g className="fd-flag">
    {lib ? <><path d="M3 0Q45-12 85 0T167 0V52Q125 40 85 52T3 52Z" fill="#da251d" /><path d="M3 52Q45 40 85 52T167 52V104Q125 92 85 104T3 104Z" fill={BLUE_FLAG} /></>
      : <path d="M3 0Q45-12 85 0T167 0V104Q125 92 85 104T3 104Z" fill="#da251d" />}
    <path transform="translate(85 52)" d={starPath(30, 12)} fill="#ffcd00" />
  </g>
)
/** Hoa sen */
const Lotus = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-30 6Q0 18 30 6Q0 26-30 6Z" fill="#15803d" opacity=".85" />
    {[-50, -25, 0, 25, 50].map((a) => <ellipse key={a} cx="0" cy="-12" rx="7" ry="16" transform={`rotate(${a} 0 4)`} fill={a ? '#f9a8d4' : '#f472b6'} stroke="#db2777" strokeWidth=".8" />)}
    <circle cy="-4" r="4" fill="#facc15" /></g>
)

const Heart = ({ x, y, s = 1, c = '#ec4899' }) => <path transform={`translate(${x} ${y}) scale(${s})`} d="M0 4C0-2-9-2-9 4c0 5 9 10 9 13 0-3 9-8 9-13 0-6-9-6-9 0z" fill={c} />

/** Cờ đỏ sao vàng đuôi nheo treo dây */
const Pennant = ({ x, y, s = 1, c = '#da251d' }) => (
  <g className="fd-sway" style={{ animationDelay: `${-(x % 6) * 0.4}s`, animationDuration: '2.6s' }}><g transform={`translate(${x} ${y}) scale(${s})`}><path d="M-11 0h22L0 30z" fill={c} />
    <path transform="translate(0 10) scale(.5)" d="M0-9 2.6-3.4 8.6-2.8 4.1 1.3 5.3 7.3 0 4.3-5.3 7.3-4.1 1.3-8.6-2.8-2.6-3.4z" fill="#ffcd00" /></g></g>
)
const Balloon = ({ x, y, c, s = 1 }) => (
  <g className="fd-bob" style={{ animationDelay: `${-(x % 5)}s` }}><g transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 34c-4 14 6 26-2 44" fill="none" stroke="#94a3b8" strokeWidth="1" />
    <ellipse cx="0" cy="0" rx="20" ry="25" fill={c} /><path d="M-3 24h6l-3 6z" fill={c} /><ellipse cx="-7" cy="-9" rx="5" ry="8" fill="#fff" opacity=".4" /></g></g>
)
const Bat = ({ x, y, s = 1 }) => <g className="fd-bob" style={{ animationDelay: `${-(x % 4)}s`, animationDuration: '3.5s' }}><g className="fd-flap" style={{ animationDelay: `${-(x % 3) * 0.2}s` }}><path transform={`translate(${x} ${y}) scale(${s})`} d="M0 0c-4-6-10-8-16-6 3 2 4 5 3 8-4-3-9-3-13 0 6 1 10 5 12 10 3-4 8-6 14-4 6-2 11 0 14 4 2-5 6-9 12-10-4-3-9-3-13 0-1-3 0-6 3-8-6-2-12 0-16 6z" fill="#1e1030" stroke="#7e22ce" strokeWidth=".8" /></g></g>

// ---------- Từng dịp: vẽ góc TRÁI trong khung 360×300 ----------
const tet = () => (<g>
  <g fill="none" stroke={GOLD} strokeWidth="2" opacity=".85"><path d="M12 220V12h208M26 190V26h164" /><path d="M12 64h32V44h20V12M44 44h20" /></g>
  <Branch flowers={BLOSSOM} c1="#f9a8b8" c2="#facc15" />
  <Lantern x={70} top={58} len={26} s={1} />
  <Lantern x={250} top={52} len={34} s={0.75} />
  <Cloud x={300} y={150} s={0.9} />
</g>)

const trungthu = () => (<g>
  <path d="M-10 26Q180 104 370 18" fill="none" stroke="#b45309" strokeWidth="1.6" opacity=".8" />
  <Lantern x={56} top={40} len={28} s={1.2} c="#dc2626" />
  <Lantern x={160} top={62} len={24} s={0.95} c="#ea580c" />
  <Lantern x={272} top={60} len={22} s={0.8} c="#dc2626" />
  <Sparkle x={220} y={150} s={1.4} c="#fde68a" /><Sparkle x={240} y={60} s={1.1} c="#fde68a" /><Sparkle x={320} y={130} s={0.8} c="#fde68a" />
  <Cloud x={300} y={190} s={1} c="#94a3b8" o={0.35} />
</g>)

const noel = () => (<g>
  <Pine x1={-10} y1={14} cx={150} cy={10} x2={330} y2={70} w={1.1} />
  <Pine x1={-10} y1={70} cx={80} cy={70} x2={170} y2={150} w={0.85} />
  <Bauble x={70} y={22} len={34} r={11} c="#dc2626" />
  <Bauble x={150} y={20} len={56} r={9} c="#eab308" />
  <Bauble x={240} y={38} len={26} r={10} c="#dc2626" />
  <Bauble x={120} y={110} len={22} r={8} c="#16a34a" />
  <Sparkle x={300} y={150} s={1.2} c="#bae6fd" /><Sparkle x={220} y={120} s={0.9} c="#bae6fd" />
</g>)

const valentine = () => (<g>
  <path d="M-10 20Q170 100 370 24" fill="none" stroke="#f9a8d4" strokeWidth="1.4" opacity=".8" />
  {[[40, 36, 1.4], [100, 56, 1], [160, 66, 1.6], [220, 62, 1.1], [290, 46, 1.3]].map(([x, y, s], i) => (
    <g key={i} className="fd-sway" style={{ animationDelay: `${-i * 0.7}s` }}><line x1={x} y1={y} x2={x} y2={y + 26 + i * 6} stroke="#f9a8d4" strokeWidth="1" /><Heart x={x} y={y + 24 + i * 6} s={s} c={i % 2 ? '#f43f5e' : '#ec4899'} /></g>))}
  <Sparkle x={250} y={150} c="#fbcfe8" /><Sparkle x={330} y={110} s={0.8} c="#fbcfe8" />
</g>)

const flower = () => (<g>
  <Branch flowers={BLOSSOM} c1="#fb7185" c2="#fda4af" />
  <Heart x={290} y={130} s={1.1} c="#f43f5e" /><Heart x={210} y={150} s={0.8} c="#fb7185" />
  <Sparkle x={330} y={170} c="#fecdd3" />
</g>)

const flag = () => (<g>
  <path d="M-10 18Q170 96 370 20" fill="none" stroke="#92400e" strokeWidth="1.4" />
  {[20, 70, 120, 170, 220, 270, 320].map((x, i) => { const t = (x + 10) / 380, y = (1 - t) ** 2 * 18 + 2 * (1 - t) * t * 96 + t * t * 20; return <Pennant key={i} x={x} y={y} s={1.05} /> })}
  <path d="M-10 80Q120 140 260 90" fill="none" stroke="#92400e" strokeWidth="1.2" opacity=".8" />
  {[30, 90, 150, 210].map((x, i) => { const t = (x + 10) / 270, y = (1 - t) ** 2 * 80 + 2 * (1 - t) * t * 140 + t * t * 90; return <Pennant key={i} x={x} y={y} s={0.8} /> })}
  <Sparkle x={300} y={160} s={1.4} c="#ffcd00" /><Sparkle x={330} y={110} c="#ffcd00" />
</g>)

const tn16 = () => (<g>
  <Balloon x={60} y={56} c="#38bdf8" s={1.2} /><Balloon x={120} y={50} c="#facc15" /><Balloon x={170} y={100} c="#f472b6" s={1.1} /><Balloon x={250} y={60} c="#4ade80" s={0.9} />
  {[[210, 150, '#f97316'], [300, 120, '#a78bfa'], [320, 170, '#38bdf8'], [250, 30, '#facc15']].map(([x, y, c], i) => <rect key={i} x={x} y={y} width="8" height="4" rx="1" fill={c} transform={`rotate(${i * 35} ${x} ${y})`} />)}
  <Sparkle x={320} y={60} c="#fde047" />
</g>)

const halloween = () => (<g>
  <g fill="none" stroke="#a78bfa" strokeWidth="1" opacity=".55">
    {[0, 22, 45, 68, 90].map((a) => <line key={a} x1="0" y1="0" x2={Math.cos(rad(a)) * 170} y2={Math.sin(rad(a)) * 170} />)}
    {[40, 80, 120, 160].map((r) => <path key={r} d={`M${r} 0 ${[22, 45, 68, 90].map((a) => `Q${Math.cos(rad(a - 11)) * r * 0.86} ${Math.sin(rad(a - 11)) * r * 0.86} ${Math.cos(rad(a)) * r} ${Math.sin(rad(a)) * r}`).join(' ')}`} />)}
  </g>
  <g className="fd-bob" style={{ animationDuration: '7s' }}><line x1="210" y1="-20" x2="210" y2="96" stroke="#a78bfa" strokeWidth="1" /><circle cx="210" cy="104" r="8" fill="#1e1030" stroke="#a78bfa" /></g>
  <Bat x={280} y={60} s={1.3} /><Bat x={230} y={140} s={0.9} /><Bat x={320} y={170} s={0.7} />
</g>)

const reunify = () => (<g>
  <path d="M-10 18Q170 96 370 20" fill="none" stroke="#92400e" strokeWidth="1.4" />
  {[20, 70, 120, 170, 220, 270, 320].map((x, i) => { const t = (x + 10) / 380, y = (1 - t) ** 2 * 18 + 2 * (1 - t) * t * 96 + t * t * 20; return <Pennant key={i} x={x} y={y} s={1.05} c={i % 2 ? BLUE_FLAG : '#da251d'} /> })}
  <Dove x={200} y={130} /><Dove x={270} y={160} s={0.8} d={-1.4} />
  <Sparkle x={320} y={110} c="#ffcd00" />
</g>)

const CORNER = { tet, trungthu, noel, valentine, pn83: flower, pn2010: flower, gp304: reunify, qk29: flag, tn16, halloween }
/** Tết trên máy tính: cành mai (trái) + cành đào (phải) cỡ lớn, chùm đèn lồng đỏ treo, mây vàng – thay họa tiết góc nhỏ */
const TET_BUDS = [[70, 150, 4], [240, 40, 3.5], [380, 120, 4], [160, 190, 3.5], [440, 60, 3]]
function TetBig() {
  const side = (right) => (
    <svg viewBox="0 0 520 400" className={`absolute top-0 hidden md:block md:w-[260px] xl:w-[320px] min-[1700px]:w-[540px] ${right ? 'right-0 -scale-x-100' : 'left-0'}`} aria-hidden="true">
      <g transform="translate(-14 -10) scale(1.55)"><Branch flowers={BLOSSOM} c1={right ? '#f9a8d4' : '#facc15'} c2={right ? '#f472b6' : '#fde047'} /></g>
      {TET_BUDS.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill={right ? '#f472b6' : '#fde047'} />)}
      <Lantern x={120} top={0} len={96} s={1.8} />
      <Lantern x={300} top={0} len={40} s={1.3} c="#b91c1c" />
      <Lantern x={455} top={0} len={70} s={1} />
      <Sparkle x={200} y={250} s={1.5} /><Sparkle x={390} y={230} s={1.1} /><Sparkle x={40} y={300} s={1} /><Sparkle x={250} y={330} s={0.8} />
      <Cloud x={430} y={320} s={1.4} /><Cloud x={180} y={360} s={1} o={0.35} />
    </svg>)
  return <>{side(false)}{side(true)}</>
}

/** Noel trên máy tính: cành thông lớn treo quả châu, chuông, kẹo gậy, bông tuyết – thay họa tiết góc nhỏ */
function NoelBig() {
  const side = (right) => (
    <svg viewBox="0 0 520 400" className={`absolute top-0 hidden md:block md:w-[260px] xl:w-[320px] min-[1700px]:w-[540px] ${right ? 'right-0 -scale-x-100' : 'left-0'}`} aria-hidden="true">
      <g transform="scale(1.5)"><Pine x1={-10} y1={10} cx={170} cy={8} x2={350} y2={46} w={1.2} /><Pine x1={-10} y1={56} cx={70} cy={60} x2={150} y2={120} w={0.9} /></g>
      <Bauble x={70} y={30} len={70} r={20} c="#dc2626" />
      <Bell x={175} y={20} len={40} s={1.5} />
      <Bauble x={260} y={24} len={30} r={15} c="#eab308" />
      <Cane x={330} y={34} len={26} s={1.1} />
      <Bauble x={420} y={50} len={36} r={13} c={right ? '#0ea5e9' : '#16a34a'} />
      <Bauble x={150} y={150} len={30} r={12} c="#eab308" />
      <Flake x={190} y={235} s={2.2} /><Flake x={420} y={230} s={1.4} /><Flake x={60} y={290} s={1.6} /><Flake x={300} y={320} s={1} o={0.6} />
      <Sparkle x={200} y={270} s={1.3} c="#fde68a" /><Sparkle x={470} y={150} s={1} c="#fde68a" />
    </svg>)
  return <>{side(false)}{side(true)}</>
}
/** Trung thu trên máy tính: dây treo đèn lồng tròn, đèn ông sao, đèn cá chép, mây, sao */
function TrungBig() {
  const side = (right) => (
    <svg viewBox="0 0 520 400" className={`absolute top-0 hidden md:block md:w-[260px] xl:w-[320px] min-[1700px]:w-[540px] ${right ? 'right-0 -scale-x-100' : 'left-0'}`} aria-hidden="true">
      <path d="M-10 14Q260 70 530 10" fill="none" stroke="#b45309" strokeWidth="2" opacity=".8" />
      <Lantern x={110} top={0} len={70} s={1.7} />
      <StarLantern x={215} y={30} len={22} s={1.5} />
      <Lantern x={310} top={0} len={30} s={1.1} c="#ea580c" />
      <Carp x={420} y={24} len={40} s={1.4} />
      <Sparkle x={200} y={250} s={1.5} c="#fde68a" /><Sparkle x={400} y={210} s={1.1} c="#fde68a" /><Sparkle x={50} y={300} c="#fde68a" /><Sparkle x={300} y={320} s={0.8} c="#fde68a" />
      <Cloud x={430} y={320} s={1.4} c="#fbbf24" o={0.35} /><Cloud x={170} y={350} s={1} c="#fbbf24" o={0.25} />
    </svg>)
  return <>{side(false)}{side(true)}</>
}
/** 30/4, 2/9 trên máy tính: dây cờ đuôi nheo, lá cờ lớn tung bay, hoa sen, sao vàng */
function FlagBig() {
  const at = (x) => { const t = (x + 10) / 540; return (1 - t) ** 2 * 16 + 2 * (1 - t) * t * 120 + t * t * 24 }
  const side = (right) => (
    <svg viewBox="0 0 520 400" className={`absolute top-0 hidden md:block md:w-[260px] xl:w-[320px] min-[1700px]:w-[540px] ${right ? 'right-0 -scale-x-100' : 'left-0'}`} aria-hidden="true">
      <path d="M-10 16Q260 120 530 24" fill="none" stroke="#92400e" strokeWidth="1.6" />
      {[30, 90, 150, 210, 270, 330, 390, 450, 505].map((x) => <Pennant key={x} x={x} y={at(x)} s={1.25} />)}
      <g transform="translate(40 120) rotate(-6)">
        <rect x="-3" y="-6" width="6" height="210" rx="3" fill="#a16207" /><circle cy="-8" r="6" fill="#facc15" />
        <g className="fd-flag"><path d="M3 0Q45-12 85 0T167 0V104Q125 92 85 104T3 104Z" fill="#da251d" /><path transform="translate(85 52)" d={starPath(30, 12)} fill="#ffcd00" /></g>
      </g>
      <Lotus x={140} y={205} s={1.1} /><Lotus x={210} y={215} s={0.8} />
      <Sparkle x={330} y={200} s={1.6} c="#ffcd00" /><Sparkle x={470} y={170} s={1.1} c="#ffcd00" /><Sparkle x={220} y={330} c="#ffcd00" />
    </svg>)
  return <>{side(false)}{side(true)}</>
}
/** 30/4 trên máy tính: cờ Mặt trận (trái) + cờ đỏ sao vàng (phải) tung bay, dây cờ đỏ xanh, bồ câu, dải băng 30·4·1975 */
function GpBig() {
  const at = (x) => { const t = (x + 10) / 540; return (1 - t) ** 2 * 16 + 2 * (1 - t) * t * 120 + t * t * 24 }
  const side = (right) => (
    <svg viewBox="0 0 520 400" className={`absolute top-0 hidden md:block md:w-[260px] xl:w-[320px] min-[1700px]:w-[540px] ${right ? 'right-0 -scale-x-100' : 'left-0'}`} aria-hidden="true">
      <path d="M-10 16Q260 120 530 24" fill="none" stroke="#92400e" strokeWidth="1.6" />
      {[30, 90, 150, 210, 270, 330, 390, 450, 505].map((x, i) => <Pennant key={x} x={x} y={at(x)} s={1.25} c={i % 2 ? BLUE_FLAG : '#da251d'} />)}
      <g transform="translate(40 104) rotate(-6)">
        <rect x="-3" y="-6" width="6" height="200" rx="3" fill="#a16207" /><circle cy="-8" r="6" fill="#facc15" />
        <WaveFlag lib={!right} />
      </g>
      <g transform={right ? 'translate(118 212) scale(-1 1)' : 'translate(8 212)'} className="hidden min-[1700px]:inline">
        <path d="M0 4h104l-8 10 8 10H0l8-10z" fill="#facc15" stroke="#a16207" />
        <text x="52" y="19" textAnchor="middle" fontSize="13" fontWeight="800" fill="#b91c1c" letterSpacing="1">30·4·1975</text>
      </g>
      <Dove x={250} y={120} s={1.6} /><Dove x={330} y={90} s={1.1} d={-1.1} /><Dove x={400} y={130} s={1.3} d={-2} />
      <Sparkle x={300} y={210} s={1.5} c="#ffcd00" /><Sparkle x={460} y={200} s={1.1} c="#93c5fd" /><Sparkle x={220} y={330} c="#ffcd00" />
    </svg>)
  return <>{side(false)}{side(true)}</>
}
const BIG = { tet: TetBig, noel: NoelBig, trungthu: TrungBig, qk29: FlagBig, gp304: GpBig }

/** Tết – nền đầu trang chủ: trống đồng Đông Sơn chìm xoay chậm + dải mây cổ ở đáy (đặt trong khung Hero) */
export function HeroArt() {
  const ss = useSeason()
  if (!ss?.fx.drum) return null
  if (ss.s.id === 'noel') return <NoelHeroArt />
  if (ss.s.id === 'trungthu') return <MoonHeroArt />
  if (ss.s.id === 'qk29') return <StarHeroArt />
  if (ss.s.id === 'gp304') return <PalaceHeroArt />
  if (ss.s.id !== 'tet') return null
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-[#facc15] [html[data-mode=light]_&]:text-[#b91c1c]" aria-hidden="true">
      <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" className="tet-drum absolute left-[58%] top-1/2 -ml-[340px] -mt-[340px] hidden h-[680px] w-[680px] opacity-[.07] lg:block">
        {[[96, 1.2], [88, 0.9, '3 3'], [76, 1.1], [64, 0.8, '6 4'], [52, 1.1], [38, 0.9, '2 3'], [24, 1.2]].map(([r, w, d]) => <circle key={r} cx="100" cy="100" r={r} strokeWidth={w} strokeDasharray={d} />)}
        <path d="M100 76 L103 91 L112 79 L107 93 L121 88 L109 97 L124 100 L109 103 L121 112 L107 107 L112 121 L103 109 L100 124 L97 109 L88 121 L93 107 L79 112 L91 103 L76 100 L91 97 L79 88 L93 93 L88 79 L97 91 Z" fill="currentColor" fillOpacity=".5" stroke="none" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} transform={`rotate(${i * 30} 100 100)`} d="M100 6l4 8h-8zM100 30l3 5h-6z" strokeWidth="1" />)}
      </svg>
      <svg viewBox="0 0 1200 44" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-10 w-full opacity-40" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d={`M0 32 ${Array.from({ length: 17 }, (_, i) => `${i ? 'T' : 'Q 35 6,'} ${70 * (i + 1)} 32`).join(' ')}`} />
        <path d={`M0 38 ${Array.from({ length: 17 }, (_, i) => `${i ? 'T' : 'Q 35 16,'} ${70 * (i + 1)} 38`).join(' ')}`} strokeOpacity=".55" />
      </svg>
    </div>
  )
}

/** Noel – nền đầu trang chủ: bông tuyết lớn chìm xoay chậm + đồi tuyết ở đáy */
function NoelHeroArt() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-[#e0f2fe] [html[data-mode=light]_&]:text-[#7dd3fc]" aria-hidden="true">
      <svg viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeLinecap="round" className="tet-drum absolute left-[58%] top-1/2 -ml-[320px] -mt-[320px] hidden h-[640px] w-[640px] opacity-[.08] lg:block [html[data-mode=light]_&]:opacity-[.22]">
        {[0, 60, 120, 180, 240, 300].map((a) => <g key={a} transform={`rotate(${a})`} strokeWidth="3"><path d="M0 0V-92M0-30l-16-16M0-30l16-16M0-58l-14-14M0-58l14-14M0-80l-8-8M0-80l8-8" /></g>)}
        <circle r="14" strokeWidth="3" /><circle r="40" strokeWidth="1.2" strokeDasharray="4 6" />
      </svg>
      <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full" fill="currentColor">
        <path d="M0 60V34Q90 8 190 30T400 26 610 34 820 22 1020 32 1200 24V60Z" opacity=".1" className="[html[data-mode=light]_&]:opacity-50" />
        <path d="M0 60V44Q120 24 260 42T520 40 780 46 1000 38 1200 44V60Z" opacity=".16" className="[html[data-mode=light]_&]:opacity-70" />
      </svg>
    </div>
  )
}

/** Trung thu – nền đầu trang chủ: trăng tròn lớn tỏa sáng, bóng cây đa + chú Cuội, viền mây ở đáy */
function MoonHeroArt() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-[#fbbf24] [html[data-mode=light]_&]:text-[#d97706]" aria-hidden="true">
      <svg viewBox="-100 -100 200 200" className="absolute left-[58%] top-1/2 -ml-[280px] -mt-[280px] hidden h-[560px] w-[560px] opacity-[.16] lg:block [html[data-mode=light]_&]:opacity-[.28]">
        <defs><radialGradient id="mhMoon" cx="40%" cy="38%"><stop offset="0%" stopColor="#fffbeb" /><stop offset="55%" stopColor="#fde68a" /><stop offset="100%" stopColor="#f59e0b" /></radialGradient></defs>
        <circle r="96" fill="#fde68a" opacity=".25" /><circle r="84" fill="url(#mhMoon)" />
        <g fill="#92400e" opacity=".45">
          <path d="M8 60V20Q6 6-6-4M8 30Q22 18 34 16M8 40Q-8 30-20 32" stroke="#92400e" strokeWidth="4" fill="none" />
          {[[-8, -12, 18], [14, -16, 20], [32, 2, 14], [-24, 8, 13], [2, 6, 14], [26, -30, 12], [-6, -32, 12]].map(([x, y, r]) => <circle key={x + '' + y} cx={x} cy={y} r={r} />)}
          <path d="M-22 62q2-16 8-18 6 2 6 10l6 8z" /><circle cx="-15" cy="40" r="4" />
          <ellipse cx="8" cy="64" rx="40" ry="6" />
        </g>
      </svg>
      <svg viewBox="0 0 1200 44" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-10 w-full opacity-40" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d={`M0 32 ${Array.from({ length: 17 }, (_, i) => `${i ? 'T' : 'Q 35 6,'} ${70 * (i + 1)} 32`).join(' ')}`} />
        <path d={`M0 38 ${Array.from({ length: 17 }, (_, i) => `${i ? 'T' : 'Q 35 16,'} ${70 * (i + 1)} 38`).join(' ')}`} strokeOpacity=".55" />
      </svg>
    </div>
  )
}
/** 30/4, 2/9 – nền đầu trang chủ: sao vàng 5 cánh lớn xoay chậm + dải lụa đỏ vàng ở đáy */
function StarHeroArt() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-[#facc15] [html[data-mode=light]_&]:text-[#da251d]" aria-hidden="true">
      <svg viewBox="-100 -100 200 200" className="tet-drum absolute left-[58%] top-1/2 -ml-[300px] -mt-[300px] hidden h-[600px] w-[600px] opacity-[.08] lg:block [html[data-mode=light]_&]:opacity-[.1]">
        <circle r="96" fill="none" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 5" /><circle r="86" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d={starPath(78, 32)} fill="currentColor" />
      </svg>
      <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0 60V36Q150 14 300 34T600 32 900 36 1200 30V60Z" fill="#da251d" opacity=".22" />
        <path d="M0 60V46Q200 30 400 46T800 44 1200 46V60Z" fill="#facc15" opacity=".2" />
      </svg>
    </div>
  )
}

/** 30/4 – nền đầu trang chủ: bóng mờ mặt tiền Dinh Độc Lập + dòng "N năm thống nhất" + dải lụa đỏ xanh ở đáy */
function PalaceHeroArt() {
  const n = new Date().getFullYear() - 1975
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden text-[#93c5fd] [html[data-mode=light]_&]:text-[#1d4ed8]" aria-hidden="true">
      <p className="absolute left-1/2 top-3 hidden -translate-x-1/2 whitespace-nowrap font-display text-5xl font-black tracking-[.2em] opacity-[.13] lg:block xl:text-6xl">{n} NĂM THỐNG NHẤT</p>
      <svg viewBox="0 0 400 220" fill="currentColor" className="absolute left-[58%] top-1/2 -ml-[340px] -mt-[200px] hidden h-[374px] w-[680px] opacity-[.08] lg:block [html[data-mode=light]_&]:opacity-[.08]">
        <rect x="197" y="44" width="2" height="38" /><path d="M199 44h22v14h-22z" />
        <rect x="40" y="82" width="320" height="8" /><rect x="52" y="90" width="296" height="80" opacity=".7" />
        <g fill="none" stroke="currentColor" strokeWidth="2.4">{Array.from({ length: 37 }, (_, i) => <line key={i} x1={56 + i * 8} y1="92" x2={56 + i * 8} y2="168" />)}<line x1="52" y1="118" x2="348" y2="118" /><line x1="52" y1="144" x2="348" y2="144" /></g>
        <rect x="30" y="170" width="340" height="6" /><rect x="10" y="176" width="380" height="5" />
        <g fill="none" stroke="currentColor" strokeWidth="1.6">{Array.from({ length: 49 }, (_, i) => <line key={i} x1={8 + i * 8} y1="186" x2={8 + i * 8} y2="214" />)}<line x1="0" y1="190" x2="400" y2="190" /><line x1="0" y1="212" x2="400" y2="212" /></g>
      </svg>
      <svg viewBox="0 0 1200 60" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0 60V36Q150 14 300 34T600 32 900 36 1200 30V60Z" fill="#da251d" opacity=".22" />
        <path d="M0 60V46Q200 30 400 46T800 44 1200 46V60Z" fill="#1d6fd1" opacity=".25" />
      </svg>
    </div>
  )
}

const MOON = { trungthu: 'bg-[radial-gradient(circle_at_38%_35%,#fffbeb,#fde68a_45%,#f59e0b)] shadow-[0_0_120px_40px_rgba(251,191,36,.35)]', halloween: 'bg-[radial-gradient(circle_at_38%_35%,#faf5ff,#e9d5ff_50%,#a78bfa)] shadow-[0_0_110px_30px_rgba(168,85,247,.35)]' }

/** Họa tiết góc theo dịp đang chạy. Đặt trong <main className="relative isolate"> để nằm sau nội dung. */
export default function FestivalDecoration() {
  const ss = useSeason(), Draw = ss && CORNER[ss.s.id], { pathname } = useLocation()
  if (!Draw || !ss.fx.corner || pathname !== '/') return null
  const Big = BIG[ss.s.id]
  const svg = (cls) => <svg viewBox="0 0 360 300" className={`absolute top-0 w-[130px] sm:w-[210px] lg:w-[300px] xl:w-[340px] ${cls}`} aria-hidden="true"><Draw /></svg>
  return (
    <div className="festival-deco pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] select-none overflow-hidden md:h-[520px]" aria-hidden="true">
      {MOON[ss.s.id] && !(ss.s.id === 'trungthu' && ss.fx.drum) && (
        <div className={`fd-glow absolute left-[54%] top-[-80px] hidden h-60 w-60 rounded-full lg:block ${MOON[ss.s.id]}`}>
          <i className="absolute left-[30%] top-[55%] h-8 w-10 rounded-full bg-black/5" /><i className="absolute left-[58%] top-[40%] h-5 w-6 rounded-full bg-black/5" />
        </div>)}
      {/* Tết, Noel: điện thoại giữ họa tiết góc nhỏ, máy tính dùng bản lớn */}
      {svg(Big ? 'left-0 md:hidden' : 'left-0')}
      {svg(Big ? 'right-0 -scale-x-100 md:hidden' : 'right-0 -scale-x-100')}
      {Big && <Big />}
    </div>
  )
}

/** Họa tiết dịp lễ nhỏ cho một khung (vd khung tư vấn cuối trang chủ) – góc phải, mờ nhẹ */
export function FestiveCorner({ className = '' }) {
  const ss = useSeason(), Draw = ss && CORNER[ss.s.id]
  if (!Draw || !ss.fx.corner) return null
  return <svg viewBox="0 0 360 300" className={`pointer-events-none absolute -scale-x-100 ${className}`} aria-hidden="true"><Draw /></svg>
}

/** Dây đèn nháy treo dưới đầu trang (mọi trang khách) – màu theo dịp, rất mảnh */
export function FestiveLights() {
  const ss = useSeason()
  if (!ss?.fx.lights) return null
  const n = typeof window !== 'undefined' && window.innerWidth < 640 ? 18 : 44, cols = ss.s.lights || ['#facc15']
  const wave = Array.from({ length: n }, (_, i) => `Q${i * (400 / n)} ${i % 2 ? 2 : 12} ${(i + 0.5) * (400 / n)} 7`).join(' ')
  return (
    <div className="pointer-events-none absolute inset-x-0 top-full h-5 select-none overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 400 14" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-3.5 w-full"><path d={`M0 7 ${wave}`} fill="none" stroke="rgb(var(--white) / .25)" strokeWidth="1" vectorEffect="non-scaling-stroke" /></svg>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className="fd-bulb absolute h-2 w-1.5 rounded-b-full rounded-t-sm" style={{ left: `calc(${((i + 0.5) / n) * 100}% - 3px)`, top: 6, color: cols[i % cols.length], background: cols[i % cols.length], animationDelay: `${-(i % 6) * 0.3}s` }} />))}
    </div>
  )
}

/** Nền đầu trang chủ: pháo hoa (Tết, 30/4, 2/9, đếm tới Năm mới) hoặc quầng sáng màu chủ đề trôi chậm */
export function HeroSky() {
  const ss = useSeason()
  if (!ss?.fx.sky) return null
  const s = ss.s, fw = s.sky === 'fw' || (s.id === 'noel' && /Năm mới|năm mới/.test(countdown(s) || '')), cols = s.lights || ['#facc15']
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div className="fd-drift absolute -left-24 top-10 h-80 w-80 rounded-full bg-accent/20 blur-3xl max-sm:hidden" />
      <div className="fd-drift absolute right-[-6rem] top-1/3 h-96 w-96 rounded-full bg-neon/10 blur-3xl max-sm:hidden" style={{ animationDelay: '-7s' }} />
      {fw && [[14, 22], [48, 12], [80, 26], [30, 58], [66, 50]].map(([x, y], k) => (
        <span key={k} className={`absolute opacity-80 ${k > 2 ? 'max-sm:hidden' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
          {Array.from({ length: 14 }, (_, i) => <i key={i} className="fd-spark" style={{ '--a': `${i * (360 / 14)}deg`, '--r': `${56 + (k % 3) * 16}px`, color: cols[(k + i) % cols.length], animationDelay: `${k * 1.1}s` }} />)}
        </span>))}
    </div>
  )
}
