import PrinterCommandCenter from './printers/PrinterCommandCenter.jsx'
import { PRINTER_STATUS } from './PrinterProfile.jsx'

export { PRINTER_STATUS }

/** Máy in = Trung tâm điều hành máy in: kệ máy, KPI, danh sách, panel chi tiết (xem thư mục printers/) */
export default function AdminPrinters() { return <PrinterCommandCenter /> }
