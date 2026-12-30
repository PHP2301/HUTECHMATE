-- No bank secrets, account numbers or raw webhook payloads are stored in the shop.
alter table unimate_shop.orders
  drop constraint orders_method_check,
  add constraint orders_method_check check (method in ('cod','demo','sepay')),
  add column payment_code text unique,
  add column payment_target text,
  add column expires_at timestamptz,
  add column paid_at timestamptz,
  add column payment_issue text,
  add constraint order_payment_fields check (
    (method='sepay' and payment_code is not null and payment_target is not null and expires_at is not null
     and payment_code ~ '^UM[A-F0-9]{12}$' and payment_target ~ '^[0-9a-f]{64}$'
     and (state not in ('accepted','done') or paid_at is not null)
     and (state <> 'cancelled' or paid_at is null))
    or (method <> 'sepay' and payment_code is null and payment_target is null and expires_at is null
        and paid_at is null and payment_issue is null)
  );
create index sepay_expiry on unimate_shop.orders(expires_at)
  where method='sepay' and paid_at is null and state='pending';

create table unimate_shop.transfers (
  transaction_id text primary key,
  target text not null,
  reference text,
  received_at timestamptz not null default clock_timestamp(),
  transferred_at timestamptz not null,
  settled_at timestamptz,
  settled_by uuid references public.profiles(id),
  settlement_ref text check(length(settlement_ref) between 3 and 80),
  reviewed_at timestamptz,
  reviewed_by uuid references public.profiles(id),
  review_ref text check(length(review_ref) between 3 and 80),
  amount bigint not null check(amount>0),
  code text,
  purchase uuid references unimate_shop.orders(id),
  outcome text not null check(outcome in
    ('paid','underpaid','overpaid','unknown','expired','cancelled','already_paid','wrong_target','time_mismatch','review'))
);
revoke all on unimate_shop.transfers from public,anon,authenticated;
create unique index sepay_reference on unimate_shop.transfers(target, reference) where reference is not null;
create unique index sepay_one_payment on unimate_shop.transfers(purchase) where outcome='paid';
create index sepay_history on unimate_shop.transfers(received_at desc);

-- The existing checkout cannot supply the mandatory server-issued payment fields.
-- The existing order RPC cannot accept unpaid orders or cancel a paid order.
create function public.expire_shop_payments() returns integer
language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare item record; affected int:=0;
begin
 for item in select id,product,qty from orders where method='sepay' and paid_at is null
    and state='pending' and expires_at <= clock_timestamp() order by product,id limit 200 for update skip locked
 loop
    update products set stock=stock+item.qty where id=item.product;
    update orders set state='cancelled',payment_issue='expired' where id=item.id;
    affected:=affected+1;
 end loop;
 return affected;
end $$;
revoke all on function public.expire_shop_payments() from public,anon,authenticated;
grant execute on function public.expire_shop_payments() to service_role;

create function public.checkout_sepay(p_buyer uuid,p_target text,p_quote jsonb,p_meeting text)
returns void language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare line record; p products; n int:=0; stamp timestamptz;
begin
 if public.is_active_user(p_buyer) is not true or jsonb_typeof(p_quote) is distinct from 'object'
    or length(trim(p_meeting)) not between 5 and 180 then raise exception 'invalid_checkout'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_buyer::text,17));
 for line in select * from baskets where owner=p_buyer and qty>0 order by product loop
   select * into strict p from products where id=line.product for update;
   if p.is_demo or p.state<>'live' or p.seller=p_buyer or p.stock<line.qty or public.is_active_user(p.seller) is not true
      or not exists(select from categories where id=p.category and active)
      or (p_quote->(p.id::text)) is distinct from jsonb_build_array(p.price,line.qty,p.title)
      then raise exception 'stale_cart'; end if;
   update products set stock=stock-line.qty where id=p.id;
   stamp:=clock_timestamp();
   insert into orders(buyer,product,title,price,qty,meeting,method,payment_code,payment_target,created_at,expires_at)
   values(p_buyer,p.id,p.title,p.price,line.qty,trim(p_meeting),'sepay',
     'UM'||upper(left(replace(gen_random_uuid()::text,'-',''),12)),p_target,stamp,stamp+interval '15 minutes');
   n:=n+1;
 end loop;
 if n=0 or n<>(select count(*) from jsonb_object_keys(p_quote)) then raise exception 'stale_cart'; end if;
 update baskets set qty=0 where owner=p_buyer;
end $$;
revoke all on function public.checkout_sepay(uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.checkout_sepay(uuid,text,jsonb,text) to service_role;

-- Lock the order, then record the bank event and payment in one transaction.
-- Replayed IDs/references cannot credit a second order or generate extra notifications.
create function public.record_sepay_transfer(p_transaction text,p_reference text,p_target text,
  p_amount bigint,p_code text,p_when timestamptz) returns text
language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare o orders; result text; stamp timestamptz; vendor uuid; description text;
begin
 select * into o from orders where method='sepay' and payment_code=p_code for update;
 stamp:=clock_timestamp();
 result:=case
   when o.id is null then 'unknown'
   when o.payment_target<>p_target then 'wrong_target'
   when o.paid_at is not null then 'already_paid'
   when o.state='cancelled' and o.payment_issue is distinct from 'expired' then 'cancelled'
   when stamp>=o.expires_at or p_when>=o.expires_at or o.state='cancelled' then 'expired'
   when p_when<date_trunc('second',o.created_at) or p_when>stamp+interval '30 seconds' then 'time_mismatch'
   when o.payment_issue is not null then 'review'
   when p_amount<o.price::bigint*o.qty then 'underpaid'
   when p_amount>o.price::bigint*o.qty then 'overpaid'
   else 'paid' end;
 insert into transfers(transaction_id,reference,target,amount,code,transferred_at,purchase,outcome)
 values(p_transaction,nullif(trim(p_reference),''),p_target,p_amount,p_code,p_when,o.id,result)
 on conflict do nothing;
 if not found then return 'duplicate'; end if;

 if result='paid' then
   update orders set paid_at=stamp where id=o.id;
   description:='Đã thanh toán SePay';
 elsif result in ('underpaid','overpaid','time_mismatch') then
   update orders set payment_issue=result where id=o.id;
   description:=case result when 'underpaid' then 'Chuyển thiếu tiền'
      when 'overpaid' then 'Chuyển thừa tiền' else 'Cần đối soát thời gian' end;
 elsif result='expired' and o.state='pending' then
   update products set stock=stock+o.qty where id=o.product;
   update orders set state='cancelled',payment_issue='expired' where id=o.id;
   description:='Tiền đến sau hạn';
 end if;
 if description is not null then
   select seller into vendor from products where id=o.product;
   insert into history(purchase,product,label,subject) values(o.id,o.product,description,o.title);
   insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
   select who,'market_order','Đơn #'||left(o.id::text,8)||' · '||description,
     o.title||' · '||p_amount||' đ',
     case when who=o.buyer then '/market?orders=buy' else '/market?orders=sell' end,
     jsonb_build_object('order_id',o.id)
   from unnest(array[o.buyer,vendor]) who where who is not null;
 end if;
 return result;
end $$;
revoke all on function public.record_sepay_transfer(text,text,text,bigint,text,timestamptz) from public,anon,authenticated;
grant execute on function public.record_sepay_transfer(text,text,text,bigint,text,timestamptz) to service_role;

-- Administrators only record an already completed bank transfer, never initiate a payment.
create function public.record_seller_settlement(p_transaction text,p_ref text)
returns void language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare sale uuid; vendor uuid;
begin
 if public.is_active_user() is not true or public.is_admin() is not true or p_ref is null
    or trim(p_ref) !~ '^[a-zA-Z0-9._/-]{3,80}$' then raise exception 'forbidden'; end if;
 update transfers t set settled_at=clock_timestamp(),settled_by=auth.uid(),settlement_ref=trim(p_ref)
 from orders o join products p on p.id=o.product
 where t.transaction_id=p_transaction and t.outcome='paid' and t.purchase=o.id
   and o.state='done' and o.paid_at is not null and t.settled_at is null
 returning o.id,p.seller into sale,vendor;
 if not found then raise exception 'not_payable'; end if;
 insert into history(actor,purchase,label,subject)
 values(auth.uid(),sale,'Đã trả người bán','SePay #'||p_transaction);
 insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
 values(vendor,'market_order','Đơn #'||left(sale::text,8),'Quản trị viên đã ghi nhận trả tiền cho bạn. Hãy đối chiếu tài khoản.',
   '/market?orders=sell',jsonb_build_object('order_id',sale));
end $$;
revoke all on function public.record_seller_settlement(text,text) from public,anon;
grant execute on function public.record_seller_settlement(text,text) to authenticated;

-- Closing a reconciliation case never marks an order as paid or moves money.
create function public.close_sepay_review(p_transaction text,p_ref text)
returns void language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
begin
 if public.is_active_user() is not true or public.is_admin() is not true or p_ref is null
    or trim(p_ref) !~ '^[a-zA-Z0-9._/-]{3,80}$' then raise exception 'forbidden'; end if;
 update transfers set reviewed_at=clock_timestamp(),reviewed_by=auth.uid(),review_ref=trim(p_ref)
 where transaction_id=p_transaction and outcome<>'paid' and reviewed_at is null;
 if not found then raise exception 'not_in_review'; end if;
 insert into history(actor,label,subject) values(auth.uid(),'Đã đối soát','SePay #'||p_transaction);
end $$;
revoke all on function public.close_sepay_review(text,text) from public,anon;
grant execute on function public.close_sepay_review(text,text) to authenticated;

create function public.sepay_history(p_page int default 0,p_filter text default 'all',p_query text default '')
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
begin
 if public.is_active_user() is not true or public.is_admin() is not true then raise exception 'forbidden'; end if;
 return (select coalesce(jsonb_agg(rowdata order by rowdata.received_at desc,rowdata.transaction_id),'[]') from (
   select t.transaction_id,t.reference,t.amount,t.outcome,t.purchase,t.code,t.received_at,t.transferred_at,
     o.title,o.price::bigint*o.qty as expected,o.state,p.seller,u.display_name as seller_name,
     t.settled_at,t.settlement_ref,t.reviewed_at,t.review_ref
   from transfers t left join orders o on o.id=t.purchase
   left join products p on p.id=o.product left join public.profiles u on u.id=p.seller
   where (p_filter='all' or (p_filter='review' and t.outcome<>'paid' and t.reviewed_at is null)
      or (p_filter='reviewed' and t.reviewed_at is not null)
      or (p_filter='due' and t.outcome='paid' and o.state='done' and t.settled_at is null)
      or (p_filter='settled' and t.settled_at is not null))
     and strpos(lower(concat_ws(' ',t.transaction_id,t.code,t.reference,t.purchase,p.seller,u.display_name,t.settlement_ref,t.review_ref)),lower(trim(p_query)))>0
   order by t.received_at desc,t.transaction_id limit 11 offset greatest(0,p_page)::bigint*10
 ) rowdata);
end $$;
revoke all on function public.sepay_history(int,text,text) from public,anon;
grant execute on function public.sepay_history(int,text,text) to authenticated;

-- The browser only needs to reload the catalogue when an observed order changes.
create function public.sepay_changed(p_pending jsonb)
returns boolean language sql stable security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
 select public.is_active_user() and exists(
   select from jsonb_each_text(p_pending) watched
   join orders o on o.id=watched.key::uuid
   join products p on p.id=o.product
   where o.method='sepay' and (auth.uid() in (o.buyer,p.seller) or public.is_admin())
   and (o.state<>'pending' or o.paid_at is not null or o.expires_at<=now()
        or o.payment_issue is distinct from watched.value)
 );
$$;
revoke all on function public.sepay_changed(jsonb) from public,anon;
grant execute on function public.sepay_changed(jsonb) to authenticated;

-- Supabase Cron can release stock even while no clients are open.
-- A lazy sweep in the application also covers installations without pg_cron.
do $$
begin
 if exists(select from pg_extension where extname='pg_cron') then
   perform cron.schedule('unimate-sepay-expiry','* * * * *','select public.expire_shop_payments()');
 end if;
end $$;
create or replace function unimate_shop.log_order() returns trigger language plpgsql security definer
 set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare vendor uuid; label_vi text;
begin
 select seller into vendor from products where id=new.product;
 label_vi:=case new.state when 'accepted' then 'Đã xác nhận' when 'cancelled' then case when new.payment_issue='expired' then 'Hết hạn thanh toán' else 'Đã hủy' end
 when 'done' then 'Đã nhận hàng' else case when new.method='sepay' then 'Chờ thanh toán SePay' else 'Chờ xác nhận' end end;
 if new.method='demo' then label_vi:=label_vi||' · Ví thử, không thu tiền'; end if;
 insert into history(actor,purchase,product,label,subject) values(auth.uid(),new.id,new.product,label_vi,new.title);
 insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
 select who,'market_order','Đơn #'||left(new.id::text,8)||' · '||label_vi,new.title||' × '||new.qty,
 case when who=new.buyer then '/market?orders=buy' else '/market?orders=sell' end,
 jsonb_build_object('order_id',new.id)
 from unnest(array[new.buyer,vendor]) who where who is not null;
 return new;
end $$;

-- Split cash on delivery from bank receipts, counted once on payment day.
create or replace function public.shop_read(mode text, thread uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare me uuid:=auth.uid(); admin_view boolean:=mode='admin' and public.is_admin();
begin
 if me is null or public.is_active_user() is not true or mode not in ('admin','shop','thread')
   or (mode='admin' and admin_view is not true) then raise exception 'forbidden'; end if;
 if mode='thread' and not exists(select from public.recruitment_posts where id=thread
   and moderation_status='approved' and public.is_active_user(author_id)) then raise exception 'post'; end if;
 return jsonb_build_object(
 'categories',coalesce((select jsonb_agg(c order by name) from categories c where mode<>'thread'),'[]'),
 'products',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object(
   'author',coalesce(u.display_name,'UniMate Demo'),'qty',coalesce(b.qty,0),'liked',coalesce(b.liked,false),
   'available',p.state='live' and c.active and (p.is_demo or u.account_status='active')) order by p.created_at desc,p.id)
   from products p left join public.profiles u on u.id=p.seller join categories c on c.id=p.category
   left join baskets b on b.product=p.id and b.owner=me
   where mode<>'thread' and (admin_view or p.seller=me or (p.state='live' and c.active and (p.is_demo or u.account_status='active'))
    or ((b.qty>0 or b.liked) and p.state<>'pending'))),'[]'),
 'unavailable',coalesce((select jsonb_agg(b.product) from baskets b join products p on p.id=b.product
   where mode='shop' and b.owner=me and b.qty>0 and p.state='pending'),'[]'),
 'orders',coalesce((select jsonb_agg(to_jsonb(o)||jsonb_build_object('seller',p.seller,'sellerName',coalesce(u.display_name,'UniMate Demo'),'buyerName',v.display_name,'timeline',(select jsonb_agg(jsonb_build_object('at',h.happened,'label',h.label) order by h.id) from history h where h.purchase=o.id))
   order by o.created_at desc) from orders o join products p on p.id=o.product left join public.profiles u on u.id=p.seller
   join public.profiles v on v.id=o.buyer where mode<>'thread' and (admin_view or me in (o.buyer,p.seller))),'[]'),
 'feedback',coalesce((select jsonb_agg(to_jsonb(f)||jsonb_build_object(
   'authorName',u.display_name,'product',o.product,'seller',p.seller,
   'flags',case when admin_view then (select string_agg(reason,' • ') from flags where item=f.id) end)
   order by f.created_at desc)
   from feedback f join public.profiles u on u.id=f.author left join orders o on o.id=f.purchase
   left join products p on p.id=o.product
   where admin_view or (not f.hidden and u.account_status='active' and
    ((mode='thread' and f.post=thread and (f.parent is null or exists(select from feedback a where a.id=f.parent and not a.hidden)))
     or (mode='shop' and o.id is not null)))),'[]'),
 'activity',case when admin_view then (select jsonb_agg(a order by a.id desc) from (select h.id,h.happened,h.label,h.subject,u.display_name from history h left join public.profiles u on u.id=h.actor where public.is_admin(h.actor) order by h.id desc limit 60) a) end,
 'stats',case when admin_view then (select jsonb_agg(d order by d.day) from (
    select (ts at time zone 'Asia/Ho_Chi_Minh')::date as day,kind,count(*) as amount,sum(value) as revenue from (
      select created_at ts,'users' kind,0::bigint value from public.profiles u
        where not exists(select from public.user_roles r where r.user_id=u.id and r.role='admin')
      union all select created_at,'projects',0 from public.project_groups
      union all select created_at,'study',0 from public.study_groups
      union all select created_at,'products',0 from products
      union all select created_at,'orders',0 from orders
      union all select completed_at,case when method='demo' then 'demo' else 'done' end,
        price::bigint*qty from orders where state='done' and method<>'sepay'
      union all select paid_at,'sepay',price::bigint*qty from orders where method='sepay' and paid_at is not null
    ) events group by 1,2) d) else '[]'::jsonb end
 );
end $$;
notify pgrst, 'reload schema';
