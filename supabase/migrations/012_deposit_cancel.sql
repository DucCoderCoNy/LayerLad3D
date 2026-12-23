-- 012: ĐẶT CỌC ĐƠN COD + KHÁCH TỰ HỦY ĐƠN
-- Chạy trong Supabase: SQL Editor -> New query -> dán toàn bộ file -> Run. Chạy lại nhiều lần vẫn an toàn. Yêu cầu: đã chạy 010.
--
-- 1) Đơn khách đặt trên web, chọn "Thanh toán khi nhận hàng" (COD) → tự chuyển sang trạng thái "Chờ đặt cọc" (status = 'deposit'):
--    tiền cọc = settings.depositPct % tổng đơn (mặc định 20%, làm tròn lên nghìn đồng; đặt 0 = tắt), hạn chuyển cọc = settings.depositHours giờ (mặc định 24).
--    Shop thấy tiền về thì bấm "Đã nhận cọc" trong Admin → đơn mới vào xử lý. Đơn do admin/thành viên tạo tay không bị ảnh hưởng.
-- 2) Quá hạn chưa cọc → đơn tự hủy, cộng lại tồn kho (hàm expire_deposits; chạy mỗi 15 phút nếu Supabase bật được pg_cron,
--    và còn được gọi mỗi khi có đơn mới, khi admin mở trang quản trị, khi khách mở trang tài khoản).
-- 3) place_order_v2(đơn): giống place_order nhưng trả về đơn đã lưu (có tiền cọc) để trang đặt hàng hiện đúng mã QR cọc.
-- 4) cancel_my_order(id, lý do): khách đã đăng nhập tự hủy đơn CỦA MÌNH khi đơn chưa giao (Chờ cọc → Hoàn thiện).
--    Cộng lại tồn kho, hủy luôn đơn xưởng đang nối. Đã cọc mà hủy trước khi in → ghi "cần hoàn cọc"; hủy khi đang in / hoàn thiện → shop giữ cọc.

-- Tiền cọc của 1 đơn theo cài đặt
create or replace function public.deposit_amount(total numeric) returns numeric language sql stable security definer set search_path = public as $$
  select least(coalesce(total, 0), ceil(coalesce(total, 0) * p / 100 / 1000) * 1000)
    from (select greatest(0, least(100, public.tg_num(coalesce(data->>'depositPct', '20')))) as p
            from (select coalesce((select data from public.records where collection = 'settings' and id = 'main'), '{}'::jsonb) as data) s0) s
$$;

-- Hủy 1 đơn (nội bộ – không cấp quyền gọi trực tiếp): cộng lại tồn kho sản phẩm + phân loại, ghi nhật ký kho, hủy đơn xưởng đang nối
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

-- Khách tự hủy đơn của mình
create or replace function public.cancel_my_order(p_id text, p_reason text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if auth.uid() is null then raise exception 'Bạn cần đăng nhập để hủy đơn'; end if;
  select owner, data into r from public.records where collection = 'orders' and id = p_id;
  if not found or (r.owner is distinct from auth.uid() and coalesce(r.data->>'userId', '') <> auth.uid()::text) then raise exception 'Không tìm thấy đơn hàng'; end if;
  return public.order_cancel_core(p_id, coalesce(nullif(trim(p_reason), ''), 'Khách tự hủy'), 'khách tự hủy');
end $$;
revoke all on function public.cancel_my_order(text, text) from public;
grant execute on function public.cancel_my_order(text, text) to authenticated;

-- Hủy các đơn quá hạn chuyển cọc. Ai gọi cũng được (chỉ hủy đơn thật sự quá hạn), trả về số đơn đã hủy
create or replace function public.expire_deposits() returns int language plpgsql security definer set search_path = public as $$
declare x record; n int := 0; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  for x in select id from public.records where collection = 'orders' and data->>'status' = 'deposit'
             and public.tg_num(data->>'depositUntil') > 0 and public.tg_num(data->>'depositUntil') < now_ms loop
    perform public.order_cancel_core(x.id, 'Quá hạn chưa chuyển tiền cọc', 'tự hủy');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.expire_deposits() from public;
grant execute on function public.expire_deposits() to anon, authenticated;

-- Đặt đơn rồi trả lại đúng bản đã lưu (đã có trạng thái "Chờ đặt cọc" + số tiền cọc) – khách chưa đăng nhập cũng xem được đơn vừa đặt
create or replace function public.place_order_v2(o jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.place_order(o);
  return (select data from public.records where collection = 'orders' and id = o->>'id');
end $$;
grant execute on function public.place_order_v2(jsonb) to anon, authenticated;

-- Đơn mới đặt qua web, chọn COD → "Chờ đặt cọc"
create or replace function public.orders_deposit_before() returns trigger language plpgsql security definer set search_path = public as $$
declare st jsonb; dep numeric; hrs numeric; created bigint; staff boolean;
begin
  if new.collection <> 'orders' or coalesce(new.data->>'status', '') <> 'new' or coalesce(new.data->'customer'->>'payment', 'cod') <> 'cod'
     or coalesce(new.data->>'manual', '') = 'true' or coalesce(new.data->>'external', '') = 'true' then return new; end if;
  select coalesce(role in ('admin', 'staff'), false) into staff from public.profiles where id = auth.uid();
  if coalesce(staff, false) then return new; end if;
  dep := public.deposit_amount(public.tg_num(new.data->>'total'));
  if dep <= 0 then return new; end if;
  select coalesce(data, '{}'::jsonb) into st from public.records where collection = 'settings' and id = 'main';
  hrs := coalesce(nullif(public.tg_num(st->>'depositHours'), 0), 24);
  created := coalesce(nullif(public.tg_num(new.data->>'createdAt'), 0), extract(epoch from now()) * 1000)::bigint;
  new.data := new.data || jsonb_build_object('status', 'deposit', 'depositDue', dep, 'depositUntil', created + (hrs * 3600000)::bigint,
    'history', coalesce(new.data->'history', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', created, 'text', 'Chờ khách chuyển cọc ' || public.tg_money(dep))));
  return new;
end $$;
drop trigger if exists orders_deposit on public.records;
create trigger orders_deposit before insert on public.records for each row execute function public.orders_deposit_before();

-- Mỗi khi có đơn mới: dọn luôn các đơn quá hạn cọc
create or replace function public.orders_expire_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.collection = 'orders' then begin perform public.expire_deposits(); exception when others then raise warning 'expire_deposits: %', sqlerrm; end; end if;
  return null;
end $$;
drop trigger if exists orders_expire on public.records;
create trigger orders_expire after insert on public.records for each row execute function public.orders_expire_after();

-- Chạy định kỳ 15 phút (nếu bật được pg_cron; không được thì bỏ qua, vẫn còn các cách gọi ở trên)
do $$ begin
  begin
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname = 'll3d-expire-deposits';
    perform cron.schedule('ll3d-expire-deposits', '*/15 * * * *', 'select public.expire_deposits()');
  exception when others then raise notice 'Không bật được lịch tự hủy (pg_cron): % – web vẫn tự hủy khi có người mở trang', sqlerrm;
  end;
end $$;

-- KIỂM TRA (chạy riêng): select id, data->>'status', data->>'depositDue', data->'refund' from public.records where collection = 'orders' order by created_at desc limit 10;
