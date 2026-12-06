// Public, read-only flight data (airports, flight board, seat availability).
import { requireClient } from '../supabaseClient.js';

export async function getAirports() {
  const { data, error } = await requireClient()
    .from('airports')
    .select('airport_id, name, iata_code, city, country')
    .order('city');
  if (error) throw error;
  return data;
}

/**
 * Query the public flights_board view.
 * @param {object} f
 * @param {string} [f.origin]       IATA code of the departure airport
 * @param {string} [f.destination]  IATA code of the arrival airport
 * @param {string} [f.date]         yyyy-mm-dd (departure day)
 * @param {string} [f.status]       flight status filter
 * @param {boolean} [f.upcomingOnly] hide flights that departed more than 2h ago
 */
export async function getFlights({ origin, destination, date, status, limit = 60, upcomingOnly = true } = {}) {
  let query = requireClient()
    .from('flights_board')
    .select('*')
    .order('departure_time', { ascending: true })
    .limit(limit);

  if (origin) query = query.eq('origin_code', origin);
  if (destination) query = query.eq('destination_code', destination);
  if (status) query = query.eq('status', status);

  if (date) {
    const start = new Date(`${date}T00:00:00`);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    query = query.gte('departure_time', start.toISOString()).lt('departure_time', end.toISOString());
  } else if (upcomingOnly) {
    query = query.gte('departure_time', new Date(Date.now() - 2 * 3600 * 1000).toISOString());
  }

  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getFlightById(flightId) {
  const { data, error } = await requireClient()
    .from('flights_board')
    .select('*')
    .eq('flight_id', flightId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Seat numbers already taken on a flight, e.g. ['1A', '12B']. */
export async function getTakenSeats(flightId) {
  const { data, error } = await requireClient().rpc('get_taken_seats', { p_flight_id: flightId });
  if (error) throw error;
  return data || [];
}
