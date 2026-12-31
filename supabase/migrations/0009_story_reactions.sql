create table if not exists public.initprompt_story_reactions (
  story_id text not null check (story_id <> '' and char_length(story_id) <= 100),
  visitor_id uuid not null,
  reaction text not null check (reaction in ('like', 'dislike')),
  primary key (story_id, visitor_id)
);

alter table public.initprompt_story_reactions enable row level security;
revoke all on public.initprompt_story_reactions from public, anon, authenticated;

create or replace function public.get_initprompt_reaction_counts(
  p_story_ids text[],
  p_visitor_id uuid
)
returns table (
  story_id text,
  likes bigint,
  dislikes bigint,
  user_reaction text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_visitor_id is null or p_story_ids is null or cardinality(p_story_ids) > 100 then
    raise exception 'Invalid reaction count request.';
  end if;

  return query
  select
    r.story_id,
    count(*) filter (where r.reaction = 'like'),
    count(*) filter (where r.reaction = 'dislike'),
    max(r.reaction) filter (where r.visitor_id = p_visitor_id)
  from public.initprompt_story_reactions as r
  where r.story_id = any(p_story_ids)
  group by r.story_id;
end;
$$;

create or replace function public.set_initprompt_story_reaction(
  p_story_id text,
  p_visitor_id uuid,
  p_reaction text
)
returns table (
  likes bigint,
  dislikes bigint,
  user_reaction text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_story_id is null or p_story_id = '' or char_length(p_story_id) > 100
    or p_visitor_id is null
    or p_reaction is null
    or p_reaction not in ('like', 'dislike', 'clear')
  then
    raise exception 'Invalid story reaction.';
  end if;

  if p_reaction = 'clear' then
    delete from public.initprompt_story_reactions
    where story_id = p_story_id and visitor_id = p_visitor_id;
  else
    insert into public.initprompt_story_reactions (story_id, visitor_id, reaction)
    values (p_story_id, p_visitor_id, p_reaction)
    on conflict (story_id, visitor_id)
    do update set reaction = excluded.reaction;
  end if;

  return query
  select
    count(*) filter (where r.reaction = 'like'),
    count(*) filter (where r.reaction = 'dislike'),
    (
      select current_vote.reaction
      from public.initprompt_story_reactions as current_vote
      where current_vote.story_id = p_story_id
        and current_vote.visitor_id = p_visitor_id
      limit 1
    )
  from public.initprompt_story_reactions as r
  where r.story_id = p_story_id;
end;
$$;

revoke all on function public.get_initprompt_reaction_counts(text[], uuid) from public;
revoke all on function public.set_initprompt_story_reaction(text, uuid, text) from public;
grant execute on function public.get_initprompt_reaction_counts(text[], uuid) to anon, authenticated;
grant execute on function public.set_initprompt_story_reaction(text, uuid, text) to anon, authenticated;

create or replace function private.cleanup_initprompt_story_reactions()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.initprompt_story_reactions
  where story_id = old.id::text;
  return old;
end;
$$;

drop trigger if exists cleanup_initprompt_story_reactions on public.initprompt_posts;
create trigger cleanup_initprompt_story_reactions
  after delete on public.initprompt_posts
  for each row execute function private.cleanup_initprompt_story_reactions();
