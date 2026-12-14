-- DystryktMC website content backend (run once in Supabase SQL Editor).
-- Uses public read access for content. Writes require an allowlisted admin.

create extension if not exists pgcrypto;

create table if not exists public.site_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 90),
  body text not null check (char_length(body) between 1 and 1200),
  category text not null default 'Nowość' check (category in ('Ważne', 'Aktualizacja', 'Wydarzenie', 'Nowość')),
  published boolean not null default false,
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);

create table if not exists public.gallery (
  id uuid primary key default gen_random_uuid(),
  image_path text not null unique check (char_length(image_path) between 1 and 180),
  caption text not null default '' check (char_length(caption) <= 100),
  created_by uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now()
);

create index if not exists announcements_public_created_idx
  on public.announcements (published, created_at desc);
create index if not exists gallery_created_idx
  on public.gallery (created_at desc);

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.site_admins
    where user_id = (select auth.uid())
  );
$$;

alter table public.site_admins enable row level security;
alter table public.announcements enable row level security;
alter table public.gallery enable row level security;

drop policy if exists "admins can verify own membership" on public.site_admins;
create policy "admins can verify own membership"
  on public.site_admins for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "public can read published announcements" on public.announcements;
create policy "public can read published announcements"
  on public.announcements for select to anon, authenticated
  using (published = true);

drop policy if exists "admins can read all announcements" on public.announcements;
create policy "admins can read all announcements"
  on public.announcements for select to authenticated
  using (public.is_site_admin());

drop policy if exists "admins can create announcements" on public.announcements;
create policy "admins can create announcements"
  on public.announcements for insert to authenticated
  with check (public.is_site_admin() and created_by = (select auth.uid()));

drop policy if exists "admins can update announcements" on public.announcements;
create policy "admins can update announcements"
  on public.announcements for update to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

drop policy if exists "admins can delete announcements" on public.announcements;
create policy "admins can delete announcements"
  on public.announcements for delete to authenticated
  using (public.is_site_admin());

drop policy if exists "public can read gallery" on public.gallery;
create policy "public can read gallery"
  on public.gallery for select to anon, authenticated
  using (true);

drop policy if exists "admins can create gallery entries" on public.gallery;
create policy "admins can create gallery entries"
  on public.gallery for insert to authenticated
  with check (public.is_site_admin() and created_by = (select auth.uid()));

drop policy if exists "admins can delete gallery entries" on public.gallery;
create policy "admins can delete gallery entries"
  on public.gallery for delete to authenticated
  using (public.is_site_admin());

grant select on public.announcements, public.gallery to anon, authenticated;
grant insert, update, delete on public.announcements to authenticated;
grant insert, delete on public.gallery to authenticated;
grant select on public.site_admins to authenticated;
grant execute on function public.is_site_admin() to authenticated;

-- Public reads for displaying the gallery, but only admins can upload/delete.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dystrykt-gallery',
  'dystrykt-gallery',
  true,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public can view DystryktMC gallery images" on storage.objects;
create policy "public can view DystryktMC gallery images"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'dystrykt-gallery');

drop policy if exists "admins can upload DystryktMC gallery images" on storage.objects;
create policy "admins can upload DystryktMC gallery images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'dystrykt-gallery' and public.is_site_admin());

drop policy if exists "admins can delete DystryktMC gallery images" on storage.objects;
create policy "admins can delete DystryktMC gallery images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'dystrykt-gallery' and public.is_site_admin());
