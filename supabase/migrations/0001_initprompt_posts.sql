create table if not exists public.initprompt_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  excerpt text not null,
  body text not null,
  theme text not null check (theme in (
    'AI & Technology',
    'Leadership',
    'Career Growth',
    'Workplace Insights'
  )),
  format text not null check (format in ('Video', 'Article')),
  duration_minutes integer not null check (duration_minutes between 1 and 120),
  tag text not null,
  video_url text,
  author_id uuid references auth.users(id) on delete set null,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.initprompt_posts enable row level security;

revoke all on public.initprompt_posts from anon, authenticated;
grant select on public.initprompt_posts to anon, authenticated;
grant insert on public.initprompt_posts to authenticated;

drop policy if exists "Anyone can read published InitPrompt posts" on public.initprompt_posts;
create policy "Anyone can read published InitPrompt posts"
  on public.initprompt_posts for select
  to anon, authenticated
  using (published_at <= now());

drop policy if exists "Admins can publish InitPrompt posts" on public.initprompt_posts;
create policy "Admins can publish InitPrompt posts"
  on public.initprompt_posts for insert
  to authenticated
  with check (
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    and author_id = (select auth.uid())
  );
