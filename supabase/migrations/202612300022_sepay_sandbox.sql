-- Gateway Sandbox never writes orders, inventory, seller balances or bank transfers.
create table unimate_shop.sandbox_payments (
  invoice text primary key default ('UMTEST' || upper(left(replace(gen_random_uuid()::text, '-', ''), 20))),
  buyer uuid not null references public.profiles(id) on delete cascade,
  merchant text not null,
  amount bigint not null check (amount > 0),
  units integer not null check (units > 0),
  created_at timestamptz not null default clock_timestamp(),
  paid_at timestamptz,
  gateway_order text unique,
  gateway_transaction text unique
);
revoke all on unimate_shop.sandbox_payments from public, anon, authenticated;
create index sandbox_buyer on unimate_shop.sandbox_payments(buyer, created_at desc);

-- Recompute the quote from the signed-in buyer's current basket. The client never sets the amount.
create function public.open_sepay_sandbox(p_buyer uuid, p_merchant text, p_quote jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare live_quote jsonb; total bigint; items int; code text;
begin
  if public.is_active_user(p_buyer) is not true or nullif(trim(p_merchant),'') is null then
    raise exception 'forbidden';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_buyer::text,17));
  select jsonb_object_agg(p.id::text,jsonb_build_array(p.price,b.qty,p.title)),
         sum(p.price::bigint*b.qty),sum(b.qty)
    into live_quote,total,items
    from baskets b join products p on p.id=b.product join categories c on c.id=p.category
   where b.owner=p_buyer and b.qty>0
  having bool_and(p.state='live' and p.stock>=b.qty and c.active and p.seller is distinct from p_buyer
                  and (p.is_demo or public.is_active_user(p.seller) is true))
     and count(distinct p.is_demo)=1;
  if live_quote is null or live_quote is distinct from p_quote then raise exception 'stale_cart'; end if;
  insert into sandbox_payments(buyer,merchant,amount,units) values(p_buyer,p_merchant,total,items)
    returning invoice into code;
  return jsonb_build_object('invoice',code,'amount',total);
end $$;
revoke all on function public.open_sepay_sandbox(uuid,text,jsonb) from public, anon, authenticated;
grant execute on function public.open_sepay_sandbox(uuid,text,jsonb) to service_role;

create function public.confirm_sepay_sandbox(p_invoice text,p_merchant text,p_amount bigint,p_order text,p_transaction text)
returns text language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare attempt sandbox_payments;
begin
  select * into attempt from sandbox_payments where invoice=p_invoice and merchant=p_merchant for update;
  if not found or attempt.amount is distinct from p_amount or nullif(trim(p_order),'') is null
     or nullif(trim(p_transaction),'') is null then return 'mismatch'; end if;
  if attempt.paid_at is not null then
    return case when attempt.gateway_order=p_order and attempt.gateway_transaction=p_transaction
      then 'duplicate' else 'mismatch' end;
  end if;
  if attempt.created_at + interval '15 minutes' <= clock_timestamp() then return 'expired'; end if;
  begin
    update sandbox_payments set paid_at=clock_timestamp(),gateway_order=p_order,gateway_transaction=p_transaction
     where invoice=p_invoice;
  exception when unique_violation then return 'mismatch';
  end;
  insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
    values(attempt.buyer,'market_order','SePay Sandbox · Thanh toán thử thành công',
      attempt.amount || ' đ · Mô phỏng, không thu tiền hay giao hàng.',
      '/market?orders=buy&sandbox=' || p_invoice,jsonb_build_object('sandbox_invoice',p_invoice));
  return 'paid';
end $$;
revoke all on function public.confirm_sepay_sandbox(text,text,bigint,text,text) from public, anon, authenticated;
grant execute on function public.confirm_sepay_sandbox(text,text,bigint,text,text) to service_role;

create function public.read_sepay_sandbox(p_invoice text default null)
returns jsonb language sql stable security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
  select jsonb_build_object('invoice',invoice,'amount',amount,'units',units,'created_at',created_at,
    'status',case when paid_at is not null then 'paid'
                  when created_at + interval '15 minutes' <= now() then 'expired' else 'pending' end)
    from sandbox_payments where buyer=auth.uid() and public.is_active_user()
    and (p_invoice is null or invoice=p_invoice) order by created_at desc limit 1;
$$;
revoke all on function public.read_sepay_sandbox(text) from public, anon;
grant execute on function public.read_sepay_sandbox(text) to authenticated;
notify pgrst, 'reload schema';
