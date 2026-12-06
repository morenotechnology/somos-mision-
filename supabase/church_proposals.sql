-- Apply after official_churches.sql. Does not reassign legacy members or grant
-- write access to the directory. Signup and its proposal commit atomically.
begin;
set local lock_timeout='5s';
do $$ begin
 if not exists(select from pg_proc where oid='public.handle_new_user()'::regprocedure
 and md5(prosrc) in ('53b26b58dfdb5d22898b9874af80e4fa','ab26eadbafe59c44b597883251903e6c'))
 then raise exception 'El registro cambió desde la versión revisada; no se aplicó el parche'; end if;
end $$;
alter table public.profiles add column if not exists church_proposal jsonb;
alter table public.congregations add column if not exists directory_addition boolean not null default false;
create sequence if not exists public.directory_addition_id as bigint increment by -1
 minvalue -9007199254740991 maxvalue -300000000000000 start with -300000000000000;
revoke all on public.directory_addition_id from public,anon,authenticated;
revoke update(church_proposal),insert(church_proposal) on public.profiles from public,anon,authenticated;
do $$ begin
 if has_column_privilege('authenticated','public.profiles','church_proposal','update') or
    has_column_privilege('authenticated','public.congregations','official_ipuc','update')
 then raise exception 'Revisar permisos del directorio antes de activar'; end if;
end $$;

insert into public.congregations(id,district_id,region_id,nombre,municipio,departamento,official_ipuc,directory_addition)
select -125306230350138,d.id,d.region_id,'IPUC Asturias','Cartagena','Bolívar',true,true
from public.districts d where d.id='d19' and not exists
 (select from public.congregations where district_id='d19' and nombre ilike '%astur%')
on conflict(id) do nothing;
do $$ begin
 if not exists(select from public.congregations where id=-125306230350138 and nombre='IPUC Asturias'
 and municipio='Cartagena' and district_id='d19' and official_ipuc and directory_addition)
 then raise exception 'Revisar la sede Asturias existente'; end if;
end $$;

create or replace function public.directory_additions() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_array(id,substring(district_id from 2)::int,nombre,municipio,departamento) order by id),'[]'::jsonb)
 from public.congregations where official_ipuc and directory_addition
$$;
revoke all on function public.directory_additions() from public;
grant execute on function public.directory_additions() to anon,authenticated;

create or replace function public.valid_church_proposal(p jsonb) returns jsonb language plpgsql set search_path='' as $$
declare n text:=btrim(p->>'nombre'); c text:=btrim(p->>'city'); b text:=btrim(p->>'department'); d text:=p->>'district';
begin
 if jsonb_typeof(p) is distinct from 'object' or coalesce(length(n),0) not between 3 and 120
 or coalesce(length(c),0) not between 2 and 80 or coalesce(length(b),0) not between 2 and 80
 or coalesce(d,'') !~ '^([1-9]|[12][0-9]|3[0-5])$'
 or not exists(select from public.districts where id='d'||d)
 then raise exception 'Indica nombre, municipio, departamento y distrito válidos.' using errcode='23514'; end if;
 return jsonb_build_object('nombre',n,'city',c,'department',b,'district',d,'status','pending','requestId',gen_random_uuid());
end $$;
revoke all on function public.valid_church_proposal(jsonb) from public,anon,authenticated;

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare m jsonb:=coalesce(new.raw_user_meta_data,'{}'); c public.congregations; v_name text; proposal jsonb;
 is_admin boolean:=coalesce(new.raw_app_meta_data->>'rol'='admin',false);
begin
 select * into c from public.congregations where official_ipuc and id::text=m->>'congregacion_id';
 if c.id is null and not is_admin then
   if m->>'congregacion_id' is not null or m->>'church_proposal' is null then
    raise exception 'Selecciona una sede o solicita agregar tu iglesia.' using errcode='23514'; end if;
   proposal:=public.valid_church_proposal(m->'church_proposal');
 end if;
 v_name:=coalesce(nullif(btrim(m->>'nombre_completo'),''),nullif(btrim(m->>'name'),''),split_part(new.email,'@',1),'Usuario');
 insert into public.profiles(id,nombre,nombre_completo,email,rol,can_publish,pastor_status,congregacion_id,congregacion,district_id,region_id,cargo,celular,whatsapp,avatar,avatar_color,cuenta_activa,church_proposal)
 values(new.id,split_part(v_name,' ',1),v_name,new.email,case when is_admin then 'admin'::public.app_role else 'multiplicador'::public.app_role end,
 is_admin,case when not is_admin and m->'pastor_requested'='true'::jsonb then 'pending' end,c.id,c.nombre,c.district_id,c.region_id,nullif(btrim(m->>'cargo'),''),
 coalesce(nullif(btrim(m->>'celular'),''),nullif(btrim(m->>'whatsapp'),'')),coalesce(nullif(btrim(m->>'whatsapp'),''),nullif(btrim(m->>'celular'),'')),
 public.initials_from_name(v_name),'#1A237E',true,proposal);
 insert into public.profile_badges(profile_id,badge_id) select new.id,id from public.badges where id='b1' on conflict do nothing;
 return new;
end $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;

create or replace function public.propose_my_church(p jsonb) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.profiles set church_proposal=public.valid_church_proposal(p)
 where id=auth.uid() and cuenta_activa and coalesce(congregacion_id,0)>=0 and coalesce(church_proposal->>'status','')<>'pending';
 if not found then raise exception 'Tu perfil ya tiene una sede o una solicitud pendiente.'; end if;
end $$;
revoke all on function public.propose_my_church(jsonb) from public,anon;
grant execute on function public.propose_my_church(jsonb) to authenticated;

create or replace function public.clear_resolved_church_proposal() returns trigger language plpgsql set search_path='' as $$
begin
 if new.congregacion_id<0 then new.church_proposal:=null; end if;
 return new;
end $$;
create or replace trigger clear_resolved_church_proposal before update of congregacion_id on public.profiles
 for each row execute function public.clear_resolved_church_proposal();
revoke all on function public.clear_resolved_church_proposal() from public,anon,authenticated;

create or replace function public.review_church_proposal(p_member uuid,p_request uuid,p_approve boolean,p_existing bigint default null)
returns bigint language plpgsql security definer set search_path='' as $$
declare actor uuid:=public.require_followup_admin(); p jsonb; target bigint; keyname text; city text; d text;
begin
 select church_proposal into p from public.profiles where id=p_member and coalesce(congregacion_id,0)>=0 for update;
 if p_approve is null or not coalesce(p->>'status'='pending' and p->>'requestId'=p_request::text,false)
 then raise exception 'La solicitud ya cambió. Actualiza el panel.'; end if;
 if p_approve then
  d:='d'||(p->>'district');
  keyname:=regexp_replace(translate(lower(p->>'nombre'),'áéíóúüñ','aeiouun'),'^(ipuc +)|[^a-z0-9]','','g');
  city:=translate(lower(p->>'city'),'áéíóúüñ','aeiouun');
  if p_existing is not null then
    select id into strict target from public.congregations where id=p_existing and official_ipuc;
  else
    perform pg_advisory_xact_lock(hashtextextended(d||'|'||city||'|'||keyname,0));
    select min(id) into target from public.congregations where official_ipuc and district_id=d
     and translate(lower(municipio),'áéíóúüñ','aeiouun')=city
     and translate(lower(departamento),'áéíóúüñ','aeiouun')=translate(lower(p->>'department'),'áéíóúüñ','aeiouun')
     and regexp_replace(translate(lower(nombre),'áéíóúüñ','aeiouun'),'^(ipuc +)|[^a-z0-9]','','g')=keyname;
    if target is null then
     insert into public.congregations(id,district_id,region_id,nombre,municipio,departamento,official_ipuc,directory_addition)
     select nextval('public.directory_addition_id'),id,region_id,p->>'nombre',p->>'city',p->>'department',true,true
     from public.districts where id=d returning id into strict target;
    end if;
  end if;
  update public.profiles set congregacion_id=target,church_proposal=null where id=p_member;
 else
  update public.profiles set church_proposal=p||jsonb_build_object('status','rejected','reviewedAt',now()) where id=p_member;
 end if;
 return target;
end $$;
revoke all on function public.review_church_proposal(uuid,uuid,boolean,bigint) from public,anon;
grant execute on function public.review_church_proposal(uuid,uuid,boolean,bigint) to authenticated;
commit;
