-- 020: Báo cáo Telegram tuần / tháng cộng thêm "Tiền từ sàn" (Shopee / TikTok Shop, bộ sưu tập mkt).
-- Doanh thu = đơn bán hàng + tiền sàn thực trả trong kỳ (theo ngày sàn trả tiền); thêm dòng 🛒 Tiền từ sàn. Chạy lại nhiều lần không sao.
create or replace function public.tg_period_text(d1 date, d2 date, label text) returns text language plpgsql stable security definer set search_path = public as $$
declare p1 date := d1 - (d2 - d1 + 1); p2 date := d1 - 1; n int; rev numeric; pn int; prev numeric; top text; nnew int; nback int; ncan int; uv numeric; promo text; msp numeric; mtt numeric; mn int; mprev numeric;
  site text := rtrim(coalesce(public.tg_cfg()->>'site', ''), '/');
begin
  select count(*), coalesce(sum(public.tg_num(data->>'total')), 0) into n, rev from public.records
   where collection = 'orders' and coalesce(data->>'status', '') not in ('cancelled', 'deposit') and public.tg_day(data->>'createdAt') between d1 and d2;
  select count(*), coalesce(sum(public.tg_num(data->>'total')), 0) into pn, prev from public.records
   where collection = 'orders' and coalesce(data->>'status', '') not in ('cancelled', 'deposit') and public.tg_day(data->>'createdAt') between p1 and p2;
  -- Tiền từ sàn (bộ sưu tập mkt, nhập ở Tài chính → Tiền từ sàn): tiền sàn thực trả theo ngày sàn trả tiền
  select coalesce(sum(public.tg_num(data->>'net')) filter (where data->>'ch' = 'Shopee'), 0), coalesce(sum(public.tg_num(data->>'net')) filter (where data->>'ch' = 'TikTok Shop'), 0), count(*)
    into msp, mtt, mn from public.records where collection = 'mkt' and data->>'date' between d1::text and d2::text;
  select coalesce(sum(public.tg_num(data->>'net')), 0) into mprev from public.records where collection = 'mkt' and data->>'date' between p1::text and p2::text;
  rev := rev + msp + mtt; prev := prev + mprev;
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
    || case when mn > 0 then E'\n🛒 Tiền từ sàn: Shopee <b>' || public.tg_money(msp) || '</b> · TikTok <b>' || public.tg_money(mtt) || '</b> (' || mn || ' đơn)' else '' end
    || E'\n📦 Đơn: <b>' || n || '</b>' || case when pn > 0 then ' (kỳ trước ' || pn || ')' else '' end || case when n > 0 then ' · TB ' || public.tg_money((rev - msp - mtt) / n) || '/đơn' else '' end
    || case when ncan > 0 then E'\n❌ Đơn hủy: ' || ncan else '' end
    || E'\n👥 Khách mới: <b>' || coalesce(nnew, 0) || '</b> · Khách quay lại: <b>' || coalesce(nback, 0) || '</b>'
    || E'\n👀 Lượt khách vào web: <b>' || uv::int || '</b>' || case when uv > 0 then ' · Tỷ lệ mua ' || round(n * 100.0 / uv, 1) || '%' else '' end
    || coalesce(E'\n🎟️ Mã dùng nhiều nhất: ' || public.tg_esc(promo), '')
    || coalesce(E'\n🏆 Bán chạy:\n' || top, E'\n🏆 Chưa bán được món nào')
    || case when site <> '' then E'\n👉 ' || site || '/admin/insights' else '' end;
end $$;
revoke all on function public.tg_period_text(date, date, text) from public, anon, authenticated;
