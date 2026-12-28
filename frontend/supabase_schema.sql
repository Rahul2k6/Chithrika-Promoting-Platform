-- Chithrika Author Cloud Schema (Supabase Postgres + Storage)
-- Run once in the Supabase SQL Editor. Safe to re-run (idempotent).

create extension if not exists pgcrypto;

-- 1. Main books table (drafts, public books, private share-link books, payment-ready)
create table if not exists public.author_books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null default 'Untitled Novel',
  subtitle text not null default '',
  description text not null default '',
  author_name text not null default '',
  author_bio text not null default '',
  category text not null default 'Fiction',
  language text not null default 'English',
  end_note text not null default 'THE END',
  paper_theme text not null default 'ivory'
    check (paper_theme in ('coffee', 'ivory', 'parchment', 'obsidian')),
  cover_url text,
  cover_path text,
  chapters jsonb not null default '[{"id":"ch_1","title":"Chapter I","body":"","images":[]}]'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'unpublished')),
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),
  share_token text unique,
  -- Future payment readiness (defaults to free; no payment UI active yet)
  pricing_mode text not null default 'free'
    check (pricing_mode in ('free', 'paid')),
  price_cents integer not null default 0
    check (price_cents >= 0),
  currency text not null default 'INR',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists author_books_owner_idx
  on public.author_books (owner_id, updated_at desc);

create index if not exists author_books_public_idx
  on public.author_books (status, visibility, published_at desc);

create index if not exists author_books_share_token_idx
  on public.author_books (share_token)
  where share_token is not null;

-- 2. Keep updated_at current on every update
create or replace function public.set_author_books_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_author_books_updated_at on public.author_books;
create trigger trg_author_books_updated_at
  before update on public.author_books
  for each row execute function public.set_author_books_updated_at();

-- 3. Row Level Security (strict isolation)
alter table public.author_books enable row level security;

-- Authors manage only their own books
drop policy if exists "Owners can read own books" on public.author_books;
create policy "Owners can read own books"
  on public.author_books for select
  using (auth.uid() = owner_id);

drop policy if exists "Owners can insert own books" on public.author_books;
create policy "Owners can insert own books"
  on public.author_books for insert
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update own books" on public.author_books;
create policy "Owners can update own books"
  on public.author_books for update
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete own books" on public.author_books;
create policy "Owners can delete own books"
  on public.author_books for delete
  using (auth.uid() = owner_id);

-- Public published books are smoothly readable by everyone with NO key required
drop policy if exists "Anyone can view public published books" on public.author_books;
create policy "Anyone can view public published books"
  on public.author_books for select
  using (status = 'published' and visibility = 'public');

-- 4. Token-gated RPC for private shareable links (does NOT expose other private books)
create or replace function public.get_shared_book(p_token text)
returns setof public.author_books
language sql
security definer
set search_path = public
as $$
  select *
  from public.author_books
  where status = 'published'
    and visibility = 'private'
    and share_token is not null
    and share_token = p_token
  limit 1;
$$;

grant execute on function public.get_shared_book(text) to anon, authenticated;

-- 5. Supabase Storage bucket for cover art & chapter illustrations
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'chithrika-books',
  'chithrika-books',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: users can write/delete only inside their own <auth.uid()>/ folder.
-- No anonymous LIST policy is added so private asset filenames cannot be enumerated.
drop policy if exists "Authors upload own book assets" on storage.objects;
create policy "Authors upload own book assets"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'chithrika-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authors update own book assets" on storage.objects;
create policy "Authors update own book assets"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'chithrika-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authors delete own book assets" on storage.objects;
create policy "Authors delete own book assets"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'chithrika-books'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
