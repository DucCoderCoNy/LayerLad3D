# Cầu nối máy in – LayerLab 3D

Đây là chương trình nhỏ chạy trên **máy tính ở xưởng** (máy này phải dùng chung wifi/mạng với các máy in).

Cách hoạt động:

1. Chương trình đọc số liệu của từng máy in qua mạng nội bộ (LAN).
2. Rồi gửi số liệu đó lên web.
3. Trang **/admin → Xưởng in → Máy in** hiện **số thật**: trạng thái, % tiến độ, thời gian còn lại, lớp đang in, nhiệt độ đầu phun/bàn, quạt, nhựa đang lắp.

> Cầu nối **chỉ đọc** số liệu, **không gửi lệnh** nào tới máy in. Máy in vẫn in bình thường kể cả khi cầu nối tắt.

## Máy hỗ trợ

| Loại máy | Cần nhập trên web | Ghi chú |
|---|---|---|
| Bambu Lab (A1, A1 Mini, P1, X1) | IP + **Access Code** | Access Code và IP xem trên màn hình máy: Cài đặt → WLAN |
| Anycubic (Kobra X, Kobra 3, S1) | IP | Phải **bật LAN Mode** trên máy: Cài đặt → Mạng |
| Creality (SparkX i7, K1, K2…) | IP | |
| Máy chạy Klipper (Mainsail / Fluidd) | IP | |

Chỉ cần nhập IP là cầu nối **tự nhận ra loại máy**.

## Cài đặt (làm 1 lần, khoảng 5 phút)

1. **Cài Node.js** trên máy tính xưởng: vào https://nodejs.org, tải bản **LTS**, cài như phần mềm bình thường (cứ bấm Next).
2. **Chép cả thư mục `cau-noi-may-in`** sang máy tính xưởng, đặt ở chỗ cố định, ví dụ `C:\LayerLab3D\cau-noi-may-in`. Nếu máy tính xưởng cũng là máy đang có code web thì không cần chép.
3. **Bấm đúp `cai-dat.bat`**. Chương trình sẽ hỏi 4 thứ:
   - **Địa chỉ Supabase** và **khoá anon**: vào supabase.com/dashboard → chọn dự án → ⚙ **Project Settings**. Mục **Data API** có **Project URL** (dạng `https://xxxx.supabase.co`, không cần phần `/rest/v1/`). Mục **API Keys** (tab Legacy) có khoá **anon public**. **Không** dùng khoá `service_role` hay secret.
   - **Email và mật khẩu** của tài khoản **admin** (tài khoản bạn dùng để đăng nhập /admin).
   - Hỏi có cho **tự chạy khi bật máy tính** không: gõ `c` (có).
4. **Bấm đúp `chay-an.vbs`** để chạy ngay. Chương trình chạy ẩn, không hiện cửa sổ.

Thông tin đăng nhập được lưu trong file `config.json`, **chỉ nằm trên máy tính xưởng**. File này không đưa lên GitHub.

## Thêm máy in

**Cách nhanh nhất, không cần gõ IP:**

1. Cắm điện máy mới và nối vào **cùng wifi** với máy tính xưởng.
2. Đợi tối đa 3 phút. Cầu nối tự dò mạng, rồi trang **Máy in** trên web hiện khung **"Máy in tìm thấy trong mạng xưởng"**.
3. Bấm **Thêm máy mới**, hoặc chọn **Gán cho máy đã có**, kiểm tra thông tin rồi bấm **Lưu**. Máy Bambu cần nhập thêm Access Code.

**Hoặc gõ tay:**

Trên web: **Máy in → bấm vào máy → "Sửa thông số / ảnh máy" → mục "Kết nối LAN"**, nhập IP (và Access Code nếu là máy Bambu), rồi bấm **Lưu**.

Khoảng 30 giây sau, cầu nối tự thấy máy mới, không cần làm gì trên máy tính xưởng.

Mẹo: vào trang cài đặt modem/router, **đặt IP cố định** cho từng máy in. Nếu không, IP có thể đổi sau khi tắt bật modem.

## Camera

Trên web: bấm vào máy → tab **Camera**. Hình cập nhật khoảng 1–2 giây/lần, và **chỉ gửi khi có người đang mở tab đó**. Đóng tab thì 25 giây sau camera tự tắt, để tiết kiệm dung lượng Supabase.

| Máy | Camera |
|---|---|
| Bambu Lab (A1, A1 Mini, P1) | ✅ Xem được, chỉ cần Access Code |
| Anycubic Kobra X (LAN Mode) | ✅ Xem được, cần **ffmpeg** trên máy tính cầu nối |
| Máy Klipper có webcam (Mainsail/Fluidd) | ✅ Xem được |
| Creality SparkX i7 / K2 (camera WebRTC) | ✅ Xem được (khoảng 3–4 giây/ảnh), cần **go2rtc**: `cai-dat.bat` tự tải vào thư mục `go2rtc/`. Cầu nối chỉ bật go2rtc khi có người xem |

**Cài ffmpeg** (chỉ cần cho máy Anycubic):

1. Tải bản "release essentials" tại https://www.gyan.dev/ffmpeg/builds/ rồi giải nén, ví dụ vào `C:\ffmpeg`.
2. Thêm thư mục `C:\ffmpeg\bin` vào biến PATH của Windows. Nếu không muốn sửa PATH, ghi đường dẫn vào `config.json` thành dòng `"ffmpeg": "C:\\ffmpeg\\bin\\ffmpeg.exe"`.
3. Tắt rồi bật lại cầu nối. Mở nhật ký, thấy dòng "Đã tìm thấy ffmpeg" là được.

## Sao lưu tự động

Từ bản 1.5.0, cầu nối tự tải **toàn bộ dữ liệu web** về thư mục `sao-luu\` (cạnh file `cau-noi.js`) **mỗi ngày 1 lần**, từ 2 giờ sáng. Máy tắt qua đêm thì sáng bật lên sẽ làm bù. Giữ 30 bản gần nhất (`sao-luu-layerlab-NĂM-THÁNG-NGÀY.json`), bản cũ hơn tự xóa.

- Xem lần sao lưu gần nhất: web → Hệ thống → Khôi phục dữ liệu.
- Sao lưu ngay: mở cửa sổ lệnh trong thư mục này, gõ `node cau-noi.js --sao-luu`.
- Lấy lại dữ liệu từ file: web → Tài chính → Giá vốn & sao lưu → **Nhập file sao lưu** → chọn file trong `sao-luu\`. (Thay toàn bộ dữ liệu hiện tại – chỉ dùng khi thật sự cần; sửa nhầm vài món thì dùng trang Khôi phục dữ liệu.)
- Nên chép thư mục `sao-luu\` sang USB hoặc Google Drive thỉnh thoảng, phòng khi hỏng ổ cứng.

## Tự trừ kho nhựa

Khi máy nối LAN in xong (hoặc bị hủy / lỗi), cầu nối tính số gram nhựa đã dùng theo từng loại, từng màu, rồi trừ vào **Kho nhựa** trên web:

| Máy | Số gram lấy từ đâu | Tự trừ? |
|---|---|---|
| Bambu Lab | File in `.3mf` trên thẻ nhớ máy ghi sẵn gram từng màu (in hủy thì nhân % đã in) | ✅ khi kho có cuộn đúng loại + màu |
| SparkX i7 / Klipper | Máy báo số mét nhựa đã đùn thật. Loại nhựa đọc ở cuối file in; màu lấy theo cuộn khai trên màn hình máy (không có thì theo file in). File in nhiều màu: theo số gram từng nhựa ghi trong file | ✅ khi kho có cuộn đúng loại + màu. Thay cuộn nhớ chọn đúng màu trên màn hình máy |
| Anycubic Kobra X (hộp ACE) | Máy báo số mét nhựa đã đùn, cộng riêng cho từng ô đang nạp trong hộp ACE | ✅ khi kho có cuộn đúng loại + màu |

- Khớp chắc → tự trừ, ghi nhật ký kho với lý do **Xuất cho đơn xưởng** (in xong) hoặc **In lỗi** (hủy / lỗi, chỉ trừ phần đã in). Có nhiều cuộn cùng loại cùng màu thì trừ cuộn còn ít trước.
- Không chắc → hiện ở khung **Nhựa đã dùng theo máy** trên trang Máy in để bạn chọn cuộn, sửa số gram rồi bấm **Trừ kho** (hoặc **Bỏ qua**).
- Đơn xưởng đang "Đang in" trên máy đó được đánh dấu đã trừ kho, nên bấm "In xong" không trừ thêm.
- Lần in đang chạy được ghi vào `lan-in-dang-chay.json`, nên cầu nối tắt/bật lại giữa chừng vẫn không bỏ sót. Mất mạng lúc gửi thì giữ trong `lan-in-chua-gui.json` và gửi lại sau, không bao giờ trừ 2 lần.
- Tắt / bật tính năng: nút **Tự trừ kho: BẬT/TẮT** trong khung đó.

## Các file

| File | Dùng để |
|---|---|
| `cai-dat.bat` | Cài đặt / sửa thông tin đăng nhập / bật–tắt tự chạy |
| `chay-an.vbs` | Chạy cầu nối ẩn (dùng hằng ngày) |
| `chay-cau-noi.bat` | Chạy có cửa sổ để xem nhật ký (đóng cửa sổ = tắt cầu nối) |
| `dung-cau-noi.bat` | Tắt cầu nối đang chạy ẩn |
| `thu-may.bat` | Thử kết nối 1 máy in theo IP (không cần web): xem cầu nối đọc được gì |
| `node cau-noi.js --do` | Dò thử cả mạng xem có những máy in nào |
| `go2rtc/` | Công cụ go2rtc (mã nguồn mở, github.com/AlexxIT/go2rtc) đổi camera WebRTC ra ảnh, chỉ chạy trong máy (127.0.0.1) |
| `nhat-ky.txt` | Nhật ký hoạt động |
| `debug/` | Số liệu gốc của từng máy (gửi cho người hỗ trợ khi có máy đọc sai) |

Xem nhanh trạng thái trên máy tính xưởng: mở trình duyệt vào **http://localhost:47913**

## Khi có trục trặc

- **Web ghi "Cầu nối ở xưởng đang tắt"**: máy tính xưởng đang tắt, hoặc cầu nối chưa chạy. Bấm đúp `chay-an.vbs`.
- **"Không liên lạc được với máy"**: máy in đang tắt, sai IP, hoặc máy tính xưởng không cùng mạng với máy in.
- **Bambu: "sai mã truy cập"**: Access Code đổi mỗi khi bấm làm mới trên máy, nên nhập lại mã mới. Nếu mã đúng mà vẫn bị từ chối, trên máy hãy bật **LAN Only Mode** và **Developer Mode** (Cài đặt → WLAN). Một số firmware Bambu mới chỉ cho phần mềm ngoài kết nối khi bật 2 chế độ này.
- **Anycubic: "chế độ Cloud"**: bật **LAN Mode** trên màn hình máy.
- **Số liệu hiện sai hoặc thiếu** (thường gặp ở dòng máy mới): gửi file trong thư mục `debug/` để chỉnh bộ đọc.

Giao thức của Anycubic LAN và Creality là do cộng đồng tự tìm hiểu, không phải tài liệu chính thức của hãng. Cập nhật firmware máy in có thể làm thay đổi cách đọc.

## Video đóng hàng (từ bản 1.6.0)

Điện thoại quay video đóng hàng trên web (Bán hàng → Quay video đóng hàng) sẽ tự gửi video lên Cloudflare. Cầu nối kiểm tra mỗi 30 giây, tải video về máy tính rồi xoá bản trên Cloudflare.

- Video được lưu vào thư mục `Videos\Video đóng hàng\<năm-tháng>\` của máy, tên file là `mã đơn_ngày_giờ.mp4`.
- Muốn lưu chỗ khác, thêm vào `config.json` dòng `"videoDir": "D:\\Video dong hang"` (nhớ dấu phẩy ở dòng trước), rồi tắt và mở lại cầu nối.
- Máy tính tắt thì video nằm chờ trên Cloudflare, bật cầu nối lên là tải bù. Video nằm trên Cloudflare quá 30 ngày sẽ tự xoá.
- **Xoá video (bản 1.7.0)**: admin xoá trên web (Quay video đóng hàng → Tất cả video đã quay → tích chọn → Xoá) thì cầu nối chuyển file vào thư mục `Da_xoa` trong thư mục video, giữ 7 ngày rồi mới xoá hẳn. Lỡ xoá nhầm thì vào `Da_xoa` kéo file ra trong 7 ngày đó.
