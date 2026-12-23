-- 014: MÃ KHUYẾN MÃI
-- Chạy trong Supabase: SQL Editor -> New query -> dán toàn bộ file -> Run. Chạy lại nhiều lần vẫn an toàn. Yêu cầu: đã chạy 008, 010, 012.
--
-- Bộ sưu tập "promos" (Admin → Bán hàng → Khuyến mãi): { code, name, desc, kind: 'percent'|'amount'|'ship', value, maxOff, minOrder,
--   start, end (YYYY-MM-DD), limit (tổng lượt, 0 = không giới hạn), perUser (lượt mỗi SĐT, 0 = không giới hạn), cats, prods (phạm vi),
--   public (hiện trên web), ticker (hiện trên dòng chữ chạy), auto (tự áp dụng không cần nhập mã), active }.
-- Khách KHÔNG đọc được bộ sưu tập này (mã bí mật không lộ); web lấy mã công khai qua promo_list() và xem trước qua promo_check().
-- Khi đặt đơn, trigger orders_0promo (chạy TRƯỚC trigger tiền cọc) tự tính lại tiền giảm từ mã khách nhập + mã tự áp dụng:
--   tối đa 1 mã giảm tiền + 1 mã miễn phí ship, ghi vào discount / discountNote / promos và tính lại total. Không tin số giảm từ trình duyệt.
--   Lượt dùng = số đơn chưa hủy có mã đó (đơn hủy tự trả lượt).

-- Thành viên khu Bán hàng được sửa khuyến mãi (giống 008 + promos; giữ giống src/lib/perms.js COL_AREAS)
create or replace function public.rec_areas(col text, op text) returns text[] language sql immutable as $$
  select case col
    when 'orders' then array['sales','workshop']
    when 'requests' then array['sales']
    when 'customers' then array['sales']
    when 'promos' then array['sales']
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

create or replace function public.promo_phone(p text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '^84', '0') $$;

-- Tính khuyến mãi cho 1 giỏ hàng. items = [{ id, price, qty }], codes = mã khách nhập.
-- Trả về { disc: {code,name,kind,off} | null, ship: {...} | null, errors: { MÃ: lý do } }. strict = báo lỗi luôn nếu mã khách nhập không dùng được.
create or replace function public.promo_eval(items jsonb, ship numeric, phone text, codes text[], strict boolean default false)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare pr record; d jsonb; code text; given boolean; reason text; today text := ((now() at time zone 'Asia/Ho_Chi_Minh')::date)::text;
        ph text := public.promo_phone(phone); used int; elig numeric; mn numeric; v numeric; off numeric; slot text;
        best jsonb := '{}'::jsonb; errs jsonb := '{}'::jsonb; c text; cs text[];
begin
  cs := array(select distinct upper(trim(x)) from unnest(coalesce(codes, array[]::text[])) x where trim(coalesce(x, '')) <> '' limit 2);
  for pr in select id, data from public.records where collection = 'promos'
              and (upper(trim(data->>'code')) = any(cs) or data->>'auto' = 'true') loop
    d := pr.data; code := upper(trim(d->>'code')); given := code = any(cs); reason := null;
    if coalesce(d->>'active', 'true') = 'false' then reason := 'Mã không còn hiệu lực';
    elsif coalesce(d->>'start', '') <> '' and d->>'start' > today then reason := 'Chương trình chưa bắt đầu';
    elsif coalesce(d->>'end', '') <> '' and d->>'end' < today then reason := 'Mã đã hết hạn';
    end if;
    if reason is null and public.tg_num(d->>'limit') > 0 then
      select count(*) into used from public.records where collection = 'orders' and coalesce(data->>'status', '') <> 'cancelled'
        and data->'promos' @> jsonb_build_array(jsonb_build_object('code', code));
      if used >= public.tg_num(d->>'limit') then reason := 'Mã đã hết lượt dùng'; end if;
    end if;
    if reason is null and ph <> '' and public.tg_num(coalesce(d->>'perUser', '1')) > 0 then
      select count(*) into used from public.records where collection = 'orders' and coalesce(data->>'status', '') <> 'cancelled'
        and data->'promos' @> jsonb_build_array(jsonb_build_object('code', code)) and public.promo_phone(data->'customer'->>'phone') = ph;
      if used >= public.tg_num(coalesce(d->>'perUser', '1')) then reason := 'Bạn đã dùng hết lượt của mã này'; end if;
    end if;
    if reason is null then
      -- Tiền hàng thuộc phạm vi áp dụng (để trống danh mục + sản phẩm = mọi sản phẩm)
      select coalesce(sum(public.tg_num(i->>'price') * greatest(0, public.tg_num(i->>'qty'))), 0) into elig
        from jsonb_array_elements(coalesce(items, '[]'::jsonb)) i
        left join public.records p on p.collection = 'products' and p.id = i->>'id'
       where (coalesce(jsonb_array_length(case when jsonb_typeof(d->'cats') = 'array' then d->'cats' end), 0) = 0
              and coalesce(jsonb_array_length(case when jsonb_typeof(d->'prods') = 'array' then d->'prods' end), 0) = 0)
          or (jsonb_typeof(d->'prods') = 'array' and d->'prods' ? (i->>'id'))
          or (jsonb_typeof(d->'cats') = 'array' and d->'cats' ? coalesce(p.data->>'category', ''));
      mn := public.tg_num(d->>'minOrder'); v := public.tg_num(d->>'value');
      if elig <= 0 then reason := 'Mã không áp dụng cho sản phẩm trong giỏ';
      elsif elig < mn then reason := 'Đơn cần từ ' || public.tg_money(mn) || ', còn thiếu ' || public.tg_money(mn - elig);
      end if;
    end if;
    if reason is null then
      if d->>'kind' = 'ship' then
        slot := 'ship';
        if coalesce(ship, 0) <= 0 then reason := 'Đơn đã được miễn phí ship'; else off := case when v > 0 then least(v, ship) else ship end; end if;
      elsif d->>'kind' = 'percent' then
        slot := 'disc'; off := floor(elig * least(100, greatest(0, v)) / 100);
        if public.tg_num(d->>'maxOff') > 0 then off := least(off, public.tg_num(d->>'maxOff')); end if;
      else slot := 'disc'; off := least(greatest(0, v), elig);
      end if;
    end if;
    if reason is not null then
      if given then errs := errs || jsonb_build_object(code, reason); end if;
      continue;
    end if;
    off := round(off);
    if off > 0 and (best->slot is null or (best->slot->>'off')::numeric < off) then
      best := best || jsonb_build_object(slot, jsonb_build_object('code', code, 'name', coalesce(d->>'name', code), 'kind', coalesce(d->>'kind', 'amount'), 'off', off, 'auto', given is false));
    end if;
  end loop;
  foreach c in array cs loop
    if not exists(select 1 from public.records where collection = 'promos' and upper(trim(data->>'code')) = c) then errs := errs || jsonb_build_object(c, 'Mã không tồn tại'); end if;
  end loop;
  if strict and errs <> '{}'::jsonb then
    select key || ': ' || (value #>> '{}') into reason from jsonb_each(errs) limit 1;
    raise exception 'Mã khuyến mãi %', reason;
  end if;
  return jsonb_build_object('disc', best->'disc', 'ship', best->'ship', 'errors', errs);
end $$;
revoke all on function public.promo_eval(jsonb, numeric, text, text[], boolean) from public, anon, authenticated;

-- Xem trước khuyến mãi ở trang thanh toán (giá chỉ để xem trước; khi đặt đơn máy chủ tính lại theo giá thật)
create or replace function public.promo_check(p_codes text[], p_items jsonb, p_ship numeric, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select public.promo_eval(case when jsonb_typeof(p_items) = 'array' and jsonb_array_length(p_items) <= 30 then p_items else '[]'::jsonb end,
                           greatest(0, coalesce(p_ship, 0)), p_phone, p_codes[1:2], false) $$;
revoke all on function public.promo_check(text[], jsonb, numeric, text) from public;
grant execute on function public.promo_check(text[], jsonb, numeric, text) to anon, authenticated;

-- Các chương trình công khai / tự áp dụng đang chạy (cho dòng chữ chạy, khung Ưu đãi, ví mã)
create or replace function public.promo_list() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', id, 'code', data->'code', 'name', data->'name', 'desc', data->'desc', 'kind', data->'kind',
           'value', data->'value', 'maxOff', data->'maxOff', 'minOrder', data->'minOrder', 'start', data->'start', 'end', data->'end',
           'cats', data->'cats', 'prods', data->'prods', 'auto', data->'auto', 'public', data->'public', 'ticker', data->'ticker')) order by data->>'end' nulls last), '[]'::jsonb)
    from public.records
   where collection = 'promos' and coalesce(data->>'active', 'true') <> 'false' and (data->>'public' = 'true' or data->>'auto' = 'true')
     and (coalesce(data->>'start', '') = '' or data->>'start' <= ((now() at time zone 'Asia/Ho_Chi_Minh')::date)::text)
     and (coalesce(data->>'end', '') = '' or data->>'end' >= ((now() at time zone 'Asia/Ho_Chi_Minh')::date)::text) $$;
revoke all on function public.promo_list() from public;
grant execute on function public.promo_list() to anon, authenticated;

-- Đơn khách đặt: tính lại khuyến mãi (chạy trước trigger tiền cọc vì tên "0promo" đứng trước "deposit")
create or replace function public.orders_promo_before() returns trigger language plpgsql security definer set search_path = public as $$
declare staff boolean; codes text[]; res jsonb; disc numeric := 0; list jsonb := '[]'::jsonb; note text := ''; sub numeric; shp numeric;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true' then return new; end if;
  select coalesce(role in ('admin', 'staff'), false) into staff from public.profiles where id = auth.uid();
  if coalesce(staff, false) then return new; end if;
  codes := array(select jsonb_array_elements_text(case when jsonb_typeof(new.data->'promoCodes') = 'array' then new.data->'promoCodes' else '[]'::jsonb end));
  sub := public.tg_num(new.data->>'subtotal'); shp := public.tg_num(new.data->>'ship');
  res := public.promo_eval(new.data->'items', shp, new.data->'customer'->>'phone', codes, true);
  if res->'disc' is not null and jsonb_typeof(res->'disc') = 'object' then
    disc := disc + (res->'disc'->>'off')::numeric; list := list || jsonb_build_array(res->'disc');
    note := 'Mã ' || (res->'disc'->>'code') || ' −' || public.tg_money((res->'disc'->>'off')::numeric);
  end if;
  if res->'ship' is not null and jsonb_typeof(res->'ship') = 'object' then
    disc := disc + (res->'ship'->>'off')::numeric; list := list || jsonb_build_array(res->'ship');
    note := note || case when note <> '' then ' · ' else '' end || 'Mã ' || (res->'ship'->>'code') || ' (miễn phí ship) −' || public.tg_money((res->'ship'->>'off')::numeric);
  end if;
  disc := least(disc, sub + shp);
  new.data := (new.data - 'promoCodes' - 'promos' - 'discountNote') || jsonb_build_object('discount', disc, 'total', sub + shp - disc)
           || case when jsonb_array_length(list) > 0 then jsonb_build_object('promos', list, 'discountNote', note) else '{}'::jsonb end;
  return new;
end $$;
drop trigger if exists orders_0promo on public.records;
create trigger orders_0promo before insert on public.records for each row execute function public.orders_promo_before();

-- KIỂM TRA (chạy riêng): select public.promo_list();
