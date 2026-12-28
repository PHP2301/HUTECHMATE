-- shop_read already includes all product columns via to_jsonb(p).
alter table unimate_shop.products add column is_demo boolean not null default false;

create function unimate_shop.demo_checkout() returns trigger
language plpgsql set search_path=pg_catalog,unimate_shop,pg_temp as $$
begin
  if exists(select from products where id=new.product and is_demo) then
    if new.method is distinct from 'demo' then raise exception 'demo_only'; end if;
    new.meeting := 'Đơn mẫu · Không giao hàng';
    new.state := 'accepted';
  end if;
  return new;
end $$;
revoke all on function unimate_shop.demo_checkout() from public,anon,authenticated;
create trigger demo_checkout before insert on unimate_shop.orders
for each row execute function unimate_shop.demo_checkout();
