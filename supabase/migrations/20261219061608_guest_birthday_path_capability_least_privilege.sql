-- Least-privilege permissions for the guest birthday-path capability.
--
-- Forward-only. Does not change data, ownership, RLS policies, the function
-- definition, SECURITY DEFINER behavior, search_path, or default privileges.
--
-- PostgreSQL 17 automatically revokes matching column privileges when table
-- privileges are revoked. The explicit column-level revoke below makes that
-- guarantee explicit for every current non-dropped column.

revoke all privileges
  (id, capability_hash, guest_session_hash, issued_at, expires_at, consumed_at,
   consumed_by_guest_session_hash)
  on table public.guest_birthday_path_capabilities
  from public, anon, authenticated, service_role;

revoke all privileges
  on table public.guest_birthday_path_capabilities
  from public, anon, authenticated, service_role;

grant select, insert, delete
  on table public.guest_birthday_path_capabilities
  to service_role;

revoke all
  on function public.consume_guest_birthday_path_capability(text, text, timestamptz)
  from public, anon, authenticated;

grant execute
  on function public.consume_guest_birthday_path_capability(text, text, timestamptz)
  to service_role;

alter table public.guest_birthday_path_capabilities enable row level security;

/*
READ-ONLY VERIFICATION SQL - run after applying this migration.

-- 1. Effective table privileges.
-- Expect service_role true only for SELECT, INSERT, DELETE.
-- Expect anon and authenticated false for every privilege.
select r.role_name, p.privilege,
       has_table_privilege(
         r.role_name,
         'public.guest_birthday_path_capabilities',
         p.privilege
       ) as allowed
from (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
cross join (values
  ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'),
  ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')
) as p(privilege)
order by r.role_name, p.privilege;

-- 1b. PostgreSQL 17 MAINTAIN check.
-- Expect service_role false and anon/authenticated false.
select r.role_name,
       has_table_privilege(
         r.role_name,
         'public.guest_birthday_path_capabilities',
         'MAINTAIN'
       ) as maintain_allowed
from (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
order by r.role_name;

-- 2. Explicit table ACL entries.
-- Expect owner postgres plus service_role SELECT/INSERT/DELETE only.
-- Expect no PUBLIC, anon, or authenticated rows.
select case when a.grantee = 0 then 'PUBLIC' else gr.rolname end as grantee,
       a.privilege_type,
       a.is_grantable
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join lateral aclexplode(
  coalesce(c.relacl, acldefault('r', c.relowner))
) as a
left join pg_roles gr on gr.oid = a.grantee
where n.nspname = 'public'
  and c.relname = 'guest_birthday_path_capabilities'
order by grantee, a.privilege_type;

-- 2b. Raw column ACLs for every non-dropped column.
select a.attnum, a.attname, a.attacl
from pg_catalog.pg_attribute a
join pg_catalog.pg_class c on c.oid = a.attrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'guest_birthday_path_capabilities'
  and a.attnum > 0
  and not a.attisdropped
order by a.attnum;

-- 2c. Expanded explicit column grants. Expect zero rows.
select a.attnum, a.attname,
       case when x.grantee = 0 then 'PUBLIC' else grantee_role.rolname end as grantee,
       case when x.grantor = 0 then 'PUBLIC' else grantor_role.rolname end as grantor,
       x.privilege_type, x.is_grantable
from (
  select att.attnum, att.attname, att.attacl
  from pg_catalog.pg_attribute att
  join pg_catalog.pg_class c on c.oid = att.attrelid
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'guest_birthday_path_capabilities'
    and att.attnum > 0
    and not att.attisdropped
    and att.attacl is not null
) a
cross join lateral pg_catalog.aclexplode(a.attacl) x
left join pg_catalog.pg_roles grantee_role on grantee_role.oid = x.grantee
left join pg_catalog.pg_roles grantor_role on grantor_role.oid = x.grantor
order by a.attnum, grantee, x.privilege_type;

-- 2d. Effective column privileges.
-- Expect anon/authenticated false everywhere; service_role SELECT/INSERT true
-- from table-level grants and UPDATE/REFERENCES false.
select a.attnum, a.attname, r.role_name, p.privilege,
       pg_catalog.has_column_privilege(
         r.role_name::name,
         'public.guest_birthday_path_capabilities',
         a.attname::text,
         p.privilege
       ) as allowed
from pg_catalog.pg_attribute a
join pg_catalog.pg_class c on c.oid = a.attrelid
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
cross join (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('REFERENCES')) as p(privilege)
where n.nspname = 'public'
  and c.relname = 'guest_birthday_path_capabilities'
  and a.attnum > 0
  and not a.attisdropped
order by a.attnum, r.role_name, p.privilege;

-- 2e. PUBLIC table and column grants. Expect zero rows.
select 'table' as scope,
       null::text as column_name,
       x.privilege_type::text,
       x.is_grantable::boolean
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
cross join lateral pg_catalog.aclexplode(
  coalesce(c.relacl, pg_catalog.acldefault('r', c.relowner))
) x
where n.nspname = 'public'
  and c.relname = 'guest_birthday_path_capabilities'
  and x.grantee = 0
union all
select 'column',
       a.attname::text,
       x.privilege_type::text,
       x.is_grantable::boolean
from (
  select att.attname, att.attacl
  from pg_catalog.pg_attribute att
  join pg_catalog.pg_class c on c.oid = att.attrelid
  join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname = 'guest_birthday_path_capabilities'
    and att.attnum > 0
    and not att.attisdropped
    and att.attacl is not null
) a
cross join lateral pg_catalog.aclexplode(a.attacl) x
where x.grantee = 0;

-- 3. Table ownership and RLS state.
-- Expect owner postgres, relrowsecurity true, relforcerowsecurity false.
select n.nspname, c.relname,
       pg_get_userbyid(c.relowner) as owner,
       c.relrowsecurity,
       c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'guest_birthday_path_capabilities';

-- Expect zero policy rows.
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'guest_birthday_path_capabilities'
order by policyname;

-- 4. Schema ownership and USAGE.
-- Expect USAGE true and CREATE false for all three roles.
select n.nspname, pg_get_userbyid(n.nspowner) as schema_owner,
       r.role_name,
       has_schema_privilege(r.role_name, 'public', 'USAGE') as has_usage,
       has_schema_privilege(r.role_name, 'public', 'CREATE') as has_create
from pg_namespace n
cross join (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
where n.nspname = 'public'
order by r.role_name;

-- 5. Effective RPC execution.
-- Expect false for anon/authenticated and true for service_role.
select r.role_name,
       has_function_privilege(
         r.role_name,
         'public.consume_guest_birthday_path_capability(text,text,timestamptz)',
         'EXECUTE'
       ) as can_execute
from (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
order by r.role_name;

-- 6. Explicit function ACL and function metadata.
-- Expect postgres and service_role EXECUTE only.
select case when a.grantee = 0 then 'PUBLIC' else gr.rolname end as grantee,
       a.privilege_type,
       a.is_grantable
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join lateral aclexplode(
  coalesce(p.proacl, acldefault('f', p.proowner))
) as a
left join pg_roles gr on gr.oid = a.grantee
where n.nspname = 'public'
  and p.oid = 'public.consume_guest_birthday_path_capability(text,text,timestamptz)'::regprocedure
order by grantee, a.privilege_type;

-- Expect owner postgres, prosecdef true,
-- proconfig containing search_path=public, pg_temp.
select n.nspname, p.proname,
       pg_get_function_identity_arguments(p.oid) as identity_args,
       pg_get_userbyid(p.proowner) as owner,
       p.prosecdef,
       p.proconfig
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.oid = 'public.consume_guest_birthday_path_capability(text,text,timestamptz)'::regprocedure;

-- 7. Read-only default-privilege snapshot.
-- This migration intentionally does not modify these rows.
select pg_get_userbyid(d.defaclrole) as owner,
       case
         when d.defaclnamespace = 0 then 'GLOBAL'
         else d.defaclnamespace::regnamespace::text
       end as schema_name,
       d.defaclobjtype as object_type,
       case
         when a.grantee = 0 then 'PUBLIC'
         else pg_get_userbyid(a.grantee)
       end as grantee,
       a.privilege_type
from pg_default_acl d
cross join lateral aclexplode(d.defaclacl) a
where d.defaclnamespace in (0, 'public'::regnamespace)
order by 1, 2, 3, 4, 5;

-- 8. Outgoing memberships for inherited privileges.
select m.member::regrole as member_role,
       m.roleid::regrole as granted_role,
       m.admin_option,
       member_role.rolinherit
from pg_catalog.pg_auth_members m
join pg_catalog.pg_roles member_role on member_role.oid = m.member
where m.member in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)
order by 1, 2;
*/
