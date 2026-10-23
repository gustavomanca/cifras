create table public.songs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null,
  artist text not null default '',
  original_key text not null default '',
  current_key text not null default '',
  bpm integer check (bpm > 0),
  rhythm text not null default '',
  tags text[] not null default '{}',
  content text not null,
  favorite boolean not null default false,
  play_count integer not null default 0 check (play_count >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index songs_user_id_idx on public.songs (user_id);

alter table public.songs enable row level security;
revoke all on public.songs from anon;
grant select, insert, update, delete on public.songs to authenticated;

create policy "Read own songs" on public.songs
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own songs" on public.songs
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own songs" on public.songs
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Delete own songs" on public.songs
  for delete to authenticated using ((select auth.uid()) = user_id);

create function public.set_songs_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = pg_catalog.clock_timestamp();
  return new;
end;
$$;

create trigger songs_updated_at before update on public.songs
  for each row execute function public.set_songs_updated_at();
