create schema game_modes;
grant usage on schema game_modes to anon,authenticated;
-- Same eligible songs and response format as the offline pack.
create function game_modes.mode_catalog()
returns table(song_id bigint, title text, album text)
language sql stable security definer set search_path = ''
as $$
  select id,title,album from public.songs
  where enabled and not is_exact_duplicate order by title,id;
$$;

-- A fixed permutation per catalog cycle, shared by all devices.
create function game_modes.mode_song(p_song_id bigint default null)
returns table(song_id bigint,title text,album text,display_tokens text[],
 normalized_tokens text[],word_count integer,time_limit_seconds integer,
 chorus_ranges jsonb, challenge_date date)
language sql stable security definer set search_path = ''
as $$
  with today as (select (now() at time zone 'America/Bahia')::date as d),
  eligible as (select id from public.songs where enabled and not is_exact_duplicate),
  schedule as (
    select id, row_number() over(order by md5('malu:' || id::text),id)-1 as slot,
      count(*) over() as n from eligible
  )
  select s.id,s.title,s.album,s.display_tokens,s.normalized_tokens,s.word_count,
    s.time_limit_seconds,case when s.chorus_needs_review then '[]'::jsonb else s.chorus_ranges end,d
  from public.songs s join schedule x on s.id=x.id cross join today
  where case when p_song_id is null then x.slot = (d - date '2020-01-01') % x.n
             else s.id=p_song_id end;
$$;

-- Same eligible songs and response format as the offline pack.
create function public.mode_catalog()
returns table(song_id bigint, title text, album text)
language sql stable security invoker set search_path = ''
as $$ select * from game_modes.mode_catalog(); $$;

-- A fixed permutation per catalog cycle, shared by all devices.
create function public.mode_song(p_song_id bigint default null)
returns table(song_id bigint,title text,album text,display_tokens text[],
 normalized_tokens text[],word_count integer,time_limit_seconds integer,
 chorus_ranges jsonb, challenge_date date)
language sql stable security invoker set search_path = ''
as $$ select * from game_modes.mode_song(p_song_id); $$;

revoke all on function game_modes.mode_catalog(),game_modes.mode_song(bigint) from public;
grant execute on function game_modes.mode_catalog(),game_modes.mode_song(bigint) to anon,authenticated;
revoke all on function public.mode_catalog(),public.mode_song(bigint) from public;
grant execute on function public.mode_catalog(),public.mode_song(bigint) to anon,authenticated;
