-- 019: Đánh giá sản phẩm · Combo / Set quà · Flash sale · Gói quà + thiệp · Báo cáo Telegram tuần + tháng
-- Cần chạy trước: 006 (Telegram), 010, 012, 017, 018. Chạy lại nhiều lần được.
-- • place_order (bản 010) được thay: combo trừ kho từng món bên trong (ghi item.combo), flash sale p.sale = { pct, start, end, limit, sold } (ghi item.salePct + base)
-- • orders_00tier (bản 018) được thay: món đang flash sale không giảm mua nhiều chồng lên
-- • order_cancel_core (bản 012) được thay: hủy đơn có combo thì cộng lại kho từng món bên trong
-- • Tồn kho combo = món bên trong ít nhất (trigger combo_sync tự cập nhật)
-- • orders_2gift: gói quà (settings.giftOn, giftFee mặc định 15000) – chạy sau orders_1loyal, trước orders_deposit
-- • Đánh giá: review_items / review_submit (chỉ đơn Hoàn thành, đúng SĐT), lưu ở 'reviews' (chỉ admin xem); admin duyệt thì web chép sang sản phẩm (p.reviews, p.rating, p.rcount)
-- • Khách tải ảnh đánh giá vào public-images/reviews/
-- • Telegram: báo cáo tuần (8h sáng thứ Hai) + tháng (8h sáng ngày 1), bật/tắt ở settings.tgWeekly / tgMonthly

-- 1) Đặt hàng: combo + flash sale
create or replace function public.place_order(o jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; p record; st jsonb; r jsonb := o; sub numeric := 0; ship numeric; zfee numeric; items jsonb := '[]'::jsonb;
        q int; pr numeric; nm text; oid text; n int; col text; ncolors int; okcolor boolean;
        vid text; v jsonb; vix int; extra jsonb;
        now_ms bigint := (extract(epoch from now()) * 1000)::bigint; sale jsonb; spct numeric; tot int; cb jsonb; cp record; cn int; combo jsonb;
begin
  if auth.uid() is not null and exists(select 1 from public.profiles where id = auth.uid() and banned) then raise exception 'Tài khoản đã bị khóa'; end if;
  if length(o::text) > 200000 then raise exception 'Đơn hàng quá lớn'; end if;
  oid := coalesce(o->>'id', '');
  if oid !~ '^[A-Za-z0-9-]{6,24}$' then raise exception 'Mã đơn không hợp lệ'; end if;
  n := jsonb_array_length(coalesce(o->'items', '[]'::jsonb));
  if n < 1 or n > 30 then raise exception 'Giỏ hàng không hợp lệ'; end if;
  if coalesce(o->'customer'->>'payment', 'cod') not in ('cod', 'bank') then raise exception 'Phương thức thanh toán không hợp lệ'; end if;
  select data into st from public.records where collection = 'settings' and id = 'main';
  select count(*) into ncolors from public.records where collection = 'colors';

  for it in select * from jsonb_array_elements(o->'items') loop
    q := least(99, greatest(1, coalesce((it->>'qty')::int, 1)));
    col := nullif(trim(coalesce(it->>'color', '')), ''); vid := nullif(it->>'variant', ''); extra := '{}'::jsonb;
    select * into p from public.records where collection = 'products' and id = it->>'id' for update;
    if not found or (p.data->>'active') = 'false' then raise exception 'Sản phẩm không còn bán'; end if;
    if col is not null and ncolors > 0 and col not in ('Custom', 'Màu khác (ghi chú)') then   -- màu phải nằm trong danh sách màu admin đã gán cho sản phẩm
      select exists(select 1 from public.records c where c.collection = 'colors' and c.data->>'name' = col and coalesce(c.data->>'active', 'true') <> 'false'
              and (jsonb_array_length(coalesce(p.data->'colorIds', '[]'::jsonb)) = 0 or p.data->'colorIds' ? c.id)) into okcolor;
      if not okcolor then raise exception 'Màu "%" không có cho sản phẩm này', col; end if;
    end if;

    if jsonb_typeof(p.data->'combo') = 'array' and jsonb_array_length(p.data->'combo') > 0 then -- 019: combo → trừ kho từng món bên trong
      combo := '[]'::jsonb;
      for cb in select * from jsonb_array_elements(p.data->'combo') loop
        cn := greatest(1, least(99, coalesce(public.ll_num(cb->>'n')::int, 1))) * q;
        select * into cp from public.records where collection = 'products' and id = cb->>'id' for update;
        if not found or (cp.data->>'active') = 'false' then raise exception 'Combo "%" có món không còn bán', p.data->>'name'; end if;
        if coalesce(public.ll_num(cp.data->>'stock'), 0) < cn then raise exception 'Hết hàng: % (trong combo %)', cp.data->>'name', p.data->>'name'; end if;
        update public.records set data = jsonb_set(data, '{stock}', to_jsonb(public.ll_num(data->>'stock')::int - cn)) where collection = 'products' and id = cp.id;
        combo := combo || jsonb_build_array(jsonb_build_object('id', cp.id, 'name', cp.data->>'name', 'n', cn / q));
      end loop;
      pr := (p.data->>'price')::numeric; nm := p.data->>'name'; extra := jsonb_build_object('combo', combo);
    elsif jsonb_typeof(p.data->'variants') = 'array' and jsonb_array_length(p.data->'variants') > 0 then
      select e, i - 1 into v, vix from jsonb_array_elements(p.data->'variants') with ordinality as t(e, i) where e->>'id' = vid limit 1;
      if v is null then raise exception 'Vui lòng chọn phân loại cho "%"', p.data->>'name'; end if;
      if coalesce((v->>'stock')::int, 0) < q then raise exception 'Hết hàng: % – %', p.data->>'name', v->>'name'; end if;
      pr := (v->>'price')::numeric; nm := (p.data->>'name') || ' – ' || (v->>'name');
      extra := jsonb_build_object('variant', v->>'id', 'vname', v->>'name');
      update public.records set data = jsonb_set(jsonb_set(data, array['variants', vix::text, 'stock'], to_jsonb(coalesce((v->>'stock')::int, 0) - q)),
                                                 '{stock}', to_jsonb(greatest(0, coalesce((data->>'stock')::int, 0) - q)))
        where collection = 'products' and id = p.id;
      v := null;
    else
      if coalesce((p.data->>'stock')::int, 0) < q then raise exception 'Hết hàng: %', p.data->>'name'; end if;
      pr := (p.data->>'price')::numeric; nm := p.data->>'name';
      update public.records set data = jsonb_set(data, '{stock}', to_jsonb((data->>'stock')::int - q)) where collection = 'products' and id = p.id;
    end if;
    if pr is null or pr < 0 then raise exception 'Giá sản phẩm không hợp lệ: %', nm; end if;
    -- 019: Flash sale – đang trong giờ và còn đủ suất cho cả số lượng món này trong đơn (gộp mọi màu / phân loại)
    sale := p.data->'sale'; spct := least(90, coalesce(public.ll_num(sale->>'pct'), 0));
    if jsonb_typeof(sale) = 'object' and spct > 0 and now_ms >= public.ll_num(sale->>'start') and now_ms < public.ll_num(sale->>'end') then
      select coalesce(sum(least(99, greatest(1, public.ll_num(x->>'qty')::int))), 0)::int into tot from jsonb_array_elements(o->'items') x where x->>'id' = it->>'id';
      if public.ll_num(sale->>'limit') <= 0 or public.ll_num(sale->>'limit') - public.ll_num(sale->>'sold') >= tot then
        extra := extra || jsonb_build_object('salePct', spct, 'base', pr);
        pr := round(pr * (100 - spct) / 100);
        update public.records set data = jsonb_set(data, '{sale,sold}', to_jsonb(public.ll_num(data->'sale'->>'sold')::int + q)) where collection = 'products' and id = p.id;
      end if;
    end if;

    sub := sub + pr * q;
    items := items || jsonb_build_array((it - 'cfg' - 'variant' - 'vname' - 'combo' - 'salePct' - 'base' - 'tierPct') || jsonb_build_object('price', pr, 'name', nm, 'qty', q) || extra);
  end loop;

  select (z->>'fee')::numeric into zfee from jsonb_array_elements(coalesce(st->'shipZones', '[]'::jsonb)) z where z->>'id' = o->'customer'->>'zone' limit 1;
  ship := case when sub >= coalesce((st->>'freeShipOver')::numeric, 300000) then 0
               else coalesce(zfee, (st->>'shipFee')::numeric, 25000) end;
  r := r || jsonb_build_object('items', items, 'subtotal', sub, 'ship', ship, 'total', sub + ship,
                               'status', 'new', 'paid', false, 'payStatus', 'unpaid', 'userId', auth.uid(),
                               'createdAt', (extract(epoch from now()) * 1000)::bigint);
  insert into public.records(collection, id, data, owner) values ('orders', oid, r, auth.uid());
  return r;
end $$;
grant execute on function public.place_order(jsonb) to anon, authenticated;

-- 2) Giảm mua nhiều: bỏ qua món đang flash sale
create or replace function public.orders_tier_before() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb; items jsonb := '[]'::jsonb; tiers jsonb; tot int; pct numeric; base numeric; pr numeric; q int; sub numeric := 0; saved numeric := 0;
        st jsonb; zfee numeric; ship numeric;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true'
     or jsonb_typeof(new.data->'items') <> 'array'
     or exists(select 1 from public.profiles where id = auth.uid() and role in ('admin', 'staff')) then return new; end if; -- admin tự nhập đơn: giữ nguyên giá
  if coalesce((select data->>'tierOn' from public.records where collection = 'settings' and id = 'main'), 'true') = 'false' then -- cả shop đang tắt
    new.data := new.data || jsonb_build_object('items', (select coalesce(jsonb_agg(case when x ? 'salePct' then x - 'tierPct' else x - 'base' - 'tierPct' end), '[]'::jsonb) from jsonb_array_elements(new.data->'items') x));
    return new;
  end if;
  for it in select * from jsonb_array_elements(new.data->'items') loop
    q := greatest(1, public.ll_num(it->>'qty')::int); base := public.ll_num(it->>'price'); -- giá do place_order đặt (giá gốc của sản phẩm / phân loại)
    if it ? 'salePct' then items := items || jsonb_build_array(it - 'tierPct'); sub := sub + base * q; continue; end if; -- 019: đang flash sale → không giảm chồng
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

-- 3) Hủy đơn: combo cộng lại kho từng món
create or replace function public.order_cancel_core(oid text, why text, who text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o jsonb; it jsonb; p record; v jsonb; vix int; q int; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
        paid numeric; refund jsonb := null; prev text; label text;
begin
  select data into o from public.records where collection = 'orders' and id = oid for update;
  if o is null then raise exception 'Không tìm thấy đơn hàng'; end if;
  prev := coalesce(o->>'status', 'new');
  if prev in ('cancelled', 'shipping', 'done') then raise exception 'Đơn đã giao hoặc đã hủy, không hủy được nữa'; end if;
  label := case prev when 'deposit' then 'Chờ đặt cọc' when 'new' then 'Mới' when 'confirmed' then 'Đã xác nhận' when 'preparing' then 'Đang chuẩn bị'
                     when 'printing' then 'Đang in' when 'finishing' then 'Hoàn thiện' else prev end;

  -- Cộng lại tồn kho (chỉ 1 lần)
  if coalesce(o->>'restocked', '') <> 'true' then
    for it in select * from jsonb_array_elements(coalesce(o->'items', '[]'::jsonb)) loop
      q := greatest(0, coalesce(public.tg_num(it->>'qty'), 0))::int;
      select * into p from public.records where collection = 'products' and id = it->>'id' for update;
      if not found or q = 0 then continue; end if;
      if jsonb_typeof(it->'combo') = 'array' then -- 019: combo → cộng lại kho từng món bên trong
        update public.records r set data = jsonb_set(r.data, '{stock}', to_jsonb(coalesce(public.tg_num(r.data->>'stock'), 0)::int + q * greatest(1, public.ll_num(c->>'n')::int)))
          from jsonb_array_elements(it->'combo') c where r.collection = 'products' and r.id = c->>'id';
        continue;
      end if;
      v := null; vix := null;
      if coalesce(it->>'variant', '') <> '' and jsonb_typeof(p.data->'variants') = 'array' then
        select e, i - 1 into v, vix from jsonb_array_elements(p.data->'variants') with ordinality as t(e, i) where e->>'id' = it->>'variant' limit 1;
      end if;
      update public.records set data = case when vix is not null
          then jsonb_set(jsonb_set(data, array['variants', vix::text, 'stock'], to_jsonb(coalesce(public.tg_num(v->>'stock'), 0)::int + q)), '{stock}', to_jsonb(coalesce(public.tg_num(data->>'stock'), 0)::int + q))
          else jsonb_set(data, '{stock}', to_jsonb(coalesce(public.tg_num(data->>'stock'), 0)::int + q)) end
        where collection = 'products' and id = p.id;
      insert into public.records(collection, id, data) values ('wmove', 'mv' || substr(md5(random()::text || clock_timestamp()::text), 1, 12),
        jsonb_build_object('t', now_ms, 'kind', 'product', 'item', p.id, 'name', p.data->>'name', 'group', '', 'unit', 'cái', 'delta', q,
          'after', coalesce(public.tg_num(p.data->>'stock'), 0)::int + q, 'reason', 'Hoàn lại', 'ref', oid, 'note', 'Hủy đơn web (' || who || ')', 'by', who));
    end loop;
  end if;

  -- Tiền cọc / tiền đã trả: hủy trước khi in → cần hoàn; đang in / hoàn thiện → shop giữ
  paid := case when o->>'paidAmount' is not null then public.tg_num(o->>'paidAmount')
               when coalesce(o->>'payStatus', '') = 'paid' or o->>'paid' = 'true' then public.tg_num(o->>'total') else 0 end;
  if paid > 0 then refund := jsonb_build_object('amount', paid, 'state', case when prev in ('printing', 'finishing') then 'kept' else 'pending' end); end if;

  o := o || jsonb_build_object('status', 'cancelled', 'restocked', true, 'cancelledAt', now_ms, 'cancelBy', who, 'cancelReason', left(coalesce(why, ''), 300),
        'history', (coalesce(o->'history', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', now_ms, 'text',
          'Trạng thái: ' || label || ' → Đã hủy (' || who || case when coalesce(why, '') <> '' then ': ' || left(why, 200) else '' end || ')'))));
  if refund is not null then o := o || jsonb_build_object('refund', refund); end if;
  update public.records set data = o where collection = 'orders' and id = oid;

  -- Đơn xưởng đang nối → Huỷ
  if coalesce(o->>'woId', '') <> '' then
    update public.records set data = data || jsonb_build_object('status', 'Huỷ', 'history',
        coalesce(data->'history', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', now_ms, 'text', 'Trạng thái: ' || coalesce(data->>'status', '') || ' → Huỷ (đơn bán hàng ' || oid || ' bị hủy: ' || who || ')')))
      where collection = 'wo' and id = o->>'woId' and coalesce(data->>'status', '') <> 'Huỷ';
  end if;

  -- Báo Telegram (nếu đã cài 006); lỗi gửi tin không làm hỏng việc hủy
  begin
    perform public.tg_send('❌ <b>Đơn bị hủy</b> ' || public.tg_esc(oid) || ' (' || public.tg_esc(who) || ')'
      || E'\nKhách: ' || public.tg_esc(o->'customer'->>'name') || coalesce(' · ' || nullif(public.tg_esc(o->'customer'->>'phone'), ''), '')
      || E'\nTổng: ' || public.tg_money(public.tg_num(o->>'total'))
      || case when coalesce(why, '') <> '' then E'\nLý do: ' || public.tg_esc(left(why, 200)) else '' end
      || case when refund->>'state' = 'pending' then E'\n💸 Cần hoàn cọc ' || public.tg_money((refund->>'amount')::numeric) || ' cho khách'
              when refund->>'state' = 'kept' then E'\nĐơn đã in: giữ cọc ' || public.tg_money((refund->>'amount')::numeric) else '' end);
  exception when others then null;
  end;
  return o;
end $$;
revoke all on function public.order_cancel_core(text, text, text) from public, anon, authenticated;

-- 4) Tồn kho combo tự cập nhật khi kho món bên trong đổi
create or replace function public.combo_stock(d jsonb) returns int language sql stable security definer set search_path = public as $$
  select coalesce(min(case when r.id is null or r.data->>'active' = 'false' then 0
                           else floor(public.ll_num(r.data->>'stock') / greatest(1, public.ll_num(c->>'n'))) end), 0)::int
  from jsonb_array_elements(case when jsonb_typeof(d->'combo') = 'array' then d->'combo' else '[]'::jsonb end) c
  left join public.records r on r.collection = 'products' and r.id = c->>'id' $$;
create or replace function public.combo_sync_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op = 'UPDATE' and old.data->'stock' is not distinct from new.data->'stock' and old.data->'active' is not distinct from new.data->'active'
     and old.data->'combo' is not distinct from new.data->'combo' then return null; end if;
  update public.records r set data = jsonb_set(r.data, '{stock}', to_jsonb(public.combo_stock(r.data))), updated_at = now()
   where r.collection = 'products' and jsonb_typeof(r.data->'combo') = 'array'
     and (r.id = new.id or exists(select 1 from jsonb_array_elements(r.data->'combo') c where c->>'id' = new.id))
     and r.data->'stock' is distinct from to_jsonb(public.combo_stock(r.data));
  return null;
end $$;
drop trigger if exists combo_sync on public.records;
create trigger combo_sync after insert or update on public.records for each row when (new.collection = 'products') execute function public.combo_sync_after();

-- 5) Gói quà + thiệp: { gift: { on, msg, noPrice } } → máy chủ cộng phí, bỏ số tự gửi
create or replace function public.orders_gift_before() returns trigger language plpgsql security definer set search_path = public as $$
declare g jsonb := new.data->'gift'; st jsonb; fee numeric;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true' then return new; end if;
  new.data := new.data - 'gift' - 'giftFee';
  select coalesce(data, '{}'::jsonb) into st from public.records where collection = 'settings' and id = 'main';
  if jsonb_typeof(g) = 'object' and coalesce(g->>'on', '') = 'true' and coalesce(st->>'giftOn', 'true') <> 'false' then
    fee := greatest(0, case when coalesce(st->>'giftFee', '') = '' then 15000 else public.ll_num(st->>'giftFee') end);
    new.data := new.data || jsonb_build_object('gift', jsonb_build_object('on', true, 'msg', left(trim(coalesce(g->>'msg', '')), 200), 'noPrice', coalesce(g->>'noPrice', '') = 'true'),
      'giftFee', fee, 'total', public.ll_num(new.data->>'total') + fee);
  end if;
  return new;
end $$;
drop trigger if exists orders_2gift on public.records;
create trigger orders_2gift before insert on public.records for each row execute function public.orders_gift_before();

-- 6) Đánh giá sản phẩm (chỉ khách có đơn Hoàn thành chứa món đó)
create or replace function public.review_name(t text) returns text language sql immutable as $$
  select coalesce(nullif(trim(regexp_replace(
    (select string_agg(case when i < n then left(w, 1) || '.' else w end, ' ' order by i)
       from (select w, i, count(*) over () n from regexp_split_to_table(trim(coalesce(t, '')), '\s+') with ordinality s(w, i) where w <> '') z), '\s+', ' ', 'g')), ''), 'Khách hàng') $$;

create or replace function public.review_order(p_order text, p_phone text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o jsonb;
begin
  select data into o from public.records where collection = 'orders' and id = upper(trim(coalesce(p_order, '')));
  if o is null then raise exception 'Không tìm thấy đơn hàng'; end if;
  if not ((auth.uid() is not null and o->>'userId' = auth.uid()::text) or (public.ll_phone(p_phone) <> '' and public.ll_phone(p_phone) = public.ll_phone(o->'customer'->>'phone'))) then
    raise exception 'Số điện thoại không khớp với đơn hàng'; end if;
  if coalesce(o->>'status', '') <> 'done' then raise exception 'Đơn chưa hoàn thành – nhận hàng xong mới đánh giá được'; end if;
  return o;
end $$;
revoke all on function public.review_order(text, text) from public, anon, authenticated;

create or replace function public.review_items(p_order text, p_phone text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare o jsonb := public.review_order(p_order, p_phone);
begin
  return jsonb_build_object('ok', true, 'reviewed', coalesce(o->'reviewed', '[]'::jsonb), 'items', coalesce((
    select jsonb_agg(distinct jsonb_build_object('id', it->>'id', 'name', coalesce(p.data->>'name', it->>'name'),
             'image', coalesce(p.data->'images'->>0, p.data->>'image', ''), 'slug', p.data->>'slug'))
      from jsonb_array_elements(coalesce(o->'items', '[]'::jsonb)) it join public.records p on p.collection = 'products' and p.id = it->>'id'), '[]'::jsonb));
end $$;
grant execute on function public.review_items(text, text) to anon, authenticated;

create or replace function public.review_submit(p_order text, p_phone text, p_pid text, p_stars int, p_text text, p_imgs jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare o jsonb := public.review_order(p_order, p_phone); oid text := upper(trim(p_order)); k text; p jsonb; imgs jsonb;
begin
  if not exists(select 1 from jsonb_array_elements(coalesce(o->'items', '[]'::jsonb)) it where it->>'id' = p_pid) then raise exception 'Món này không có trong đơn'; end if;
  if coalesce(p_stars, 0) not between 1 and 5 then raise exception 'Chọn từ 1 đến 5 sao'; end if;
  if length(coalesce(p_text, '')) > 500 then raise exception 'Nhận xét tối đa 500 chữ'; end if;
  imgs := case when jsonb_typeof(p_imgs) = 'array' then p_imgs else '[]'::jsonb end;
  if jsonb_array_length(imgs) > 3 or exists(select 1 from jsonb_array_elements_text(imgs) u
       where u !~ '^https://[A-Za-z0-9.-]+/storage/v1/object/public/public-images/reviews/[A-Za-z0-9._-]+$') then raise exception 'Ảnh không hợp lệ'; end if;
  k := 'rv-' || left(md5(oid || ':' || p_pid), 16);
  if exists(select 1 from public.records where collection = 'reviews' and id = k) then raise exception 'Bạn đã đánh giá món này rồi'; end if;
  select data into p from public.records where collection = 'products' and id = p_pid;
  insert into public.records(collection, id, data) values ('reviews', k, jsonb_build_object('id', k, 'pid', p_pid, 'pname', coalesce(p->>'name', ''), 'order', oid,
    'name', public.review_name(o->'customer'->>'name'), 'stars', p_stars, 'text', trim(coalesce(p_text, '')), 'imgs', imgs,
    't', (extract(epoch from now()) * 1000)::bigint, 'state', 'wait'));
  update public.records set data = data || jsonb_build_object('reviewed', coalesce(data->'reviewed', '[]'::jsonb) || to_jsonb(p_pid)), updated_at = now()
   where collection = 'orders' and id = oid;
  if to_regprocedure('public.tg_send(text)') is not null then
    begin execute 'select public.tg_send($1)' using '⭐ <b>Đánh giá mới chờ duyệt</b> ' || repeat('★', p_stars) || E'\n' || public.tg_esc(coalesce(p->>'name', '')) || ' – ' || public.tg_esc(left(coalesce(p_text, ''), 200))
      || E'\nVào Admin → Quản lý trang bán hàng → Đánh giá để duyệt.';
    exception when others then null; end;
  end if;
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.review_submit(text, text, text, int, text, jsonb) to anon, authenticated;

-- Khách tải ảnh đánh giá (chỉ ảnh, chỉ thư mục reviews/; ảnh chỉ hiện trên web sau khi admin duyệt)
drop policy if exists "rv_img_insert" on storage.objects;
create policy "rv_img_insert" on storage.objects for insert to anon, authenticated with check (
  bucket_id = 'public-images' and name ~ '^reviews/[A-Za-z0-9._-]+\.(jpg|jpeg|png|webp)$');

-- 7) Báo cáo Telegram tuần + tháng
create or replace function public.tg_period_text(d1 date, d2 date, label text) returns text language plpgsql stable security definer set search_path = public as $$
declare p1 date := d1 - (d2 - d1 + 1); p2 date := d1 - 1; n int; rev numeric; pn int; prev numeric; top text; nnew int; nback int; ncan int; uv numeric; promo text;
  site text := rtrim(coalesce(public.tg_cfg()->>'site', ''), '/');
begin
  select count(*), coalesce(sum(public.tg_num(data->>'total')), 0) into n, rev from public.records
   where collection = 'orders' and coalesce(data->>'status', '') not in ('cancelled', 'deposit') and public.tg_day(data->>'createdAt') between d1 and d2;
  select count(*), coalesce(sum(public.tg_num(data->>'total')), 0) into pn, prev from public.records
   where collection = 'orders' and coalesce(data->>'status', '') not in ('cancelled', 'deposit') and public.tg_day(data->>'createdAt') between p1 and p2;
  select count(*) into ncan from public.records where collection = 'orders' and data->>'status' = 'cancelled' and public.tg_day(data->>'createdAt') between d1 and d2;
  select string_agg(format('%s. %s – %s cái', rn, public.tg_esc(nm), q), E'\n' order by rn) into top from (
    select row_number() over (order by sum(public.tg_num(it->>'qty')) desc) rn, max(it->>'name') nm, sum(public.tg_num(it->>'qty'))::int q
      from public.records r, jsonb_array_elements(coalesce(r.data->'items', '[]'::jsonb)) it
     where r.collection = 'orders' and coalesce(r.data->>'status', '') not in ('cancelled', 'deposit') and public.tg_day(r.data->>'createdAt') between d1 and d2
     group by coalesce(it->>'id', it->>'name') order by 1 limit 5) t;
  with ph as (select public.ll_phone(data->'customer'->>'phone') p, min(public.tg_day(data->>'createdAt')) first
                from public.records where collection = 'orders' and coalesce(data->>'status', '') <> 'cancelled' and public.ll_phone(data->'customer'->>'phone') <> '' group by 1),
       cur as (select distinct public.ll_phone(data->'customer'->>'phone') p from public.records
                where collection = 'orders' and coalesce(data->>'status', '') not in ('cancelled', 'deposit') and public.tg_day(data->>'createdAt') between d1 and d2)
  select count(*) filter (where ph.first >= d1), count(*) filter (where ph.first < d1) into nnew, nback from cur join ph using (p);
  select coalesce(sum(public.tg_num(data->>'uv')), 0) into uv from public.records where collection = 'stats' and id between 'd-' || d1::text and 'd-' || d2::text;
  select code || ' (' || c || ' đơn)' into promo from (select x->>'code' code, count(*) c
      from public.records r, jsonb_array_elements(case when jsonb_typeof(r.data->'promos') = 'array' then r.data->'promos' else '[]'::jsonb end) x
     where r.collection = 'orders' and coalesce(r.data->>'status', '') <> 'cancelled' and public.tg_day(r.data->>'createdAt') between d1 and d2
     group by 1 order by 2 desc limit 1) z;
  return '🗓️ <b>Báo cáo ' || label || '</b> (' || to_char(d1, 'DD/MM') || ' – ' || to_char(d2, 'DD/MM/YYYY') || ')'
    || E'\n💰 Doanh thu: <b>' || public.tg_money(rev) || '</b>' || case when prev > 0 then ' (' || case when rev >= prev then '+' else '' end || round((rev - prev) * 100 / prev) || '% so với kỳ trước)' else '' end
    || E'\n📦 Đơn: <b>' || n || '</b>' || case when pn > 0 then ' (kỳ trước ' || pn || ')' else '' end || case when n > 0 then ' · TB ' || public.tg_money(rev / n) || '/đơn' else '' end
    || case when ncan > 0 then E'\n❌ Đơn hủy: ' || ncan else '' end
    || E'\n👥 Khách mới: <b>' || coalesce(nnew, 0) || '</b> · Khách quay lại: <b>' || coalesce(nback, 0) || '</b>'
    || E'\n👀 Lượt khách vào web: <b>' || uv::int || '</b>' || case when uv > 0 then ' · Tỷ lệ mua ' || round(n * 100.0 / uv, 1) || '%' else '' end
    || coalesce(E'\n🎟️ Mã dùng nhiều nhất: ' || public.tg_esc(promo), '')
    || coalesce(E'\n🏆 Bán chạy:\n' || top, E'\n🏆 Chưa bán được món nào')
    || case when site <> '' then E'\n👉 ' || site || '/admin/insights' else '' end;
end $$;
revoke all on function public.tg_period_text(date, date, text) from public, anon, authenticated;

create or replace function public.tg_weekly() returns void language plpgsql security definer set search_path = public as $$
declare st jsonb; d date := public.tg_today();
begin
  select coalesce(data, '{}'::jsonb) into st from public.records where collection = 'settings' and id = 'main';
  if coalesce(st->>'tgWeekly', 'true') <> 'false' then perform public.tg_send(public.tg_period_text(d - (extract(isodow from d)::int + 6), d - extract(isodow from d)::int, 'tuần')); end if;
end $$;
create or replace function public.tg_monthly() returns void language plpgsql security definer set search_path = public as $$
declare st jsonb; d1 date := (date_trunc('month', public.tg_today()) - interval '1 month')::date;
begin
  select coalesce(data, '{}'::jsonb) into st from public.records where collection = 'settings' and id = 'main';
  if coalesce(st->>'tgMonthly', 'true') <> 'false' then perform public.tg_send(public.tg_period_text(d1, (date_trunc('month', public.tg_today()) - interval '1 day')::date, 'tháng ' || to_char(d1, 'MM/YYYY'))); end if;
end $$;
revoke all on function public.tg_weekly() from public, anon, authenticated;
revoke all on function public.tg_monthly() from public, anon, authenticated;

-- Admin bấm "Gửi thử báo cáo tuần / tháng"
create or replace function public.tg_admin_period(kind text) returns boolean language plpgsql security definer set search_path = public as $$
declare d date := public.tg_today(); d1 date := (date_trunc('month', public.tg_today()) - interval '1 month')::date;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  if kind = 'month' then perform public.tg_send(public.tg_period_text(d1, (date_trunc('month', d) - interval '1 day')::date, 'tháng ' || to_char(d1, 'MM/YYYY')));
  else perform public.tg_send(public.tg_period_text(d - (extract(isodow from d)::int + 6), d - extract(isodow from d)::int, 'tuần')); end if;
  return true;
end $$;
revoke all on function public.tg_admin_period(text) from public, anon;
grant execute on function public.tg_admin_period(text) to authenticated;

-- Hẹn giờ (giờ quốc tế = giờ VN − 7): tuần 01:00 thứ Hai, tháng 01:00 ngày 1. Không có pg_cron thì bỏ qua.
do $$ begin
  begin
    perform cron.unschedule(jobid) from cron.job where jobname in ('ll3d-telegram-weekly', 'll3d-telegram-monthly');
    perform cron.schedule('ll3d-telegram-weekly', '0 1 * * 1', 'select public.tg_weekly()');
    perform cron.schedule('ll3d-telegram-monthly', '0 1 1 * *', 'select public.tg_monthly()');
  exception when others then raise notice 'Không hẹn giờ được báo cáo tuần/tháng: %', sqlerrm;
  end;
end $$;

-- KIỂM TRA (chạy riêng): select public.tg_period_text(current_date - 6, current_date, 'thử');
