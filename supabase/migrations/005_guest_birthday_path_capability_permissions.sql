-- Permission hardening for the guest birthday-path capability.
--
-- Migration 004 enables RLS and secures the RPC, but table privileges are
-- inherited from the schema/table defaults. Revoke all browser-role access and
-- grant only the operations used by the server-side service role.
--
-- Existing objects are fixed by the explicit object-level revokes below.
-- Default privileges affect only future objects; they cannot re-grant access to
-- this table or function after these statements run. The verification queries
-- at the end also inspect default privileges and role memberships so a broader
-- default-privilege problem can be found and handled separately.

revoke all privileges
  on table public.guest_birthday_path_capabilities
  from public, anon, authenticated;

revoke all
  on function public.consume_guest_birthday_path_capability(text, text, timestamptz)
  from public, anon, authenticated;

grant select, insert, update, delete
  on table public.guest_birthday_path_capabilities
  to service_role;

grant execute
  on function public.consume_guest_birthday_path_capability(text, text, timestamptz)
  to service_role;

-- Keep RLS enabled. No anon/authenticated policies are added.
alter table public.guest_birthday_path_capabilities enable row level security;

/*
READ-ONLY VERIFICATION SQL (run in the target environment after applying this
migration; do not run from the application):

-- 1. Effective privileges. Expect no SELECT/INSERT/UPDATE/DELETE for anon or
-- authenticated, and expect all four for service_role. The remaining
-- privileges should also be false for anon and authenticated.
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

-- 2. Explicit table ACL entries. Expect no grantee rows for PUBLIC, anon or
-- authenticated; service_role may show SELECT, INSERT, UPDATE and DELETE.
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

-- 3. RLS state and policies. Expect relrowsecurity = true and no policies for
-- anon or authenticated (zero rows is expected).
select n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname = 'guest_birthday_path_capabilities';

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename = 'guest_birthday_path_capabilities';

-- 4. Effective RPC execution. Expect false for anon and authenticated, and
-- true for service_role.
select r.role_name,
       has_function_privilege(
         r.role_name,
         'public.consume_guest_birthday_path_capability(text,text,timestamptz)',
         'EXECUTE'
       ) as can_execute
from (values ('anon'), ('authenticated'), ('service_role')) as r(role_name);

-- 5. Explicit function ACL entries. Expect no PUBLIC/anon/authenticated
-- EXECUTE grant; service_role may show EXECUTE.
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
  and p.proname = 'consume_guest_birthday_path_capability'
order by grantee, a.privilege_type;

-- 6. Default privileges that could affect future objects. Existing objects
-- are protected by the explicit revokes above. If any PUBLIC/anon/authenticated
-- row is returned for tables or functions in public (or global defaults),
-- review it separately before creating more objects.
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

-- 7. Role memberships that could pass privileges indirectly. Review membership
-- in anon/authenticated/service_role; membership alone does not grant table or
-- function access without a matching ACL grant.
select member.rolname as member_role,
       granted.rolname as granted_role,
       m.admin_option
from pg_auth_members m
join pg_roles member on member.oid = m.member
join pg_roles granted on granted.oid = m.roleid
where granted.rolname in ('anon', 'authenticated', 'service_role')
order by 1, 2;
*/
