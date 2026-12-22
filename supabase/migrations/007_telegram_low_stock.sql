-- =====================================================================
-- LayerLab 3D – Migration 007: TELEGRAM BÁO NGAY KHI NHỰA / VẬT TƯ SẮP HẾT
--  Báo ngay lúc kho vừa tụt xuống dưới mức (không chờ báo cáo cuối ngày), dù bị trừ từ web, từ máy in (cầu nối) hay kiểm kho:
--   • Nhựa: tính theo NHÓM loại + màu (gộp mọi cuộn, mọi hãng – vd "PLA Trắng"). Báo khi tổng vừa xuống dưới
--     "mức tối thiểu mỗi loại/màu" (Kho → Tổng quan kho, mặc định 1.000 g), và báo lần nữa khi màu đó hết hẳn.
--   • Vật tư (hộp, túi zip, đầu phun…): báo khi món đó vừa xuống tới "Cảnh báo khi còn ≤" của nó.
--  Mỗi lần tụt qua mức chỉ báo 1 lần (nhập thêm rồi lại tụt xuống thì báo lại).
--  Bật / tắt ở Admin → Cài đặt → Thông báo & mở bán → Telegram (2 ô mới).
-- Yêu cầu: đã chạy 006_telegram.sql. Chạy lại nhiều lần vẫn an toàn. KHÔNG sửa/xóa dữ liệu hiện có.
-- =====================================================================

-- Mức tối thiểu mỗi loại/màu nhựa (g), lấy từ cài đặt cửa hàng (settings.stockMinDefault), mặc định 1000
create or replace function public.tg_fil_min() returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(nullif(public.tg_num((select data->>'stockMinDefault' from public.records where collection = 'settings' and id = 'main' limit 1)), 0), 1000) $$;

-- Số lượng gọn: 49 thay vì 49.0, 2.5 giữ nguyên
create or replace function public.tg_qty(x numeric) returns text language sql immutable as $$
  select case when x = round(x) then round(x)::text else round(x, 1)::text end $$;

-- Tổng gram + số cuộn còn của 1 nhóm loại|màu
create or replace function public.tg_fil_group(p_mat text, p_color text, out total numeric, out spools int) language sql stable security definer set search_path = public as $$
  select coalesce(sum(public.tg_num(data->>'qty')), 0), count(*) filter (where public.tg_num(data->>'qty') > 0)::int from public.records
   where collection = 'ws' and data->>'kind' = 'filament' and coalesce(data->>'material', '') = coalesce(p_mat, '') and coalesce(data->>'color', '') = coalesce(p_color, '') $$;

create or replace function public.tg_on_stock() returns trigger language plpgsql security definer set search_path = public as $$
declare c jsonb; site text; oq numeric; nq numeric; g record; before numeric; thr numeric; label text; mn numeric;
begin
  begin
    c := public.tg_cfg(); site := rtrim(coalesce(c->>'site', ''), '/');
    oq := public.tg_num(old.data->>'qty'); nq := public.tg_num(new.data->>'qty');
    if nq >= oq then return new; end if; -- chỉ quan tâm khi kho giảm

    if new.data->>'kind' = 'filament' and coalesce((c->>'low')::boolean, true) then
      select * into g from public.tg_fil_group(new.data->>'material', new.data->>'color');
      -- cuộn này đổi loại/màu trong cùng lần sửa thì bỏ qua (không tính được tổng trước đó)
      if coalesce(old.data->>'material', '') <> coalesce(new.data->>'material', '') or coalesce(old.data->>'color', '') <> coalesce(new.data->>'color', '') then return new; end if;
      before := g.total + (oq - nq); thr := public.tg_fil_min();
      label := trim(coalesce(nullif(new.data->>'material', ''), 'Nhựa') || ' ' || coalesce(new.data->>'color', ''));
      if before > 0 and g.total <= 0 then
        perform public.tg_send('⛔ <b>Hết nhựa ' || public.tg_esc(label) || '</b>' || E'\nKho không còn cuộn ' || public.tg_esc(label) || ' nào.'
          || case when site <> '' then E'\n👉 Đặt mua: ' || site || '/admin/warehouse' else '' end);
      elsif before > thr and g.total <= thr then
        perform public.tg_send('🧵 <b>Nhựa sắp hết: ' || public.tg_esc(label) || '</b>'
          || E'\nCòn <b>' || round(g.total) || ' g</b> (' || g.spools || ' cuộn) – dưới mức ' || round(thr) || ' g.'
          || E'\nVừa dùng: ' || public.tg_esc(trim(coalesce(new.data->>'brand', '') || ' ' || coalesce(new.data->>'name', ''))) || ' −' || round(oq - nq) || ' g'
          || case when site <> '' then E'\n👉 Xem danh sách cần mua: ' || site || '/admin/warehouse' else '' end);
      end if;

    elsif new.data->>'kind' = 'supply' and coalesce((c->>'lowsup')::boolean, true) then
      mn := public.tg_num(new.data->>'min');
      if mn > 0 and oq > mn and nq <= mn then
        perform public.tg_send(case when nq <= 0 then '⛔ <b>Hết vật tư: ' else '📦 <b>Vật tư sắp hết: ' end || public.tg_esc(new.data->>'name') || '</b>'
          || E'\nCòn <b>' || public.tg_qty(nq) || ' ' || public.tg_esc(coalesce(nullif(new.data->>'unit', ''), 'cái')) || '</b> (cảnh báo khi ≤ ' || public.tg_qty(mn) || ')'
          || coalesce(E'\nVị trí: ' || nullif(public.tg_esc(new.data->>'loc'), ''), '')
          || case when site <> '' then E'\n👉 Kho: ' || site || '/admin/stock' else '' end);
      end if;
    end if;
  exception when others then
    raise warning 'Telegram: %', sqlerrm; -- không bao giờ làm hỏng việc lưu kho
  end;
  return new;
end $$;
drop trigger if exists tg_low_stock on public.records;
create trigger tg_low_stock after update on public.records for each row when (new.collection = 'ws') execute function public.tg_on_stock();

-- Danh sách nhựa đang dưới mức (cho nút "Gửi thử nhựa sắp hết")
create or replace function public.tg_low_text() returns text language plpgsql stable security definer set search_path = public as $$
declare r record; thr numeric := public.tg_fil_min(); body text := ''; n int := 0; site text := rtrim(coalesce(public.tg_cfg()->>'site', ''), '/');
begin
  for r in select coalesce(data->>'material', '') m, coalesce(data->>'color', '') c, sum(public.tg_num(data->>'qty')) t, count(*) filter (where public.tg_num(data->>'qty') > 0) k
             from public.records where collection = 'ws' and data->>'kind' = 'filament' group by 1, 2 having sum(public.tg_num(data->>'qty')) <= thr order by 3 limit 20 loop
    n := n + 1; body := body || E'\n• ' || public.tg_esc(trim(coalesce(nullif(r.m, ''), 'Nhựa') || ' ' || r.c)) || ': ' || round(r.t) || ' g (' || r.k || ' cuộn)';
  end loop;
  for r in select data from public.records where collection = 'ws' and data->>'kind' = 'supply' and public.tg_num(data->>'min') > 0 and public.tg_num(data->>'qty') <= public.tg_num(data->>'min') limit 20 loop
    n := n + 1; body := body || E'\n• ' || public.tg_esc(r.data->>'name') || ': ' || public.tg_qty(public.tg_num(r.data->>'qty')) || ' ' || public.tg_esc(coalesce(nullif(r.data->>'unit', ''), 'cái'));
  end loop;
  return case when n = 0 then '✅ Không có nhựa / vật tư nào dưới mức tối thiểu (nhựa: ' || round(thr) || ' g mỗi loại/màu).'
    else '🧵 <b>Nhựa / vật tư dưới mức (' || n || ')</b>' || body end
    || case when site <> '' then E'\n👉 ' || site || '/admin/warehouse' else '' end;
end $$;

-- Lưu cài đặt: như 006, thêm 2 công tắc 'low' (nhựa) và 'lowsup' (vật tư)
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
  foreach k in array array['orders', 'requests', 'contact', 'daily', 'low', 'lowsup'] loop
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

-- Gửi thử: như 006, thêm kind = 'low' (danh sách nhựa / vật tư đang dưới mức)
create or replace function public.tg_admin_test(kind text default 'msg') returns bigint language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  if coalesce(public.tg_cfg()->>'token', '') = '' then raise exception 'Chưa lưu mã bot'; end if;
  if coalesce(public.tg_cfg()->>'chat', '') = '' then raise exception 'Chưa có mã cuộc trò chuyện (chat ID)'; end if;
  if kind = 'report' then return public.tg_send(public.tg_report_text(public.tg_today())); end if;
  if kind = 'low' then return public.tg_send('(Gửi thử) ' || public.tg_low_text()); end if;
  if kind = 'order' then
    select data into d from public.records where collection = 'orders' order by created_at desc limit 1;
    if d is null then raise exception 'Chưa có đơn nào để gửi thử'; end if;
    return public.tg_send('(Gửi thử) ' || public.tg_order_text(d));
  end if;
  return public.tg_send('✅ <b>LayerLab 3D</b> đã kết nối Telegram thành công. Từ giờ bạn sẽ nhận tin đơn mới và báo cáo cuối ngày ở đây.');
end $$;

revoke all on function public.tg_qty(numeric) from public, anon, authenticated;
revoke all on function public.tg_fil_min() from public, anon, authenticated;
revoke all on function public.tg_fil_group(text, text) from public, anon, authenticated;
revoke all on function public.tg_on_stock() from public, anon, authenticated;
revoke all on function public.tg_low_text() from public, anon, authenticated;
revoke all on function public.tg_admin_save(jsonb) from public, anon;
revoke all on function public.tg_admin_test(text) from public, anon;
grant execute on function public.tg_admin_save(jsonb) to authenticated;
grant execute on function public.tg_admin_test(text) to authenticated;
