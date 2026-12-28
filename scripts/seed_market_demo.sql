-- Run once via Supabase CLI after creating the disabled demo seller. Never refresh stock on reruns.
do $$
declare vendor uuid;
begin
 select p.id into strict vendor from auth.users u join public.profiles p on p.id=u.id
 where u.email='unimate-market-demo@example.invalid' and p.display_name='UniMate Demo'
   and u.raw_app_meta_data->>'purpose'='market_demo' and p.account_status='active';
 insert into unimate_shop.products(id,seller,category,title,description,price,stock,state,is_demo)
 select v.id::uuid,vendor,c.id,'[Mẫu] '||v.title,v.description||' Chỉ thử ví mô phỏng, không giao hàng.',v.price,100,'live',true
 from (values
 ('cde10001-11ea-4321-b840-caad2a075691','Giáo trình','Giáo trình Cơ sở dữ liệu','Bài tập SQL và sơ đồ quan hệ.',55000),
 ('cde10002-11ea-4321-b840-caad2a075691','Sách chuyên ngành','Sách Cấu trúc dữ liệu','Minh họa thuật toán bằng C++.',78000),
 ('cde10003-11ea-4321-b840-caad2a075691','Dụng cụ học tập','Bộ 5 bút nhớ dòng','Năm màu pastel để đánh dấu bài học.',25000),
 ('cde10004-11ea-4321-b840-caad2a075691','Linh kiện','Bộ thực hành Arduino UNO','Bo mạch, dây nối và đèn LED.',120000),
 ('cde10005-11ea-4321-b840-caad2a075691','Tài liệu tự soạn','Thẻ ôn tập tiếng Hàn','Bộ 100 từ vựng TOPIK I cơ bản.',15000),
 ('cde10006-11ea-4321-b840-caad2a075691','Khác','Giá đỡ laptop gấp gọn','Điều chỉnh được sáu mức độ cao.',89000)
 ) v(id,category,title,description,price)
 join unimate_shop.categories c on c.name=v.category and c.active
 on conflict(id) do nothing;
 if (select count(*) from unimate_shop.products where seller=vendor and is_demo and state='live')<>6
 then raise exception 'Check demo vendor, categories and listings'; end if;
end $$;
