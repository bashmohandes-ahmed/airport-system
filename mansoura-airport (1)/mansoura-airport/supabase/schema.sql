-- ============================================================================
-- Mansoura Airport  |  Supabase (PostgreSQL) schema
-- Run this file first in: Supabase Dashboard > SQL Editor
-- Then run supabase/seed.sql to load demo data.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1) Core tables (15) + admin_users helper
-- ---------------------------------------------------------------------------
create table if not exists public.airports (
  airport_id  bigint generated always as identity primary key,
  name        text not null,
  iata_code   char(3) not null unique,
  city        text not null,
  country     text not null
);

create table if not exists public.terminals (
  terminal_id bigint generated always as identity primary key,
  airport_id  bigint not null references public.airports(airport_id) on delete cascade,
  name        text not null
);

create table if not exists public.gates (
  gate_id     bigint generated always as identity primary key,
  terminal_id bigint not null references public.terminals(terminal_id) on delete cascade,
  gate_number text not null,
  unique (terminal_id, gate_number)
);

create table if not exists public.airlines (
  airline_id  bigint generated always as identity primary key,
  name        text not null,
  iata_code   char(2) not null unique,
  country     text
);

create table if not exists public.aircraft_models (
  model_id     bigint generated always as identity primary key,
  manufacturer text not null,
  model_name   text not null,
  capacity     int  not null check (capacity > 0)
);

create table if not exists public.aircraft (
  aircraft_id     bigint generated always as identity primary key,
  airline_id      bigint not null references public.airlines(airline_id),
  model_id        bigint not null references public.aircraft_models(model_id),
  registration_no text not null unique,
  status          text not null default 'Active'
                  check (status in ('Active','Maintenance','Retired'))
);

create table if not exists public.routes (
  route_id               bigint generated always as identity primary key,
  origin_airport_id      bigint not null,
  destination_airport_id bigint not null,
  distance_km            int,
  constraint routes_origin_fk      foreign key (origin_airport_id)      references public.airports(airport_id),
  constraint routes_destination_fk foreign key (destination_airport_id) references public.airports(airport_id),
  constraint routes_distinct_airports check (origin_airport_id <> destination_airport_id),
  unique (origin_airport_id, destination_airport_id)
);

create table if not exists public.flights (
  flight_id      bigint generated always as identity primary key,
  flight_no      text not null,
  route_id       bigint not null references public.routes(route_id),
  aircraft_id    bigint not null references public.aircraft(aircraft_id),
  gate_id        bigint references public.gates(gate_id),
  departure_time timestamptz not null,
  arrival_time   timestamptz not null,
  status         text not null default 'Scheduled'
                 check (status in ('Scheduled','Boarding','Departed','Arrived','Delayed','Cancelled')),
  base_price     numeric(10,2) not null default 100 check (base_price >= 0),
  constraint flights_time_order check (arrival_time > departure_time)
);
create index if not exists flights_departure_idx on public.flights (departure_time);

create table if not exists public.passengers (
  passenger_id  bigint generated always as identity primary key,
  full_name     text not null,
  passport_no   text not null unique,
  nationality   text,
  date_of_birth date,
  email         text,
  phone         text
);

create table if not exists public.bookings (
  booking_id    bigint generated always as identity primary key,
  booking_ref   text not null unique
                default ('MNS-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))),
  passenger_id  bigint not null references public.passengers(passenger_id),
  contact_email text not null,
  booking_date  timestamptz not null default now(),
  total_amount  numeric(10,2) not null default 0,
  status        text not null default 'Pending'
                check (status in ('Pending','Confirmed','Cancelled'))
);

create table if not exists public.tickets (
  ticket_id  bigint generated always as identity primary key,
  booking_id bigint not null references public.bookings(booking_id) on delete cascade,
  flight_id  bigint not null references public.flights(flight_id),
  seat_no    text not null,
  class      text not null default 'Economy' check (class in ('Economy','Business','First')),
  price      numeric(10,2) not null,
  status     text not null default 'Active' check (status in ('Active','Cancelled'))
);
-- A seat can only be held by one ACTIVE ticket per flight.
create unique index if not exists tickets_active_seat_uq
  on public.tickets (flight_id, seat_no) where status = 'Active';

create table if not exists public.baggage (
  baggage_id bigint generated always as identity primary key,
  ticket_id  bigint not null references public.tickets(ticket_id) on delete cascade,
  weight_kg  numeric(5,2) not null check (weight_kg > 0),
  status     text not null default 'Checked'
             check (status in ('Checked','Loaded','Delivered','Lost'))
);

create table if not exists public.payments (
  payment_id   bigint generated always as identity primary key,
  booking_id   bigint not null references public.bookings(booking_id) on delete cascade,
  amount       numeric(10,2) not null,
  method       text not null check (method in ('Cash','Credit Card','Online')),
  status       text not null default 'Paid' check (status in ('Paid','Refunded')),
  payment_date timestamptz not null default now()
);

create table if not exists public.employees (
  employee_id bigint generated always as identity primary key,
  airport_id  bigint not null references public.airports(airport_id),
  full_name   text not null,
  job_title   text not null
              check (job_title in ('Pilot','Co-Pilot','Flight Attendant','Ground Staff','Security','Air Traffic Controller')),
  hire_date   date not null,
  salary      numeric(10,2)
);

create table if not exists public.crew_assignments (
  flight_id   bigint not null references public.flights(flight_id) on delete cascade,
  employee_id bigint not null references public.employees(employee_id) on delete cascade,
  role        text not null,
  primary key (flight_id, employee_id)
);

-- Staff accounts allowed to use the admin dashboard (linked to Supabase Auth users).
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- ---------------------------------------------------------------------------
-- 2) Helper: is the current user an admin?
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

-- ---------------------------------------------------------------------------
-- 3) Public flight board view (safe to expose: no personal data)
-- ---------------------------------------------------------------------------
create or replace view public.flights_board as
select
  f.flight_id, f.flight_no, f.departure_time, f.arrival_time, f.status, f.base_price,
  oa.airport_id  as origin_id,       oa.iata_code as origin_code,
  oa.city        as origin_city,     oa.name      as origin_name,
  da.airport_id  as destination_id,  da.iata_code as destination_code,
  da.city        as destination_city, da.name     as destination_name,
  al.name        as airline_name,    al.iata_code as airline_code,
  g.gate_number, t.name as terminal_name,
  am.model_name  as aircraft_model,  am.capacity,
  greatest(am.capacity - coalesce(tk.sold, 0), 0)::int as available_seats
from public.flights f
join public.routes r            on r.route_id = f.route_id
join public.airports oa         on oa.airport_id = r.origin_airport_id
join public.airports da         on da.airport_id = r.destination_airport_id
join public.aircraft ac         on ac.aircraft_id = f.aircraft_id
join public.aircraft_models am  on am.model_id = ac.model_id
join public.airlines al         on al.airline_id = ac.airline_id
left join public.gates g        on g.gate_id = f.gate_id
left join public.terminals t    on t.terminal_id = g.terminal_id
left join (
  select flight_id, count(*) as sold
  from public.tickets where status = 'Active' group by flight_id
) tk on tk.flight_id = f.flight_id;

grant select on public.flights_board to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4) Row Level Security
--    * Public (anon) can only READ reference/flight data.
--    * Passenger, booking, ticket, payment, employee data is NOT readable by anon.
--    * Admins (rows in admin_users) get full access.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  -- every table: RLS on + admin full access
  foreach t in array array[
    'airports','terminals','gates','airlines','aircraft_models','aircraft','routes','flights',
    'passengers','bookings','tickets','baggage','payments','employees','crew_assignments'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "admin full access" on public.%I', t);
    execute format(
      'create policy "admin full access" on public.%I for all to authenticated
         using (public.is_admin()) with check (public.is_admin())', t);
  end loop;

  -- reference data: public read
  foreach t in array array[
    'airports','terminals','gates','airlines','aircraft_models','aircraft','routes','flights'
  ] loop
    execute format('drop policy if exists "public read" on public.%I', t);
    execute format('create policy "public read" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

alter table public.admin_users enable row level security;
drop policy if exists "read own admin row" on public.admin_users;
create policy "read own admin row" on public.admin_users
  for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 5) RPC functions used by the website (SECURITY DEFINER = controlled access)
-- ---------------------------------------------------------------------------

-- 5.1  Seats already taken on a flight (for the seat map)
create or replace function public.get_taken_seats(p_flight_id bigint)
returns text[]
language sql stable security definer
set search_path = public
as $$
  select coalesce(array_agg(seat_no order by seat_no), '{}')
  from public.tickets
  where flight_id = p_flight_id and status = 'Active';
$$;

-- 5.2  Create a booking (passenger + booking + ticket + baggage + payment) atomically
create or replace function public.create_booking(
  p_flight_id      bigint,
  p_full_name      text,
  p_passport_no    text,
  p_nationality    text,
  p_email          text,
  p_phone          text,
  p_seat_no        text,
  p_baggage_kg     numeric,
  p_payment_method text
) returns json
language plpgsql security definer
set search_path = public
as $$
declare
  v_flight         public.flights%rowtype;
  v_capacity       int;
  v_sold           int;
  v_passport       text := upper(trim(coalesce(p_passport_no, '')));
  v_seat           text := upper(trim(coalesce(p_seat_no, '')));
  v_row            int;
  v_class          text;
  v_mult           numeric;
  v_price          numeric(10,2);
  v_passenger_id   bigint;
  v_booking_id     bigint;
  v_booking_ref    text;
  v_ticket_id      bigint;
begin
  if trim(coalesce(p_full_name, '')) = '' or v_passport = '' or trim(coalesce(p_email, '')) = '' then
    raise exception 'Please provide your full name, passport number and email.';
  end if;
  if p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Please provide a valid email address.';
  end if;
  if p_payment_method not in ('Cash', 'Credit Card', 'Online') then
    raise exception 'Invalid payment method.';
  end if;
  if coalesce(p_baggage_kg, 0) < 0 or coalesce(p_baggage_kg, 0) > 50 then
    raise exception 'Baggage weight must be between 0 and 50 kg.';
  end if;

  -- lock the flight row so concurrent bookings are serialized
  select * into v_flight from public.flights where flight_id = p_flight_id for update;
  if not found then
    raise exception 'Flight not found.';
  end if;
  if v_flight.status in ('Cancelled', 'Departed', 'Arrived') or v_flight.departure_time <= now() then
    raise exception 'This flight is no longer open for booking.';
  end if;

  select am.capacity into v_capacity
  from public.aircraft ac
  join public.aircraft_models am on am.model_id = ac.model_id
  where ac.aircraft_id = v_flight.aircraft_id;

  select count(*) into v_sold from public.tickets where flight_id = p_flight_id and status = 'Active';
  if v_sold >= v_capacity then
    raise exception 'This flight is fully booked.';
  end if;

  -- seat validation: format like 12A (rows of 6 seats, A-F)
  if v_seat !~ '^\d{1,3}[A-F]$' then
    raise exception 'Invalid seat number.';
  end if;
  v_row := substring(v_seat from '^\d+')::int;
  if v_row < 1 or (v_row - 1) * 6 + (ascii(right(v_seat, 1)) - 64) > v_capacity then
    raise exception 'Seat % does not exist on this aircraft.', v_seat;
  end if;

  -- cabin class and price are decided by the server (never trusted from the browser)
  v_class := case when v_row <= 2 then 'First' when v_row <= 6 then 'Business' else 'Economy' end;
  v_mult  := case v_class when 'First' then 3.5 when 'Business' then 2.2 else 1 end;
  v_price := round(v_flight.base_price * v_mult, 2);

  insert into public.passengers (full_name, passport_no, nationality, email, phone)
  values (trim(p_full_name), v_passport, nullif(trim(coalesce(p_nationality, '')), ''),
          lower(trim(p_email)), nullif(trim(coalesce(p_phone, '')), ''))
  on conflict (passport_no) do nothing;

  select passenger_id into v_passenger_id from public.passengers where passport_no = v_passport;

  insert into public.bookings (passenger_id, contact_email, total_amount, status)
  values (v_passenger_id, lower(trim(p_email)), v_price, 'Confirmed')
  returning booking_id, booking_ref into v_booking_id, v_booking_ref;

  begin
    insert into public.tickets (booking_id, flight_id, seat_no, class, price)
    values (v_booking_id, p_flight_id, v_seat, v_class, v_price)
    returning ticket_id into v_ticket_id;
  exception when unique_violation then
    raise exception 'Seat % has just been taken. Please choose another seat.', v_seat;
  end;

  if coalesce(p_baggage_kg, 0) > 0 then
    insert into public.baggage (ticket_id, weight_kg) values (v_ticket_id, p_baggage_kg);
  end if;

  insert into public.payments (booking_id, amount, method, status)
  values (v_booking_id, v_price, p_payment_method, 'Paid');

  return json_build_object(
    'booking_id',   v_booking_id,
    'booking_ref',  v_booking_ref,
    'flight_no',    v_flight.flight_no,
    'seat_no',      v_seat,
    'class',        v_class,
    'total_amount', v_price
  );
end;
$$;

-- 5.3  Look up bookings by passport number + booking e-mail
create or replace function public.lookup_bookings(p_passport text, p_email text)
returns json
language sql stable security definer
set search_path = public
as $$
  select coalesce(json_agg(row_to_json(x) order by x.booking_date desc), '[]'::json)
  from (
    select
      b.booking_ref, b.booking_date, b.status, b.total_amount,
      p.full_name,
      f.flight_no, f.departure_time, f.arrival_time, f.status as flight_status,
      oa.iata_code as origin_code, oa.city as origin_city,
      da.iata_code as destination_code, da.city as destination_city,
      t.seat_no, t.class
    from public.bookings b
    join public.passengers p on p.passenger_id = b.passenger_id
    join public.tickets t    on t.booking_id = b.booking_id
    join public.flights f    on f.flight_id = t.flight_id
    join public.routes r     on r.route_id = f.route_id
    join public.airports oa  on oa.airport_id = r.origin_airport_id
    join public.airports da  on da.airport_id = r.destination_airport_id
    where p.passport_no = upper(trim(p_passport))
      and lower(b.contact_email) = lower(trim(p_email))
  ) x;
$$;

-- 5.4  Cancel a booking (frees the seat, marks the payment as refunded)
create or replace function public.cancel_booking(p_booking_ref text, p_passport text, p_email text)
returns json
language plpgsql security definer
set search_path = public
as $$
declare
  v_booking public.bookings%rowtype;
  v_dep     timestamptz;
begin
  select b.* into v_booking
  from public.bookings b
  join public.passengers p on p.passenger_id = b.passenger_id
  where b.booking_ref = upper(trim(p_booking_ref))
    and p.passport_no = upper(trim(p_passport))
    and lower(b.contact_email) = lower(trim(p_email));

  if not found then
    raise exception 'Booking not found. Please check your details.';
  end if;
  if v_booking.status = 'Cancelled' then
    raise exception 'This booking is already cancelled.';
  end if;

  select min(f.departure_time) into v_dep
  from public.tickets t join public.flights f on f.flight_id = t.flight_id
  where t.booking_id = v_booking.booking_id;

  if v_dep is not null and v_dep <= now() + interval '2 hours' then
    raise exception 'Bookings cannot be cancelled within 2 hours of departure.';
  end if;

  update public.tickets  set status = 'Cancelled' where booking_id = v_booking.booking_id;
  update public.bookings set status = 'Cancelled' where booking_id = v_booking.booking_id;
  update public.payments set status = 'Refunded'  where booking_id = v_booking.booking_id;

  return json_build_object('booking_ref', v_booking.booking_ref, 'status', 'Cancelled');
end;
$$;

grant execute on function public.get_taken_seats(bigint)                                    to anon, authenticated;
grant execute on function public.create_booking(bigint,text,text,text,text,text,text,numeric,text) to anon, authenticated;
grant execute on function public.lookup_bookings(text,text)                                  to anon, authenticated;
grant execute on function public.cancel_booking(text,text,text)                              to anon, authenticated;
grant execute on function public.is_admin()                                                  to anon, authenticated;
