-- Deploy via scripts/church_migration.py: expands the canonical JSON at the marker.
begin;
set local lock_timeout='5s';
alter table public.congregations add column if not exists official_ipuc boolean not null default false,
  add column if not exists municipio text, add column if not exists departamento text;
revoke insert, update, delete on public.congregations from public,anon,authenticated;
-- A transaction-local JSON value needs neither a staging table nor client privileges.
do $load_churches$
declare rows_json jsonb := $church_rows$-- @CHURCH_INPUT@$church_rows$::jsonb;
begin
 if jsonb_array_length(rows_json)<>5189 then raise exception 'Catálogo incompleto'; end if;
 insert into public.congregations(id,district_id,region_id,nombre,municipio,departamento,official_ipuc)
 select (v->>0)::bigint,d.id,d.region_id,v->>2,v->>3,v->>4,true
 from jsonb_array_elements(rows_json) v join public.districts d on d.id='d'||(v->>1)
 on conflict(id) do nothing;
 if (select count(distinct c.id) from jsonb_array_elements(rows_json) v
     join public.congregations c on c.id=(v->>0)::bigint and c.official_ipuc
     join public.districts d on d.id=c.district_id and d.region_id=c.region_id
     where (c.district_id,c.nombre,c.municipio,c.departamento)=('d'||(v->>1),v->>2,v->>3,v->>4)) <> 5189
 then raise exception 'El catálogo no coincide o falta un distrito'; end if;
end $load_churches$;

alter table public.profiles add column if not exists pastor_status text check(pastor_status in ('pending','approved','rejected')),
  add column if not exists pastor_reviewed_at timestamptz, add column if not exists pastor_reviewed_by uuid;
revoke insert on public.profiles from public,anon,authenticated;
revoke update(rol,can_publish,pastor_status,pastor_reviewed_at,pastor_reviewed_by,congregacion,district_id,region_id) on public.profiles from public,anon,authenticated;
grant update(congregacion_id) on public.profiles to authenticated;
-- A stale installation with a table-level grant must not silently allow self-approval.
do $$ begin
 if has_column_privilege('authenticated','public.profiles','rol','update') or has_column_privilege('authenticated','public.profiles','pastor_status','update') or has_column_privilege('authenticated','public.profiles','can_publish','update') then
   raise exception 'Revisa los permisos previos de perfiles antes de activar registro.'; end if;
end $$;
create schema if not exists church_migration_private;
revoke all on schema church_migration_private from public,anon,authenticated;
create table if not exists church_migration_private.prior_functions (signature text primary key,definition text not null);
alter table church_migration_private.prior_functions enable row level security;
revoke all on church_migration_private.prior_functions from public,anon,authenticated;
insert into church_migration_private.prior_functions select p.oid::regprocedure::text,pg_get_functiondef(p.oid) from pg_proc p
 where p.oid in(to_regprocedure('public.handle_new_user()'),to_regprocedure('public.sync_community_stats()')) on conflict do nothing;
create table if not exists church_migration_private.prior_affiliation (
 member_id uuid primary key, church_id bigint, church_name text, district text, region text, assigned_id bigint, recorded_at timestamptz not null default now());
revoke all on church_migration_private.prior_affiliation from public,anon,authenticated;
alter table church_migration_private.prior_affiliation enable row level security;
create or replace function pg_temp.church_fold(s text) returns text language sql immutable as $$
  select btrim(regexp_replace(regexp_replace(translate(lower(coalesce(s,'')),'áéíóúüñ','aeiouun'),'[^a-z0-9]+',' ','g'),'^(iglesia pentecostal unida de colombia |ipuc |congregacion )+','','g'));
$$;
-- Compare only within the declared district; accents and an IPUC prefix don't change identity.
-- City-only/generic labels and multiple plausible destinations are never auto-assigned.
lock table public.profiles in share row exclusive mode;
with names as materialized (
 select id,district_id district,pg_temp.church_fold(nombre) n,pg_temp.church_fold(municipio) city,
 regexp_replace(pg_temp.church_fold(nombre),' '||pg_temp.church_fold(departamento)||'$','') local_name
 from public.congregations where official_ipuc
), normalized_church as materialized (
 select names.*,regexp_replace(local_name,'^('||city||case city when 'bucaramanga' then '|bmanga' when 'barranquilla' then '|bquilla' else '' end||') +','') local_only from names
), previous as materialized (
 select p.*, pg_temp.church_fold(coalesce(nullif(btrim(p.congregacion),''),c.nombre)) term from public.profiles p
 left join public.congregations c on c.id=p.congregacion_id where not coalesce(c.official_ipuc,false)
), candidates as (
 select p.id member_id,min(c.id) chosen,count(*) n from previous p join normalized_church c
 on c.district=p.district_id and (p.term in (c.n,c.local_name) or
   (p.term=c.local_only and length(p.term)>=12 and p.term ~ '^[a-z]{3,} .*[a-z]{3,}$' and p.term !~ '^(sede|central|principal|primera|segunda|tercera|iglesia|congregacion) '))
 where length(p.term)>=6 and p.term<>c.city and p.term !~ '^(central|principal|primera|segunda|tercera|sede|iglesia|ipuc|sin registrar|sin congregacion)$'
 group by p.id
)
insert into church_migration_private.prior_affiliation(member_id,church_id,church_name,district,region,assigned_id)
select p.id,p.congregacion_id,p.congregacion,p.district_id,p.region_id,case when c.n=1 then c.chosen end from previous p left join candidates c on c.member_id=p.id
on conflict(member_id) do nothing;
update public.profiles p set congregacion_id=c.id, congregacion=c.nombre,district_id=c.district_id,region_id=c.region_id
from church_migration_private.prior_affiliation b join public.congregations c on c.id=b.assigned_id
where p.id=b.member_id and (p.congregacion_id,p.congregacion,p.district_id,p.region_id) is not distinct from (b.church_id,b.church_name,b.district,b.region);
update public.profiles set pastor_status='approved' where rol='pastor' and pastor_status is null;

create or replace function public.official_profile_church() returns trigger language plpgsql set search_path='' as $$
declare c public.congregations;
begin
 if tg_op='UPDATE' and new.congregacion_id is not distinct from old.congregacion_id then return new; end if;
 if new.congregacion_id is null and tg_op='INSERT' then return new; end if;
 select * into strict c from public.congregations where id=new.congregacion_id and official_ipuc;
 new.congregacion:=c.nombre; new.district_id:=c.district_id; new.region_id:=c.region_id;
 return new;
end $$;
create or replace trigger canonical_profile_church before insert or update of congregacion_id on public.profiles for each row execute function public.official_profile_church();

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path='' as $$
declare m jsonb:=coalesce(new.raw_user_meta_data,'{}'); c public.congregations; v_name text;
 is_admin boolean:=coalesce(new.raw_app_meta_data->>'rol'='admin',false);
begin
 select * into c from public.congregations where official_ipuc and id::text=m->>'congregacion_id';
 if c.id is null and not is_admin then raise exception 'Selecciona una congregación del directorio IPUC.' using errcode='23514'; end if;
 v_name:=coalesce(nullif(btrim(m->>'nombre_completo'),''),nullif(btrim(m->>'name'),''),split_part(new.email,'@',1),'Usuario');
 insert into public.profiles(id,nombre,nombre_completo,email,rol,can_publish,pastor_status,congregacion_id,congregacion,district_id,region_id,cargo,celular,whatsapp,avatar,avatar_color,cuenta_activa)
 values(new.id,split_part(v_name,' ',1),v_name,new.email,case when is_admin then 'admin'::public.app_role else 'multiplicador'::public.app_role end,
 is_admin,case when not is_admin and m->'pastor_requested'='true'::jsonb then 'pending' end,c.id,c.nombre,c.district_id,c.region_id,nullif(btrim(m->>'cargo'),''),
 coalesce(nullif(btrim(m->>'celular'),''),nullif(btrim(m->>'whatsapp'),'')),coalesce(nullif(btrim(m->>'whatsapp'),''),nullif(btrim(m->>'celular'),'')),
 public.initials_from_name(v_name),'#1A237E',true);
 insert into public.profile_badges(profile_id,badge_id) select new.id,id from public.badges where id='b1' on conflict do nothing;
 return new;
end $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;

create or replace function public.review_pastor_request(p_member uuid,p_approve boolean) returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=public.require_followup_admin();
begin
 if p_approve is null then raise exception 'Decisión no válida'; end if;
 update public.profiles set pastor_status=case when p_approve then 'approved' else 'rejected' end,
 rol=case when p_approve then 'pastor'::public.app_role else 'multiplicador'::public.app_role end,
 pastor_reviewed_at=now(),pastor_reviewed_by=actor
 where id=p_member and cuenta_activa and rol='multiplicador' and pastor_status='pending';
 if not found then raise exception 'La solicitud ya no está pendiente.'; end if;
end $$;
revoke all on function public.review_pastor_request(uuid,boolean) from public,anon;
grant execute on function public.review_pastor_request(uuid,boolean) to authenticated;

create or replace function public.assign_legacy_church(p_member uuid,p_church bigint) returns void language plpgsql security definer set search_path='' as $$
begin
 perform public.require_followup_admin();
 if not exists(select from public.congregations where id=p_church and official_ipuc) then raise exception 'Iglesia no válida'; end if;
 update public.profiles p set congregacion_id=p_church where id=p_member and not exists(select from public.congregations c where c.id=p.congregacion_id and c.official_ipuc);
 if not found then raise exception 'El perfil ya tiene una iglesia confirmada.'; end if;
end $$;
revoke all on function public.assign_legacy_church(uuid,bigint) from public,anon;
grant execute on function public.assign_legacy_church(uuid,bigint) to authenticated;

-- @COMMUNITY_STATS@
-- Abort instead of committing a private backup with ineffective access controls.
do $$ begin
 if exists(select from pg_class where oid in ('church_migration_private.prior_functions'::regclass,'church_migration_private.prior_affiliation'::regclass,'public.community_stats'::regclass) and not relrowsecurity)
    or exists(select from (values ('anon'),('authenticated')) roles(r) where
      has_schema_privilege(r,'church_migration_private','usage') or
      has_table_privilege(r,'church_migration_private.prior_affiliation','select') or
      has_table_privilege(r,'church_migration_private.prior_functions','select'))
 then raise exception 'El respaldo no está protegido. No se activó el registro.'; end if;
end $$;
select (select count(*) from public.congregations where official_ipuc) sedes,
 (select count(*) from church_migration_private.prior_affiliation where assigned_id is not null) asignaciones_seguras,
 (select count(*) from public.profiles p where not exists(select from public.congregations c where c.id=p.congregacion_id and c.official_ipuc)) pendientes_de_confirmar,
 (select active_multipliers from public.community_stats where id=1) participantes_activos;
commit;
