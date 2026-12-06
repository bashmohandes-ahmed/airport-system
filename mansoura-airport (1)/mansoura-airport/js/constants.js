// Shared business rules. Keep in sync with supabase/schema.sql (create_booking).

export const SEATS_PER_ROW = 6;
export const SEAT_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

export const CABIN_MULTIPLIER = { Economy: 1, Business: 2.2, First: 3.5 };

/** Rows 1-2 First, rows 3-6 Business, everything else Economy. */
export function cabinForRow(row) {
  if (row <= 2) return 'First';
  if (row <= 6) return 'Business';
  return 'Economy';
}

export const FLIGHT_STATUSES = ['Scheduled', 'Boarding', 'Departed', 'Arrived', 'Delayed', 'Cancelled'];
export const CLOSED_STATUSES = ['Cancelled', 'Departed', 'Arrived'];
export const BAGGAGE_OPTIONS = [0, 15, 23, 32];
export const PAYMENT_METHODS = ['Credit Card', 'Online', 'Cash'];
