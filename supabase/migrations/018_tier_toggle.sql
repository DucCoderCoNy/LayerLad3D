-- 018: Nút bật/tắt chung "Giảm giá khi mua nhiều" (Admin → Cài đặt → Thanh toán & giao hàng → Khuyến mãi & khách thân thiết).
-- settings.tierOn = false → máy chủ không giảm mua nhiều cho mọi sản phẩm (các mức p.tiers vẫn giữ nguyên để bật lại).
-- Chỉ thay hàm của trigger orders_00tier (017), phần còn lại giữ nguyên. Chạy lại nhiều lần được.

create or replace function public.orders_tier_before() returns trigger language plpgsql security definer set search_path = public as $$
declare it jsonb; items jsonb := '[]'::jsonb; tiers jsonb; tot int; pct numeric; base numeric; pr numeric; q int; sub numeric := 0; saved numeric := 0;
        st jsonb; zfee numeric; ship numeric;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true'
     or jsonb_typeof(new.data->'items') <> 'array'
     or exists(select 1 from public.profiles where id = auth.uid() and role in ('admin', 'staff')) then return new; end if; -- admin tự nhập đơn: giữ nguyên giá
  if coalesce((select data->>'tierOn' from public.records where collection = 'settings' and id = 'main'), 'true') = 'false' then -- cả shop đang tắt
    new.data := new.data || jsonb_build_object('items', (select coalesce(jsonb_agg(x - 'base' - 'tierPct'), '[]'::jsonb) from jsonb_array_elements(new.data->'items') x));
    return new;
  end if;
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
