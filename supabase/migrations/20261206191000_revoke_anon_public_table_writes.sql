-- Public API users do not need direct write access. All writes require a
-- registered account and are guarded by authenticated-only RLS policies or RPCs.
revoke insert, update, delete on all tables in schema public from anon;

alter default privileges for role postgres in schema public
revoke insert, update, delete on tables from anon;
