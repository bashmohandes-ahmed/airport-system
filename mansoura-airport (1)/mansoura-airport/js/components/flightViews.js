// Reusable renderers for flights (board rows and result cards).
import { CLOSED_STATUSES } from '../constants.js';
import { escapeHtml, formatTime, formatDate, formatDuration, formatMoney, statusBadge } from '../utils.js';

export function isBookable(flight) {
  return !CLOSED_STATUSES.includes(flight.status)
    && flight.available_seats > 0
    && new Date(flight.departure_time) > new Date();
}

/** Row for the live departures / arrivals board. */
export function boardRow(flight, mode) {
  const departures = mode === 'departures';
  const city = departures ? flight.destination_city : flight.origin_city;
  const code = departures ? flight.destination_code : flight.origin_code;
  const time = departures ? flight.departure_time : flight.arrival_time;

  return `
    <tr>
      <td class="mono">${formatTime(time)}</td>
      <td>${formatDate(time)}</td>
      <td class="mono">${escapeHtml(flight.flight_no)}</td>
      <td><strong>${escapeHtml(city)}</strong> <span class="muted">(${escapeHtml(code)})</span></td>
      <td>${escapeHtml(flight.airline_name)}</td>
      <td>${flight.gate_number ? escapeHtml(flight.gate_number) : '<span class="muted">TBA</span>'}</td>
      <td>${statusBadge(flight.status)}</td>
    </tr>`;
}

/** Card for the flight search results. */
export function flightCard(flight) {
  const bookable = isBookable(flight);
  const seatsLabel = flight.available_seats > 0
    ? `${flight.available_seats} seats left`
    : 'Sold out';

  const action = bookable
    ? `<a class="btn btn-primary btn-sm" href="booking.html?flight=${flight.flight_id}">Select seat</a>`
    : `<span class="btn btn-outline btn-sm disabled">Unavailable</span>`;

  return `
    <article class="flight-card">
      <div class="airline">
        ${escapeHtml(flight.airline_name)}
        <small>${escapeHtml(flight.flight_no)} &middot; ${escapeHtml(flight.aircraft_model)}</small>
      </div>

      <div class="leg">
        <div class="point">
          <strong>${formatTime(flight.departure_time)}</strong>
          <span>${escapeHtml(flight.origin_city)} (${escapeHtml(flight.origin_code)})</span>
        </div>
        <div class="line">${formatDuration(flight.departure_time, flight.arrival_time)}<br>${formatDate(flight.departure_time)}</div>
        <div class="point end">
          <strong>${formatTime(flight.arrival_time)}</strong>
          <span>${escapeHtml(flight.destination_city)} (${escapeHtml(flight.destination_code)})</span>
        </div>
      </div>

      <div class="buy">
        <div class="price"><small>from</small>${formatMoney(flight.base_price)}</div>
        <div>${statusBadge(flight.status)} <span class="muted" style="font-size:.8rem">${seatsLabel}</span></div>
        ${action}
      </div>
    </article>`;
}
