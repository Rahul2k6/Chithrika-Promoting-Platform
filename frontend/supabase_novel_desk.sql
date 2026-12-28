-- Chithrika Novel Desk — Supabase Postgres Setup
-- Paste and run this once in your Supabase Dashboard -> SQL Editor.
--
-- Split architecture:
--   * Supabase (this table + your existing Supabase Auth) manages each author's
--     Novel Desk library, drafts, publish settings, and owner-only sync metadata.
--   * Cloudflare Worker (R2 bucket BOOKS + D1 chithrika-db) stores published book
--     files, covers, public/private delivery, and IP-hashed reading analytics.

create extension if not exists pgcrypto;

create table if not exists public.novel_desk_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,

  title text not null check (char_length(trim(title)) >= 1 and char_length(title) <= 140),
  subtitle text not null default '',
  description text not null default '',
  author_name text not null default '',
  author_bio text not null default '',
  category text not null default 'Fiction',
  language text not null default 'English',
  end_note text not null default 'THE END',
  paper_theme text not null default 'ivory'
    check (paper_theme in ('coffee', 'ivory', 'parchment', 'obsidian')),

  status text not null default 'draft'
    check (status in ('draft', 'published', 'unpublished')),
  visibility text not null default 'public'
    check (visibility in ('public', 'private')),

  -- Ready for future payment mode (default free)
  pricing_mode text not null default 'free'
    check (pricing_mode in ('free', 'paid')),
  price_cents integer not null default 0 check (price_cents >= 0),
  currency text not null default 'INR',

  -- Cloudflare Worker storage & management link (protected by owner-only RLS)
  cf_book_id text,
  cf_management_token text,
  cf_recovery_code text,
  share_token text,
  read_url text,
  cover_url text,

  -- Cloud-synced draft data (replaces local SharedPreferences)
  cover_base64 text,
  page_count integer not null default 0 check (page_count >= 0),
  chapter_count integer not null default 0 check (chapter_count >= 0),
  chapters_json jsonb not null default '[]'::jsonb,

  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_novel_desk_books_user_updated
  on public.novel_desk_books (user_id, updated_at desc);

create index if not exists idx_novel_desk_books_cf_book_id
  on public.novel_desk_books (cf_book_id)
  where cf_book_id is not null;

-- Keep updated_at current automatically on every update
create or replace function public.set_novel_desk_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_novel_desk_books_updated_at on public.novel_desk_books;
create trigger trg_novel_desk_books_updated_at
  before update on public.novel_desk_books
  for each row
  execute function public.set_novel_desk_updated_at();

-- Strict owner-only Row Level Security (RLS)
alter table public.novel_desk_books enable row level security;

revoke all on table public.novel_desk_books from anon;
grant select, insert, update, delete on table public.novel_desk_books to authenticated;

drop policy if exists novel_desk_books_select_own on public.novel_desk_books;
create policy novel_desk_books_select_own
  on public.novel_desk_books
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists novel_desk_books_insert_own on public.novel_desk_books;
create policy novel_desk_books_insert_own
  on public.novel_desk_books
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists novel_desk_books_update_own on public.novel_desk_books;
create policy novel_desk_books_update_own
  on public.novel_desk_books
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists novel_desk_books_delete_own on public.novel_desk_books;
create policy novel_desk_books_delete_own
  on public.novel_desk_books
  for delete
  to authenticated
  using (auth.uid() = user_id);
