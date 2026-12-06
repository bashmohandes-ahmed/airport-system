-- ============================================================================
-- Mansoura Airport  |  Demo data
-- Run AFTER supabase/schema.sql. Flight times are relative to "now" so the
-- website always shows upcoming flights. (Mansoura Airport / MNS is a
-- fictional airport used for this project.)
-- ============================================================================

insert into public.airports (name, iata_code, city, country) values
  ('Mansoura Airport',                       'MNS', 'Mansoura', 'Egypt'),
  ('Cairo International Airport',            'CAI', 'Cairo',    'Egypt'),
  ('Dubai International Airport',            'DXB', 'Dubai',    'United Arab Emirates'),
  ('King Abdulaziz International Airport',   'JED', 'Jeddah',   'Saudi Arabia'),
  ('Istanbul Airport',                       'IST', 'Istanbul', 'Turkiye'),
  ('London Heathrow Airport',                'LHR', 'London',   'United Kingdom'),
  ('Athens International Airport',           'ATH', 'Athens',   'Greece')
on conflict (iata_code) do nothing;

insert into public.terminals (airport_id, name)
select airport_id, t.name
from public.airports, (values ('Terminal 1'), ('Terminal 2')) as t(name)
where iata_code = 'MNS'
  and not exists (select 1 from public.terminals x where x.airport_id = airports.airport_id);

insert into public.gates (terminal_id, gate_number)
select t.terminal_id, g.gate_number
from public.terminals t
join public.airports a on a.airport_id = t.airport_id and a.iata_code = 'MNS'
join (values ('Terminal 1','A1'), ('Terminal 1','A2'), ('Terminal 1','A3'),
             ('Terminal 2','B1'), ('Terminal 2','B2')) as g(terminal_name, gate_number)
  on g.terminal_name = t.name
on conflict do nothing;

insert into public.airlines (name, iata_code, country) values
  ('EgyptAir',         'MS', 'Egypt'),
  ('Air Cairo',        'SM', 'Egypt'),
  ('Emirates',         'EK', 'United Arab Emirates'),
  ('Saudia',           'SV', 'Saudi Arabia'),
  ('Turkish Airlines', 'TK', 'Turkiye')
on conflict (iata_code) do nothing;

insert into public.aircraft_models (manufacturer, model_name, capacity)
select * from (values
  ('Boeing', '737-800',     162),
  ('Airbus', 'A320',        180),
  ('Boeing', '777-300ER',   354),
  ('Airbus', 'A321',        200)
) as v(m, n, c)
where not exists (select 1 from public.aircraft_models);

insert into public.aircraft (airline_id, model_id, registration_no)
select al.airline_id, am.model_id, v.reg
from (values
  ('MS', '737-800',   'SU-MNA'),
  ('SM', 'A320',      'SU-MNB'),
  ('EK', '777-300ER', 'A6-MNS'),
  ('SV', 'A320',      'HZ-MNS'),
  ('TK', 'A321',      'TC-MNS')
) as v(airline, model, reg)
join public.airlines al on al.iata_code = v.airline
join public.aircraft_models am on am.model_name = v.model
on conflict (registration_no) do nothing;

insert into public.routes (origin_airport_id, destination_airport_id, distance_km)
select o.airport_id, d.airport_id, v.km
from (values
  ('MNS','CAI',130),  ('CAI','MNS',130),
  ('MNS','JED',1300), ('JED','MNS',1300),
  ('MNS','DXB',2450), ('DXB','MNS',2450),
  ('MNS','IST',1250), ('IST','MNS',1250),
  ('MNS','LHR',3500), ('LHR','MNS',3500),
  ('MNS','ATH',1000), ('ATH','MNS',1000)
) as v(o, d, km)
join public.airports o on o.iata_code = v.o
join public.airports d on d.iata_code = v.d
on conflict (origin_airport_id, destination_airport_id) do nothing;

-- Flights (departure offset and duration are in minutes from now)
insert into public.flights (flight_no, route_id, aircraft_id, gate_id, departure_time, arrival_time, status, base_price)
select
  v.flight_no, r.route_id, ac.aircraft_id, g.gate_id,
  date_trunc('minute', now()) + make_interval(mins => v.dep),
  date_trunc('minute', now()) + make_interval(mins => v.dep + v.dur),
  v.status, v.price
from (values
  ('SM305','MNS','JED','SU-MNB',   45, 150, 'A3', 160, 'Boarding'),
  ('MS101','MNS','CAI','SU-MNA',   90,  45, 'A1',  45, 'Scheduled'),
  ('MS102','CAI','MNS','SU-MNA',  240,  45, 'A2',  45, 'Scheduled'),
  ('SM301','MNS','JED','SU-MNB',  180, 150, 'A3', 160, 'Scheduled'),
  ('EK931','MNS','DXB','A6-MNS',  300, 270, 'B2', 420, 'Scheduled'),
  ('SV501','MNS','JED','HZ-MNS',  420, 140, 'A2', 150, 'Delayed'),
  ('TK701','MNS','IST','TC-MNS',  540, 150, 'B2', 210, 'Scheduled'),
  ('SM302','JED','MNS','SU-MNB',  600, 150, 'B1', 160, 'Scheduled'),
  ('SM402','ATH','MNS','SU-MNB',  900, 110, 'A3', 190, 'Scheduled'),
  ('SM401','MNS','ATH','SU-MNB', 1200, 110, 'A3', 190, 'Scheduled'),
  ('EK932','DXB','MNS','A6-MNS', 1500, 270, 'B1', 420, 'Scheduled'),
  ('MS201','MNS','LHR','SU-MNA', 1560, 290, 'A1', 380, 'Scheduled'),
  ('TK702','IST','MNS','TC-MNS', 1800, 150, 'A1', 210, 'Scheduled'),
  ('MS202','LHR','MNS','SU-MNA', 2880, 290, 'A1', 380, 'Scheduled')
) as v(flight_no, o, d, reg, dep, dur, gate, price, status)
join public.airports oa on oa.iata_code = v.o
join public.airports da on da.iata_code = v.d
join public.routes r on r.origin_airport_id = oa.airport_id and r.destination_airport_id = da.airport_id
join public.aircraft ac on ac.registration_no = v.reg
left join (
  select g.gate_id, g.gate_number
  from public.gates g
  join public.terminals t on t.terminal_id = g.terminal_id
  join public.airports a on a.airport_id = t.airport_id and a.iata_code = 'MNS'
) g on g.gate_number = v.gate
where not exists (select 1 from public.flights);

-- Staff
insert into public.employees (airport_id, full_name, job_title, hire_date, salary)
select a.airport_id, v.name, v.title, v.hired::date, v.salary
from public.airports a,
(values
  ('Khaled Mostafa', 'Pilot',                  '2015-03-01', 9000),
  ('Omar Youssef',   'Co-Pilot',               '2018-09-12', 6500),
  ('Mona Samir',     'Flight Attendant',       '2019-06-15', 4500),
  ('Nour Adel',      'Flight Attendant',       '2021-02-20', 4200),
  ('Hassan Ibrahim', 'Ground Staff',           '2017-11-05', 3800),
  ('Laila Fathy',    'Security',               '2020-01-18', 3600),
  ('Tarek Salem',    'Air Traffic Controller', '2014-05-30', 8000)
) as v(name, title, hired, salary)
where a.iata_code = 'MNS' and not exists (select 1 from public.employees);

insert into public.crew_assignments (flight_id, employee_id, role)
select f.flight_id, e.employee_id, v.role
from (values
  ('Khaled Mostafa', 'Captain'),
  ('Omar Youssef',   'First Officer'),
  ('Mona Samir',     'Cabin Crew'),
  ('Nour Adel',      'Cabin Crew')
) as v(name, role)
join public.employees e on e.full_name = v.name
join public.flights f on f.flight_no = 'MS101'
on conflict do nothing;

-- A few demo bookings (created through the same function the website uses)
select public.create_booking((select flight_id from public.flights where flight_no = 'MS101'),
  'Ahmed Hassan', 'A1234567', 'Egyptian', 'ahmed@example.com', '+201012345678', '12A', 20, 'Online');
select public.create_booking((select flight_id from public.flights where flight_no = 'EK931'),
  'Sara Ali', 'A7654321', 'Egyptian', 'sara@example.com', '+201098765432', '4B', 30, 'Credit Card');
select public.create_booking((select flight_id from public.flights where flight_no = 'MS201'),
  'John Carter', 'P9988776', 'British', 'john@example.com', '+447700900123', '1A', 0, 'Credit Card');
