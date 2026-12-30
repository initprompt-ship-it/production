revoke update, delete on public.initprompt_posts from anon, authenticated;
grant update (title, excerpt, body, theme, format, duration_minutes, tag, video_url)
  on public.initprompt_posts to authenticated;
grant delete on public.initprompt_posts to authenticated;

drop policy if exists "Admins can update InitPrompt posts" on public.initprompt_posts;
create policy "Admins can update InitPrompt posts"
  on public.initprompt_posts for update
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  with check ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

drop policy if exists "Admins can delete InitPrompt posts" on public.initprompt_posts;
create policy "Admins can delete InitPrompt posts"
  on public.initprompt_posts for delete
  to authenticated
  using ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
