# Migration sang database quan hệ (Giai đoạn 1)

Các file trong `supabase/migrations/`:
| File | Việc |
|---|---|
| `001_relational_schema.sql` | Tạo bảng, RLS, hàm đặt hàng/tra cứu/đổi trạng thái, bucket ảnh. **Chỉ thêm mới.** |
| `002_backfill_from_records.sql` | Copy dữ liệu cũ (`records`) sang bảng mới. Không sửa `records`. |
| `003_custom_print_colors_storage.sql` | **Cần cho web hiện tại** (đang chạy bằng bảng `records`): đặt hàng có món In theo yêu cầu + kiểm tra màu, cho khách đọc bộ `colors`, siết upload `stl-files`, hàm liệt kê file mồ côi. Không xóa/sửa dữ liệu. |
| `006_telegram.sql` | Báo về Telegram: tin đơn mới khi khách đặt + báo cáo cuối ngày (bật `pg_net`, `pg_cron`; mã bot cất trong bảng `app_secrets` không ai đọc được qua web). Chỉ cần `schema.sql`. Chạy lại an toàn. |
| `009_records_history.sql` | Lịch sử thay đổi 30 ngày: bảng `records_history` (trigger `rec_history` giữ bản cũ khi sửa/xóa `records`, trừ `ptel`/`alog`), hàm `rec_restore_version` (lấy lại 1 bản) và `rec_restore_at` (đưa 1 phần/tất cả về 1 thời điểm, có xem trước), cron `ll3d-history-purge` 3:00 VN dọn bản quá 30 ngày. Chỉ admin. Chạy lại an toàn. |
| `010_variants_track_phone.sql` | Phân loại hàng: `place_order` (thay bản của 003) lấy giá + trừ tồn kho theo `variants` khách chọn, bỏ món tùy biến cũ (`cfg-*`). Tra cứu đơn bằng SĐT: hàm `track_phone(phone)` trả 20 đơn gần nhất, che tên/SĐT/địa chỉ (`mask_words`). Chạy lại an toàn. |
| `011_customer_profile.sql` | Hồ sơ khách: thêm `profiles.addresses` (sổ địa chỉ, tối đa 10) và `profiles.info` (ngày sinh, giới tính, `wish` yêu thích). Hàm `update_my_profile(name, phone, addresses, info)` để khách tự sửa hồ sơ của chính mình (không đổi được `role`; tài khoản bị khóa bị từ chối). Chạy lại an toàn. |
| `012_deposit_cancel.sql` | Đặt cọc đơn COD: trigger `orders_deposit` chuyển đơn web COD sang `status: 'deposit'` với `depositDue` (`settings.depositPct`, mặc định 20%) và `depositUntil` (`settings.depositHours`, mặc định 24 giờ); `place_order_v2` trả về đơn đã lưu. `cancel_my_order(id, lý do)` cho khách tự hủy đơn của mình trước khi giao; `expire_deposits()` hủy đơn quá hạn cọc (pg_cron 15 phút nếu bật được, và khi có đơn mới). Cả hai dùng `order_cancel_core`: cộng lại tồn kho + phân loại, ghi `wmove`, hủy đơn xưởng nối, ghi `refund` (pending/kept), báo Telegram. Chạy lại an toàn. |
| `013_order_notes.sql` | Ghi chú in theo yêu cầu: trigger `orders_notes` kiểm tra / làm sạch `items[].notes` theo `products.noteFields` (ô bắt buộc, số ký tự) cho đơn khách đặt; `update_my_order_notes(id, ghi chú)` cho khách sửa khi đơn còn `deposit`/`new` (báo Telegram). `track_phone` (thay bản 010) trả thêm `stAt`, `doneAt`, tiền cọc. Chạy lại an toàn. |
| `014_promos.sql` | Mã khuyến mãi (bộ sưu tập `promos`, khu Bán hàng sửa được: `rec_areas` thêm `promos`). `promo_eval` tính giảm % / giảm tiền / miễn phí ship theo hạn dùng, tổng lượt, lượt mỗi SĐT, đơn tối thiểu, phạm vi danh mục / sản phẩm, mã tự áp dụng; tối đa 1 mã giảm + 1 mã ship. `promo_check` (xem trước ở trang thanh toán) và `promo_list` (mã công khai đang chạy) cho khách gọi; mã bí mật không lộ. Trigger `orders_0promo` (chạy trước `orders_deposit`) tính lại `discount`/`total`/`promos` từ `promoCodes` cho đơn khách đặt, mã sai thì từ chối đơn. Đơn hủy trả lại lượt. Chạy lại an toàn. |
| `015_sepay.sql` | Tự xác nhận chuyển khoản qua SePay. Khóa API cất trong `app_secrets` (`sepay`), admin tạo / xem bằng `sepay_admin_key` / `sepay_admin_get`. `sepay_webhook(p_auth, p_body)` (anon gọi qua `worker/index.js` → `/api/sepay`) kiểm tra khóa, lưu giao dịch vào bộ sưu tập `banktx` (id `sp-<mã SePay>`, chống ghi trùng), tìm mã đơn trong nội dung CK rồi ghi khoản thu (đơn chờ cọc đủ cọc → "Mới"), không khớp thì `state: unmatched`, báo Telegram. `order_pay_state` cho trang đặt hàng xong hỏi trạng thái tiền. `rec_areas` thêm `banktx` (Bán hàng, Tài chính). Chạy lại an toàn. |
| `008_staff_permissions.sql` | Thành viên xưởng: vai trò `staff` + cột `profiles.perms` (mỗi khu 0/1/2), viết lại chính sách `records` (đọc: mọi thứ trừ `wc`/`recurring` khi không có quyền Tài chính và trừ nhật ký `alog`; ghi theo khu – hàm `rec_areas`, phải giống `COL_AREAS` trong `src/lib/perms.js`), ảnh `public-images` cho người sửa Sản phẩm/Nội dung, tải file STL cho Bán hàng/Xưởng in. Chạy lại an toàn. |
| `007_telegram_low_stock.sql` | Telegram báo **ngay** khi nhựa (tổng 1 loại + màu, dưới `settings.stockMinDefault`, mặc định 1000 g, và khi hết hẳn) hoặc vật tư (dưới mức cảnh báo của món) vừa tụt qua mức – trigger `tg_low_stock` trên `records` (collection `ws`); thêm công tắc `low` / `lowsup` và gửi thử `low`. Cần `006`. Chạy lại an toàn. |
| `999_rollback.sql` | Gỡ phần quan hệ mới (001 + 002). Không đụng 003. |

## Cách chạy (làm đúng thứ tự)
1. **Sao lưu**: Supabase → Database → Backups (hoặc Database → Backups → tạo bản mới); với dữ liệu quan trọng nên xuất thêm CSV của bảng `records`.
2. **Thử trước trên một project Supabase khác** (tạo project mới miễn phí, chạy `schema.sql` rồi 001, 002). SQL này chưa được kiểm thử trên Postgres thật nên mục đích là bắt lỗi trước khi động vào dữ liệu thật.
3. Project thật: SQL Editor → chạy `001` → chạy `002`.
4. Chạy các câu kiểm tra ở cuối file 002 (đang để dạng comment): số dòng cũ/mới phải khớp.
5. Mở web hiện tại, thử đặt hàng, vào admin: mọi thứ phải chạy như trước (frontend chưa đổi gì ở giai đoạn này).

Gặp lỗi: copy nguyên thông báo lỗi + tên file/dòng gửi lại để sửa. Không chạy tiếp 002 nếu 001 báo lỗi.

## Bảng mới và cách khách / admin truy cập
- Công khai (chỉ đọc): `categories`, `colors`, `products`, `product_images`, `product_colors`, `blog_posts` (đã đăng), `reviews` (đã duyệt), `settings` (trừ khóa bắt đầu bằng `private.`).
- Khách đăng nhập: chỉ thấy **đơn, dòng đơn, file của chính mình**; gửi đánh giá (chờ duyệt).
- Khách vãng lai: đặt hàng bằng hàm `place_order_v2`, tra cứu bằng `track_order_v2` (cần mã đơn + số điện thoại).
- Chỉ admin: `customers`, `filament_inventory`, `printers`, `print_queue`, `expenses`, và mọi thao tác ghi.
- Không có bảng nào cho phép khách tự insert/update trực tiếp; mọi giá tiền do server tính lại.
- Không dùng Service Role Key ở frontend.

## Trạng thái frontend
Frontend vẫn dùng bảng `records` (kèm các bộ mới: `colors`, `printers`, `customers`) — **chưa chuyển sang bảng quan hệ 001**. Lý do: 001/002 chưa được kiểm thử trên Postgres thật; đổi cả frontend cùng lúc sẽ rủi ro mất đơn. Khi 001/002 đã chạy thử ổn, chuyển dần từng nhóm (sản phẩm → đơn → kho).

## Chưa làm ở giai đoạn này (để giai đoạn sau)
- Frontend chưa dùng bảng mới (web vẫn chạy bằng `records` + `place_order` cũ).
- Chuyển ảnh base64 sang Storage; siết chính sách bucket `stl-files` (chỉ .stl/.3mf, thư mục tạm); chuyển `requests` cũ và dữ liệu xưởng (`wo/ws/wc`).
