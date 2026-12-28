-- Student exchange. All writes run under the caller identity through the RPC below.
alter table public.campus_items add column venue text check (char_length(venue)<=160);
grant insert(venue) on public.campus_items to authenticated;

create schema unimate_shop;
revoke all on schema unimate_shop from public, anon, authenticated;
create table unimate_shop.categories(
 id uuid primary key default gen_random_uuid(), name text unique not null check(length(name) between 2 and 48),
 active boolean not null default true);
insert into unimate_shop.categories(name) values ('Giáo trình'),('Sách chuyên ngành'),('Dụng cụ học tập'),('Linh kiện'),('Tài liệu tự soạn'),('Khác');
create table unimate_shop.products(
 id uuid primary key default gen_random_uuid(), seller uuid not null references public.profiles,
 category uuid not null references unimate_shop.categories,
 title text not null check(length(title) between 3 and 100),
 description text not null check(length(description) between 5 and 800),
 price integer not null check(price between 1000 and 100000000),
 stock integer not null check(stock between 0 and 1000000),
 state text not null default 'pending' check(state in ('pending','live','hidden','archived')),
 created_at timestamptz not null default now());
create table unimate_shop.baskets(
 owner uuid references public.profiles on delete cascade, product uuid references unimate_shop.products,
 qty int not null default 0 check(qty between 0 and 99), liked boolean not null default false,
 primary key(owner,product));
create table unimate_shop.orders(
 id uuid primary key default gen_random_uuid(), buyer uuid not null references public.profiles,
 product uuid not null references unimate_shop.products, title text not null, price int not null,
 qty int not null check(qty between 1 and 99), meeting text not null check(length(meeting) between 5 and 180),
 method text not null check(method in ('cod','demo')),
 state text not null default 'pending' check(state in ('pending','accepted','done','cancelled')),
 created_at timestamptz not null default now(), completed_at timestamptz);
create index orders_buyer on unimate_shop.orders(buyer);
create index orders_product on unimate_shop.orders(product);
create index products_seller on unimate_shop.products(seller);
create table unimate_shop.feedback(
 id uuid primary key default gen_random_uuid(), author uuid not null references public.profiles,
 post uuid references public.recruitment_posts on delete cascade,
 parent uuid references unimate_shop.feedback on delete cascade,
 purchase uuid unique references unimate_shop.orders,
 stars int check(stars between 1 and 5), seller_stars int check(seller_stars between 1 and 5),
 body text not null check(length(body) between 1 and 800),
 hidden boolean not null default false, created_at timestamptz not null default now(),
 check((post is not null and purchase is null and stars is null and seller_stars is null)
 or (post is null and purchase is not null and parent is null and stars is not null and seller_stars is not null)));
create index feedback_post on unimate_shop.feedback(post);
create table unimate_shop.flags(
 item uuid references unimate_shop.feedback on delete cascade, reporter uuid references public.profiles,
 reason text not null check(length(reason) between 3 and 300),primary key(item,reporter));
revoke all on all tables in schema unimate_shop from public, anon, authenticated;

create function public.shop_change(op text, args jsonb) returns void
language plpgsql security definer set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare
 me uuid:=auth.uid(); adm boolean:=public.is_admin(); target uuid:=(args->>'id')::uuid;
 cat uuid:=(args->>'category')::uuid; n int:=(args->>'qty')::int;
 txt text:=trim(args->>'body'); s text:=args->>'state';
 p products; o orders; line record; count_lines int:=0;
begin
 if me is null or public.is_active_user() is not true then raise exception 'inactive'; end if;
 if op='category' and adm then
   if target is null then insert into categories(name) values(trim(args->>'name'));
   else update categories set name=trim(args->>'name'),active=(args->>'active')::boolean where id=target; end if;
 elsif op='list' then
   if not exists(select from categories where id=cat and active) then raise exception 'category'; end if;
   if target is null then
     insert into products(seller,category,title,description,price,stock)
      values(me,cat,trim(args->>'title'),txt,(args->>'price')::int,n);
   else
     update products set category=cat,title=trim(args->>'title'),description=txt,price=(args->>'price')::int,
       stock=n,state='pending' where id=target and seller=me and state<>'archived'
       and stock=(args->>'previous')::int;
   end if;
 elsif op='moderate' and adm and s in ('live','hidden') then
   update products set state=s where id=target and state<>'archived' and (seller<>me or s='hidden');
 elsif op='archive' then
   update products set state='archived' where id=target and (seller=me or adm);
 elsif op in ('like','cart','checkout') then
   -- Serialize cart edits and duplicate checkout requests for this buyer.
   perform pg_advisory_xact_lock(hashtextextended(me::text, 17));
   if op='checkout' then
     for line in select * from baskets where owner=me and qty>0 order by product loop
       select * into strict p from products where id=line.product for update;
       if p.state<>'live' or p.seller=me or p.stock<line.qty or not public.is_active_user(p.seller)
         or not exists(select from categories where id=p.category and active)
         or (args->'quote'->(p.id::text)) is distinct from jsonb_build_array(p.price,line.qty,p.title)
         then raise exception 'stale_cart'; end if;
       update products set stock=stock-line.qty where id=p.id;
       insert into orders(buyer,product,title,price,qty,meeting,method)
         values(me,p.id,p.title,p.price,line.qty,trim(args->>'meeting'),args->>'method');
       count_lines:=count_lines+1;
     end loop;
     if count_lines=0 or count_lines<>(select count(*) from jsonb_object_keys(args->'quote')) then raise exception 'stale_cart'; end if;
     update baskets set qty=0 where owner=me;
   elsif op='cart' and n=0 then
     update baskets set qty=0 where owner=me and product=target;
   elsif op='like' and (args->>'liked')::boolean=false then
     update baskets set liked=false where owner=me and product=target;
   else
     select * into strict p from products where id=target and state='live' and seller<>me
       and public.is_active_user(seller) and category in(select id from categories where active);
     if op='cart' then
       if n>p.stock then raise exception 'stale_cart'; end if;
       insert into baskets(owner,product,qty) values(me,target,n)
         on conflict(owner,product) do update set qty=excluded.qty;
     else
       insert into baskets(owner,product,liked) values(me,target,true)
         on conflict(owner,product) do update set liked=true;
     end if;
   end if;
 elsif op='order' then
   select * into strict o from orders where id=target for update;
   select * into strict p from products where id=o.product for update;
   if s='cancelled' and o.state in ('pending','accepted') and (adm or me in (p.seller,o.buyer)) then
     update products set stock=stock+o.qty where id=p.id;
   elsif s='accepted' and o.state='pending' and (adm or me=p.seller) then null;
   elsif s='done' and o.state='accepted' and (adm or me=o.buyer) then null;
   else raise exception 'invalid_transition'; end if;
   update orders set state=s,completed_at=case when s='done' then now() end where id=target;
 elsif op='review' then
   insert into feedback(author,purchase,body,stars,seller_stars)
   select me,id,txt,(args->>'stars')::int,(args->>'sellerStars')::int from orders
    where id=target and buyer=me and state='done';
 elsif op='comment' then
   if not exists(select from public.recruitment_posts where id=target and moderation_status='approved'
      and public.is_active_user(author_id)) then raise exception 'post'; end if;
   if args->>'parent' is not null and not exists(select from feedback where id=(args->>'parent')::uuid
     and post=target and parent is null and not hidden) then raise exception 'parent'; end if;
   insert into feedback(author,post,parent,body) values(me,target,(args->>'parent')::uuid,txt);
 elsif op='edit' then
   update feedback set body=txt where id=target and author=me and not hidden;
 elsif op='remove' then
   delete from feedback where id=target and (author=me or adm);
 elsif op='report' then
   insert into flags(item,reporter,reason) select id,me,txt from feedback where id=target and author<>me and not hidden;
 elsif op='resolve' and adm then
   update feedback set hidden=(args->>'hidden')::boolean where id=target;
   if not found then raise exception 'missing'; end if;
   delete from flags where item=target;
   return;
 else raise exception 'forbidden'; end if;
 if not found then raise exception 'missing'; end if;
end $$;

create function public.shop_read(mode text, thread uuid default null) returns jsonb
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
   'author',u.display_name,'qty',coalesce(b.qty,0),'liked',coalesce(b.liked,false),
   'available',p.state='live' and c.active and u.account_status='active') order by p.created_at desc)
   from products p join public.profiles u on u.id=p.seller join categories c on c.id=p.category
   left join baskets b on b.product=p.id and b.owner=me
   where mode<>'thread' and (admin_view or p.seller=me or (p.state='live' and c.active and u.account_status='active')
    or ((b.qty>0 or b.liked) and p.state<>'pending'))),'[]'),
 'unavailable',coalesce((select jsonb_agg(b.product) from baskets b join products p on p.id=b.product
   where mode='shop' and b.owner=me and b.qty>0 and p.state='pending'),'[]'),
 'orders',coalesce((select jsonb_agg(to_jsonb(o)||jsonb_build_object('seller',p.seller,'sellerName',u.display_name,'buyerName',v.display_name)
   order by o.created_at desc) from orders o join products p on p.id=o.product join public.profiles u on u.id=p.seller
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
 'stats',case when admin_view then (select jsonb_agg(d order by d.day) from (
    select (ts at time zone 'Asia/Ho_Chi_Minh')::date as day,kind,count(*) as amount,sum(value) as revenue from (
      select created_at ts,'users' kind,0::bigint value from public.profiles u
        where not exists(select from public.user_roles r where r.user_id=u.id and r.role='admin')
      union all select created_at,'projects',0 from public.project_groups
      union all select created_at,'study',0 from public.study_groups
      union all select created_at,'products',0 from products
      union all select created_at,'orders',0 from orders
      union all select completed_at,case when method='demo' then 'demo' else 'done' end,
        price::bigint*qty from orders where state='done'
    ) events group by 1,2) d) else '[]'::jsonb end
 );
end $$;
revoke all on function public.shop_change(text,jsonb), public.shop_read(text,uuid) from public,anon;
grant execute on function public.shop_change(text,jsonb), public.shop_read(text,uuid) to authenticated;
