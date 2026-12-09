-- ============================================================
-- Rides start on their own; drivers may tap "Leaving now" to start early.
--
--  * An hour before departure (Indian time), if at least one rider is
--    confirmed, the driver and every confirmed rider get a reminder.
--  * From 30 minutes before departure the driver can tap "Leaving now".
--    Riders get "<driver> is on the way". Earlier than that is refused.
--  * At departure time, a ride with at least one confirmed rider that the
--    driver hasn't started starts on its own. Riders get "<driver> is due to
--    leave now (9:15 AM)" — honest if the driver is running late — and the
--    driver is told to open the ride so pickups tick off by GPS.
--  * Either way the ride leaves search once started.
--  * Rides with nobody confirmed are left alone: no reminder, no start.
--
-- Run ONCE in Supabase -> SQL Editor, AFTER push_notifications.sql and
-- ride_progress.sql. Idempotent. Replaces the 30-minute reminder.
-- ============================================================

-- 0) Which starts were automatic (decides the wording of the alert)
alter table public.rides add column if not exists auto_started boolean not null default false;

-- Drivers may start from 30 minutes before departure, not earlier. The
-- scheduler (no signed-in user) is not limited. Un-starting clears the flag.
create or replace function public.rides_start_window()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_departs timestamptz;
begin
  if not new.started then
    new.auto_started := false;
  elsif not coalesce(old.started, false) and auth.uid() is not null then
    v_departs := public.ride_departs_at(new.travel_date, new.departure_time);
    if v_departs is not null and now() < v_departs - interval '30 minutes' then
      raise exception 'You can start this ride from 30 minutes before it leaves.'
        using errcode = 'P0001';
    end if;
    new.auto_started := false;
  end if;
  return new;
end; $$;

drop trigger if exists trg_rides_start_window on public.rides;
create trigger trg_rides_start_window before update of started on public.rides
  for each row execute function public.rides_start_window();

-- Started / completed alerts (replaces the version in push_notifications.sql)
create or replace function public.rides_notify_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare u record; v_route text; v_time text;
begin
  v_route := public.ride_route_label(new);

  if new.started and not coalesce(old.started, false) and not new.completed then
    if new.auto_started then
      v_time := to_char(public.ride_departs_at(new.travel_date, new.departure_time) at time zone 'Asia/Kolkata', 'FMHH12:MI AM');
      for u in select distinct user_id from public.bookings
                where ride_id = new.id and status = 'accepted'
                  and user_id is not null and user_id <> new.user_id loop
        perform public.notify(u.user_id, 'Your ride is leaving 🚗',
          new.driver_name || ' is due to leave now (' || coalesce(v_time, 'now') || ') · ' || v_route,
          '/ride/' || new.id, 'ride-' || new.id);
      end loop;
      perform public.notify(new.user_id, 'Time to go 🚗',
        'Your ride has started. Open it while you drive and pickups tick off on their own · ' || v_route,
        '/ride/' || new.id, 'ride-' || new.id);
    else
      for u in select distinct user_id from public.bookings
                where ride_id = new.id and status = 'accepted'
                  and user_id is not null and user_id <> new.user_id loop
        perform public.notify(u.user_id, 'Your ride has started 🚗',
          new.driver_name || ' is on the way · ' || v_route,
          '/ride/' || new.id, 'ride-' || new.id);
      end loop;
    end if;
  end if;

  if new.completed and not coalesce(old.completed, false) then
    for u in select distinct user_id from public.bookings
              where ride_id = new.id and status = 'accepted'
                and user_id is not null and user_id <> new.user_id loop
      perform public.notify(u.user_id, 'Ride completed ✅',
        'Thanks for carpooling with ' || new.driver_name || ' · ' || v_route || '. +1 reward point',
        '/profile', 'ride-' || new.id);
    end loop;
  end if;

  return null;
exception when others then
  return null;
end; $$;

-- 1) Reminder: one hour before, only when someone is confirmed
create or replace function public.send_ride_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare
  r record; u record;
  v_mins int; v_accepted int; v_route text; v_time text; v_body text;
begin
  for r in
    select rd.*, public.ride_departs_at(rd.travel_date, rd.departure_time) as departs
      from public.rides rd
     where not rd.completed and not rd.started and not rd.reminder_sent
       and rd.travel_date between current_date - 1 and current_date + 1
       and public.ride_departs_at(rd.travel_date, rd.departure_time)
           between now() and now() + interval '60 minutes'
       and exists (select 1 from public.bookings b
                    where b.ride_id = rd.id and b.status = 'accepted')
  loop
    update public.rides set reminder_sent = true where id = r.id;

    v_mins  := greatest(1, ceil(extract(epoch from (r.departs - now())) / 60)::int);
    v_route := btrim(split_part(r.from_location, ',', 1)) || ' → ' || btrim(split_part(r.to_location, ',', 1));
    v_time  := to_char(r.departs at time zone 'Asia/Kolkata', 'FMHH12:MI AM');

    select count(distinct user_id) into v_accepted
      from public.bookings where ride_id = r.id and status = 'accepted';

    v_body := v_route || ' leaves at ' || v_time || ' with ' || v_accepted
           || case when v_accepted = 1 then ' rider' else ' riders' end
           || '. It starts on its own at ' || v_time || ', or tap Leaving now if you set off early.';
    perform public.notify(r.user_id, 'Your ride leaves in ' || v_mins || ' min',
      v_body, '/ride/' || r.id, 'ride-' || r.id);

    for u in select distinct user_id from public.bookings
              where ride_id = r.id and status = 'accepted'
                and user_id is not null and user_id <> r.user_id loop
      perform public.notify(u.user_id, 'Your ride leaves in ' || v_mins || ' min',
        r.driver_name || ' leaves at ' || v_time || ' · ' || v_route,
        '/ride/' || r.id, 'ride-' || r.id);
    end loop;
  end loop;
end; $$;
revoke execute on function public.send_ride_reminders() from public, anon, authenticated;

-- 2) Start at departure, when someone is confirmed
create or replace function public.auto_start_rides()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.rides rd
     set started = true, auto_started = true
   where not rd.completed and not rd.started
     and rd.travel_date between current_date - 1 and current_date + 1
     and public.ride_departs_at(rd.travel_date, rd.departure_time)
         between now() - interval '3 hours' and now()
     and exists (select 1 from public.bookings b
                  where b.ride_id = rd.id and b.status = 'accepted');
end; $$;
revoke execute on function public.auto_start_rides() from public, anon, authenticated;

-- 3) Schedules: reminders and starts are checked every minute
select cron.unschedule('cacommute-ride-reminders')
 where exists (select 1 from cron.job where jobname = 'cacommute-ride-reminders');
select cron.schedule('cacommute-ride-reminders', '* * * * *', 'select public.send_ride_reminders()');

select cron.unschedule('cacommute-auto-start')
 where exists (select 1 from cron.job where jobname = 'cacommute-auto-start');
select cron.schedule('cacommute-auto-start', '* * * * *', 'select public.auto_start_rides()');
