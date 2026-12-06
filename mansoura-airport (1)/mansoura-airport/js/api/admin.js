// Staff portal API. Every call here is protected on the server by RLS:
// only users listed in public.admin_users can read or change this data.
import { requireClient } from '../supabaseClient.js';

/* ----- Authentication ----- */
export async function signIn(email, password) {
  const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function signOut() {
  const { error } = await requireClient().auth.signOut();
  if (error) throw error;
}

export async function getSession() {
  const { data, error } = await requireClient().auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function isAdmin() {
  const { data, error } = await requireClient().rpc('is_admin');
  if (error) throw error;
  return Boolean(data);
}

/* ----- Dashboard data ----- */
async function count(table, filter) {
  let query = requireClient().from(table).select('*', { count: 'exact', head: true });
  if (filter) query = filter(query);
  const { count: total, error } = await query;
  if (error) throw error;
  return total ?? 0;
}

export async function getStats() {
  const [flights, bookings, passengers, employees, payments] = await Promise.all([
    count('flights'),
    count('bookings', (q) => q.eq('status', 'Confirmed')),
    count('passengers'),
    count('employees'),
    requireClient().from('payments').select('amount').eq('status', 'Paid'),
  ]);
  if (payments.error) throw payments.error;
  const revenue = (payments.data || []).reduce((sum, p) => sum + Number(p.amount), 0);
  return { flights, bookings, passengers, employees, revenue };
}

export async function listFlights() {
  const { data, error } = await requireClient()
    .from('flights_board')
    .select('*')
    .order('departure_time', { ascending: true })
    .limit(100);
  if (error) throw error;
  return data;
}

export async function listRoutes() {
  const { data, error } = await requireClient()
    .from('routes')
    .select(`route_id,
      origin:airports!routes_origin_fk(iata_code, city),
      destination:airports!routes_destination_fk(iata_code, city)`)
    .order('route_id');
  if (error) throw error;
  return data;
}

export async function listAircraft() {
  const { data, error } = await requireClient()
    .from('aircraft')
    .select('aircraft_id, registration_no, status, airlines(name), aircraft_models(model_name, capacity)')
    .eq('status', 'Active')
    .order('registration_no');
  if (error) throw error;
  return data;
}

export async function listGates() {
  const { data, error } = await requireClient()
    .from('gates')
    .select('gate_id, gate_number, terminals(name)')
    .order('gate_number');
  if (error) throw error;
  return data;
}

export async function createFlight(flight) {
  const { error } = await requireClient().from('flights').insert({
    flight_no: flight.flightNo,
    route_id: flight.routeId,
    aircraft_id: flight.aircraftId,
    gate_id: flight.gateId || null,
    departure_time: flight.departure,
    arrival_time: flight.arrival,
    base_price: flight.basePrice,
    status: 'Scheduled',
  });
  if (error) throw error;
}

export async function updateFlightStatus(flightId, status) {
  const { error } = await requireClient().from('flights').update({ status }).eq('flight_id', flightId);
  if (error) throw error;
}

export async function deleteFlight(flightId) {
  const { error } = await requireClient().from('flights').delete().eq('flight_id', flightId);
  if (error) throw error;
}

export async function listRecentTickets() {
  const { data, error } = await requireClient()
    .from('tickets')
    .select(`ticket_id, seat_no, class, price, status,
      flights(flight_no),
      bookings(booking_ref, status, booking_date, contact_email, passengers(full_name, passport_no))`)
    .order('ticket_id', { ascending: false })
    .limit(50);
  if (error) throw error;
  return data;
}

export async function listEmployees() {
  const { data, error } = await requireClient()
    .from('employees')
    .select('employee_id, full_name, job_title, hire_date, airports(iata_code)')
    .order('full_name');
  if (error) throw error;
  return data;
}
