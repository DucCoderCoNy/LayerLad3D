-- 015: TỰ XÁC NHẬN CHUYỂN KHOẢN QUA SEPAY (tài khoản MB Bank của shop)
-- Cách chạy: Supabase → SQL Editor → New query → dán toàn bộ file → Run. Chạy lại nhiều lần vẫn an toàn.
-- Cần chạy trước: 006_telegram.sql (bảng app_secrets, tg_send), 008, 012 (đặt cọc), 014.
--
-- Luồng: khách chuyển khoản → SePay thấy tiền vào MB Bank → gọi https://<tên miền>/api/sepay (worker/index.js trên Cloudflare)
--   → worker chuyển nguyên văn sang hàm sepay_webhook() bên dưới (dùng khóa công khai anon, KHÔNG dùng service_role)
--   → hàm kiểm tra khóa API, tìm mã đơn trong nội dung chuyển khoản, ghi khoản thu vào đơn:
--       • đơn "Chờ đặt cọc" nhận đủ cọc → chuyển sang "Mới" (giống bấm "Đã nhận cọc" trong Admin)
--       • đơn khác → cộng vào số đã thu (đủ tiền = "Đã thanh toán")
--       • không tìm thấy đơn / đơn đã hủy → lưu vào "Tiền vào chưa khớp đơn" để shop tự xử lý
--   → báo Telegram. Mỗi giao dịch SePay chỉ được ghi 1 lần (SePay gửi lại nhiều lần cũng không cộng trùng).
-- Mọi giao dịch được lưu ở bộ sưu tập 'banktx' (id = 'sp-' + mã giao dịch SePay).

create table if not exists public.app_secrets (key text primary key, value jsonb not null default '{}'::jsonb, updated_at timestamptz not null default now());
alter table public.app_secrets enable row level security;
revoke all on table public.app_secrets from anon, authenticated;

-- 1) Quyền thành viên: thêm bộ sưu tập banktx (Bán hàng, Tài chính) – giống COL_AREAS trong src/lib/perms.js
create or replace function public.rec_areas(col text, op text) returns text[] language sql immutable as $$
  select case col
    when 'orders' then array['sales','workshop']
    when 'requests' then array['sales']
    when 'customers' then array['sales']
    when 'promos' then array['sales']
    when 'banktx' then array['sales','finance']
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

-- 2) Hàm phụ
create or replace function public.sepay_cfg() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select value from public.app_secrets where key = 'sepay'), '{}'::jsonb) $$;
-- n phần tử cuối của mảng json (giữ lịch sử / khoản thu tối đa 50 dòng như trên web)
create or replace function public.jarr_tail(a jsonb, n int) returns jsonb language sql immutable as $$
  select coalesce(jsonb_agg(e order by i), '[]'::jsonb) from jsonb_array_elements(coalesce(a, '[]'::jsonb)) with ordinality t(e, i) where i > jsonb_array_length(coalesce(a, '[]'::jsonb)) - n $$;

-- 3) Admin: xem trạng thái / tạo khóa mới / tắt
create or replace function public.sepay_admin_get() returns jsonb language plpgsql stable security definer set search_path = public as $$
declare c jsonb := public.sepay_cfg();
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  return (c - 'key') || jsonb_build_object('hasKey', coalesce(c->>'key', '') <> '', 'keyTail', right(coalesce(c->>'key', ''), 4));
end $$;

-- Tạo khóa API mới (khóa cũ hết hiệu lực ngay). p_off = true → xóa khóa, ngưng nhận tin từ SePay. Khóa đầy đủ chỉ trả về đúng 1 lần lúc tạo.
create or replace function public.sepay_admin_key(p_off boolean default false) returns jsonb language plpgsql security definer set search_path = public as $$
declare k text := case when p_off then '' else replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '') end;
begin
  if not public.is_admin() then raise exception 'Chỉ admin'; end if;
  insert into public.app_secrets(key, value) values ('sepay', jsonb_build_object('key', k, 'keyAt', (extract(epoch from now()) * 1000)::bigint))
    on conflict (key) do update set value = public.app_secrets.value || excluded.value, updated_at = now();
  return jsonb_build_object('key', k);
end $$;

-- 4) Nhận tin từ SePay (worker gọi). Trả {success: true} khi đã nhận (kể cả tin trùng / tiền ra / không khớp đơn) để SePay không gửi lại.
create or replace function public.sepay_webhook(p_auth text, p_body jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb := public.sepay_cfg(); now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
  txid text; amt numeric; content text; clean text; myacct text; ref text; n int;
  o jsonb; oid text; prev text; paid numeric; total numeric; due numeric; st text; hist jsonb;
  state text := 'matched'; note text := ''; tg text := '';
begin
  if coalesce(c->>'key', '') = '' or regexp_replace(coalesce(p_auth, ''), '^\s*apikey\s+', '', 'i') <> (c->>'key') then
    update public.app_secrets set value = value || jsonb_build_object('lastBad', now_ms), updated_at = now()
      where key = 'sepay' and coalesce(public.tg_num(value->>'lastBad'), 0) < now_ms - 60000;
    return jsonb_build_object('success', false, 'error', 'Sai khóa API');
  end if;
  if jsonb_typeof(p_body) <> 'object' or coalesce(p_body->>'id', '') = '' then return jsonb_build_object('success', false, 'error', 'Thiếu mã giao dịch'); end if;

  txid := left(p_body->>'id', 40);
  amt := round(coalesce(public.tg_num(p_body->>'transferAmount'), 0));
  content := left(coalesce(p_body->>'content', ''), 500);
  ref := nullif(left(coalesce(p_body->>'referenceCode', ''), 60), '');
  insert into public.records(collection, id, data) values ('banktx', 'sp-' || txid, jsonb_build_object(
      't', now_ms, 'src', 'sepay', 'txId', txid, 'at', left(coalesce(p_body->>'transactionDate', ''), 30), 'amount', amt,
      'type', coalesce(p_body->>'transferType', 'in'), 'content', content, 'code', left(coalesce(p_body->>'code', ''), 60), 'ref', ref,
      'gateway', left(coalesce(p_body->>'gateway', ''), 40), 'account', left(coalesce(nullif(p_body->>'subAccount', ''), p_body->>'accountNumber', ''), 30), 'state', 'new'))
    on conflict (collection, id) do nothing;
  get diagnostics n = row_count;
  update public.app_secrets set value = value || jsonb_build_object('last', now_ms, 'lastTx', txid), updated_at = now() where key = 'sepay';
  if n = 0 then return jsonb_build_object('success', true, 'dup', true); end if; -- SePay gửi lại giao dịch đã ghi → bỏ qua

  <<work>> begin
    if coalesce(p_body->>'transferType', 'in') <> 'in' or amt <= 0 then state := 'out'; note := 'Tiền ra – không xử lý'; exit work; end if;

    -- Chỉ nhận tiền vào đúng tài khoản đã khai ở Cài đặt → Thanh toán (tránh SePay nối thêm tài khoản khác)
    select regexp_replace(coalesce(data->>'bankAccount', ''), '\D', '', 'g') into myacct from public.records where collection = 'settings' and id = 'main';
    if coalesce(myacct, '') <> '' and regexp_replace(coalesce(p_body->>'accountNumber', ''), '\D', '', 'g') not in ('', myacct)
       and regexp_replace(coalesce(p_body->>'subAccount', ''), '\D', '', 'g') <> myacct then
      state := 'other'; note := 'Tiền vào tài khoản khác (không phải STK ở Cài đặt) – không xử lý'; exit work;
    end if;

    -- Tìm mã đơn trong nội dung CK (bỏ dấu cách/ký tự lạ: "DHABC12XYZ COC", "dhabc12xyzcoc", "MBVCB.123.DHABC12XYZ" đều nhận)
    clean := upper(regexp_replace(coalesce(p_body->>'code', '') || ' ' || content, '[^A-Za-z0-9]', '', 'g'));
    select id, data into oid, o from public.records
      where collection = 'orders' and id ~ '^DH[A-Z0-9]{5,}$' and strpos(clean, id) > 0
      order by coalesce(data->>'status', '') = 'cancelled', length(id) desc, created_at desc limit 1 for update;
    if oid is null then
      state := 'unmatched'; note := 'Không thấy mã đơn trong nội dung chuyển khoản';
      tg := '⚠️ <b>Tiền vào chưa khớp đơn: ' || public.tg_money(amt) || '</b>' || E'\nNội dung: ' || public.tg_esc(left(content, 200)) || E'\nVào Admin → Đơn hàng để gán cho đơn.';
      exit work;
    end if;
    prev := coalesce(o->>'status', 'new');
    if prev = 'cancelled' then
      state := 'unmatched'; note := 'Đơn ' || oid || ' đã hủy – cần hoàn tiền cho khách hoặc khôi phục đơn';
      tg := '⚠️ <b>Đơn đã hủy vừa nhận ' || public.tg_money(amt) || '</b>' || E'\nĐơn ' || oid || ' – ' || public.tg_esc(o->'customer'->>'name') || E'\nKiểm tra: hoàn tiền cho khách hoặc khôi phục đơn.';
      exit work;
    end if;

    -- Ghi khoản thu (giống addPayment trong src/lib/receivables.js)
    paid := case when o->>'paidAmount' is not null then public.tg_num(o->>'paidAmount')
                 when coalesce(o->>'payStatus', '') = 'paid' or o->>'paid' = 'true' then public.tg_num(o->>'total') else 0 end + amt;
    total := public.tg_num(o->>'total');
    st := case when total > 0 and paid >= total then 'paid' when paid > 0 then 'partial' else 'unpaid' end;
    due := coalesce(public.tg_num(o->>'depositDue'), 0);
    hist := coalesce(o->'history', '[]'::jsonb);
    if prev = 'deposit' and paid >= due then -- giống nút "Đã nhận cọc" (gotDeposit trong AdminOrders.jsx)
      hist := hist || jsonb_build_array(jsonb_build_object('t', now_ms, 'text', 'Trạng thái: Chờ đặt cọc → Mới'),
                                        jsonb_build_object('t', now_ms, 'text', 'Đã nhận cọc ' || public.tg_money(amt) || ' (chuyển khoản – SePay tự xác nhận)'));
      o := o || jsonb_build_object('status', 'new', 'stAt', coalesce(o->'stAt', '{}'::jsonb) || jsonb_build_object('new', now_ms));
      note := 'Đã nhận cọc – đơn chuyển sang Mới';
    elsif prev = 'deposit' then
      hist := hist || jsonb_build_array(jsonb_build_object('t', now_ms, 'text', 'Nhận ' || public.tg_money(amt) || ' chuyển khoản (SePay) – chưa đủ cọc ' || public.tg_money(due) || ', còn thiếu ' || public.tg_money(due - paid)));
      note := 'Chưa đủ tiền cọc (thiếu ' || public.tg_money(due - paid) || ')';
    else
      hist := hist || jsonb_build_array(jsonb_build_object('t', now_ms, 'text', 'Thu ' || public.tg_money(amt) || ' (Chuyển khoản) – SePay tự xác nhận'));
      note := case when st = 'paid' then 'Đã thanh toán đủ' else 'Thu một phần (còn ' || public.tg_money(greatest(0, total - paid)) || ')' end;
    end if;
    o := o || jsonb_build_object(
      'payments', public.jarr_tail(coalesce(o->'payments', '[]'::jsonb) || jsonb_build_array(jsonb_build_object('t', now_ms, 'amount', amt, 'method', 'bank', 'note', 'SePay tự xác nhận' || coalesce(' · ' || ref, ''), 'tx', 'sp-' || txid)), 50),
      'paidAmount', paid, 'payStatus', st, 'paid', st = 'paid', 'history', public.jarr_tail(hist, 50));
    update public.records set data = o, updated_at = now() where collection = 'orders' and id = oid;
    tg := '💰 <b>Đã nhận ' || public.tg_money(amt) || '</b> (chuyển khoản)' || E'\nĐơn ' || oid || ' – ' || public.tg_esc(o->'customer'->>'name') || E'\n' || note;
  end;

  update public.records set data = data || jsonb_build_object('state', state, 'note', note, 'orderId', oid), updated_at = now()
    where collection = 'banktx' and id = 'sp-' || txid;
  if tg <> '' then
    begin perform public.tg_send(tg); exception when others then raise warning 'Telegram: %', sqlerrm; end; -- lỗi Telegram không làm hỏng việc ghi tiền
  end if;
  return jsonb_build_object('success', true, 'state', state, 'order', oid);
end $$;

-- 5) Trang "Đặt hàng thành công" của khách chưa đăng nhập hỏi xem shop đã nhận tiền chưa (chỉ trả trạng thái, không có thông tin khách)
create or replace function public.order_pay_state(p_id text) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('status', data->>'status', 'payStatus', data->>'payStatus', 'paidAmount', data->'paidAmount', 'paid', data->'paid', 'stAt', data->'stAt')
  from public.records where collection = 'orders' and id = p_id and length(coalesce(p_id, '')) >= 8 $$;

revoke all on function public.sepay_cfg() from public, anon, authenticated;
revoke all on function public.jarr_tail(jsonb, int) from public, anon, authenticated;
revoke all on function public.sepay_admin_get() from public, anon;
revoke all on function public.sepay_admin_key(boolean) from public, anon;
grant execute on function public.sepay_admin_get() to authenticated;
grant execute on function public.sepay_admin_key(boolean) to authenticated;
revoke all on function public.sepay_webhook(text, jsonb) from public;
grant execute on function public.sepay_webhook(text, jsonb) to anon, authenticated;
revoke all on function public.order_pay_state(text) from public;
grant execute on function public.order_pay_state(text) to anon, authenticated;

-- KIỂM TRA (chạy riêng): select id, data->>'amount', data->>'state', data->>'orderId', data->>'note' from public.records where collection = 'banktx' order by created_at desc limit 20;
