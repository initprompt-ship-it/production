create or replace function private.assign_initprompt_admin_by_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(coalesce(new.email, '')) = 'initprompt@gmail.com' then
    new.raw_app_meta_data :=
      coalesce(new.raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin');
  elsif tg_op = 'UPDATE' then
    if lower(coalesce(old.email, '')) in (
      'roopeshmk680@gmail.com',
      'roopeshmk@680gmail.com',
      'initprmpt@gmail.com',
      'initprompt@gmail.com'
    ) then
      new.raw_app_meta_data := coalesce(new.raw_app_meta_data, '{}'::jsonb) - 'role';
    end if;
  end if;

  return new;
end;
$$;

update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) - 'role'
where lower(email) in (
  'roopeshmk680@gmail.com',
  'roopeshmk@680gmail.com',
  'initprmpt@gmail.com'
);

update auth.users
set raw_app_meta_data =
  coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', 'admin')
where lower(email) = 'initprompt@gmail.com';
