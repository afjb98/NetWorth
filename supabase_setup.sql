-- Einmalig im Supabase SQL-Editor ausführen, um Multi-User-Sync (jeder Nutzer hat sein eigenes Portfolio) zu aktivieren.
-- Das Pokémon-Portfolio (owner_vault) bleibt über seine bestehende RLS-Regel ausschließlich für deinen Admin-Account lesbar.

create table if not exists public.net_worth_vault (
  id text primary key default auth.uid()::text,
  positions jsonb not null default '[]'::jsonb,
  snapshots jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.net_worth_vault
  alter column id set default auth.uid()::text;

alter table public.net_worth_vault enable row level security;

drop policy if exists "Authenticated users manage net_worth_vault" on public.net_worth_vault;
drop policy if exists "Users manage own net_worth_vault" on public.net_worth_vault;

create policy "Users manage own net_worth_vault"
  on public.net_worth_vault
  for all
  to authenticated
  using (auth.uid()::text = id)
  with check (auth.uid()::text = id);
