-- =====================================================================
-- LayerLab 3D – Migration 008: thành viên xưởng + phân quyền theo khu + nhật ký thao tác
-- Cách chạy: Supabase → SQL Editor → New query → dán TOÀN BỘ file này → Run. Chạy lại nhiều lần vẫn an toàn.
-- Yêu cầu: đã chạy schema.sql và 003. Không sửa/xóa dữ liệu hiện có.
--
-- Vai trò trong profiles.role: 'customer' (khách), 'staff' (thành viên xưởng), 'admin' (toàn quyền).
-- Quyền của thành viên nằm ở profiles.perms, ví dụ {"sales":2,"workshop":2,"stock":1}: 0 = không vào, 1 = chỉ xem, 2 = được sửa.
-- Khu: sales (bán hàng), products (sản phẩm), workshop (xưởng in), stock (kho), finance (tài chính), content (nội dung).
-- Thành viên đọc được mọi dữ liệu xưởng trừ sổ thu chi (wc, recurring) khi không có quyền Tài chính, và không đọc được nhật ký (alog).
-- Ghi: theo khu được sửa (xem rec_areas). Một số việc tự động đụng sang khu khác (in xong → trừ kho, ghi tiền thu) nên được cho phép kèm.
-- =====================================================================
do $$ begin
  if to_regclass('public.records') is null or to_regprocedure('public.is_admin()') is null then
    raise exception 'Hãy chạy supabase/schema.sql trước';
  end if;
end $$;

alter table public.profiles add column if not exists perms jsonb not null default '{}'::jsonb;

-- Quyền của người đang đăng nhập ở 1 khu: 0/1/2 (chỉ tính khi role = 'staff' và chưa bị khóa)
create or replace function public.staff_lv(area text) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select case when jsonb_typeof(p.perms->area) = 'number' then least(2, greatest(0, (p.perms->>area)::int)) else 0 end
    from public.profiles p where p.id = auth.uid() and p.role = 'staff' and not p.banned), 0) $$;

create or replace function public.is_staff() returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'staff' and not banned) $$;

-- Khu nào được ghi vào bộ sưu tập nào (op = 'insert' | 'write'). Giữ giống src/lib/perms.js (COL_AREAS).
create or replace function public.rec_areas(col text, op text) returns text[] language sql immutable as $$
  select case col
    when 'orders' then array['sales','workshop']
    when 'requests' then array['sales']
    when 'customers' then array['sales']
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

create or replace function public.rec_staff_can(col text, op text) returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from unnest(public.rec_areas(col, op)) a where public.staff_lv(a) >= 2) $$;

create or replace function public.rec_staff_read(col text) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff() and case
    when col in ('wc','recurring') then public.staff_lv('finance') >= 1
    when col = 'alog' then false
    else true end $$;

-- Chính sách bảng records (bản mới nhất của 003 + thêm thành viên xưởng + nhật ký)
drop policy if exists "rec_select" on public.records;
drop policy if exists "rec_insert" on public.records;
drop policy if exists "rec_update" on public.records;
drop policy if exists "rec_delete" on public.records;
create policy "rec_select" on public.records for select using (
  collection in ('products','settings','categories','showcase','colors')
  or (collection = 'posts' and data->>'published' = 'true') or public.is_admin()
  or (collection in ('orders','requests') and owner = auth.uid())
  or public.rec_staff_read(collection));
-- Nhật ký (alog): ai đăng nhập là admin/thành viên đều ghi được, nhưng chỉ ghi dưới tên chính mình; chỉ admin xem/xóa
create policy "rec_insert" on public.records for insert with check (
  public.is_admin() or (collection = 'requests' and (owner is null or owner = auth.uid()))
  or public.rec_staff_can(collection, 'insert')
  or (collection = 'alog' and public.is_staff() and data->>'uid' = auth.uid()::text));
create policy "rec_update" on public.records for update
  using (public.is_admin() or public.rec_staff_can(collection, 'write'))
  with check (public.is_admin() or public.rec_staff_can(collection, 'write'));
create policy "rec_delete" on public.records for delete using (public.is_admin() or public.rec_staff_can(collection, 'write'));

-- Ảnh sản phẩm / bài viết: thành viên được sửa Sản phẩm hoặc Nội dung cũng tải ảnh lên được
drop policy if exists "img_insert" on storage.objects;
drop policy if exists "img_update" on storage.objects;
drop policy if exists "img_delete" on storage.objects;
create policy "img_insert" on storage.objects for insert to authenticated with check (bucket_id = 'public-images' and (public.is_admin() or public.staff_lv('products') >= 2 or public.staff_lv('content') >= 2));
create policy "img_update" on storage.objects for update to authenticated using (bucket_id = 'public-images' and (public.is_admin() or public.staff_lv('products') >= 2 or public.staff_lv('content') >= 2));
create policy "img_delete" on storage.objects for delete to authenticated using (bucket_id = 'public-images' and (public.is_admin() or public.staff_lv('products') >= 2 or public.staff_lv('content') >= 2));

-- File STL/3MF của khách: thành viên Bán hàng hoặc Xưởng in (xem trở lên) tải về được; xóa vẫn chỉ admin
drop policy if exists "stl_read" on storage.objects;
create policy "stl_read" on storage.objects for select to authenticated using (bucket_id = 'stl-files' and (public.is_admin() or public.staff_lv('sales') >= 1 or public.staff_lv('workshop') >= 1));

revoke all on function public.rec_areas(text, text) from public;
grant execute on function public.staff_lv(text), public.is_staff(), public.rec_areas(text, text), public.rec_staff_can(text, text), public.rec_staff_read(text) to anon, authenticated;

-- KIỂM TRA (chạy riêng): select email, role, perms from public.profiles where role in ('admin','staff');
