create schema if not exists private;

create or replace function private.assign_initprompt_admin_by_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = 'roopeshmk680@gmail.com' then
    new.raw_app_meta_data :=
      coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin');
  elsif tg_op = 'UPDATE' then
    if lower(coalesce(old.email, '')) = 'roopeshmk680@gmail.com' then
      new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) - 'role';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.assign_initprompt_admin_by_email() from public, anon, authenticated;

drop trigger if exists assign_initprompt_admin_by_email on auth.users;
create trigger assign_initprompt_admin_by_email
  before insert or update of email on auth.users
  for each row execute function private.assign_initprompt_admin_by_email();

update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
where lower(email) = 'roopeshmk680@gmail.com';
