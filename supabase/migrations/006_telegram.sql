-- =====================================================================
-- LayerLab 3D – Migration 006: BÁO VỀ TELEGRAM
--  1) Tin báo ngay khi khách đặt đơn trên web (đơn in theo yêu cầu ghi rõ "cần chốt giá").
--     Không báo đơn do admin tự tạo (đơn thủ công / ngoài web).
--  2) Báo cáo cuối ngày (mặc định 21:00 giờ Việt Nam): đơn & doanh thu hôm nay, tiền đã thu, khách còn nợ,
--     đơn mới chưa xác nhận, đơn xưởng trễ hạn, nhựa sắp hết.
--  Mã bot + chat ID cất trong bảng app_secrets: KHÔNG ai đọc được qua web (kể cả admin), chỉ các hàm trên máy chủ dùng.
--  Gửi tin chạy nền: Telegram lỗi thì khách vẫn đặt hàng bình thường.
-- Yêu cầu: đã chạy supabase/schema.sql. Chạy lại nhiều lần vẫn an toàn. KHÔNG sửa/xóa dữ liệu hiện có.
-- Nếu báo lỗi ở 2 dòng "create extension": vào Supabase → Database → Extensions, bật "pg_net" và "pg_cron", rồi chạy lại file này.
-- ⚠ Chưa được kiểm thử trên Postgres thật: gặp lỗi hãy copy nguyên thông báo lỗi gửi lại để sửa.
-- =====================================================================

create extension if not exists pg_net with schema extensions;   -- cho máy chủ gửi tin ra ngoài (gọi Telegram)
create extension if not exists pg_cron with schema pg_catalog;  -- hẹn giờ chạy báo cáo mỗi ngày

-- 1) Ngăn khóa: không có chính sách RLS nào → khách / admin qua web đều không đọc, không ghi được trực tiếp
create table if not exists public.app_secrets (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on table public.app_secrets from anon, authenticated;

-- 2) Hàm phụ (nội bộ)
create or replace function public.tg_cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.app_secrets where key = 'telegram'), '{}'::jsonb) $$;
create or replace function public.tg_esc(t text) returns text language sql immutable as $$
  select replace(replace(replace(coalesce(t, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;') $$;
create or replace function public.tg_num(t text) returns numeric language sql immutable as $$
  select case when t ~ '^-?[0-9]+(\.[0-9]+)?$' then t::numeric else 0 end $$;
create or replace function public.tg_money(x numeric) returns text language sql immutable as $$
  select replace(to_char(round(coalesce(x, 0)), 'FM999,999,999,990'), ',', '.') || '₫' $$;
-- mốc thời gian dạng mili-giây (createdAt, payments[].t) → ngày theo giờ Việt Nam
create or replace function public.tg_day(ms text) returns date language sql immutable as $$
  select case when ms ~ '^[0-9]+(\.[0-9]+)?$' then (to_timestamp(ms::numeric / 1000) at time zone 'Asia/Ho_Chi_Minh')::date end $$;
create or replace function public.tg_today() returns date language sql stable as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

create or replace function public.tg_send(msg text) returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare c jsonb := public.tg_cfg();
begin
  if coalesce(c->>'token', '') = '' or coalesce(c->>'chat', '') = '' then return null; end if;
  return net.http_post(
    url := 'https://api.telegram.org/bot' || (c->>'token') || '/sendMessage',
    body := jsonb_build_object('chat_id', c->>'chat', 'text', left(msg, 4000), 'parse_mode', 'HTML', 'disable_web_page_preview', true),
    headers := '{"Content-Type": "application/json"}'::jsonb);
end $$;

-- 3) Nội dung tin đơn mới
create or replace function public.tg_order_text(d jsonb) returns text language plpgsql stable security definer set search_path = public as $$
declare c jsonb := public.tg_cfg(); it jsonb; lines text := ''; custom boolean := false; site text := rtrim(coalesce(c->>'site', ''), '/');
begin
  for it in select * from jsonb_array_elements(case when jsonb_typeof(d->'items') = 'array' then d->'items' else '[]'::jsonb end) loop
    lines := lines || E'\n• ' || public.tg_esc(it->>'name') || coalesce(' (' || nullif(public.tg_esc(it->>'color'), '') || ')', '') || ' × ' || coalesce(it->>'qty', '1');
    if it->>'id' = 'cfg-print' or (it->'cfg'->>'estimate') = 'true' then custom := true; end if;
  end loop;
  return case when custom then '🧩 <b>Đơn in theo yêu cầu – cần kiểm tra file & chốt giá</b> ' else '🛒 <b>Đơn mới</b> ' end || public.tg_esc(d->>'id')
    || E'\nKhách: ' || public.tg_esc(d->'customer'->>'name') || coalesce(' · ' || nullif(public.tg_esc(d->'customer'->>'phone'), ''), '')
    || lines
    || E'\nTổng: <b>' || public.tg_money(public.tg_num(d->>'total')) || '</b>' || case when custom then ' (ước tính)' else '' end
    || ' · ' || case when d->'customer'->>'payment' = 'bank' then 'Chuyển khoản' else 'COD' end
    || case when site <> '' then E'\n👉 Mở đơn: ' || site || '/admin/orders?open=' || (d->>'id') else '' end;
end $$;

-- 4) Tự gửi khi có bản ghi mới: đơn khách đặt (qua place_order) và yêu cầu báo giá (bộ requests cũ, nếu còn dùng)
create or replace function public.tg_on_record() returns trigger language plpgsql security definer set search_path = public as $$
declare c jsonb;
begin
  begin
    c := public.tg_cfg();
    if new.collection = 'orders' and coalesce((c->>'orders')::boolean, true)
       and coalesce(new.data->>'manual', '') <> 'true' and coalesce(new.data->>'external', '') <> 'true' then
      perform public.tg_send(public.tg_order_text(new.data));
    elsif new.collection = 'requests' and coalesce((c->>'requests')::boolean, true) then
      perform public.tg_send('📎 <b>Yêu cầu báo giá mới</b>' || E'\nKhách: ' || public.tg_esc(new.data->>'name')
        || coalesce(' · ' || nullif(public.tg_esc(new.data->>'phone'), ''), '') || coalesce(E'\nFile: ' || nullif(public.tg_esc(new.data->>'fileName'), ''), ''));
    end if;
  exception when others then
    raise warning 'Telegram: %', sqlerrm; -- không bao giờ làm hỏng việc đặt hàng
  end;
  return new;
end $$;
drop trigger if exists tg_notify on public.records;
create trigger tg_notify after insert on public.records for each row execute function public.tg_on_record();

-- Tin nhắn trang Liên hệ (chỉ khi đã có bảng contact_messages – migration 005)
create or replace function public.tg_on_contact() returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    if coalesce((public.tg_cfg()->>'contact')::boolean, true) then
      perform public.tg_send('✉️ <b>Tin nhắn liên hệ mới</b>' || E'\nTừ: ' || public.tg_esc(new.name)
        || coalesce(' · ' || nullif(public.tg_esc(new.phone), ''), '') || coalesce(' · ' || nullif(public.tg_esc(new.email), ''), '')
        || E'\n' || public.tg_esc(left(new.message, 500)));
    end if;
  exception when others then raise warning 'Telegram: %', sqlerrm;
  end;
  return new;
end $$;
do $$ begin
  if to_regclass('public.contact_messages') is not null then
    drop trigger if exists tg_notify_contact on public.contact_messages;
    create trigger tg_notify_contact after insert on public.contact_messages for each row execute function public.tg_on_contact();
  end if;
end $$;

-- 5) Báo cáo cuối ngày
create or replace function public.tg_report_text(p_day date) returns text language plpgsql stable security definer set search_path = public as $$
declare n_ord int; rev numeric; n_shop int; rev_shop numeric; got numeric; got_wc numeric; debt numeric; n_debt int; n_new int; late text; n_late int; low text; n_low int; site text := rtrim(coalesce(public.tg_cfg()->>'site', ''), '/');
begin
  -- Đơn bán hàng tạo trong ngày (mọi nguồn, không tính đơn hủy) – doanh thu ghi nhận theo ngày tạo đơn
  select count(*), coalesce(sum(public.tg_num(data->>'total')), 0) into n_ord, rev from public.records
   where collection = 'orders' and coalesce(data->>'status', '') <> 'cancelled' and public.tg_day(data->>'createdAt') = p_day
     and not (coalesce(data->>'wo', '') = 'true' and coalesce(data->>'woId', '') = '');
  -- Đơn xưởng tạo trong ngày KHÔNG nối với đơn bán hàng (đơn nối đã tính ở trên)
  select count(*), coalesce(sum(public.tg_num(data->>'price')), 0) into n_shop, rev_shop from public.records
   where collection = 'wo' and coalesce(data->>'status', '') <> 'Huỷ' and coalesce(data->>'webId', '') = '' and data->>'date' = p_day::text;
  -- Tiền thu trong ngày: các khoản thu ghi trong đơn bán hàng + dòng "Thu đơn hàng" ở sổ Thu chi (đơn xưởng riêng)
  select coalesce(sum(public.tg_num(p->>'amount')), 0) into got
    from public.records r, jsonb_array_elements(case when jsonb_typeof(r.data->'payments') = 'array' then r.data->'payments' else '[]'::jsonb end) p
   where r.collection = 'orders' and not (coalesce(r.data->>'wo', '') = 'true' and coalesce(r.data->>'woId', '') = '') and public.tg_day(p->>'t') = p_day;
  select coalesce(sum(public.tg_num(data->>'amount')), 0) into got_wc from public.records
   where collection = 'wc' and data->>'type' = 'in' and data->>'cat' = 'Thu đơn hàng' and data->>'date' = p_day::text;
  -- Khách còn nợ (mọi đơn bán hàng chưa thu đủ)
  select coalesce(sum(due), 0), count(*) filter (where due > 0) into debt, n_debt from (
    select greatest(0, public.tg_num(data->>'total') - case
             when data->>'paidAmount' is not null then public.tg_num(data->>'paidAmount')
             when coalesce(data->>'payStatus', case when data->>'paid' = 'true' then 'paid' else 'unpaid' end) = 'paid' then public.tg_num(data->>'total')
             else 0 end) as due
      from public.records where collection = 'orders' and coalesce(data->>'status', '') <> 'cancelled' and coalesce(data->>'payStatus', '') <> 'refunded') x;
  select count(*) into n_new from public.records where collection = 'orders' and data->>'status' = 'new';
  -- Đơn xưởng quá hạn giao mà chưa xong
  select count(*), string_agg('• ' || public.tg_esc(data->>'name') || ' – ' || public.tg_esc(data->>'cust') || ' (hạn ' || to_char((data->>'due')::date, 'DD/MM') || ')', E'\n' order by data->>'due')
    into n_late, late from (select data from public.records
     where collection = 'wo' and coalesce(data->>'status', '') not in ('Hoàn thành', 'Đã giao', 'Huỷ') and data->>'due' ~ '^\d{4}-\d{2}-\d{2}$' and data->>'due' < p_day::text
     order by data->>'due' limit 10) w;
  -- Nhựa còn dưới mức tối thiểu
  select count(*), string_agg('• ' || public.tg_esc(trim(coalesce(data->>'brand', '') || ' ' || coalesce(data->>'name', ''))) || coalesce(' ' || nullif(public.tg_esc(data->>'color'), ''), '')
           || ' (còn ' || round(public.tg_num(data->>'qty')) || 'g)', E'\n')
    into n_low, low from (select data from public.records
     where collection = 'ws' and data->>'kind' = 'filament' and public.tg_num(data->>'min') > 0 and public.tg_num(data->>'qty') <= public.tg_num(data->>'min') limit 10) s;
  return '📊 <b>Báo cáo ngày ' || to_char(p_day, 'DD/MM/YYYY') || '</b>'
    || E'\nĐơn mới: <b>' || (n_ord + n_shop) || ' đơn</b> · Doanh thu: <b>' || public.tg_money(rev + rev_shop) || '</b>'
    || E'\nĐã thu hôm nay: <b>' || public.tg_money(got + got_wc) || '</b>'
    || E'\nKhách còn nợ: <b>' || public.tg_money(debt) || '</b>' || case when n_debt > 0 then ' (' || n_debt || ' đơn)' else '' end
    || case when n_new > 0 then E'\n🔔 Đơn chưa xác nhận: ' || n_new else '' end
    || case when n_late > 0 then E'\n⚠️ Đơn xưởng trễ hạn (' || n_late || E'):\n' || late else E'\n✅ Không có đơn xưởng trễ hạn' end
    || case when n_low > 0 then E'\n🧵 Nhựa sắp hết (' || n_low || E'):\n' || low else '' end
    || case when site <> '' then E'\n👉 Xem nhanh: ' || site || '/admin/nhanh' else '' end;
end $$;

create or replace function public.tg_daily() returns void language plpgsql security definer set search_path = public as $$
begin
  if coalesce((public.tg_cfg()->>'daily')::boolean, true) then perform public.tg_send(public.tg_report_text(public.tg_today())); end if;
end $$;

-- Hẹn giờ: 21:00 giờ Việt Nam = 14:00 giờ quốc tế (UTC). Đổi giờ trong Admin → Cài đặt → Thông báo & mở bán.
select cron.schedule('ll3d-telegram-daily', '0 14 * * *', 'select public.tg_daily()');

-- 6) Hàm cho Admin (kiểm tra quyền admin bên trong). Không bao giờ trả mã bot về trình duyệt.
create or replace function public.tg_admin_get() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c jsonb := public.tg_cfg();
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  return (c - 'token') || jsonb_build_object('hasToken', coalesce(c->>'token', '') <> '', 'tokenTail', right(coalesce(c->>'token', ''), 4));
end $$;

create or replace function public.tg_admin_save(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.tg_cfg(); k text; h int;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  if coalesce(trim(p->>'token'), '') <> '' then
    if trim(p->>'token') !~ '^[0-9]{5,}:[A-Za-z0-9_-]{20,}$' then raise exception 'Mã bot không đúng dạng (ví dụ 123456789:AAE…). Hãy copy lại nguyên dòng BotFather gửi.'; end if;
    c := c || jsonb_build_object('token', trim(p->>'token'));
  end if;
  if p ? 'chat' then
    if coalesce(trim(p->>'chat'), '') !~ '^(-?[0-9]{3,20}|@[A-Za-z0-9_]{4,40})?$' then raise exception 'Mã cuộc trò chuyện (chat ID) không đúng dạng – là một dãy số, nhóm thì có dấu trừ phía trước.'; end if;
    c := c || jsonb_build_object('chat', trim(p->>'chat'));
  end if;
  foreach k in array array['orders', 'requests', 'contact', 'daily'] loop
    if p ? k then c := c || jsonb_build_object(k, coalesce((p->>k)::boolean, true)); end if;
  end loop;
  if p ? 'site' and coalesce(p->>'site', '') ~ '^https?://[^\s<>"]{3,200}$' then c := c || jsonb_build_object('site', p->>'site'); end if;
  if p ? 'hour' then
    h := greatest(0, least(23, coalesce((p->>'hour')::int, 21)));
    c := c || jsonb_build_object('hour', h);
    perform cron.schedule('ll3d-telegram-daily', format('0 %s * * *', (h + 17) % 24), 'select public.tg_daily()'); -- giờ VN − 7 = giờ UTC
  end if;
  insert into public.app_secrets(key, value, updated_at) values ('telegram', c, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return public.tg_admin_get();
end $$;

-- Gửi thử: kind = 'msg' (tin thử) | 'report' (báo cáo hôm nay) | 'order' (đơn mới nhất). Trả về mã yêu cầu để xem kết quả.
create or replace function public.tg_admin_test(kind text default 'msg') returns bigint language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  if coalesce(public.tg_cfg()->>'token', '') = '' then raise exception 'Chưa lưu mã bot'; end if;
  if coalesce(public.tg_cfg()->>'chat', '') = '' then raise exception 'Chưa có mã cuộc trò chuyện (chat ID)'; end if;
  if kind = 'report' then return public.tg_send(public.tg_report_text(public.tg_today())); end if;
  if kind = 'order' then
    select data into d from public.records where collection = 'orders' order by created_at desc limit 1;
    if d is null then raise exception 'Chưa có đơn nào để gửi thử'; end if;
    return public.tg_send('(Gửi thử) ' || public.tg_order_text(d));
  end if;
  return public.tg_send('✅ <b>LayerLab 3D</b> đã kết nối Telegram thành công. Từ giờ bạn sẽ nhận tin đơn mới và báo cáo cuối ngày ở đây.');
end $$;

-- Hỏi Telegram những ai vừa nhắn cho bot (để tìm chat ID). Trả về mã yêu cầu.
create or replace function public.tg_admin_updates() returns bigint language plpgsql security definer set search_path = public, extensions as $$
declare c jsonb := public.tg_cfg();
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  if coalesce(c->>'token', '') = '' then raise exception 'Chưa lưu mã bot'; end if;
  return net.http_get(url := 'https://api.telegram.org/bot' || (c->>'token') || '/getUpdates');
end $$;

-- Kết quả một lần gửi (null = Telegram chưa trả lời, thử lại sau 1–2 giây)
create or replace function public.tg_admin_result(req bigint) returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare r record;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  select status_code, content, error_msg into r from net._http_response where id = req;
  if not found then return null; end if;
  return jsonb_build_object('status', r.status_code, 'body', left(r.content, 20000), 'error', r.error_msg);
end $$;

-- Quyền: hàm nội bộ không ai gọi được từ web; hàm admin chỉ cho người đã đăng nhập (bên trong kiểm tra admin)
revoke all on function public.tg_cfg() from public, anon, authenticated;
revoke all on function public.tg_send(text) from public, anon, authenticated;
revoke all on function public.tg_order_text(jsonb) from public, anon, authenticated;
revoke all on function public.tg_report_text(date) from public, anon, authenticated;
revoke all on function public.tg_daily() from public, anon, authenticated;
revoke all on function public.tg_on_record() from public, anon, authenticated;
revoke all on function public.tg_on_contact() from public, anon, authenticated;
revoke all on function public.tg_admin_get() from public, anon;
revoke all on function public.tg_admin_save(jsonb) from public, anon;
revoke all on function public.tg_admin_test(text) from public, anon;
revoke all on function public.tg_admin_updates() from public, anon;
revoke all on function public.tg_admin_result(bigint) from public, anon;
grant execute on function public.tg_admin_get() to authenticated;
grant execute on function public.tg_admin_save(jsonb) to authenticated;
grant execute on function public.tg_admin_test(text) to authenticated;
grant execute on function public.tg_admin_updates() to authenticated;
grant execute on function public.tg_admin_result(bigint) to authenticated;
