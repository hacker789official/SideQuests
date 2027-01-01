-- SideQuests server-side account/session and profile persistence.
-- No browser role receives table privileges or an RLS policy.
create table if not exists public.sidequests_app_store (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.sidequests_app_store enable row level security;
revoke all on table public.sidequests_app_store from anon, authenticated;
revoke all on table public.sidequests_app_store from public;
grant select, insert, update, delete on table public.sidequests_app_store to service_role;

comment on table public.sidequests_app_store is
  'Private SideQuests server-managed account/session and profile records; never expose to browser roles.';
