-- Dedicated My J-Connect project only. This migration grants no account admin access.
begin;

create table my_jconnect.admins (
  owner uuid primary key references auth.users(id) on delete cascade
);
create table my_jconnect.save_analytics_settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false
);
insert into my_jconnect.save_analytics_settings default values;
create table my_jconnect.save_analytics_consents (
  owner uuid primary key references auth.users(id) on delete cascade,
  policy_version text not null,
  agreed_at timestamptz not null default now()
);
create table my_jconnect.save_analytics_articles (
  article_id text primary key,
  canonical_path text unique not null check (canonical_path ~ '^/germany/ja/(living|events|learn-german)/[a-z0-9/-]+/$'),
  title text not null
);
alter table my_jconnect.admins enable row level security;
alter table my_jconnect.save_analytics_settings enable row level security;
alter table my_jconnect.save_analytics_consents enable row level security;
alter table my_jconnect.save_analytics_articles enable row level security;
revoke all on my_jconnect.admins, my_jconnect.save_analytics_settings,
  my_jconnect.save_analytics_consents, my_jconnect.save_analytics_articles from public, anon, authenticated;

-- Reviewed public articles. Keep this explicit: a category or future article is never included automatically.
insert into my_jconnect.save_analytics_articles (article_id, canonical_path, title) values
  ('L041', '/germany/ja/living/germany-bread-guide/', 'ドイツのパン図鑑'),
  ('T001', '/germany/ja/living/duesseldorf-city-guide/', 'デュッセルドルフ半日観光'),
  ('T002', '/germany/ja/living/cologne-city-guide/', 'ケルン観光ガイド'),
  ('T003', '/germany/ja/living/aachen-day-trip/', 'アーヘン日帰り観光'),
  ('T004', '/germany/ja/living/strasbourg-weekend-trip/', 'ストラスブール1泊2日'),
  ('T005', '/germany/ja/living/rhine-river-relax-guide/', 'ライン川の日帰り旅行'),
  ('T006', '/germany/ja/living/nrw-nature-relax-guide/', 'NRWの自然5選'),
  ('T009', '/germany/ja/living/amsterdam-weekend-trip/', 'アムステルダム週末旅行'),
  ('T010', '/germany/ja/living/hamburg-weekend-trip/', 'ハンブルク1泊2日'),
  ('T012', '/germany/ja/living/bremen-weekend-trip/', 'ブレーメン週末旅行'),
  ('T014', '/germany/ja/living/paris-weekend-trip/', 'パリ1泊2日'),
  ('T015', '/germany/ja/living/munich-weekend-trip/', 'ミュンヘン週末旅行'),
  ('T022', '/germany/ja/living/duesseldorf-weekend-trips/', 'デュッセルドルフ発の週末旅行33選'),
  ('C003', '/germany/ja/events/columns/german-bread-culture/', 'ドイツのパン文化'),
  ('G026', '/germany/ja/learn-german/travel-german-phrases/', '旅行で使えるドイツ語');

create function my_jconnect.live_session_owner() returns uuid
language sql stable set search_path = '' as $$
  select s.user_id from auth.sessions s
  where s.user_id = my_jconnect.current_owner()
    and s.id = (auth.jwt()->>'session_id')::uuid
    and (s.not_after is null or s.not_after > now())
    and (auth.jwt()->>'exp')::numeric > extract(epoch from now())
$$;

create function my_jconnect.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not exists (
    select 1 from my_jconnect.admins a where a.owner = my_jconnect.live_session_owner()
  ) then
    raise insufficient_privilege using message = 'Access denied';
  end if;
end $$;

create function my_jconnect.no_store() returns void
language sql set search_path = '' as $$
  select pg_catalog.set_config('response.headers', '[{"Cache-Control":"private, no-store"}]', true)
$$;

create function public.my_jconnect_admin_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  month_start timestamp := date_trunc('month', now() at time zone 'Europe/Berlin');
  account_total bigint;
  trend jsonb;
  analytics_enabled boolean;
  ranking jsonb := '[]'::jsonb;
begin
  perform my_jconnect.require_admin();
  perform my_jconnect.no_store();
  select count(*) into account_total from auth.users u
    where u.deleted_at is null and not u.is_anonymous;

  with signups as (
    select date_trunc('month', u.created_at at time zone 'Europe/Berlin') as month, count(*) as total
    from auth.users u
    where u.deleted_at is null and not u.is_anonymous
      and u.created_at >= ((month_start - interval '11 months') at time zone 'Europe/Berlin')
    group by 1
  )
  select jsonb_agg(jsonb_build_object('month', to_char(m.month, 'YYYY-MM'),
    'count', coalesce(s.total, 0)) order by m.month)
  into trend
  from generate_series(month_start - interval '11 months', month_start, interval '1 month') m(month)
  left join signups s on s.month = m.month;

  select enabled into analytics_enabled from my_jconnect.save_analytics_settings where singleton;
  if analytics_enabled then
    with eligible as materialized (
      select d.items
      from my_jconnect.save_analytics_consents c
      join my_jconnect.documents d using (owner)
      join auth.users u on u.id = c.owner
      where c.policy_version = 'save-analytics-v1' and u.deleted_at is null and not u.is_anonymous
    ), totals as (
      -- A document is unique per account. EXISTS counts the canonical and translated saved keys once.
      select a.article_id, a.canonical_path, a.title, count(*) / 5 * 5 as minimum
      from my_jconnect.save_analytics_articles a
      cross join eligible d
      where exists (
        select 1
        from (values (a.canonical_path), (replace(a.canonical_path, '/germany/ja/', '/germany/en/'))) p(path)
        cross join lateral (select d.items -> ('s:' || p.path) as item) v
        where jsonb_typeof(v.item -> 'generation') = 'string'
          and not v.item ? 'deleted'
      )
      group by a.article_id, a.canonical_path, a.title
      having count(*) >= 5
      order by minimum desc, a.article_id
      limit 25
    )
    select coalesce(jsonb_agg(to_jsonb(t) order by t.minimum desc, t.article_id), '[]'::jsonb)
    into ranking from totals t;
  end if;

  return jsonb_build_object('account_total', account_total, 'trend', trend,
    'analytics_enabled', coalesce(analytics_enabled, false), 'ranking', ranking);
end $$;

create function public.my_jconnect_admin_accounts(email_query text default '', page_offset integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  search_term text := lower(btrim(coalesce(email_query, '')));
  results jsonb;
begin
  perform my_jconnect.require_admin();
  perform my_jconnect.no_store();
  if char_length(search_term) > 254 or page_offset is null or page_offset < 0 then
    raise invalid_parameter_value using message = 'Invalid account filter';
  end if;

  with page as (
    select u.email, u.created_at, u.last_sign_in_at, u.id
    from auth.users u
    where u.deleted_at is null and not u.is_anonymous
      and (search_term = '' or position(search_term in lower(u.email)) > 0)
    order by u.created_at desc nulls last, u.id
    limit 26 offset page_offset
  ), numbered as (
    select p.*, row_number() over (order by p.created_at desc nulls last, p.id) as seq from page p
  )
  select jsonb_build_object('has_more', count(*) > 25,
    'accounts', coalesce(jsonb_agg(jsonb_build_object(
      'email', email, 'created_at', created_at, 'last_sign_in_at', last_sign_in_at
    ) order by seq) filter (where seq <= 25), '[]'::jsonb))
  into results from numbered;
  return results;
end $$;

create function public.my_jconnect_save_analytics_consent(decision boolean default null, policy text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := my_jconnect.live_session_owner();
  analytics_enabled boolean;
begin
  if uid is null then raise insufficient_privilege using message = 'Session ended'; end if;
  perform my_jconnect.no_store();
  select enabled into analytics_enabled from my_jconnect.save_analytics_settings where singleton;
  if decision is true then
    if analytics_enabled is distinct from true or policy is distinct from 'save-analytics-v1' then
      raise invalid_parameter_value using message = 'Consent is unavailable';
    end if;
    insert into my_jconnect.save_analytics_consents (owner, policy_version)
      values (uid, policy)
      on conflict (owner) do update set policy_version = excluded.policy_version, agreed_at = now()
      where my_jconnect.save_analytics_consents.policy_version is distinct from excluded.policy_version;
  elsif decision is false then
    delete from my_jconnect.save_analytics_consents where owner = uid;
  end if;
  return jsonb_build_object('enabled', coalesce(analytics_enabled, false), 'consented', exists (
    select 1 from my_jconnect.save_analytics_consents c where c.owner = uid and c.policy_version = 'save-analytics-v1'
  ));
end $$;

revoke all on function my_jconnect.live_session_owner(), my_jconnect.require_admin(),
  my_jconnect.no_store(), public.my_jconnect_admin_overview(),
  public.my_jconnect_admin_accounts(text, integer), public.my_jconnect_save_analytics_consent(boolean, text)
  from public, anon, authenticated;
grant execute on function public.my_jconnect_admin_overview(),
  public.my_jconnect_admin_accounts(text, integer), public.my_jconnect_save_analytics_consent(boolean, text)
  to authenticated;
notify pgrst, 'reload schema';
commit;
