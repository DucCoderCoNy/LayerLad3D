-- 016: Thống kê lượt truy cập (Admin → Bán hàng → Lượt truy cập, chỉ admin xem)
-- • Không lưu IP, không lưu từng người: mỗi ngày (giờ Việt Nam) là 1 bản ghi records (collection 'stats', id 'd-YYYY-MM-DD') chứa các bộ đếm.
-- • Web gửi /api/hit → Worker Cloudflare thêm tỉnh/thành → hàm stats_hit bên dưới cộng dồn. Mỗi con số chỉ được +1 mỗi lượt, chỉ nhận đúng các mục đã định,
--   mỗi mục tối đa 300 tên → không ai gửi số ảo lớn được. Tự xóa dữ liệu cũ hơn 400 ngày.
-- • Bảng lịch sử 30 ngày (migration 009) bỏ qua 'stats' (cập nhật mỗi lượt xem, lưu lịch sử sẽ rất nặng).
-- • Báo cáo Telegram cuối ngày (migration 006) có thêm dòng lượt truy cập.
-- Chạy lại nhiều lần được.

-- 1) Cộng bộ đếm d vào a (có giới hạn)
create or replace function public.stats_merge(a jsonb, d jsonb) returns jsonb language plpgsql immutable as $$
declare k text; v jsonb; sub jsonb; k2 text; v2 jsonb; n int;
begin
  a := coalesce(a, '{}'::jsonb);
  for k, v in select * from jsonb_each(d) loop
    if k in ('pv', 'uv', 'ses') and jsonb_typeof(v) = 'number' then
      a := jsonb_set(a, array[k], to_jsonb(coalesce((a->>k)::numeric, 0) + least(1, greatest(0, (v #>> '{}')::numeric))));
    elsif k in ('h', 'dev', 'os', 'app', 'reg', 'src', 'page', 'pp', 'fun', 'q', 'q0') and jsonb_typeof(v) = 'object' then
      sub := case when jsonb_typeof(a->k) = 'object' then a->k else '{}'::jsonb end;
      select count(*) into n from jsonb_object_keys(sub);
      for k2, v2 in select * from jsonb_each(v) limit 4 loop
        if jsonb_typeof(v2) <> 'number' or length(k2) = 0 or length(k2) > 60 then continue; end if;
        if not sub ? k2 then if n >= 300 then continue; end if; n := n + 1; end if;
        sub := jsonb_set(sub, array[k2], to_jsonb(coalesce((sub->>k2)::numeric, 0) + least(1, greatest(0, (v2 #>> '{}')::numeric))));
      end loop;
      a := jsonb_set(a, array[k], sub);
    end if;
  end loop;
  return a;
end $$;

-- 2) Ghi 1 lượt (khách vô danh gọi được qua Worker)
create or replace function public.stats_hit(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; k text := 'd-' || d::text;
begin
  if p is null or jsonb_typeof(p) <> 'object' or length(p::text) > 2000 then return; end if;
  insert into public.records(collection, id, data) values ('stats', k, jsonb_build_object('id', k)) on conflict (collection, id) do nothing;
  if found then delete from public.records where collection = 'stats' and id < 'd-' || (d - 400)::text; end if;
  update public.records set data = public.stats_merge(data, p), updated_at = now() where collection = 'stats' and id = k;
end $$;
revoke all on function public.stats_hit(jsonb) from public;
grant execute on function public.stats_hit(jsonb) to anon, authenticated;

-- 3) Lịch sử 30 ngày: bỏ qua 'stats' (giữ nguyên phần còn lại của migration 009)
create or replace function public.tg_rec_history() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.collection in ('ptel', 'alog', 'stats') then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    if old.data is distinct from new.data then
      insert into public.records_history(collection, id, op, data, owner, created_at) values (old.collection, old.id, 'update', old.data, old.owner, old.created_at);
    end if;
    return new;
  end if;
  insert into public.records_history(collection, id, op, data, owner, created_at) values (old.collection, old.id, 'delete', old.data, old.owner, old.created_at);
  return old;
end $$;
delete from public.records_history where collection = 'stats';

-- 4) Telegram: thêm dòng lượt truy cập vào báo cáo cuối ngày (chỉ khi đã cài migration 006)
do $do$ begin
  if to_regprocedure('public.tg_report_text(date)') is null then return; end if;
  create or replace function public.stats_tg_text(p_day date) returns text language plpgsql stable security definer set search_path = public as $f$
  declare s jsonb; top_src text; top_reg text; top_h text; f jsonb;
  begin
    select data into s from public.records where collection = 'stats' and id = 'd-' || p_day::text;
    if s is null then return E'\n👀 Truy cập: chưa có lượt nào'; end if;
    select key || ' (' || value || ')' into top_src from jsonb_each_text(coalesce(s->'src', '{}')) order by value::numeric desc limit 1;
    select key || ' (' || value || ')' into top_reg from jsonb_each_text(coalesce(s->'reg', '{}')) order by value::numeric desc limit 1;
    select key into top_h from jsonb_each_text(coalesce(s->'h', '{}')) order by value::numeric desc limit 1;
    f := coalesce(s->'fun', '{}');
    return E'\n👀 Truy cập: <b>' || coalesce(s->>'uv', '0') || ' khách</b> · ' || coalesce(s->>'pv', '0') || ' lượt xem'
      || coalesce(E'\nNguồn nhiều nhất: ' || public.tg_esc(top_src), '') || coalesce(' · Nơi nhiều nhất: ' || public.tg_esc(top_reg), '')
      || coalesce(E'\nĐông khách nhất lúc ' || top_h || 'h', '')
      || E'\nXem SP ' || coalesce(f->>'view', '0') || ' → Thêm giỏ ' || coalesce(f->>'cart', '0') || ' → Thanh toán ' || coalesce(f->>'checkout', '0') || ' → Đặt ' || coalesce(f->>'order', '0');
  end $f$;
  revoke all on function public.stats_tg_text(date) from public, anon, authenticated;
  create or replace function public.tg_daily() returns void language plpgsql security definer set search_path = public as $f$
  declare d date := public.tg_today();
  begin
    if coalesce((public.tg_cfg()->>'daily')::boolean, true) then perform public.tg_send(public.tg_report_text(d) || coalesce(public.stats_tg_text(d), '')); end if;
  end $f$;
  revoke all on function public.tg_daily() from public, anon, authenticated;
end $do$;
