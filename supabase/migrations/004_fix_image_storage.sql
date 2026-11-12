-- =====================================================================
-- LayerLab 3D – Migration 004: tạo/sửa kho ảnh công khai (public-images)
-- Dùng khi thêm ảnh sản phẩm / bài viết báo lỗi "Bucket not found" hoặc "row-level security".
-- Cách chạy: Supabase → SQL Editor → New query → dán TOÀN BỘ file này → Run.
-- Chạy lại nhiều lần vẫn an toàn, không xóa/sửa dữ liệu. Chưa được kiểm thử trên Postgres thật.
-- Không phụ thuộc hàm is_admin(); chỉ cần bảng public.profiles (do schema.sql tạo) có cột role.
-- =====================================================================
-- 1) Tạo kho ảnh công khai "public-images" (nếu đã có thì chỉ bật chế độ public)
insert into storage.buckets (id, name, public)
values ('public-images', 'public-images', true)
on conflict (id) do update set public = true;

-- 2) Chính sách: chỉ tài khoản admin (bảng profiles, role = 'admin') được tải lên / sửa / xóa ảnh.
--    Xem ảnh không cần chính sách vì kho là public.
drop policy if exists "img_insert" on storage.objects;
drop policy if exists "img_update" on storage.objects;
drop policy if exists "img_delete" on storage.objects;

create policy "img_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-images' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and not coalesce(p.banned, false)));

create policy "img_update" on storage.objects for update to authenticated
  using (bucket_id = 'public-images' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and not coalesce(p.banned, false)));

create policy "img_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-images' and exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin' and not coalesce(p.banned, false)));

-- 3) KIỂM TRA tài khoản của bạn có phải admin không (chạy riêng, thay email):
--    select id, email, role, banned from public.profiles where email = 'email-cua-ban@gmail.com';
--    Nếu role chưa là 'admin':
--    update public.profiles set role = 'admin' where email = 'email-cua-ban@gmail.com';
