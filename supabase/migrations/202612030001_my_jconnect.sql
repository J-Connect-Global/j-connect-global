-- Use a dedicated My J-Connect project. Only these RPCs are exposed.
begin;
create schema if not exists my_jconnect;
revoke all on schema my_jconnect from public, anon, authenticated;
create table my_jconnect.documents (
  owner uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null,
  items jsonb not null check (octet_length(items::text) <= 4000000)
);
alter table my_jconnect.documents enable row level security;
revoke all on my_jconnect.documents from public, anon, authenticated;

create function my_jconnect.current_owner() returns uuid
language sql stable security invoker set search_path = '' as $$
  select s.user_id from auth.sessions s
  where s.user_id = auth.uid() and s.id = (auth.jwt()->>'session_id')::uuid
$$;

create table my_jconnect.consents (
  owner uuid primary key references auth.users(id) on delete cascade,
  policy_version text not null,
  agreed_at timestamptz not null
);
alter table my_jconnect.consents enable row level security;
revoke all on my_jconnect.consents from public, anon, authenticated;

create function public.my_jconnect_consent(policy text) returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := my_jconnect.current_owner();
begin
  if uid is null then raise insufficient_privilege using message = 'Session ended'; end if;
  if policy is distinct from '2026-12-03' then raise invalid_parameter_value; end if;
  insert into my_jconnect.consents values (uid, policy, now())
    on conflict (owner) do update set policy_version = excluded.policy_version, agreed_at = excluded.agreed_at;
end $$;

-- An omitted document reads. A write succeeds only against the observed revision.
create function public.my_jconnect_sync(expected bigint default -1, document jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := my_jconnect.current_owner();
  snapshot my_jconnect.documents;
  changed boolean := false;
begin
  if uid is null then raise insufficient_privilege using message = 'Session ended'; end if;
  if not exists (select 1 from my_jconnect.consents where owner = uid and policy_version = '2026-12-03') then
    raise insufficient_privilege using message = 'Consent required';
  end if;
  if document is not null then
    if jsonb_typeof(document) <> 'object' or octet_length(document::text) > 4000000 then
      raise exception using errcode = '22023', message = 'Document size or format';
    end if;
    if expected = 0 then
      insert into my_jconnect.documents values (uid, 1, document)
        on conflict (owner) do nothing;
    else
      update my_jconnect.documents set revision = revision + 1, items = items || document
        where owner = uid and revision = expected;
    end if;
    changed := found;
  end if;
  select * into snapshot from my_jconnect.documents where owner = uid;
  return jsonb_build_object('revision', coalesce(snapshot.revision, 0), 'accepted', changed,
    'items', case when changed or (snapshot.revision = expected and document is null) then null
                  else coalesce(snapshot.items, '{}'::jsonb) end);
end $$;

create function public.my_jconnect_delete() returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := my_jconnect.current_owner();
begin
  if uid is null then raise insufficient_privilege using message = 'Session ended'; end if;
  delete from auth.users where id = uid;
end $$;
revoke all on function my_jconnect.current_owner(), public.my_jconnect_sync(bigint,jsonb),
  public.my_jconnect_consent(text), public.my_jconnect_delete() from public, anon, authenticated;
grant execute on function public.my_jconnect_sync(bigint,jsonb), public.my_jconnect_consent(text), public.my_jconnect_delete() to authenticated;
commit;
