-- Less background work and faster id searches on the search index project.

-- NIF searches filter company_alias_search by companies.nif, which had no
-- index: every one read the whole table and most hit the 3 s statement timeout,
-- so the app repeated the search against Socrata.
create index if not exists companies_nif on public.companies (nif);

-- The sync runs at most once every 20 hours and takes ~15 minutes, but the job
-- woke the Edge Function every two minutes all day (720 calls, almost all
-- idle). Poll only in a nightly window (UTC), three hours for a 15-minute run.
-- A failed run is retried the next night; the app accepts a 72-hour-old index.
select cron.alter_job(
  job_id := (select jobid from cron.job where jobname = 'search-index-sync'),
  schedule := '*/2 2-4 * * *'
);

-- pg_cron never trims its run log (55,000 rows, 54 MB by Dec 2026).
delete from cron.job_run_details where end_time < now() - interval '7 days';
select cron.schedule(
  'purge-cron-log',
  '15 5 * * 0',
  $job$ delete from cron.job_run_details where end_time < now() - interval '7 days' $job$
);
