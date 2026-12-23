-- 013: GHI CHÚ IN THEO YÊU CẦU (tên cần in, lời chúc…) + MỐC THỜI GIAN TIẾN TRÌNH ĐƠN
-- Chạy trong Supabase: SQL Editor -> New query -> dán toàn bộ file -> Run. Chạy lại nhiều lần vẫn an toàn. Yêu cầu: đã chạy 010 và 012.
--
-- 1) Sản phẩm có data.noteFields = [{ label, max, req }] (Admin → Sản phẩm → "Ghi chú của khách khi đặt").
--    Đơn khách đặt: mỗi món mang notes = [{ label, value }]. Máy chủ kiểm tra lại: ô bắt buộc phải có, không quá số ký tự,
--    bỏ ô lạ; sản phẩm không có ô ghi chú thì bỏ notes. (Đơn do admin/thành viên tạo không bị kiểm tra.)
-- 2) update_my_order_notes(mã đơn, ghi chú từng món): khách đã đăng nhập sửa ghi chú khi đơn còn "Chờ đặt cọc" / "Mới"; báo Telegram.
-- 3) track_phone (thay bản của 010): trả thêm stAt / doneAt để trang Tra cứu đơn hiện giờ của từng bước.

-- Làm sạch ghi chú 1 món theo cài đặt sản phẩm (báo lỗi nếu thiếu ô bắt buộc / quá dài)
create or replace function public.clean_item_notes(it jsonb, notes jsonb) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare f jsonb; fields jsonb; val text; mx int; out jsonb := '[]'::jsonb; pname text;
begin
  select data->'noteFields', data->>'name' into fields, pname from public.records where collection = 'products' and id = it->>'id';
  if fields is null or jsonb_typeof(fields) <> 'array' or jsonb_array_length(fields) = 0 then return it - 'notes'; end if;
  for f in select * from jsonb_array_elements(fields) limit 3 loop
    if coalesce(trim(f->>'label'), '') = '' then continue; end if;
    select trim(n->>'value') into val from jsonb_array_elements(case when jsonb_typeof(notes) = 'array' then notes else '[]'::jsonb end) n
      where n->>'label' = f->>'label' limit 1;
    mx := least(200, greatest(1, coalesce(public.tg_num(f->>'max'), 30)::int));
    if coalesce(val, '') = '' then
      if f->>'req' = 'true' then raise exception 'Vui lòng nhập "%" cho "%"', f->>'label', coalesce(it->>'name', pname); end if;
      continue;
    end if;
    if length(val) > mx then raise exception '"%" của "%" tối đa % ký tự', f->>'label', coalesce(it->>'name', pname), mx; end if;
    out := out || jsonb_build_array(jsonb_build_object('label', f->>'label', 'value', val));
  end loop;
  return case when jsonb_array_length(out) > 0 then it || jsonb_build_object('notes', out) else it - 'notes' end;
end $$;
revoke all on function public.clean_item_notes(jsonb, jsonb) from public, anon, authenticated;

-- Đơn mới đặt qua web: kiểm tra + làm sạch ghi chú từng món
create or replace function public.orders_notes_before() returns trigger language plpgsql security definer set search_path = public as $$
declare staff boolean; it jsonb; items jsonb := '[]'::jsonb;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true'
     or jsonb_typeof(new.data->'items') <> 'array' then return new; end if;
  select coalesce(role in ('admin', 'staff'), false) into staff from public.profiles where id = auth.uid();
  if coalesce(staff, false) then return new; end if;
  for it in select * from jsonb_array_elements(new.data->'items') loop
    items := items || jsonb_build_array(public.clean_item_notes(it, it->'notes'));
  end loop;
  new.data := jsonb_set(new.data, '{items}', items);
  return new;
end $$;
drop trigger if exists orders_notes on public.records;
create trigger orders_notes before insert on public.records for each row execute function public.orders_notes_before();

-- Khách sửa ghi chú đơn của mình (p_notes = mảng ghi chú theo thứ tự món trong đơn)
create or replace function public.update_my_order_notes(p_id text, p_notes jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; o jsonb; items jsonb := '[]'::jsonb; it jsonb; k int := 0; txt text := ''; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  if auth.uid() is null then raise exception 'Bạn cần đăng nhập'; end if;
  if jsonb_typeof(p_notes) <> 'array' or length(p_notes::text) > 20000 then raise exception 'Dữ liệu không hợp lệ'; end if;
  select owner, data into r from public.records where collection = 'orders' and id = p_id for update;
  if not found or (r.owner is distinct from auth.uid() and coalesce(r.data->>'userId', '') <> auth.uid()::text) then raise exception 'Không tìm thấy đơn hàng'; end if;
  o := r.data;
  if coalesce(o->>'status', '') not in ('deposit', 'new') then raise exception 'Đơn đã được xác nhận, không sửa ghi chú được nữa. Vui lòng nhắn shop.'; end if;
  for it in select * from jsonb_array_elements(o->'items') loop
    it := public.clean_item_notes(it, coalesce(p_notes->k, it->'notes'));
    if it ? 'notes' then txt := txt || E'\n• ' || public.tg_esc(it->>'name') || ': ' || public.tg_esc((select string_agg((n->>'label') || ' = ' || (n->>'value'), ' · ') from jsonb_array_elements(it->'notes') n)); end if;
    items := items || jsonb_build_array(it); k := k + 1;
  end loop;
  o := o || jsonb_build_object('items', items, 'history', coalesce(o->'history', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', now_ms, 'text', 'Khách sửa ghi chú in')));
  update public.records set data = o where collection = 'orders' and id = p_id;
  begin perform public.tg_send('✎ <b>Khách sửa ghi chú in</b> ' || public.tg_esc(p_id) || txt); exception when others then null; end;
  return o;
end $$;
revoke all on function public.update_my_order_notes(text, jsonb) from public;
grant execute on function public.update_my_order_notes(text, jsonb) to authenticated;

-- Tra cứu đơn bằng SĐT (như 010) + mốc thời gian từng bước
create or replace function public.track_phone(phone text) returns jsonb
language plpgsql security definer stable set search_path = public as $$
declare ph text := regexp_replace(regexp_replace(coalesce(phone, ''), '\D', '', 'g'), '^84', '0'); out jsonb;
begin
  if length(ph) < 9 or length(ph) > 11 then raise exception 'Số điện thoại không hợp lệ'; end if;
  select coalesce(jsonb_agg(x order by (x->>'createdAt')::bigint desc), '[]'::jsonb) into out from (
    select jsonb_strip_nulls(jsonb_build_object(
      'id', id, 'status', data->'status', 'createdAt', data->'createdAt', 'stAt', data->'stAt', 'doneAt', data->'doneAt',
      'subtotal', data->'subtotal', 'ship', data->'ship', 'total', data->'total',
      'paid', data->'paid', 'payStatus', data->'payStatus', 'paidAmount', data->'paidAmount', 'depositDue', data->'depositDue', 'depositUntil', data->'depositUntil',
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
