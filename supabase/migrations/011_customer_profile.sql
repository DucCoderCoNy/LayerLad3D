-- 011: KHÁCH TỰ SỬA HỒ SƠ CỦA MÌNH (trang "Tài khoản của tôi")
-- Thêm vào bảng profiles: sổ địa chỉ nhận hàng (addresses) và thông tin thêm (info: ngày sinh, giới tính, danh sách yêu thích…).
-- Khách KHÔNG được sửa thẳng bảng profiles (chỉ admin được – để không ai tự nâng vai trò).
-- Vì vậy dùng hàm update_my_profile: chỉ sửa đúng hồ sơ của người đang đăng nhập và chỉ các cột tên, SĐT, địa chỉ, thông tin thêm.
-- Chạy trong Supabase: SQL Editor -> New query -> dán toàn bộ file -> Run. Chạy lại nhiều lần vẫn an toàn.

alter table public.profiles add column if not exists addresses jsonb not null default '[]'::jsonb;
alter table public.profiles add column if not exists info jsonb not null default '{}'::jsonb;

create or replace function public.update_my_profile(p_name text, p_phone text, p_addresses jsonb, p_info jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare a jsonb := coalesce(p_addresses, '[]'::jsonb); i jsonb := coalesce(p_info, '{}'::jsonb);
begin
  if auth.uid() is null then raise exception 'Bạn cần đăng nhập'; end if;
  if exists(select 1 from public.profiles where id = auth.uid() and banned) then raise exception 'Tài khoản đã bị khóa'; end if;
  if length(trim(coalesce(p_name, ''))) = 0 or length(p_name) > 80 then raise exception 'Họ tên không hợp lệ (1–80 ký tự)'; end if;
  if coalesce(p_phone, '') <> '' and p_phone !~ '^[0-9 +().-]{8,20}$' then raise exception 'Số điện thoại không hợp lệ'; end if;
  if jsonb_typeof(a) <> 'array' or jsonb_array_length(a) > 10 then raise exception 'Sổ địa chỉ tối đa 10 địa chỉ'; end if;
  if jsonb_typeof(i) <> 'object' then raise exception 'Dữ liệu không hợp lệ'; end if;
  if length(a::text) > 20000 or length(i::text) > 20000 then raise exception 'Dữ liệu quá lớn'; end if;
  update public.profiles set name = trim(p_name), phone = trim(coalesce(p_phone, '')), addresses = a, info = i where id = auth.uid();
end $$;

revoke all on function public.update_my_profile(text, text, jsonb, jsonb) from public;
grant execute on function public.update_my_profile(text, text, jsonb, jsonb) to authenticated;

-- KIỂM TRA (chạy riêng): select name, phone, addresses, info from public.profiles where id = auth.uid();
