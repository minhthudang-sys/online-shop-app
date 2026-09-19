-- scripts/check-public-schema-grants.sql
-- Run in the Supabase SQL editor (or via psql against DATABASE_URL).
-- Confirms whether Payload's tables in the `public` schema are reachable
-- through Supabase's Data API (PostgREST) via the anon/authenticated roles.
-- If this returns ANY rows, the Data API can read/write Payload's tables
-- directly, bypassing Payload's own access control entirely.

select grantee, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('users', 'products', 'media', 'payload_migrations', 'payload_preferences')
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
