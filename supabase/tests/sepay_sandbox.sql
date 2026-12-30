begin;
insert into auth.users(id,email,raw_user_meta_data)
values ('eedd0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa','sandbox-seller@example.test','{}'),
       ('eedd0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa','sandbox-buyer@example.test','{}');
do $$
declare
 seller uuid:='eedd0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 buyer uuid:='eedd0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 x uuid; q jsonb; j jsonb; a text; b text; n int;
begin
 assert not has_function_privilege('authenticated','public.open_sepay_sandbox(uuid,text,jsonb)','execute');
 assert not has_function_privilege('authenticated','public.confirm_sepay_sandbox(text,text,bigint,text,text)','execute');
 assert not has_function_privilege('anon','public.read_sepay_sandbox(text)','execute');
 insert into unimate_shop.products(seller,category,title,description,price,stock,state)
 values(seller,(select id from unimate_shop.categories limit 1),'SDK book','New book',23000,3,'live') returning id into x;
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 perform public.shop_change('cart',jsonb_build_object('id',x,'qty',2));
 begin
   perform public.open_sepay_sandbox(buyer,'merchant',jsonb_build_object(x::text,jsonb_build_array(1,2,'SDK book')));
   raise exception 'stale price accepted';
 exception when raise_exception then if sqlerrm<>'stale_cart' then raise; end if; end;
 q:=jsonb_build_object(x::text,jsonb_build_array(23000,2,'SDK book'));
 j:=public.open_sepay_sandbox(buyer,'merchant',q);
 a:=j->>'invoice';
 b:=public.open_sepay_sandbox(buyer,'merchant',q)->>'invoice';
 assert a<>b and (j->>'amount')::int=46000;
 assert public.confirm_sepay_sandbox(a,'other',46000,'order1','tx1')='mismatch';
 assert public.confirm_sepay_sandbox(a,'merchant',10,'order1','tx1')='mismatch';
 assert public.read_sepay_sandbox(a)->>'status'='pending';
 assert public.confirm_sepay_sandbox(a,'merchant',46000,'order1','tx1')='paid';
 assert public.confirm_sepay_sandbox(a,'merchant',46000,'order1','tx1')='duplicate';
 assert public.confirm_sepay_sandbox(b,'merchant',46000,'order2','tx1')='mismatch';
 assert public.read_sepay_sandbox(a)->>'status'='paid';
 update unimate_shop.sandbox_payments set created_at=now()-interval '16 minutes' where invoice=b;
 assert public.confirm_sepay_sandbox(b,'merchant',46000,'order2','tx2')='expired';
 assert public.read_sepay_sandbox(b)->>'status'='expired';
 select count(*) into n from public.notifications where metadata->>'sandbox_invoice'=a;
 assert n=1;
 assert (select stock=3 from unimate_shop.products where id=x);
 assert (select qty=2 from unimate_shop.baskets where owner=buyer and product=x);
 assert not exists(select from unimate_shop.orders where product=x);
 perform set_config('request.jwt.claim.sub',seller::text,true);
 assert public.read_sepay_sandbox(a) is null;
end $$;
rollback;
