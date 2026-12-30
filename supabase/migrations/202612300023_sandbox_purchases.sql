-- An item removed and later re-added is a different line, even for the same product.
alter table unimate_shop.baskets add column cart_line uuid not null default gen_random_uuid();

create function unimate_shop.rotate_cart_line() returns trigger
language plpgsql set search_path=pg_catalog,pg_temp as $$
begin
  new.cart_line := gen_random_uuid();
  return new;
end $$;
revoke all on function unimate_shop.rotate_cart_line() from public,anon,authenticated;
create trigger rotate_cart_line before update of qty on unimate_shop.baskets
for each row when (old.qty > 0 and new.qty = 0) execute function unimate_shop.rotate_cart_line();

-- Existing receipts have no reliable item information and must never touch today's cart.
alter table unimate_shop.sandbox_payments add column cart_snapshot jsonb;
create table unimate_shop.sandbox_orders (
  id uuid primary key default gen_random_uuid(),
  invoice text not null references unimate_shop.sandbox_payments(invoice) on delete cascade,
  product uuid not null,
  title text not null,
  price integer not null check (price > 0),
  qty integer not null check (qty between 1 and 99),
  seller_name text not null,
  unique(invoice,product)
);
revoke all on unimate_shop.sandbox_orders from public,anon,authenticated;

create or replace function public.open_sepay_sandbox(p_buyer uuid, p_merchant text, p_quote jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare live_quote jsonb; total bigint; items int; code text; snapshot jsonb;
begin
  if public.is_active_user(p_buyer) is not true or nullif(trim(p_merchant),'') is null then
    raise exception 'forbidden';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_buyer::text,17));
  select jsonb_object_agg(p.id::text,jsonb_build_array(p.price,b.qty,p.title)),
         sum(p.price::bigint*b.qty),sum(b.qty),
         jsonb_agg(jsonb_build_object('product',p.id,'price',p.price,'qty',b.qty,
           'title',p.title,'line',b.cart_line,'seller_name',coalesce(u.display_name,'UniMate')))
    into live_quote,total,items,snapshot
    from baskets b join products p on p.id=b.product join categories c on c.id=p.category
    left join public.profiles u on u.id=p.seller
   where b.owner=p_buyer and b.qty>0
  having bool_and(p.state='live' and p.stock>=b.qty and c.active and p.seller is distinct from p_buyer
                  and (p.is_demo or public.is_active_user(p.seller) is true))
     and count(distinct p.is_demo)=1;
  if live_quote is null or live_quote is distinct from p_quote then raise exception 'stale_cart'; end if;
  insert into sandbox_payments(buyer,merchant,amount,units,cart_snapshot) values(p_buyer,p_merchant,total,items,snapshot)
    returning invoice into code;
  return jsonb_build_object('invoice',code,'amount',total);
end $$;
revoke all on function public.open_sepay_sandbox(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.open_sepay_sandbox(uuid,text,jsonb) to service_role;

-- Runs in the same transaction as the verified IPN and its single notification.
-- No seller fulfilment, stock movement, bank receipt or revenue for a sandbox payment.
create function unimate_shop.finalize_sandbox_cart() returns trigger
language plpgsql set search_path=pg_catalog,unimate_shop,pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.buyer::text,17));
  insert into sandbox_orders(invoice,product,title,price,qty,seller_name)
    select new.invoice,item.product,item.title,item.price,item.qty,item.seller_name
      from jsonb_to_recordset(new.cart_snapshot)
        as item(product uuid,title text,price int,qty int,seller_name text);

  update baskets b
     set qty=greatest(0,b.qty-item.qty), cart_line=gen_random_uuid()
    from jsonb_to_recordset(new.cart_snapshot) as item(product uuid,qty int,line uuid)
   where b.owner=new.buyer and b.product=item.product and b.cart_line=item.line and b.qty>0;
  return new;
end $$;
revoke all on function unimate_shop.finalize_sandbox_cart() from public,anon,authenticated;
create trigger finalize_sandbox_cart after update of paid_at on unimate_shop.sandbox_payments
for each row when (old.paid_at is null and new.paid_at is not null and new.cart_snapshot is not null)
execute function unimate_shop.finalize_sandbox_cart();

-- Keep read-only purchases out of seller and admin workflows. Both cart and orders
-- are read in one statement so a returning buyer cannot see only half of an IPN.
create function public.shop_with_purchases() returns jsonb
language sql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
  with board as materialized (select public.shop_read('shop') as data),
  purchases as (
    select jsonb_build_object(
      'id',o.id,'product',o.product,'title',o.title,'price',o.price,'qty',o.qty,
      'method','sandbox','state','accepted','sandbox_invoice',o.invoice,
      'created_at',p.paid_at,'paid_at',p.paid_at,'completed_at',null,'meeting','',
      'buyer',p.buyer,'buyerName',u.display_name,'seller',null,'sellerName',o.seller_name,
      'timeline',jsonb_build_array(jsonb_build_object('at',p.paid_at,'label','SePay · Xác nhận thành công'))
    ) as item
    from sandbox_payments p join sandbox_orders o on o.invoice=p.invoice
    join public.profiles u on u.id=p.buyer
    where p.buyer=auth.uid() and p.paid_at is not null
    union all
    select jsonb_array_elements(data->'orders') from board
  )
  select jsonb_set(data,'{orders}',coalesce(
    (select jsonb_agg(item order by (item->>'created_at')::timestamptz desc,item->>'id') from purchases),
    '[]'::jsonb)) from board;
$$;
revoke all on function public.shop_with_purchases() from public,anon;
grant execute on function public.shop_with_purchases() to authenticated;
notify pgrst,'reload schema';
