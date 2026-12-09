-- ============================================================
-- CACommute — ride progress from the driver's GPS + "You're next" alert.
--
-- While a started ride is open on the driver's phone, the app watches the
-- phone's location *on the device* and, as each rider's pickup is passed,
-- saves only how far along the route the trip has got. The location itself
-- is never stored or sent anywhere.
--
--   reached_along_m   metres along the ride's route (route_geom) of the last
--                     pickup reached; null = nothing reached yet
--   next_stop_booking the accepted booking whose pickup comes next; when it
--                     changes, that rider gets a "You're next" push
--
-- Run ONCE in Supabase → SQL Editor, AFTER push_notifications.sql. Idempotent.
-- ============================================================

alter table public.rides add column if not exists reached_along_m   double precision;
alter table public.rides add column if not exists next_stop_booking uuid;

-- Progress only makes sense while the ride is on the road: clear it whenever
-- a ride is (re)started, un-started or completed, so stale values never leak.
create or replace function public.rides_progress_reset()
returns trigger language plpgsql set search_path = public as $$
begin
  -- Progress can't be recorded on a ride that isn't on the road.
  if not coalesce(new.started, false) or coalesce(new.completed, false) then
    new.reached_along_m := null;
    new.next_stop_booking := null;
  end if;
  return new;
end; $$;

drop trigger if exists trg_rides_progress_reset on public.rides;
create trigger trg_rides_progress_reset before update on public.rides
  for each row execute function public.rides_progress_reset();

-- "You're next": tell the rider whose pickup is now the next stop. Only for an
-- accepted booking on this same ride, and never twice for the same booking.
create or replace function public.rides_notify_next_stop()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if new.next_stop_booking is null
     or new.next_stop_booking is not distinct from old.next_stop_booking
     or not coalesce(new.started, false) or coalesce(new.completed, false) then
    return null;
  end if;

  select b.user_id into v_user
    from public.bookings b
   where b.id = new.next_stop_booking
     and b.ride_id = new.id
     and b.status = 'accepted'
     and b.user_id is not null
     and b.user_id <> new.user_id;

  if v_user is not null then
    perform public.notify(v_user, 'You''re next',
      new.driver_name || ' has left the previous stop and is heading to your pickup.',
      '/ride/' || new.id, 'ride-' || new.id);
  end if;
  return null;
exception when others then
  return null; -- a missed alert must never block the ride update
end; $$;

drop trigger if exists trg_rides_notify_next_stop on public.rides;
create trigger trg_rides_notify_next_stop after update of next_stop_booking on public.rides
  for each row execute function public.rides_notify_next_stop();
