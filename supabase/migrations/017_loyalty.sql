-- 017: Giảm giá khi mua nhiều · Báo khi có hàng lại · Tích điểm khách thân thiết · Mã giới thiệu bạn bè
-- Máy chủ tự tính lại hết, không tin số gửi từ trình duyệt. Thứ tự các trigger trước khi lưu đơn (chạy theo tên):
--   orders_00tier (giảm giá mua nhiều) → orders_0promo (mã khuyến mãi, 014) → orders_1loyal (mã giới thiệu + dùng điểm) → orders_deposit (tiền cọc, 012)
-- Cài đặt (Admin → Cài đặt → Thanh toán & giao hàng → Khách thân thiết), để trống = mặc định:
--   ptOn (bật tích điểm), ptPer 10000 (bao nhiêu ₫ được 1 điểm), ptVal 200 (1 điểm = bao nhiêu ₫), ptMax 50 (% tối đa của đơn được trả bằng điểm),
--   refOn (bật mã giới thiệu), refOff 20000 (bạn mới được giảm), refPts 50 (điểm thưởng người giới thiệu khi đơn của bạn giao xong).
-- Điểm: cộng khi đơn "Hoàn thành" (ptEarn ghi lúc đặt), trừ khi dùng (pointsUsed); đơn hủy thì điểm đã dùng tự trả lại. Không cần bảng mới.
-- Chạy lại nhiều lần được.

-- 0) Hàm phụ
create or replace function public.ll_num(t text) returns numeric language sql immutable as $$
  select case when trim(coalesce(t, '')) ~ '^-?\d+(\.\d+)?$' then trim(t)::numeric else 0 end $$;
create or replace function public.ll_money(x numeric) returns text language sql immutable as $$
  select replace(to_char(round(coalesce(x, 0)), 'FM999,999,999,999'), ',', '.') || '₫' $$;
create or replace function public.ll_phone(t text) returns text language sql immutable as $$
  select regexp_replace(regexp_replace(coalesce(t, ''), '\D', '', 'g'), '^84', '0') $$;
create or replace function public.ll_ref_code(u uuid) returns text language sql immutable as $$ select 'LL' || upper(left(md5(u::text), 6)) $$;

create or replace function public.loyal_cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'ptOn', coalesce(s->>'ptOn', 'true') <> 'false',
    'ptPer', greatest(1000, case when coalesce(s->>'ptPer', '') = '' then 10000 else public.ll_num(s->>'ptPer') end),
    'ptVal', greatest(0, case when coalesce(s->>'ptVal', '') = '' then 200 else public.ll_num(s->>'ptVal') end),
    'ptMax', least(100, greatest(0, case when coalesce(s->>'ptMax', '') = '' then 50 else public.ll_num(s->>'ptMax') end)),
    'refOn', coalesce(s->>'refOn', 'true') <> 'false',
    'refOff', greatest(0, case when coalesce(s->>'refOff', '') = '' then 20000 else public.ll_num(s->>'refOff') end),
    'refPts', greatest(0, floor(case when coalesce(s->>'refPts', '') = '' then 50 else public.ll_num(s->>'refPts') end)))
  from (select coalesce((select data from public.records where collection = 'settings' and id = 'main'), '{}'::jsonb) as s) x $$;

-- Điểm hiện có của 1 tài khoản
create or replace function public.points_of(u uuid) returns int language sql stable security definer set search_path = public as $$
  select (coalesce((select sum(case when data->>'status' = 'done' then public.ll_num(data->>'ptEarn') else 0 end)
                         - sum(case when coalesce(data->>'status', '') <> 'cancelled' then public.ll_num(data->>'pointsUsed') else 0 end)
                      from public.records where collection = 'orders' and data->>'userId' = u::text), 0)
        + coalesce((select sum(public.ll_num(data->>'refPts')) from public.records
                     where collection = 'orders' and data->>'ref' = u::text and data->>'status' = 'done'), 0))::int $$;

-- Mã giới thiệu dùng được cho SĐT này không (đơn đầu tiên, không phải mã của chính mình). Trả về id người giới thiệu hoặc lỗi.
create or replace function public.ref_check_core(p_code text, p_phone text, p_uid uuid, p_skip text default '') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare code text := upper(regexp_replace(coalesce(p_code, ''), '\s', '', 'g')); ph text := public.ll_phone(p_phone); rid uuid; rph text;
begin
  if code = '' then return jsonb_build_object('ok', false); end if;
  select id, phone into rid, rph from public.profiles where public.ll_ref_code(id) = code and not coalesce(banned, false) limit 1;
  if rid is null then return jsonb_build_object('ok', false, 'msg', 'Mã giới thiệu không đúng'); end if;
  if rid = p_uid or (ph <> '' and ph = public.ll_phone(rph)) then return jsonb_build_object('ok', false, 'msg', 'Không dùng được mã giới thiệu của chính bạn'); end if;
  if exists(select 1 from public.records where collection = 'orders' and id <> coalesce(p_skip, '') and coalesce(data->>'status', '') <> 'cancelled'
             and ((ph <> '' and public.ll_phone(data->'customer'->>'phone') = ph) or (p_uid is not null and data->>'userId' = p_uid::text))) then
    return jsonb_build_object('ok', false, 'msg', 'Mã giới thiệu chỉ dùng cho đơn đầu tiên');
  end if;
  return jsonb_build_object('ok', true, 'rid', rid);
end $$;

-- 1) Giảm giá khi mua nhiều: p.tiers = [{ min, pct }] (tối đa 3 mức). Số lượng gộp mọi màu / phân loại của cùng sản phẩm.
create or replace function public.orders_tier_before() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb; items jsonb := '[]'::jsonb; tiers jsonb; tot int; pct numeric; base numeric; pr numeric; q int; sub numeric := 0; saved numeric := 0;
        st jsonb; zfee numeric; ship numeric;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true'
     or jsonb_typeof(new.data->'items') <> 'array'
     or exists(select 1 from public.profiles where id = auth.uid() and role in ('admin', 'staff')) then return new; end if; -- admin tự nhập đơn: giữ nguyên giá
  for it in select * from jsonb_array_elements(new.data->'items') loop
    q := greatest(1, public.ll_num(it->>'qty')::int); base := public.ll_num(it->>'price'); -- giá do place_order đặt (giá gốc của sản phẩm / phân loại)
    select data->'tiers' into tiers from public.records where collection = 'products' and id = it->>'id';
    select coalesce(sum(public.ll_num(x->>'qty')), 0)::int into tot from jsonb_array_elements(new.data->'items') x where x->>'id' = it->>'id';
    select coalesce(max(least(90, public.ll_num(t->>'pct'))), 0) into pct
      from (select t from jsonb_array_elements(case when jsonb_typeof(tiers) = 'array' then tiers else '[]'::jsonb end) t limit 3) z
     where public.ll_num(t->>'min') >= 2 and public.ll_num(t->>'min') <= tot and public.ll_num(t->>'pct') > 0;
    pr := case when pct > 0 then round(base * (100 - pct) / 100) else base end;
    items := items || jsonb_build_array((it - 'base' - 'tierPct') || case when pct > 0 then jsonb_build_object('price', pr, 'base', base, 'tierPct', pct) else '{}'::jsonb end);
    sub := sub + pr * q; saved := saved + (base - pr) * q;
  end loop;
  if saved <= 0 then new.data := new.data || jsonb_build_object('items', items); return new; end if;
  -- tính lại phí ship theo tạm tính mới (giống place_order)
  select coalesce(data, '{}'::jsonb) into st from public.records where collection = 'settings' and id = 'main';
  select (z->>'fee')::numeric into zfee from jsonb_array_elements(coalesce(st->'shipZones', '[]'::jsonb)) z where z->>'id' = new.data->'customer'->>'zone' limit 1;
  ship := case when sub >= coalesce((st->>'freeShipOver')::numeric, 300000) then 0 else coalesce(zfee, (st->>'shipFee')::numeric, 25000) end;
  new.data := new.data || jsonb_build_object('items', items, 'subtotal', sub, 'ship', ship, 'total', sub + ship, 'tierOff', saved);
  return new;
end $$;
drop trigger if exists orders_00tier on public.records;
create trigger orders_00tier before insert on public.records for each row execute function public.orders_tier_before();

-- 2) Mã giới thiệu + dùng điểm + ghi số điểm sẽ nhận
create or replace function public.orders_loyal_before() returns trigger language plpgsql security definer set search_path = public as $$
declare c jsonb := public.loyal_cfg(); uid uuid := auth.uid(); d jsonb := new.data; staff boolean; code text; want int; total numeric;
        chk jsonb; refoff numeric := 0; bal int; use int := 0; off numeric := 0; note text := ''; earn int;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true' then return new; end if;
  code := upper(regexp_replace(coalesce(d->>'refCode', ''), '\s', '', 'g'));
  want := greatest(0, floor(public.ll_num(d->>'pointsUse')))::int;
  d := d - 'refCode' - 'pointsUse' - 'pointsUsed' - 'pointsOff' - 'ref' - 'refOff' - 'refPts' - 'ptEarn'; -- bỏ mọi số tự gửi lên
  select coalesce(role in ('admin', 'staff'), false) into staff from public.profiles where id = uid;
  if coalesce(staff, false) then new.data := d; return new; end if;
  total := public.ll_num(d->>'total');
  if (c->>'refOn')::boolean and code <> '' then
    chk := public.ref_check_core(code, d->'customer'->>'phone', uid, new.id);
    if (chk->>'ok')::boolean then
      refoff := least((c->>'refOff')::numeric, total);
      if refoff > 0 then
        total := total - refoff; note := 'Mã giới thiệu ' || code || ' −' || public.ll_money(refoff);
        d := d || jsonb_build_object('ref', chk->>'rid', 'refOff', refoff, 'refPts', (c->>'refPts')::int);
      end if;
    end if;
  end if;
  if uid is not null and (c->>'ptOn')::boolean and want > 0 and (c->>'ptVal')::numeric > 0 then
    perform pg_advisory_xact_lock(hashtext('pts:' || uid::text)); -- 2 đơn cùng lúc không tiêu trùng điểm
    bal := public.points_of(uid);
    use := greatest(0, least(want, bal, floor(total * (c->>'ptMax')::numeric / 100 / (c->>'ptVal')::numeric)::int));
    if use > 0 then
      off := use * (c->>'ptVal')::numeric; total := total - off;
      note := concat_ws(' · ', nullif(note, ''), 'Dùng ' || use || ' điểm −' || public.ll_money(off));
      d := d || jsonb_build_object('pointsUsed', use, 'pointsOff', off);
    end if;
  end if;
  if uid is not null and (c->>'ptOn')::boolean then
    earn := floor(greatest(0, total - public.ll_num(d->>'ship')) / (c->>'ptPer')::numeric)::int;
    if earn > 0 then d := d || jsonb_build_object('ptEarn', earn); end if;
  end if;
  if refoff + off > 0 then
    d := d || jsonb_build_object('discount', public.ll_num(d->>'discount') + refoff + off, 'total', total, 'discountNote', concat_ws(' · ', nullif(d->>'discountNote', ''), note));
  end if;
  new.data := d;
  return new;
end $$;
drop trigger if exists orders_1loyal on public.records;
create trigger orders_1loyal before insert on public.records for each row execute function public.orders_loyal_before();

-- 3) Cho trang thanh toán / tài khoản: cài đặt, điểm của tôi, mã của tôi, kiểm tra mã giới thiệu
create or replace function public.loyal_info(p_code text default '', p_phone text default '') returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c jsonb := public.loyal_cfg(); uid uuid := auth.uid(); r jsonb; chk jsonb;
begin
  r := c;
  if uid is not null then
    r := r || jsonb_build_object('points', public.points_of(uid), 'code', public.ll_ref_code(uid),
      'refDone', (select count(*) from public.records where collection = 'orders' and data->>'ref' = uid::text and data->>'status' = 'done'),
      'refWait', (select count(*) from public.records where collection = 'orders' and data->>'ref' = uid::text and coalesce(data->>'status', '') not in ('done', 'cancelled')));
  end if;
  if coalesce(p_code, '') <> '' and (c->>'refOn')::boolean then
    chk := public.ref_check_core(p_code, p_phone, uid);
    r := r || jsonb_build_object('ref', jsonb_build_object('ok', coalesce((chk->>'ok')::boolean, false), 'msg', chk->>'msg', 'off', case when (chk->>'ok')::boolean then c->'refOff' else to_jsonb(0) end));
  end if;
  return r;
end $$;
grant execute on function public.loyal_info(text, text) to anon, authenticated;

-- 4) Báo khi có hàng lại: khách để lại tên + SĐT (collection 'restock', chỉ admin xem)
create or replace function public.restock_request(p_pid text, p_name text, p_phone text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare ph text := public.ll_phone(p_phone); p jsonb; k text; n int;
begin
  if ph !~ '^0\d{9}$' then return jsonb_build_object('ok', false, 'error', 'Số điện thoại chưa đúng (10 số, bắt đầu bằng 0)'); end if;
  select data into p from public.records where collection = 'products' and id = p_pid and coalesce(data->>'active', 'true') <> 'false';
  if p is null then return jsonb_build_object('ok', false, 'error', 'Sản phẩm không còn bán'); end if;
  select count(*) into n from public.records where collection = 'restock' and data->>'phone' = ph and data->>'state' = 'wait';
  if n >= 20 then return jsonb_build_object('ok', false, 'error', 'Số này đã đăng ký chờ quá nhiều món'); end if;
  k := 'rs-' || left(md5(p_pid || ':' || ph), 12);
  insert into public.records(collection, id, data) values ('restock', k, jsonb_build_object('id', k, 'pid', p_pid, 'pname', p->>'name',
      'name', left(trim(coalesce(p_name, '')), 60), 'phone', ph, 't', (extract(epoch from now()) * 1000)::bigint, 'state', 'wait'))
    on conflict (collection, id) do update set data = excluded.data, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.restock_request(text, text, text) to anon, authenticated;

-- Telegram: sản phẩm từ hết hàng → có hàng mà còn khách chờ thì báo admin (chỉ khi đã cài Telegram – migration 006)
create or replace function public.restock_notify_after() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if public.ll_num(old.data->>'stock') > 0 or public.ll_num(new.data->>'stock') <= 0 or to_regprocedure('public.tg_send(text)') is null then return null; end if;
  select count(*) into n from public.records where collection = 'restock' and data->>'pid' = new.id and data->>'state' = 'wait';
  if n > 0 then
    begin
      execute 'select public.tg_send($1)' using '🔔 <b>' || replace(replace(replace(coalesce(new.data->>'name', ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;')
        || '</b> có hàng lại – <b>' || n || ' khách</b> đang chờ báo.' || E'\nVào Admin → Sản phẩm → "Khách chờ hàng" để nhắn Zalo cho khách.';
    exception when others then raise warning 'restock_notify: %', sqlerrm;
    end;
  end if;
  return null;
end $$;
drop trigger if exists restock_notify on public.records;
create trigger restock_notify after update on public.records for each row when (new.collection = 'products') execute function public.restock_notify_after();

revoke all on function public.points_of(uuid) from public, anon, authenticated;
revoke all on function public.ref_check_core(text, text, uuid, text) from public, anon, authenticated;
