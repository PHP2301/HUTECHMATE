-- Sample inventory belongs to the system. Never attach sample orders to a student.
alter table unimate_shop.products alter column seller drop not null,
 add constraint identified_seller check(seller is not null or is_demo),
 add column illustration smallint check(illustration between 0 and 15),
 add column source_url text,
 add column photo_count smallint not null default 0 check(photo_count between 0 and 4),
 add column photo_version uuid default gen_random_uuid();
alter type public.notification_type add value if not exists 'market_order';

create table unimate_shop.photos(
 product uuid references unimate_shop.products on delete cascade, position smallint check(position between 1 and 4),
 webp bytea not null check(octet_length(webp) between 20 and 175000 and substring(webp from 9 for 4)=decode('57454250','hex')),
 primary key(product,position));
create table unimate_shop.history(
 id bigint generated always as identity primary key, happened timestamptz not null default clock_timestamp(),
 actor uuid, purchase uuid, product uuid, label text not null, subject text not null);
create index history_by_purchase on unimate_shop.history(purchase,happened);
revoke all on unimate_shop.photos,unimate_shop.history from public,anon,authenticated;

create function public.market_photo(item uuid,slot int) returns text language sql stable security definer
 set search_path=pg_catalog,unimate_shop,pg_temp as $$
 select encode(i.webp,'base64') from photos i join products p on p.id=i.product join categories c on c.id=p.category
 where i.product=item and i.position=slot and public.is_active_user() and
 (p.seller=auth.uid() or public.is_admin() or (p.state='live' and c.active and public.is_active_user(p.seller)));
$$;
revoke all on function public.market_photo(uuid,int) from public,anon;
grant execute on function public.market_photo(uuid,int) to authenticated;

create function unimate_shop.log_order() returns trigger language plpgsql security definer
 set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare vendor uuid; label_vi text;
begin
 select seller into vendor from products where id=new.product;
 label_vi:=case new.state when 'accepted' then 'Đã xác nhận' when 'cancelled' then 'Đã hủy'
 when 'done' then 'Đã nhận hàng' else 'Chờ xác nhận' end;
 insert into history(actor,purchase,product,label,subject) values(auth.uid(),new.id,new.product,label_vi,new.title);
 insert into public.notifications(recipient_id,type,title,body,link_path,metadata)
 select who,'market_order','Đơn #'||left(new.id::text,8)||' · '||label_vi,new.title||' × '||new.qty,
 case when who=new.buyer then '/market?orders=buy' else '/market?orders=sell' end,
 jsonb_build_object('order_id',new.id)
 from unnest(array[new.buyer,vendor]) who where who is not null;
 return new;
end $$;
create trigger track_order after insert or update of state on unimate_shop.orders for each row execute function unimate_shop.log_order();

create function unimate_shop.log_admin() returns trigger language plpgsql security definer
set search_path=pg_catalog,unimate_shop,pg_temp as $$
declare rowdata jsonb:=coalesce(to_jsonb(new),to_jsonb(old));
begin
 if public.is_admin() and auth.uid() is not null then
 insert into history(actor,label,subject) values(auth.uid(),
 case tg_table_name when 'categories' then 'Danh mục' when 'products' then 'Sản phẩm' else 'Bình luận và đánh giá' end ||
 ' · ' ||case tg_op when 'INSERT' then 'Thêm' when 'DELETE' then 'Xóa' else 'Cập nhật' end,
 coalesce(rowdata->>'name',rowdata->>'title',rowdata->>'id'));
 end if;
 return null;
end $$;
create trigger audit_catalog after insert or update on unimate_shop.categories for each row execute function unimate_shop.log_admin();
create trigger audit_listings after update of state,photo_version on unimate_shop.products for each row execute function unimate_shop.log_admin();
create trigger audit_discussion after update of hidden or delete on unimate_shop.feedback for each row execute function unimate_shop.log_admin();

create or replace function public.shop_change(op text, args jsonb) returns void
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
      values(me,cat,trim(args->>'title'),txt,(args->>'price')::int,n) returning id into target;
   else
     update products set category=cat,title=trim(args->>'title'),description=txt,price=(args->>'price')::int,
       stock=n,state='pending' where id=target and seller=me and state<>'archived'
       and stock=(args->>'previous')::int;
   end if;
   if not found then raise exception 'missing'; end if;
   if args ? 'images' then
     if jsonb_typeof(args->'images')<>'array' or jsonb_array_length(args->'images')>4 then raise exception 'images'; end if;
     delete from photos where product=target;
     insert into photos(product,position,webp)
      select target,ord,decode(img,'base64') from jsonb_array_elements_text(args->'images') with ordinality a(img,ord);
     update products set photo_count=jsonb_array_length(args->'images'),photo_version=gen_random_uuid() where id=target;
   end if;
 elsif op='clearPhotos' and adm then
   delete from photos where product=target;
   update products set photo_count=0,photo_version=gen_random_uuid(),state='hidden' where id=target and not is_demo;
 elsif op='inquire' then
   select * into strict p from products where id=target and seller<>me and state='live' and not is_demo
     and (is_demo or public.is_active_user(seller)) and category in (select id from categories where active);
   insert into public.contact_requests(requester_id,recipient_id,intro_message)
    values(me,p.seller,'Về '||p.title||' · '||left(txt,260));
 elsif op='moderate' and adm and s in ('live','hidden') then
   update products set state=s where id=target and state<>'archived' and (seller is distinct from me or s='hidden');
 elsif op='archive' then
   update products set state='archived' where id=target and (seller=me or adm);
 elsif op in ('like','cart','checkout') then
   -- Serialize cart edits and duplicate checkout requests for this buyer.
   perform pg_advisory_xact_lock(hashtextextended(me::text, 17));
   if op='checkout' then
     if (select count(distinct a.is_demo) from baskets b join products a on a.id=b.product where b.owner=me and b.qty>0)>1 then raise exception 'mixed'; end if;
     for line in select * from baskets where owner=me and qty>0 order by product loop
       select * into strict p from products where id=line.product for update;
       if p.state<>'live' or p.seller=me or p.stock<line.qty or (not p.is_demo and not public.is_active_user(p.seller))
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
     select * into strict p from products where id=target and state='live' and seller is distinct from me
       and (is_demo or public.is_active_user(seller)) and category in(select id from categories where active);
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
        price::bigint*qty from orders where state='done'
    ) events group by 1,2) d) else '[]'::jsonb end
 );
end $$;
revoke all on function public.shop_change(text,jsonb), public.shop_read(text,uuid) from public,anon;
grant execute on function public.shop_change(text,jsonb), public.shop_read(text,uuid) to authenticated;
