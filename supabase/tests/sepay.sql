begin;
insert into auth.users(id,email,raw_user_meta_data)
values ('ddee0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa','merchant@example.test','{}'),
       ('ddee0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa','buyer@example.test','{}'),
       ('ddee0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa','operator@example.test','{}');
update public.user_roles set role='admin' where user_id='ddee0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
do $$
declare
 seller uuid:='ddee0001-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 buyer uuid:='ddee0002-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 operator_id uuid:='ddee0003-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 target text:=repeat('d',64);
 x uuid; q jsonb; o unimate_shop.orders; j jsonb; log_count int;
begin
 assert not has_function_privilege('authenticated','public.checkout_sepay(uuid,text,jsonb,text)','execute');
 assert not has_function_privilege('authenticated','public.record_sepay_transfer(text,text,text,bigint,text,timestamptz)','execute');
 assert not has_function_privilege('anon','public.record_sepay_transfer(text,text,text,bigint,text,timestamptz)','execute');
 assert not has_function_privilege('anon','public.record_seller_settlement(text,text)','execute');
 assert not has_function_privilege('anon','public.close_sepay_review(text,text)','execute');
 assert has_function_privilege('service_role','public.record_sepay_transfer(text,text,text,bigint,text,timestamptz)','execute');
 insert into unimate_shop.products(seller,category,title,description,price,stock,state)
 values(seller,(select id from unimate_shop.categories limit 1),'Test book','New book',52000,6,'live') returning id into x;
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 perform public.shop_change('cart',jsonb_build_object('id',x,'qty',1));
 q:=jsonb_build_object(x::text,jsonb_build_array(52000,1,'Test book'));
 begin
   perform public.shop_change('checkout',jsonb_build_object('method','sepay','meeting','Campus','quote',q));
   raise exception 'client supplied bank method';
 exception when check_violation then null; end;
 begin
   perform public.sepay_history();
   raise exception 'history accessible';
 exception when raise_exception then if sqlerrm<>'forbidden' then raise; end if; end;
 perform public.checkout_sepay(buyer,target,q,'Campus');
 select * into strict o from unimate_shop.orders where product=x;
 assert o.expires_at-o.created_at=interval '15 minutes';
 assert o.paid_at is null;
 assert not public.sepay_changed(jsonb_build_object(o.id::text,null));
 perform set_config('request.jwt.claim.sub',seller::text,true);
 begin
   perform public.shop_change('order',jsonb_build_object('id',o.id,'state','accepted'));
   raise exception 'unpaid accepted';
 exception when check_violation then null; end;
 assert public.record_sepay_transfer('1','r1',target,52000,null,clock_timestamp())='unknown';
 assert public.record_sepay_transfer('2','r2',repeat('c',64),52000,o.payment_code,clock_timestamp())='wrong_target';
 assert public.record_sepay_transfer('3','r3',target,52000,o.payment_code,clock_timestamp())='paid';
 assert public.sepay_changed(jsonb_build_object(o.id::text,null));
 assert public.record_sepay_transfer('3','r3',target,52000,o.payment_code,clock_timestamp())='duplicate';
 assert public.record_sepay_transfer('4','r3',target,52000,o.payment_code,clock_timestamp())='duplicate';
 assert public.record_sepay_transfer('5','r5',target,52000,o.payment_code,clock_timestamp())='already_paid';
 select count(*) into log_count from public.notifications where metadata->>'order_id'=o.id::text and title like '%Đã thanh toán SePay';
 assert log_count=2;
 begin
   perform public.shop_change('order',jsonb_build_object('id',o.id,'state','cancelled'));
   raise exception 'paid cancelled';
 exception when check_violation then null; end;
 perform public.shop_change('order',jsonb_build_object('id',o.id,'state','accepted'));
 perform set_config('request.jwt.claim.sub',buyer::text,true);
 perform public.shop_change('order',jsonb_build_object('id',o.id,'state','done'));
 begin
   perform public.record_seller_settlement('3','test-ref');
   raise exception 'non-admin settled';
 exception when raise_exception then if sqlerrm<>'forbidden' then raise; end if; end;
 for n in 1..4 loop
   perform public.shop_change('cart',jsonb_build_object('id',x,'qty',1));
   perform public.checkout_sepay(buyer,target,q,'Campus');
   select * into strict o from unimate_shop.orders where product=x order by created_at desc limit 1;
   if n=1 then
     assert public.record_sepay_transfer('6','r6',target,51000,o.payment_code,clock_timestamp())='underpaid';
     assert public.record_sepay_transfer('7','r7',target,52000,o.payment_code,clock_timestamp())='review';
   elsif n=2 then
     assert public.record_sepay_transfer('8','r8',target,53000,o.payment_code,clock_timestamp())='overpaid';
   elsif n=3 then
     update unimate_shop.orders set expires_at=now()-interval '1 minute' where id=o.id;
     assert public.expire_shop_payments()=1;
     assert public.expire_shop_payments()=0;
     assert public.record_sepay_transfer('9','r9',target,52000,o.payment_code,clock_timestamp())='expired';
   else
     perform public.shop_change('order',jsonb_build_object('id',o.id,'state','cancelled'));
     assert public.record_sepay_transfer('10',null,target,52000,o.payment_code,clock_timestamp())='cancelled';
   end if;
   assert (select paid_at is null from unimate_shop.orders where id=o.id);
 end loop;
 assert (select stock=3 from unimate_shop.products where id=x);
 begin
   perform public.close_sepay_review('6','test-review');
   raise exception 'buyer closed a review';
 exception when raise_exception then if sqlerrm<>'forbidden' then raise; end if; end;
 perform set_config('request.jwt.claim.sub',operator_id::text,true);
 assert jsonb_array_length(public.sepay_history())=9;
 assert jsonb_array_length(public.sepay_history(0,'review'))=8;
 perform public.close_sepay_review('6','test-review');
 assert jsonb_array_length(public.sepay_history(0,'review'))=7;
 assert jsonb_array_length(public.sepay_history(0,'reviewed','test-review'))=1;
 assert (select paid_at is null from unimate_shop.orders where id=(select purchase from unimate_shop.transfers where transaction_id='6'));
 begin
   perform public.close_sepay_review('3','review-paid');
   raise exception 'paid transfer marked reviewed';
 exception when raise_exception then if sqlerrm<>'not_in_review' then raise; end if; end;
 assert jsonb_array_length(public.sepay_history(0,'due'))=1;
 perform public.record_seller_settlement('3','test-ref');
 assert jsonb_array_length(public.sepay_history(0,'due'))=0;
 assert jsonb_array_length(public.sepay_history(0,'settled','test-ref'))=1;
 begin
   perform public.record_seller_settlement('3','again');
   raise exception 'duplicate settlement';
 exception when raise_exception then if sqlerrm<>'not_payable' then raise; end if; end;
 j:=public.shop_read('admin');
 assert exists(select from jsonb_array_elements(j->'stats') v where v->>'kind'='sepay' and (v->>'revenue')::bigint=52000);
 assert not exists(select from jsonb_array_elements(j->'stats') v where v->>'kind'='done');
end $$;
rollback;
