-- =====================================================================
-- LayerLab 3D – Migration 010: phân loại hàng (giá + tồn kho riêng) và tra cứu đơn bằng số điện thoại
-- Cách chạy: Supabase → SQL Editor → New query → dán TOÀN BỘ file này → Run. Chạy lại nhiều lần vẫn an toàn.
-- Yêu cầu: đã chạy schema.sql và 003.
--
-- 1) place_order (thay bản của 003):
--    • Sản phẩm có "phân loại" (data.variants = [{ id, name, price, stock }]): khách PHẢI chọn 1 loại; máy chủ lấy giá của loại đó,
--      kiểm tra + trừ tồn kho của loại đó (và tồn kho tổng của sản phẩm). Không tin giá gửi từ trình duyệt.
--    • Bỏ các món tùy biến cũ (móc khóa, thời khóa biểu, in theo file) vì web không còn bán – gửi lên sẽ bị từ chối.
-- 2) track_phone(phone): khách nhập số điện thoại đặt hàng → 20 đơn gần nhất; tên, số điện thoại, địa chỉ bị che bớt.
-- =====================================================================
do $$ begin
  if to_regclass('public.records') is null then raise exception 'Hãy chạy supabase/schema.sql trước'; end if;
end $$;

create or replace function public.place_order(o jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare it jsonb; p record; st jsonb; r jsonb := o; sub numeric := 0; ship numeric; zfee numeric; items jsonb := '[]'::jsonb;
        q int; pr numeric; nm text; oid text; n int; col text; ncolors int; okcolor boolean;
        vid text; v jsonb; vix int; extra jsonb;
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

    if jsonb_typeof(p.data->'variants') = 'array' and jsonb_array_length(p.data->'variants') > 0 then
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

    sub := sub + pr * q;
    items := items || jsonb_build_array((it - 'cfg' - 'variant' - 'vname') || jsonb_build_object('price', pr, 'name', nm, 'qty', q) || extra);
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

-- Che bớt chữ: "Nguyễn Văn An" → "N*** V*** A***"
create or replace function public.mask_words(s text) returns text language sql immutable as $$
  select coalesce(string_agg(left(w, 1) || '***', ' '), '') from regexp_split_to_table(trim(coalesce(s, '')), '\s+') w where w <> '' $$;

create or replace function public.track_phone(phone text) returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare ph text := regexp_replace(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '^84', '0'); out jsonb;
begin
  if length(ph) < 9 or length(ph) > 11 then raise exception 'Số điện thoại không hợp lệ'; end if;
  select coalesce(jsonb_agg(x order by (x->>'createdAt')::bigint desc), '[]'::jsonb) into out from (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', id, 'status', data->'status', 'createdAt', data->'createdAt',
      'subtotal', data->'subtotal', 'ship', data->'ship', 'total', data->'total',
      'paid', data->'paid', 'payStatus', data->'payStatus', 'paidAmount', data->'paidAmount',
      'shipProvider', data->'shipProvider', 'trackingCode', data->'trackingCode', 'trackingUrl', data->'trackingUrl', 'shipNote', data->'shipNote', 'shippedAt', data->'shippedAt',
      'items', (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('name', i->'name', 'color', i->'color', 'qty', i->'qty', 'price', i->'price', 'image', i->'image', 'vname', i->'vname'))), '[]'::jsonb)
                from jsonb_array_elements(coalesce(data->'items', '[]'::jsonb)) i),
      'customer', jsonb_build_object(
        'name', public.mask_words(data->'customer'->>'name'),
        'phone', left(ph, 3) || '****' || right(ph, 3),
        'address', case when strpos(coalesce(data->'customer'->>'address', ''), ',') > 0
                        then '***,' || array_to_string((string_to_array(data->'customer'->>'address', ','))[greatest(2, cardinality(string_to_array(data->'customer'->>'address', ',')) - 1):], ',')
                        else '***' end,
        'payment', data->'customer'->'payment'))) x
    from public.records
    where collection = 'orders'
      and regexp_replace(regexp_replace(coalesce(data->'customer'->>'phone', ''), '\D', '', 'g'), '^84', '0') = ph
    order by created_at desc limit 20) t;
  return out;
end $$;
revoke all on function public.track_phone(text) from public;
grant execute on function public.track_phone(text) to anon, authenticated;

-- KIỂM TRA (chạy riêng): select public.track_phone('0900000000');
