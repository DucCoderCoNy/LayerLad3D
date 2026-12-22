-- =====================================================================
-- LayerLab 3D – Migration 009: lịch sử thay đổi 30 ngày + khôi phục dữ liệu
-- Cách chạy: Supabase → SQL Editor → New query → dán TOÀN BỘ file này → Run. Chạy lại nhiều lần vẫn an toàn.
-- Yêu cầu: đã chạy schema.sql (bảng records, hàm is_admin) và có tiện ích pg_cron (006 đã bật).
--
-- Mỗi lần một bản ghi trong records bị SỬA hoặc XÓA, máy chủ tự giữ lại BẢN CŨ trong records_history (trigger, không phụ thuộc web).
-- Không lưu: ptel (số liệu máy in cập nhật vài giây 1 lần) và alog (nhật ký thao tác).
-- Mỗi đêm 3:00 (giờ VN) tự xóa bản cũ hơn 30 ngày. Chỉ admin xem và khôi phục (trang Hệ thống → Khôi phục dữ liệu).
-- Khôi phục cũng là một lần sửa nên lại được ghi lịch sử → khôi phục nhầm vẫn lấy lại được.
-- =====================================================================
do $$ begin
  if to_regclass('public.records') is null or to_regprocedure('public.is_admin()') is null then
    raise exception 'Hãy chạy supabase/schema.sql trước';
  end if;
end $$;
create extension if not exists pg_cron;

create table if not exists public.records_history (
  hid bigserial primary key,
  collection text not null,
  id text not null,
  op text not null check (op in ('update', 'delete')),
  data jsonb not null,                 -- bản CŨ ngay trước khi sửa / xóa
  owner uuid,
  created_at timestamptz,              -- ngày tạo gốc của bản ghi (để biết bản ghi đã có ở thời điểm khôi phục chưa)
  changed_at timestamptz not null default now(),
  changed_by uuid default auth.uid()   -- ai sửa (null = cầu nối / hệ thống)
);
create index if not exists records_history_time on public.records_history (changed_at desc);
create index if not exists records_history_item on public.records_history (collection, id, changed_at);
alter table public.records_history enable row level security;
drop policy if exists "hist_select" on public.records_history;
create policy "hist_select" on public.records_history for select using (public.is_admin());
-- Không có chính sách insert/update/delete: chỉ trigger và hàm bên dưới (security definer) ghi được

create or replace function public.tg_rec_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.collection in ('ptel', 'alog') then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    if old.data is distinct from new.data then
      insert into public.records_history(collection, id, op, data, owner, created_at) values (old.collection, old.id, 'update', old.data, old.owner, old.created_at);
    end if;
    return new;
  end if;
  insert into public.records_history(collection, id, op, data, owner, created_at) values (old.collection, old.id, 'delete', old.data, old.owner, old.created_at);
  return old;
end $$;
drop trigger if exists rec_history on public.records;
create trigger rec_history after update or delete on public.records for each row execute function public.tg_rec_history();

-- Lấy lại đúng 1 bản cũ (từ danh sách lịch sử): bản ghi còn thì ghi đè, đã bị xóa thì tạo lại
create or replace function public.rec_restore_version(p_hid bigint) returns jsonb language plpgsql security definer set search_path = public as $$
declare h public.records_history;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  select * into h from public.records_history where hid = p_hid;
  if not found then raise exception 'Không tìm thấy bản lưu này (có thể đã quá 30 ngày)'; end if;
  insert into public.records(collection, id, data, owner, created_at, updated_at) values (h.collection, h.id, h.data, h.owner, coalesce(h.created_at, now()), now())
    on conflict (collection, id) do update set data = excluded.data, updated_at = now();
  return jsonb_build_object('collection', h.collection, 'id', h.id);
end $$;

-- Đưa 1 phần dữ liệu (p_col) hoặc tất cả (p_col null) về đúng tình trạng lúc p_at.
--  • Bản ghi tạo sau p_at → xóa.  • Bản ghi bị sửa / xóa sau p_at → lấy bản cũ ngay trước lần đổi đầu tiên sau p_at.
--  p_dry = true: chỉ đếm, không đổi gì (để xem trước).
create or replace function public.rec_restore_at(p_col text, p_at timestamptz, p_dry boolean default true) returns jsonb language plpgsql security definer set search_path = public as $$
declare n_del int := 0; n_put int := 0; r record;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  if p_at < now() - interval '30 days' then raise exception 'Chỉ khôi phục được trong 30 ngày gần nhất'; end if;
  if p_at > now() then raise exception 'Thời điểm khôi phục phải ở trong quá khứ'; end if;
  -- 1) bản ghi được tạo sau thời điểm đó
  for r in select collection, id from public.records
    where (p_col is null or collection = p_col) and collection not in ('ptel', 'alog') and created_at > p_at loop
    n_del := n_del + 1;
    if not p_dry then delete from public.records where collection = r.collection and id = r.id; end if;
  end loop;
  -- 2) bản ghi đã có từ trước nhưng bị sửa / xóa sau thời điểm đó: lấy bản cũ của lần đổi ĐẦU TIÊN sau p_at
  for r in select distinct on (collection, id) collection, id, data, owner, created_at from public.records_history
    where (p_col is null or collection = p_col) and changed_at > p_at and (created_at is null or created_at <= p_at)
    order by collection, id, changed_at asc loop
    n_put := n_put + 1;
    if not p_dry then
      insert into public.records(collection, id, data, owner, created_at, updated_at) values (r.collection, r.id, r.data, r.owner, coalesce(r.created_at, now()), now())
        on conflict (collection, id) do update set data = excluded.data, updated_at = now();
    end if;
  end loop;
  return jsonb_build_object('delete', n_del, 'restore', n_put, 'dry', p_dry);
end $$;

revoke all on function public.rec_restore_version(bigint), public.rec_restore_at(text, timestamptz, boolean) from public, anon;
grant execute on function public.rec_restore_version(bigint), public.rec_restore_at(text, timestamptz, boolean) to authenticated;

-- Dọn bản cũ hơn 30 ngày mỗi đêm 3:00 giờ VN (= 20:00 UTC)
select cron.schedule('ll3d-history-purge', '0 20 * * *', $$delete from public.records_history where changed_at < now() - interval '30 days'$$);

-- KIỂM TRA (chạy riêng): select collection, op, count(*) from public.records_history group by 1, 2;
