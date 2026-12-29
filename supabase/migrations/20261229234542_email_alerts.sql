-- Email alerts: who follows which company or public body.
--
-- Unlike the search index, these tables hold personal data (email addresses).
-- RLS is on with no policies, and anon/authenticated have no grants, so only
-- the server (secret key) can reach them, and only through the functions below.

create table public.alert_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email)) and length(email) <= 254),
  created_at timestamptz not null default now()
);

create table public.alert_subscriptions (
  id uuid primary key default gen_random_uuid(),
  subscriber_id uuid not null references public.alert_subscribers (id) on delete cascade,
  kind text not null check (kind in ('empresa', 'organisme')),
  target_id text not null,                      -- NIF, or the public body's name
  target_name text not null,
  created_at timestamptz not null default now(),
  confirm_sent_at timestamptz,
  confirm_sends integer not null default 0,
  confirmed_at timestamptz,                     -- null until the emailed link is used
  -- Publications up to this moment are already notified. Local Catalan time
  -- without zone, like the publication dates in the open data.
  notified_until timestamp,
  unique (subscriber_id, kind, target_id)
);
create index alert_subscriptions_confirm_sent on public.alert_subscriptions (confirm_sent_at);

alter table public.alert_subscribers enable row level security;
alter table public.alert_subscriptions enable row level security;
revoke all on public.alert_subscribers, public.alert_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.alert_subscribers, public.alert_subscriptions to service_role;

-- Drops sign-ups never confirmed within 7 days, and addresses with nothing left.
create function public.alert_purge()
returns void language sql set search_path = public as $$
  delete from alert_subscriptions where confirmed_at is null and created_at < now() - interval '7 days';
  delete from alert_subscribers s where not exists (select 1 from alert_subscriptions a where a.subscriber_id = s.id);
$$;

-- Registers a sign-up and says whether to send the confirmation email.
-- status: send | active | limited | busy. The limits stop the form from being
-- used to flood someone's inbox or to burn the email quota.
create function public.alert_request(p_email text, p_kind text, p_target_id text, p_target_name text)
returns jsonb language plpgsql set search_path = public as $$
declare
  v_email text := lower(btrim(p_email));
  v_subscriber uuid;
  v_sub alert_subscriptions;
begin
  perform pg_advisory_xact_lock(hashtext('alert_request'));
  perform alert_purge();

  if (select count(*) from alert_subscriptions where confirm_sent_at > now() - interval '24 hours') >= 200 then
    return jsonb_build_object('status', 'busy');
  end if;

  select id into v_subscriber from alert_subscribers where email = v_email;
  if v_subscriber is not null then
    select * into v_sub from alert_subscriptions
      where subscriber_id = v_subscriber and kind = p_kind and target_id = p_target_id;
    if v_sub.confirmed_at is not null then
      return jsonb_build_object('status', 'active');
    end if;
    if v_sub.confirm_sends >= 3
      or v_sub.confirm_sent_at > now() - interval '5 minutes'
      or (select coalesce(sum(confirm_sends), 0) from alert_subscriptions
          where subscriber_id = v_subscriber and confirm_sent_at > now() - interval '24 hours') >= 6
      or (v_sub.id is null and (select count(*) from alert_subscriptions where subscriber_id = v_subscriber) >= 20)
    then
      return jsonb_build_object('status', 'limited');
    end if;
  else
    insert into alert_subscribers (email) values (v_email) returning id into v_subscriber;
  end if;

  insert into alert_subscriptions (subscriber_id, kind, target_id, target_name, confirm_sent_at, confirm_sends)
  values (v_subscriber, p_kind, p_target_id, p_target_name, now(), 1)
  on conflict (subscriber_id, kind, target_id) do update
    set confirm_sent_at = now(), confirm_sends = alert_subscriptions.confirm_sends + 1, target_name = excluded.target_name
  returning * into v_sub;
  return jsonb_build_object('status', 'send', 'subscription_id', v_sub.id);
end;
$$;

-- The confirmation email could not be sent: let the visitor try again now.
create function public.alert_request_undo(p_subscription_id uuid)
returns void language sql set search_path = public as $$
  update alert_subscriptions set confirm_sent_at = null, confirm_sends = greatest(confirm_sends - 1, 0)
  where id = p_subscription_id and confirmed_at is null;
$$;

-- Activates an alert; returns the subscriber id, or null if it no longer exists.
-- Starts one day back because the open data is published with a day's delay.
create function public.alert_confirm(p_subscription_id uuid)
returns uuid language sql set search_path = public as $$
  update alert_subscriptions
  set confirmed_at = coalesce(confirmed_at, now()),
      notified_until = coalesce(notified_until, (now() at time zone 'Europe/Madrid') - interval '1 day')
  where id = p_subscription_id
  returning subscriber_id;
$$;

create function public.alert_list(p_subscriber_id uuid)
returns jsonb language sql stable set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'kind', kind, 'target_id', target_id, 'target_name', target_name) order by target_name), '[]'::jsonb)
  from alert_subscriptions where subscriber_id = p_subscriber_id and confirmed_at is not null;
$$;

-- Removes one alert, or all of them (and the address) when p_subscription_id is null.
create function public.alert_remove(p_subscriber_id uuid, p_subscription_id uuid default null)
returns void language sql set search_path = public as $$
  delete from alert_subscriptions
  where subscriber_id = p_subscriber_id and (p_subscription_id is null or id = p_subscription_id);
  delete from alert_subscribers s
  where s.id = p_subscriber_id and not exists (select 1 from alert_subscriptions a where a.subscriber_id = s.id);
$$;

-- Every active alert, for the daily job. One JSON value, so PostgREST's
-- 1,000-row limit does not cut the list.
create function public.alert_due()
returns jsonb language plpgsql set search_path = public as $$
begin
  perform alert_purge();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'subscriber_id', s.id, 'email', s.email, 'kind', a.kind,
      'target_id', a.target_id, 'target_name', a.target_name,
      'notified_until', to_char(a.notified_until, 'YYYY-MM-DD"T"HH24:MI:SS.MS')) order by a.notified_until, s.id), '[]'::jsonb)
    from alert_subscriptions a join alert_subscribers s on s.id = a.subscriber_id
    where a.confirmed_at is not null
  );
end;
$$;

create function public.alert_mark(p_ids uuid[], p_until timestamp)
returns void language sql set search_path = public as $$
  update alert_subscriptions set notified_until = p_until where id = any(p_ids) and notified_until < p_until;
$$;

-- Supabase grants new functions to anon and authenticated by default.
revoke execute on function
  public.alert_purge(), public.alert_request(text, text, text, text), public.alert_request_undo(uuid),
  public.alert_confirm(uuid), public.alert_list(uuid), public.alert_remove(uuid, uuid),
  public.alert_due(), public.alert_mark(uuid[], timestamp)
from public, anon, authenticated;
grant execute on function
  public.alert_purge(), public.alert_request(text, text, text, text), public.alert_request_undo(uuid),
  public.alert_confirm(uuid), public.alert_list(uuid), public.alert_remove(uuid, uuid),
  public.alert_due(), public.alert_mark(uuid[], timestamp)
to service_role;
