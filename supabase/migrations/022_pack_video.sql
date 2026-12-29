-- =====================================================================
-- 022: Video đóng hàng – cho thành viên có quyền "Bán hàng" (sửa) ghi danh sách video (bộ sưu tập packvid).
-- Video thật không nằm ở Supabase: điện thoại gửi lên Cloudflare R2 (worker /api/pack), cầu nối ở xưởng tải về máy tính.
-- Chỉ thêm 1 dòng 'packvid' vào hàm rec_areas (bản mới nhất ở 015_sepay.sql), giữ giống src/lib/perms.js (COL_AREAS).
-- Chạy được nhiều lần.
-- =====================================================================
create or replace function public.rec_areas(col text, op text) returns text[] language sql immutable as $$
  select case col
    when 'orders' then array['sales','workshop']
    when 'requests' then array['sales']
    when 'customers' then array['sales']
    when 'promos' then array['sales']
    when 'banktx' then array['sales','finance']
    when 'packvid' then array['sales']
    when 'products' then array['products','sales','workshop','stock']
    when 'categories' then array['products']
    when 'colors' then array['products']
    when 'wo' then array['workshop','sales']
    when 'printers' then array['workshop','stock']
    when 'printprofiles' then array['workshop']
    when 'wlog' then array['workshop']
    when 'pjobs' then array['workshop','stock']
    when 'ws' then array['stock','workshop','sales']
    when 'wmove' then array['stock','workshop','sales']
    when 'suppliers' then array['stock']
    when 'wset' then array['workshop','stock','finance']
    when 'wc' then case when op = 'insert' then array['finance','workshop','sales','stock'] else array['finance'] end
    when 'recurring' then array['finance']
    when 'posts' then array['content']
    when 'showcase' then array['content']
    else array[]::text[] end $$;
