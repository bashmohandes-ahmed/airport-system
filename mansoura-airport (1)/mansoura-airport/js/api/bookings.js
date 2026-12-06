// Passenger-facing booking operations. They call secured Postgres functions (RPC),
// so the browser never gets direct access to passenger or payment tables.
import { requireClient } from '../supabaseClient.js';

export async function createBooking(input) {
  const { data, error } = await requireClient().rpc('create_booking', {
    p_flight_id: input.flightId,
    p_full_name: input.fullName,
    p_passport_no: input.passportNo,
    p_nationality: input.nationality,
    p_email: input.email,
    p_phone: input.phone,
    p_seat_no: input.seatNo,
    p_baggage_kg: input.baggageKg,
    p_payment_method: input.paymentMethod,
  });
  if (error) throw error;
  return data;
}

export async function lookupBookings(passportNo, email) {
  const { data, error } = await requireClient().rpc('lookup_bookings', {
    p_passport: passportNo,
    p_email: email,
  });
  if (error) throw error;
  return data || [];
}

export async function cancelBooking(bookingRef, passportNo, email) {
  const { data, error } = await requireClient().rpc('cancel_booking', {
    p_booking_ref: bookingRef,
    p_passport: passportNo,
    p_email: email,
  });
  if (error) throw error;
  return data;
}
