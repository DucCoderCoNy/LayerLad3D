# LayerLab 3D – Website cửa hàng in 3D + quản lý xưởng

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

## Tính năng
**Khách:** cửa hàng + danh mục (phân trang, URL có slug, nhiều ảnh, chọn màu), giỏ hàng, thanh toán COD / VietQR, phí ship theo khu vực, **tùy biến móc khóa** (xem trước), **thời khóa biểu module**, **In theo yêu cầu**: tải STL/3MF (tự đọc thể tích, kích thước, ước tính gram + giờ in + giá; chọn PLA/PETG/ABS, màu, layer height, infill, số lượng; thêm vào giỏ cùng sản phẩm khác; file lưu vào Supabase Storage gắn với đơn), **tra cứu đơn** (mã đơn + SĐT), tin tức, thư viện ảnh + đánh giá, FAQ, chính sách, liên hệ, nút Zalo/Messenger/gọi nổi.

**Admin (`/admin`):** **Tổng quan** (doanh thu, chi phí, lợi nhuận, số đơn, đơn đang xử lý, lọc theo ngày/tháng/khoảng tùy chọn), sản phẩm (nhiều ảnh, slug, màu theo sản phẩm, lượng nhựa/sp), danh mục, **màu nhựa** (thêm/sửa/xóa), đơn hàng (Mới → Đã xác nhận → Đang chuẩn bị → Đang in → Hoàn thiện → Đang giao → Hoàn thành; **trạng thái thanh toán tách riêng**; lọc theo ngày; tải file STL/3MF khách gửi; mã vận đơn; hủy đơn tự hoàn kho; **hoàn thành đơn tự trừ nhựa**; in phiếu giao/PDF; xuất Excel), **khách hàng** (lịch sử, tổng đã mua, ghi chú), **máy in** + **hàng đợi theo máy** + **lịch in dạng tháng**, kho nhựa (loại/màu/gram, cảnh báo sắp hết), thu chi, giá vốn, báo cáo tháng, bài viết, thư viện & đánh giá, người dùng, cài đặt (có hệ số giá in theo vật liệu/layer).

## Chế độ 1 máy (demo)
Không có file `.env` -> dữ liệu lưu trong trình duyệt. Admin mặc định: `admin@layerlab3d.vn` / `admin123`.
**Bản build production không có Supabase sẽ tự khóa /admin** (đặt `VITE_ALLOW_DEMO=true` nếu cố ý bỏ qua).

## Chế độ nhiều máy (Supabase) – dùng khi đưa lên mạng
1. Tạo project tại https://supabase.com
2. SQL Editor -> dán toàn bộ `supabase/schema.sql` -> Run, **rồi chạy tiếp `supabase/migrations/003_custom_print_colors_storage.sql`** (cần cho In theo yêu cầu, màu, và siết quyền upload file). Cả hai chạy lại nhiều lần vẫn an toàn. 001/002 là schema quan hệ cho giai đoạn sau, chưa bắt buộc (xem `supabase/MIGRATIONS.md`).
3. Authentication -> Providers -> Email -> tắt "Confirm email"
4. Project Settings -> API -> copy "Project URL" và "anon public key" vào `.env` (mẫu: `.env.example`)
5. `npm run dev`, đăng ký 1 tài khoản, rồi chạy trong SQL Editor:
   `update profiles set role = 'admin' where email = 'email-cua-ban@...';`
6. Đăng nhập lại -> /admin -> Cài đặt -> "Nạp sản phẩm mẫu lên server" (nạp cả danh mục và bài viết mẫu)

## Công cụ quản lý cho chủ xưởng (Admin)
- **Báo về Telegram** (Cài đặt → Thông báo & mở bán → "Báo về Telegram"; cần chạy `supabase/migrations/006_telegram.sql`): máy chủ tự gửi tin **ngay khi khách đặt đơn trên web** (đơn in theo yêu cầu ghi rõ "cần chốt giá"; đơn admin tự tạo không báo) và **báo cáo cuối ngày** (mặc định 21:00): đơn & doanh thu hôm nay, tiền đã thu, khách còn nợ, đơn chưa xác nhận, đơn xưởng trễ hạn, nhựa sắp hết. Khung cài đặt có hướng dẫn tạo bot qua @BotFather, nút tìm mã cuộc trò chuyện, gửi thử. Mã bot cất trên máy chủ (bảng `app_secrets`), web không đọc được. Chỉ chạy với bản online có Supabase.
- **Tìm nhanh** (ô trên cùng mọi trang Admin, phím tắt **Ctrl + K**): gõ mã đơn, số điện thoại hoặc tên khách – **không dấu cũng được**, SĐT có dấu cách/+84 cũng được – ra ngay Đơn hàng, Đơn xưởng, Khách hàng kèm trạng thái và số còn nợ; bấm (hoặc Enter) là mở thẳng.
- **Xem nhanh** (`/admin/nhanh`, đầu menu – dành cho điện thoại): tiền hôm nay (doanh thu, đã thu, khách còn nợ), đơn mới với nút **Xác nhận / Gọi / Zalo**, khách còn nợ với nút **Đã thu đủ** (ghi đúng vào đơn, Tài chính – Thu chi – Xưởng tự cập nhật), máy in đang in gì & còn bao lâu, việc cần làm. Thêm ra màn hình chính điện thoại: mở trang bằng Chrome/Safari → menu → "Thêm vào màn hình chính"; trên Android nhấn giữ biểu tượng LayerLab có lối tắt "Xem nhanh".
- **Việc cần làm hôm nay** (đầu trang Tổng quan): đơn mới chưa xác nhận, đơn in theo yêu cầu chưa chốt giá, chuyển khoản quá 12 giờ chưa thấy tiền, đơn hoàn thành chưa ghi thanh toán, đơn giao quá 7 ngày, đơn xưởng trễ hạn, nhựa/sản phẩm sắp hết. Bấm "Xử lý" nhảy thẳng tới danh sách đã lọc.
- **Theo dõi vận chuyển cho khách**: trong chi tiết đơn → khung "Vận chuyển" nhập đơn vị, mã vận đơn, link theo dõi của đơn vị vận chuyển và ghi chú. Khách thấy ngay ở Tài khoản (bấm vào đơn), trang Tra cứu đơn và trang đơn hàng. Chỉ chấp nhận link http/https.
- **Tiền: lãi vs dòng tiền** (Tổng quan): *Lãi ước tính* = doanh thu − giá vốn hàng đã bán − chi phí vận hành khác; *Dòng tiền ròng* = tiền đã thu − mọi khoản chi (kể cả mua cuộn nhựa dự trữ). Mua nhựa dự trữ làm dòng tiền giảm nhưng không làm lãi giảm; có thêm ô "Nhựa còn trong kho" (giá trị tài sản). Biểu đồ có trục tiền và số tiền trên đầu cột.
- **Phân tích bán hàng** (Bán hàng → Phân tích): sản phẩm/màu bán chạy, khách mua nhiều, khách quay lại, giá trị đơn trung bình, tỉ lệ hủy, cơ cấu thanh toán – theo khoảng ngày.
- **Tạo đơn thủ công** (Đơn hàng → "+ Tạo đơn thủ công"): nhập đơn từ Zalo/Facebook/trực tiếp; chọn sản phẩm từ kho (tự trừ tồn) hoặc nhập món tự do; khách tra cứu được bằng mã đơn + SĐT.
- **Nhập/xuất sản phẩm CSV** (Sản phẩm): tải file mẫu, xem trước và báo lỗi từng dòng trước khi nhập; chọn cập nhật hoặc bỏ qua sản phẩm trùng.
- **Xưởng in – Tổng quan xưởng**: mỗi máy một thẻ (đang in gì, % tiến độ, còn bao lâu, hàng đợi, giờ rảnh), danh sách "việc cần chú ý" (trễ hạn, in quá giờ, thiếu nhựa, đến kỳ bảo trì…), bảng **nhựa cần cho hàng đợi so với tồn kho**, thống kê **in lỗi** 30 ngày.
- **Bảng công việc** (kiểu Kanban): Báo giá → Đã cọc → Chờ in → Đang in → Hoàn thành → Đã giao; bấm mũi tên để chuyển bước; thẻ có hạn giao, đơn gấp, còn nợ, **checklist** (kiểm file, đúng màu, QC, đóng gói, chụp ảnh).
- **Ghi kết quả khi in xong**: nhập gram/giờ thực tế → trừ đúng lượng nhựa khỏi cuộn đã chọn và điều chỉnh giá vốn theo chênh lệch.
- **Báo in lỗi / phế phẩm**: trừ nhựa hao, cộng thiệt hại vào giá vốn đơn (hoặc chi phí xưởng nếu in thử), lưu nhật ký và nguyên nhân.
- **Hồ sơ máy in** (Máy in → bấm vào một máy): tab *Thông số* (hãng, model, serial, vùng in, đầu phun, nhiệt độ/tốc độ tối đa, công suất, firmware, buồng kín, vật liệu in được, ngày mua/giá/nơi mua, hạn bảo hành, thông số tự thêm, ảnh máy), tab *Bảo dưỡng* (ghi từng lần: loại, chi tiết, linh kiện thay, chi phí, người làm, giờ máy lúc đó, hẹn lần sau; tuỳ chọn ghi chi phí vào Thu chi), tab *Lịch sử in*. Nhắc bảo dưỡng theo số giờ in, số ngày hoặc ngày hẹn. Dữ liệu lưu cùng bản ghi máy, không cần chạy thêm SQL.
- **Đơn xưởng (nâng cấp)**: thẻ tổng quan (đang in, chờ in, báo giá, quá hạn, còn phải thu, lãi gộp tháng); lọc theo trạng thái có số đếm, tìm theo khách/SĐT/mẫu/màu/file, lọc theo máy & nguồn, 5 kiểu sắp xếp, tick "chỉ đơn gấp/còn nợ/quá hạn"; **đổi trạng thái ngay trên dòng** (Đang in tự ghi giờ bắt đầu, Hoàn thành hỏi gram/giờ thực tế để trừ nhựa); nhãn hạn giao và giờ xong dự kiến theo lịch máy; **thu tiền nhanh** (tự ghi Thu chi, Báo giá → Đã cọc); **chi tiết đơn** + lịch sử; **nhân bản đơn** cho khách đặt lại; **in phiếu xưởng** cho người vận hành; **copy tin báo giá** gửi Zalo; thao tác nhiều đơn (đổi trạng thái, gán máy); thêm số điện thoại khách; xuất CSV.
- **Kênh bán & đơn vị vận chuyển**: kênh có sẵn gồm TikTok Shop, TikTok (nhắn tin/livestream), Facebook/Messenger, Zalo, Instagram, **Threads, YouTube**, Shopee, Lazada, Trực tiếp…; đơn vị vận chuyển có sẵn GHN, GHTK, Viettel Post, J&T, **SPX Express, Ninja Van, Best Express, VNPost, Ahamove, GrabExpress, Lalamove**, Tự giao, Khách tự lấy. Muốn thêm kênh/đơn vị khác: Cài đặt → Cửa hàng → "Kênh bán & đơn vị vận chuyển riêng" (mỗi dòng một tên, tối đa 30 mục).
- **Thu chi: vay vốn & trả nợ**: Thu có thêm **Vốn vay** (ghi người cho vay, số tiền, ngày vay) và **Vốn tự bổ sung**; Chi có thêm **Trả nợ vay** (chọn khoản vay tương ứng, số nợ còn lại tự cập nhật, không cho trả quá số nợ, không cho xóa khoản vay đã có lần trả). Tab **Khoản vay** theo dõi từng khoản (đã trả, còn nợ, lịch sử trả). Quy tắc tính: tiền vay và vốn tự bổ sung **không phải doanh thu**; trả nợ (gốc) **không phải chi phí kinh doanh**; mua máy móc, thiết bị (danh mục "Thiết bị / linh kiện") **thống kê riêng**; **Lợi nhuận = doanh thu bán hàng − chi phí kinh doanh**. Tổng quan, Tổng quan tài chính và Báo cáo tháng có thêm: Doanh thu, Chi phí kinh doanh, Lợi nhuận, Nợ còn phải trả. Tiền lãi vay là chi phí – ghi vào danh mục "Khác".
- **Đơn ngoài web** (Bán hàng → Đơn ngoài web): lên đơn cho khách mua qua **TikTok, Facebook, Zalo, Instagram, Shopee, Lazada, bán trực tiếp…**; món hàng chọn từ cửa hàng (tự trừ tồn) hoặc **nhập tự do cho sản phẩm chưa có trên web** (có thể lưu vào danh mục ở dạng ẩn); nhập giá vốn từng món, phí sàn/hoa hồng, phí ship thực trả, tiền cọc. **Doanh thu được ghi nhận ngay khi tạo đơn, theo ngày đơn** (đơn hủy hoặc bị xóa thì không tính); hộp thoại giao xong cho chọn "thu đủ" hoặc "ghi công nợ". Trang có số liệu đơn đang xử lý, doanh thu đã ghi nhận / chờ ghi nhận, doanh thu theo kênh, lãi dự kiến từng đơn, hủy đơn hoàn tồn kho, xuất CSV. Báo cáo/Tổng quan tài chính có thêm dòng **phí sàn**. Các đơn "Tạo đơn thủ công" cũng tính doanh thu theo ngày đơn.
- **Thông số in nhựa** (Xưởng in → Thông số in nhựa): lưu nhiệt độ đầu phun (tối thiểu / khuyến nghị / tối đa, có thanh nhìn nhanh), nhiệt độ bàn/buồng, tốc độ, quạt, flow, retract, thông số sấy, buồng kín, mặt bàn cho từng loại nhựa (PLA, PETG, ABS, ASA, TPU, PA, PC) của từng hãng/dòng/màu; **chỉnh riêng theo từng máy**; nhật ký tinh chỉnh; nhân bản, copy, xuất CSV; nút "Nạp bộ mẫu tham khảo" cho 7 loại nhựa. Kiểm tra giá trị khi lưu và **cảnh báo nếu nhiệt độ vượt mức tối đa của máy** (theo hồ sơ máy). Thông số tự hiện trên thẻ cuộn ở Kho nhựa, trong chi tiết đơn xưởng và trên phiếu xưởng (ưu tiên đúng hãng + dòng + máy, không dùng nhầm thông số của hãng khác).
- **Menu tách 2 nhóm: Tài chính và Kho.** Nhóm **Kho** gồm: **Tổng quan kho** (số cuộn/kg/giá trị nhựa, vật tư, thành phẩm; danh sách **Nhựa cần mua** gộp mọi hãng theo loại/màu, **dự báo ngày hết** theo lượng dùng 30 ngày, gợi ý số cuộn, hãng rẻ nhất và nhà cung cấp, nút copy danh sách đặt hàng; **Nhập thành phẩm** in sẵn để bán – cộng tồn sản phẩm và tự trừ nhựa; **Nhà cung cấp**), **Kho nhựa & vật tư** (giá cuộn nhựa), **Kiểm kho** (cân cả cuộn trừ vỏ ra gram nhựa, so với hệ thống, áp dụng điều chỉnh một lần), **Lịch sử xuất nhập** (mọi lần nhập, xuất cho đơn, in lỗi, kiểm kho, điều chỉnh, hủy đơn; lọc, xuất CSV). Lưu ý: bán hàng online (khách tự đặt) trừ tồn thành phẩm ở phía server nên chưa có dòng trong lịch sử; hãy dùng Kiểm kho để đối chiếu.
- **Tài chính (nâng cấp)**: trang mới **Tổng quan tài chính** – lọc theo ngày, **so sánh với kỳ trước** (▲▼ %), bảng kết quả kinh doanh (doanh thu → giá vốn → lãi gộp → phí ship thực trả → chi phí cố định → chi phí khác → **lãi ròng**), tiền thu/chi thực, dòng tiền, **số dư tiền mặt & ngân hàng**, giá trị nhựa trong kho, công nợ, biểu đồ thu/chi, chi tiêu theo danh mục, doanh thu theo nguồn, **điểm hòa vốn** (doanh thu cần mỗi tháng và còn thiếu bao nhiêu đơn), mục tiêu tháng/năm. **Thu chi** có bộ lọc (ngày, loại, danh mục, tài khoản, tìm kiếm), sửa/nhân bản khoản, gồm tiền thu từ đơn web tự động, xuất CSV, và tab **Chi phí định kỳ** (thuê chỗ, internet…; một nút ghi các khoản đến hạn). **Báo cáo tháng** dùng chung cách tính (6/12/24 tháng). Đơn web có ô **phí ship thực trả** để tính lãi đúng.
- **Màu theo trạng thái đơn xưởng**: Báo giá (xanh dương) · Đã cọc (tím) · Chờ in (vàng) · Đang in (cam) · Hoàn thành (xanh lá) · Đã giao (xanh ngọc) · Huỷ (đỏ); hiện ở nhãn, viền dòng, ô chọn, nút lọc và các cột Bảng công việc.
- **Cài đặt hệ thống (chia tab)**: Cửa hàng (+ lời nhắn cuối phiếu giao) · Thanh toán & giao hàng (chọn ngân hàng, bỏ dấu tên chủ TK, **xem thử QR**, phí ship theo khu vực) · Giá in (hệ số vật liệu/layer) · **Thông báo & mở bán** (thanh thông báo/khuyến mãi có hạn, **tạm ngưng nhận đơn**) · **Quy tắc & cảnh báo** (ngưỡng nhắc chuyển khoản, đơn giao quá hạn, khách lâu chưa mua, hàng sắp hết) · **Tin nhắn mẫu** tùy chỉnh bằng {biến} · Tài khoản & dữ liệu (đổi mật khẩu, đăng xuất mọi thiết bị, xuất/nhập cài đặt). Có kiểm tra dữ liệu trước khi lưu và cảnh báo khi rời trang chưa lưu.
- **Cập nhật tổng giờ in của máy** (Máy in → "Cập nhật giờ"): nhập số giờ thực trên đồng hồ máy (vd máy cũ đã chạy 300 giờ); có tuỳ chọn không tính phần giờ cũ vào bộ đếm nhắc bảo dưỡng, và lưu lịch sử các lần chỉnh.
- **Đồng bộ tiền Bán hàng ↔ Xưởng (mỗi đơn chỉ 1 dòng tiền)**: bấm "Tạo đơn xưởng" trong chi tiết đơn → đơn xưởng nối với đơn bán hàng, nhận đúng tổng tiền và số đã thu (kể cả tiền cọc). Từ đó **đơn bán hàng là nơi duy nhất giữ tiền**: thu tiền ở xưởng được ghi vào đơn bán hàng (không tạo dòng Thu chi riêng); sửa giá / giảm giá / sửa đơn ở Bán hàng thì giá xưởng đổi theo; ô giá và "đã thu" của đơn xưởng nối bị khóa. Xưởng đổi trạng thái thì đơn bán đổi theo: Đang in → Đang in · Hoàn thành → Hoàn thiện · Đã giao → Hoàn thành · Huỷ → hỏi rồi hủy đơn bán. Hủy đơn bán → đơn xưởng Huỷ; xóa đơn bán → xóa luôn đơn xưởng; xóa đơn xưởng → đơn bán tách ra, tiền vẫn giữ. Doanh thu tính 1 lần ở đơn bán hàng; giá vốn lấy từ đơn xưởng (gram/giờ thực tế); nhựa chỉ trừ 1 lần ở xưởng. Đơn đã chuyển xưởng **trước bản cập nhật này** giữ nguyên cách tính cũ (tiền nằm ở đơn xưởng).
- **Sửa đơn & sửa tiền (Bán hàng → Đơn hàng → chi tiết đơn)**: nút **"Sửa đơn"** sửa tên/số lượng/giá từng món, phí ship, giảm giá, **ngày đơn** (= ngày ghi doanh thu); tồn kho sản phẩm tự trừ/cộng phần chênh lệch. Mỗi khoản thu có nút **Sửa** (số tiền, ngày thu) và **Xóa**. **Xóa đơn** hoàn tồn kho, hoàn nhựa đã trừ và bỏ doanh thu + tiền thu khỏi Tài chính. Tiền đã thu ở Tổng quan / Tài chính / Báo cáo tính **theo ngày thu thực tế**, khớp với sổ Thu chi.
- **Thanh toán một phần (đặt cọc)**: trong chi tiết đơn → "Thanh toán & giảm giá": ghi nhận từng lần thu (tiền mặt / chuyển khoản / COD…), thu đủ tự thành "Đã thanh toán", thu một phần là "Đã đặt cọc"; khách thấy "đã thanh toán X, còn lại Y" ở Tra cứu đơn và Tài khoản.
- **Giảm giá thủ công** trên đơn (kèm lý do), tổng đơn và trạng thái thanh toán tự tính lại.
- **Công nợ & thu tiền** (Bán hàng): mọi khoản chưa thu đủ chia 4 nhóm (đã giao chưa thu · còn thiếu sau cọc · chờ chuyển khoản · COD), thu tiền nhanh, copy tin nhắn nhắc, mở Zalo, xuất CSV; Tổng quan có ô "Còn phải thu".
- **Khách hàng**: phân loại (quen / VIP / cần lưu ý, tự gợi ý từ 3 đơn), lọc "lâu chưa mua > 60 ngày", "mua 1 lần", "còn nợ", nút copy tin nhắn chăm sóc lại; Phân tích bán hàng thêm "Nguồn đơn".
- **Tạo đơn thủ công** có giảm giá và tiền cọc.
- **Chốt giá in theo yêu cầu**: trong chi tiết đơn, kiểm tra file rồi nhập giá chốt / sản phẩm; tổng đơn tự tính lại và khách thấy giá không còn là "ước tính".
- **Tin nhắn mẫu**: xác nhận đơn, báo giá, nhắc chuyển khoản, đã gửi hàng, xin đánh giá – bấm Copy hoặc mở Zalo của khách.
- **Lịch sử đơn**: ghi lại đổi trạng thái, đổi thanh toán, chốt giá.
- **Giá vốn & lãi gộp ước tính** từng đơn (món có khai báo gram), cảnh báo đơn đang lỗ.
- **Chọn nhiều đơn** để đổi trạng thái hàng loạt hoặc in phiếu giao.
- **Chuông báo đơn mới** + số đơn trên menu và tiêu đề tab (bật/tắt ở cuối menu; trình duyệt chỉ phát tiếng sau khi bạn bấm vào trang ít nhất 1 lần).

## Không thêm được ảnh sản phẩm trên web online?
Chế độ local lưu ảnh ngay trong trình duyệt nên luôn chạy; bản online phải tải lên Supabase Storage (bucket `public-images`). Cách xử lý:
0. Khi báo lỗi **"Chưa có kho ảnh public-images (Bucket not found)"**: ngay trong khung thêm ảnh có nút **"Copy lệnh SQL sửa kho ảnh"** → Supabase → SQL Editor → New query → dán → Run. File `supabase/migrations/004_fix_image_storage.sql` là bản đơn giản, không cần hàm `is_admin()`.
1. Vào **Admin → Cài đặt → Tài khoản & dữ liệu → "Kiểm tra kho ảnh"**: công cụ tải thử 1 ảnh và cho biết hỏng ở bước nào (chưa đăng nhập / không phải admin / thiếu kho ảnh / kho chưa public / lỗi mạng).
2. Thiếu kho ảnh hoặc thiếu chính sách: chạy `supabase/migrations/004_fix_image_storage.sql` trong SQL Editor.
3. Tài khoản chưa là admin: `update public.profiles set role = 'admin' where email = 'email-của-bạn';`
4. Nếu báo "Không kết nối Supabase": đặt `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY` ở Vercel/Netlify rồi **deploy lại** (biến môi trường chỉ có hiệu lực khi build).

## SEO
- Mỗi trang có title/meta/Open Graph/canonical (hook `useTitle` trong `src/lib/seo.js`); sản phẩm có dữ liệu có cấu trúc (JSON-LD). URL sản phẩm dạng `/shop/ten-san-pham`.
- `npm run build` tự tạo `public/sitemap.xml` và `public/robots.txt` (đặt biến `SITE_URL=https://ten-mien.vn`; có Supabase thì thêm cả sản phẩm + bài viết). Nhớ gửi sitemap lên Google Search Console.
- ⚠ Web là SPA: Google đọc được thẻ meta do JS tạo, nhưng **bản xem trước khi dán link vào Zalo/Facebook** chỉ đọc `index.html` tĩnh. Muốn xem trước đúng từng sản phẩm cần prerender/SSR (làm sau).

## Giới hạn cần biết (ghi rõ để khỏi hiểu nhầm)
- **Giá in theo yêu cầu chỉ là ước tính**: thể tích đọc từ file, thời gian in dựa trên công thức, không phải slicer. Server tính lại giá từ gram/giờ khách gửi nhưng *không tự kiểm chứng được gram/giờ*, nên admin phải kiểm tra file trước khi in (đơn đã ghi "giá ước tính").
- Khách chưa đăng nhập vẫn tải được file STL/3MF (tối đa 50MB, chỉ đuôi .stl/.3mf, đường dẫn đúng dạng) để đặt hàng; file bỏ dở trong giỏ không tự xóa. Dùng hàm admin `list_orphan_uploads(7)` để xem file mồ côi và xóa trong Supabase Storage.
- Trừ nhựa tự động cần mỗi cuộn trong Kho nhựa có **loại nhựa + màu**, và sản phẩm thường cần khai báo "nhựa/1 sản phẩm"; không khớp cuộn nào thì hệ thống báo thiếu chứ không tự trừ bậy.
- Thanh toán MoMo/VNPay và ship GHN/GHTK: đã chừa chỗ trong `src/lib/payments.js` (hướng dẫn tích hợp ở đầu file) nhưng **chưa nối**.

## Việc cần làm trước khi mở bán
- Sửa nội dung **chính sách** và **FAQ** trong `src/data/pages.js` cho đúng thực tế (đang là nội dung mẫu).
- Điền Zalo/Messenger/địa chỉ, giá móc khóa/thời khóa biểu, phí ship theo khu vực ở Admin -> Cài đặt.
- Bài viết mẫu ở Tin tức: đọc lại, chỉnh theo khả năng máy của xưởng (đặc biệt phần ABS).

## Đưa lên mạng
Vercel/Netlify: đẩy code lên GitHub, import repo, thêm 2 biến môi trường `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, Deploy.

## Chưa có (cần tài khoản đối tác, làm khi bạn sẵn sàng)
MoMo/VNPay, tính ship tự động GHN/GHTK, tự xác nhận chuyển khoản (SePay/Casso), thông báo đơn mới qua email, captcha cho form báo giá.
