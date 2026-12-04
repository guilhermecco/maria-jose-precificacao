-- ETAPA 2: executar APOS criar os três usuários em Authentication > Users > Add User.
-- Endereços exatos: maria@usuarios.mariajose.app, thalia@usuarios.mariajose.app, marcos@usuarios.mariajose.app
-- Cada um com senha INDIVIDUAL e email marcado como confirmado, criada pelo operador.
insert into public.companies(name,slug) values('ALTERNATIVA CAPAS','alternativa-capas') on conflict(slug) do nothing;
insert into public.company_settings(company_id,commission_rate)
select id,6 from public.companies where slug='alternativa-capas' on conflict(company_id) do nothing;
insert into public.profiles(id,username,display_name,is_admin,active)
select id,'maria','Maria José',true,true from auth.users where lower(email)='maria@usuarios.mariajose.app'
on conflict(id) do update set is_admin=true,active=true;
insert into public.profiles(id,username,display_name,is_admin,active)
select id,'thalia','Thalia',false,true from auth.users where lower(email)='thalia@usuarios.mariajose.app'
on conflict(id) do update set active=true;
insert into public.profiles(id,username,display_name,is_admin,active)
select id,'marcos','Marcos',false,true from auth.users where lower(email)='marcos@usuarios.mariajose.app'
on conflict(id) do update set active=true;
insert into public.company_members(company_id,user_id)
select c.id,p.id from public.companies c cross join public.profiles p where c.slug='alternativa-capas' and p.username in ('maria','thalia','marcos')
on conflict do nothing;
select p.username,p.is_admin,p.active from public.profiles p order by p.username;
