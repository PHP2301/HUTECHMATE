BEGIN;
INSERT INTO auth.users(id,email,raw_user_meta_data)
VALUES ('aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa','writer@example.test','{"display_name":"Writer"}'),
       ('aaaa0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa','reader@example.test','{"display_name":"Reader"}'),
       ('aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa','reviewer@example.test','{"display_name":"Reviewer"}');
UPDATE public.user_roles SET role='admin' WHERE user_id='aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = 'aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$
declare x uuid; k uuid; j jsonb; ord uuid;
begin
 k:=(public.shop_read('shop')->'categories'->0->>'id')::uuid;
 perform public.shop_change('list',jsonb_build_object('title','SQL Book','body','Used book','category',k,'price',50000,'qty',3));
 x:=(public.shop_read('shop')->'products'->0->>'id')::uuid;
 begin
  perform public.shop_change('moderate',jsonb_build_object('id',x,'state','live'));
  raise exception 'unauthorized';
 exception when raise_exception then if sqlerrm<>'forbidden' then raise; end if; end;
 perform set_config('request.jwt.claim.sub','aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 perform public.shop_change('moderate',jsonb_build_object('id',x,'state','live'));
 perform set_config('request.jwt.claim.sub','aaaa0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 begin
  perform public.shop_read('admin');
  raise exception 'unexpected admin access';
 exception when raise_exception then if sqlerrm<>'forbidden' then raise; end if; end;
 perform public.shop_change('like',jsonb_build_object('id',x,'liked',true));
 if not (public.shop_read('shop')->'products'->0->>'liked')::boolean then raise exception 'like'; end if;
 perform public.shop_change('cart',jsonb_build_object('id',x,'qty',2));
 j:=jsonb_build_object('meeting','Main campus','method','demo','quote',jsonb_build_object(x::text,jsonb_build_array(50000,2,'SQL Book')));
 begin
  perform public.shop_change('checkout',j||'{"quote":{}}'::jsonb);
  raise exception 'stale price accepted';
 exception when raise_exception then if sqlerrm<>'stale_cart' then raise; end if; end;
 perform public.shop_change('checkout',j);
 ord:=(public.shop_read('shop')->'orders'->0->>'id')::uuid;
 perform public.shop_change('order',jsonb_build_object('id',ord,'state','cancelled'));
 if (public.shop_read('shop')->'products'->0->>'stock')::int<>3 then raise exception 'stock'; end if;
 perform public.shop_change('cart',jsonb_build_object('id',x,'qty',2));
 perform public.shop_change('checkout',j);
 select (v->>'id')::uuid into strict ord from jsonb_array_elements(public.shop_read('shop')->'orders') v where v->>'state'='pending';
 perform set_config('request.jwt.claim.sub','aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 perform public.shop_change('order',jsonb_build_object('id',ord,'state','accepted'));
 perform set_config('request.jwt.claim.sub','aaaa0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 perform public.shop_change('order',jsonb_build_object('id',ord,'state','done'));
 perform public.shop_change('review',jsonb_build_object('id',ord,'body','Very good','stars',5,'sellerStars',4));
 perform set_config('request.jwt.claim.sub','aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 if jsonb_array_length(public.shop_read('admin')->'feedback')<>1 then raise exception 'feedback'; end if;
 if not exists(select from jsonb_array_elements(public.shop_read('admin')->'stats') r
     where r->>'kind'='demo' and (r->>'revenue')::int=100000) then raise exception 'demo stats'; end if;
 x:=(public.shop_read('admin')->'feedback'->0->>'id')::uuid;
 perform set_config('request.jwt.claim.sub','aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 perform public.shop_change('report',jsonb_build_object('id',x,'body','test report'));
 perform set_config('request.jwt.claim.sub','aaaa0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa',true);
 perform public.shop_change('resolve',jsonb_build_object('id',x,'hidden',true));
 if jsonb_array_length(public.shop_read('shop')->'feedback')<>0 then raise exception 'review not hidden'; end if;
end $$;
reset role;
update unimate_shop.products set is_demo=true where seller='aaaa0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
set local role authenticated;
set local request.jwt.claim.sub = 'aaaa0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$
declare x uuid; j jsonb;
begin
 x:=(public.shop_read('shop')->'products'->0->>'id')::uuid;
 perform public.shop_change('cart',jsonb_build_object('id',x,'qty',1));
 j:=jsonb_build_object('method','cod','quote',jsonb_build_object(x::text,jsonb_build_array(50000,1,'SQL Book')));
 begin
   perform public.shop_change('checkout',j);
   raise exception 'unexpected cod';
 exception when raise_exception then if sqlerrm<>'demo_only' then raise; end if; end;
 perform public.shop_change('checkout',j||'{"method":"demo"}'::jsonb);
 if not exists(select from jsonb_array_elements(public.shop_read('shop')->'orders') o
   where o->>'state'='accepted' and o->>'meeting'='Đơn mẫu · Không giao hàng') then raise exception 'demo order'; end if;
end $$;
rollback;
