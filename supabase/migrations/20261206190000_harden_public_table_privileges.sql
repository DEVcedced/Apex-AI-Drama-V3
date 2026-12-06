-- Row-level security does not constrain TRUNCATE, REFERENCES, or TRIGGER privileges.
-- Keep ordinary DML grants for existing RLS policies, but remove non-row privileges
-- from public API roles and prevent future postgres-owned public tables inheriting them.

revoke truncate, references, trigger
on all tables in schema public
from anon, authenticated;

alter default privileges for role postgres in schema public
revoke truncate, references, trigger on tables from anon, authenticated;
