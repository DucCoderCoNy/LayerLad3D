-- 021: Sửa lỗi của 019 – sản phẩm thường (lưu combo = [] rỗng) bị trigger combo_sync đặt tồn kho về 0 mỗi khi đổi kho
-- (thẻ sản phẩm hiện "Hết hàng" dù phân loại còn hàng). Chỉ sản phẩm có combo thật (≥ 1 món) mới tính lại tồn kho.
-- Sau đó khôi phục tồn kho đã bị đặt về 0: có phân loại → cộng tồn kho các phân loại; không phân loại → lấy số > 0 gần nhất trong lịch sử 30 ngày (009).
-- Chạy lại nhiều lần không sao.

create or replace function public.combo_sync_after() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if pg_trigger_depth() > 1 then return null; end if;
  if tg_op = 'UPDATE' and old.data->'stock' is not distinct from new.data->'stock' and old.data->'active' is not distinct from new.data->'active'
     and old.data->'combo' is not distinct from new.data->'combo' then return null; end if;
  update public.records r set data = jsonb_set(r.data, '{stock}', to_jsonb(public.combo_stock(r.data))), updated_at = now()
   where r.collection = 'products' and jsonb_typeof(r.data->'combo') = 'array' and jsonb_array_length(r.data->'combo') > 0
     and (r.id = new.id or exists(select 1 from jsonb_array_elements(r.data->'combo') c where c->>'id' = new.id))
     and r.data->'stock' is distinct from to_jsonb(public.combo_stock(r.data));
  return null;
end $$;

-- Khôi phục tồn kho bị đặt về 0 – bảng kết quả liệt kê sản phẩm đã sửa
with bad as (
  select r.id,
    case when jsonb_typeof(r.data->'variants') = 'array' and jsonb_array_length(r.data->'variants') > 0
      then (select coalesce(sum(greatest(0, floor(public.ll_num(v->>'stock')))), 0) from jsonb_array_elements(r.data->'variants') v)
      else (select public.ll_num(h.data->>'stock') from public.records_history h
             where h.collection = 'products' and h.id = r.id and public.ll_num(h.data->>'stock') > 0 order by h.changed_at desc limit 1)
    end::int fix
  from public.records r
  where r.collection = 'products' and jsonb_typeof(r.data->'combo') = 'array' and jsonb_array_length(r.data->'combo') = 0
    and public.ll_num(r.data->>'stock') <= 0
)
update public.records r set data = jsonb_set(r.data, '{stock}', to_jsonb(b.fix)), updated_at = now()
  from bad b where r.collection = 'products' and r.id = b.id and b.fix > 0
returning r.data->>'name' as "Sản phẩm", b.fix as "Tồn kho đã khôi phục";
