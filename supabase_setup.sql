-- Einmalig im Supabase SQL-Editor ausführen, um Gold/ETF/BTC & Verlauf zwischen PC und iPhone zu synchronisieren.
-- Das Pokémon-Portfolio (owner_vault) wird von der neuen App nur read-only gelesen und benötigt keine Änderung.

create table if not exists public.net_worth_vault (
  id text primary key,
  positions jsonb not null default '[]'::jsonb,
  snapshots jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.net_worth_vault enable row level security;

-- Nur angemeldete Nutzer (dein bestehendes Supabase-Admin-Konto) dürfen lesen und schreiben
create policy "Authenticated users manage net_worth_vault"
  on public.net_worth_vault
  for all
  to authenticated
  using (true)
  with check (true);
