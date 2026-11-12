// Bộ thông số THAM KHẢO chung cho từng loại nhựa (không theo hãng). Mỗi hãng/dòng nhựa có thể khác – hãy chỉnh theo hướng dẫn trên cuộn nhựa và theo thử nghiệm thực tế trên máy của bạn.
export const MATERIALS = ['PLA', 'PETG', 'ABS', 'ASA', 'TPU', 'PA (Nylon)', 'PC']
const base = { brand: '', name: 'Thông số chung', color: '', diameter: '1.75', tested: false, overrides: [], log: [], notes: 'Thông số tham khảo chung – chỉnh lại theo hãng và theo thử nghiệm thực tế.' }
export const PRESETS = [
  { ...base, material: 'PLA', nozzleMin: 190, nozzle: 210, nozzleMax: 230, bed: 60, fan: 100, speed: 60, retractDist: 0.8, retractSpeed: 40, flow: 100, dryTemp: 50, dryHours: 4, enclosure: 'none', plate: 'PEI / kính', density: 1.24 },
  { ...base, material: 'PETG', nozzleMin: 230, nozzle: 240, nozzleMax: 255, bed: 75, fan: 50, speed: 50, retractDist: 1.0, retractSpeed: 35, flow: 98, dryTemp: 65, dryHours: 5, enclosure: 'none', plate: 'PEI (bôi keo nếu dính quá chặt)', density: 1.27 },
  { ...base, material: 'ABS', nozzleMin: 235, nozzle: 250, nozzleMax: 270, bed: 100, fan: 20, speed: 50, retractDist: 0.8, retractSpeed: 40, flow: 100, dryTemp: 80, dryHours: 4, enclosure: 'recommended', plate: 'PEI + keo, nên có buồng kín', density: 1.04 },
  { ...base, material: 'ASA', nozzleMin: 240, nozzle: 255, nozzleMax: 275, bed: 100, fan: 20, speed: 50, retractDist: 0.8, retractSpeed: 40, flow: 100, dryTemp: 80, dryHours: 4, enclosure: 'recommended', plate: 'PEI + keo, nên có buồng kín', density: 1.07 },
  { ...base, material: 'TPU', nozzleMin: 210, nozzle: 225, nozzleMax: 240, bed: 50, fan: 60, speed: 25, retractDist: 0.5, retractSpeed: 20, flow: 100, dryTemp: 55, dryHours: 6, enclosure: 'none', plate: 'PEI', density: 1.2 },
  { ...base, material: 'PA (Nylon)', nozzleMin: 250, nozzle: 265, nozzleMax: 285, bed: 80, fan: 20, speed: 40, retractDist: 1.0, retractSpeed: 35, flow: 100, dryTemp: 80, dryHours: 10, enclosure: 'recommended', plate: 'PEI + keo chuyên dụng', density: 1.14 },
  { ...base, material: 'PC', nozzleMin: 260, nozzle: 280, nozzleMax: 300, bed: 110, fan: 10, speed: 40, retractDist: 1.0, retractSpeed: 35, flow: 100, dryTemp: 85, dryHours: 7, enclosure: 'required', plate: 'PEI + keo, bắt buộc buồng kín', density: 1.2 },
]
export const ENCLOSURE = { none: 'Không cần buồng kín', recommended: 'Nên có buồng kín', required: 'Bắt buộc buồng kín' }
