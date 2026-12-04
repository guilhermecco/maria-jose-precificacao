-- MARIA JOSE V5 - executar UMA VEZ no SQL Editor do Supabase.
create extension if not exists pgcrypto;
create table if not exists public.companies (
 id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
 created_at timestamptz not null default now(), active boolean not null default true
);
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 username text not null unique, display_name text not null, is_admin boolean not null default false,
 active boolean not null default true, created_at timestamptz default now()
);
create table if not exists public.company_members (
 company_id uuid not null references public.companies(id) on delete cascade,
 user_id uuid not null references public.profiles(id) on delete cascade,
 primary key(company_id,user_id)
);
create table if not exists public.company_settings (
 company_id uuid primary key references public.companies(id) on delete cascade,
 commission_rate numeric(5,2) not null default 6 check(commission_rate between 0 and 100),
 updated_at timestamptz not null default now()
);
create table if not exists public.orders (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id),
 order_number text not null, order_date date not null default current_date, customer text not null,
 gross_amount numeric(14,2) not null default 0 check (gross_amount>=0),
 discount_amount numeric(14,2) not null default 0 check(discount_amount>=0),
 addition_amount numeric(14,2) not null default 0 check(addition_amount>=0),
 net_amount numeric(14,2) generated always as (greatest(0,gross_amount-discount_amount+addition_amount)) stored,
 payment_method text not null default '', paid_amount numeric(14,2) not null default 0 check(paid_amount>=0),
 payment_due date, delivery_due date, delivered_at date,
 invoice_requested boolean, invoice_number text, status text not null default 'aberto' check(status in ('aberto','entregue','cancelado')),
 seller_id uuid references public.profiles(id), created_by uuid references public.profiles(id),
 updated_by uuid references public.profiles(id), source text, source_details jsonb not null default '{}'::jsonb,
 notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(company_id,order_number), constraint paid_not_excessive check(paid_amount<=greatest(0,gross_amount-discount_amount+addition_amount))
);
create table if not exists public.order_commissions (
 order_id uuid primary key references public.orders(id) on delete cascade,
 company_id uuid not null references public.companies(id), seller_id uuid not null references public.profiles(id),
 rate numeric(5,2) not null check(rate between 0 and 100), created_at timestamptz not null default now()
);
create table if not exists public.pricing_products (
 id uuid primary key default gen_random_uuid(), company_id uuid not null references public.companies(id) on delete cascade,
 name text not null, channel text not null default '', "groups" jsonb not null default '{}'::jsonb,
 margin numeric(6,2) not null default 20, practiced_price numeric(14,2),
 created_by uuid references public.profiles(id), updated_by uuid references public.profiles(id),
 created_at timestamptz default now(), updated_at timestamptz default now()
);
create table if not exists public.audit_log (
 id bigint generated always as identity primary key, company_id uuid, entity text not null,
 entity_id uuid not null, action text not null, changed_by uuid,
 old_data jsonb, new_data jsonb, changed_at timestamptz not null default now()
);
create index if not exists orders_company_date on public.orders(company_id,order_date);
create index if not exists orders_company_seller on public.orders(company_id,seller_id);
create index if not exists products_company on public.pricing_products(company_id);

create or replace function public.mj_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_admin and p.active);
$$;
create or replace function public.mj_member(cid uuid) returns boolean language sql stable security definer set search_path='' as $$
 select public.mj_admin() or exists(select 1 from public.company_members m join public.profiles p on p.id=m.user_id where m.company_id=cid and m.user_id=(select auth.uid()) and p.active);
$$;
create or replace function public.mj_active() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.active);
$$;

-- Trigger: criador e vendedor fixos; administradora pode corrigir vendedor.
create or replace function public.mj_prepare_order() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.created_by is null then new.created_by:=auth.uid(); end if;
  if new.seller_id is null and auth.uid() is not null then new.seller_id:=auth.uid(); end if;
  if auth.uid() is not null and not public.mj_admin() and (new.seller_id is distinct from auth.uid() or new.created_by is distinct from auth.uid()) then
    raise exception 'O vendedor deve ser o usuário autenticado';
  end if;
 else
  if not public.mj_admin() and (new.seller_id is distinct from old.seller_id or new.created_by is distinct from old.created_by or new.company_id is distinct from old.company_id or new.order_number is distinct from old.order_number or new.source is distinct from old.source or new.source_details is distinct from old.source_details) then
    raise exception 'Somente administradora pode alterar autoria, vendedor ou identificadores';
  end if;
  new.created_by:=old.created_by;
 end if;
 if new.status='entregue' and new.delivered_at is null then new.delivered_at:=current_date; end if;
 if new.status<>'entregue' then new.delivered_at:=null; end if;
 new.updated_by:=auth.uid();new.updated_at:=now();
 return new;
end $$;
drop trigger if exists trg_order_prepare on public.orders;
create trigger trg_order_prepare before insert or update on public.orders for each row execute function public.mj_prepare_order();

-- Comissão nasce com taxa da empresa. Apenas ADMIN pode atualizar vendedor no pedido.
create or replace function public.mj_sync_commission() returns trigger language plpgsql security definer set search_path='' as $$
declare pct numeric(5,2);
begin
 if new.seller_id is null then delete from public.order_commissions where order_id=new.id;return new;end if;
 select s.commission_rate into pct from public.company_settings s where s.company_id=new.company_id;
 if pct is null then raise exception 'Configure a empresa antes de salvar pedidos';end if;
 if tg_op='INSERT' or new.seller_id is distinct from old.seller_id then
  insert into public.order_commissions(order_id,company_id,seller_id,rate) values(new.id,new.company_id,new.seller_id,pct)
  on conflict(order_id) do update set seller_id=excluded.seller_id,rate=excluded.rate;
 end if;
 return new;
end $$;
drop trigger if exists trg_commission on public.orders;
create trigger trg_commission after insert or update of seller_id on public.orders for each row execute function public.mj_sync_commission();

create or replace function public.mj_audit() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into public.audit_log(company_id,entity,entity_id,action,changed_by,old_data,new_data)
 values(coalesce(new.company_id,old.company_id),tg_table_name,coalesce(new.id,old.id),tg_op,auth.uid(),to_jsonb(old),to_jsonb(new));
 return coalesce(new,old);
end $$;
drop trigger if exists trg_audit_orders on public.orders;
create trigger trg_audit_orders after insert or update or delete on public.orders for each row execute function public.mj_audit();
drop trigger if exists trg_audit_products on public.pricing_products;
create trigger trg_audit_products after insert or update or delete on public.pricing_products for each row execute function public.mj_audit();

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.company_members enable row level security;
alter table public.company_settings enable row level security;
alter table public.orders enable row level security;
alter table public.order_commissions enable row level security;
alter table public.pricing_products enable row level security;
alter table public.audit_log enable row level security;

create policy "company select member" on public.companies for select to authenticated using(public.mj_member(id));
create policy "company admin manage" on public.companies for all to authenticated using(public.mj_admin()) with check(public.mj_admin());
create policy "profiles readable" on public.profiles for select to authenticated using(public.mj_active());
create policy "members readable" on public.company_members for select to authenticated using(user_id=auth.uid() or public.mj_admin());
create policy "settings readable" on public.company_settings for select to authenticated using(public.mj_member(company_id));
create policy "settings admin change" on public.company_settings for update to authenticated using(public.mj_admin()) with check(public.mj_admin());
create policy "orders read" on public.orders for select to authenticated using(public.mj_member(company_id));
create policy "orders insert" on public.orders for insert to authenticated with check(public.mj_member(company_id) and (public.mj_admin() or (seller_id=auth.uid() and created_by=auth.uid())));
create policy "orders update" on public.orders for update to authenticated using(public.mj_member(company_id)) with check(public.mj_member(company_id));
-- CANCELAMENTO em vez de excluir: histórico não pode ser apagado por vendedor.
create policy "commissions own or admin" on public.order_commissions for select to authenticated using(public.mj_member(company_id) and (seller_id=auth.uid() or public.mj_admin()));
create policy "pricing read" on public.pricing_products for select to authenticated using(public.mj_member(company_id));
create policy "pricing insert" on public.pricing_products for insert to authenticated with check(public.mj_member(company_id) and created_by=auth.uid());
create policy "pricing update" on public.pricing_products for update to authenticated using(public.mj_member(company_id)) with check(public.mj_member(company_id));
create policy "pricing admin delete" on public.pricing_products for delete to authenticated using(public.mj_admin());
create policy "audit admin read" on public.audit_log for select to authenticated using(public.mj_admin());

-- Grants mantêm RLS, mas não permitem alterações diretas em comissões ou perfis.
revoke all on public.order_commissions from anon,authenticated;
grant select on public.order_commissions to authenticated;
revoke all on public.audit_log from anon,authenticated;
grant select on public.audit_log to authenticated;
revoke all on public.company_members from anon,authenticated;
grant select on public.company_members to authenticated;
revoke all on public.profiles from anon,authenticated;
grant select on public.profiles to authenticated;

-- NOTA: execute em projeto Supabase NOVO. Políticas CREATE POLICY não são idempotentes.
create policy "settings admin insert" on public.company_settings for insert to authenticated with check(public.mj_admin());
create policy "members admin insert" on public.company_members for insert to authenticated with check(public.mj_admin());
create policy "members admin delete" on public.company_members for delete to authenticated using(public.mj_admin());

-- Auditoria também protege a autoria da precificação.
create or replace function public.mj_prepare_product() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  if new.created_by is null then new.created_by:=auth.uid(); end if;
  if auth.uid() is not null and new.created_by is distinct from auth.uid() then raise exception 'Autoria inválida'; end if;
 else
  new.created_by:=old.created_by;
  if new.company_id is distinct from old.company_id then raise exception 'Empresa do produto não pode ser alterada'; end if;
 end if;
 new.updated_by:=auth.uid();new.updated_at:=now();return new;
end $$;
drop trigger if exists trg_product_prepare on public.pricing_products;
create trigger trg_product_prepare before insert or update on public.pricing_products for each row execute function public.mj_prepare_product();
-- Grants explícitos, sem depender de permissões padrão do projeto.
grant usage on schema public to authenticated;
grant select, insert, update on public.companies, public.company_settings, public.orders, public.pricing_products to authenticated;
grant delete on public.pricing_products to authenticated;
grant select on public.profiles, public.company_members, public.order_commissions, public.audit_log to authenticated;
revoke all on public.orders, public.pricing_products, public.order_commissions, public.company_members, public.profiles, public.audit_log, public.companies, public.company_settings from anon;
