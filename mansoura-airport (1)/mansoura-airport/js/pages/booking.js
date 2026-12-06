import { mountLayout } from '../components/layout.js';
import { isBookable } from '../components/flightViews.js';
import { toast, setBusy } from '../components/ui.js';
import { isConfigured } from '../supabaseClient.js';
import { getFlightById, getTakenSeats } from '../api/flights.js';
import { createBooking } from '../api/bookings.js';
import {
  BAGGAGE_OPTIONS, CABIN_MULTIPLIER, PAYMENT_METHODS, SEATS_PER_ROW, SEAT_LETTERS, cabinForRow,
} from '../constants.js';
import {
  qs, escapeHtml, errorMessage, emptyState, formatDateTime, formatDuration, formatMoney, statusBadge,
} from '../utils.js';

mountLayout('flights');

const flightId = Number(new URLSearchParams(window.location.search).get('flight'));
const content = qs('#booking-content');

const state = { flight: null, taken: new Set(), seat: null };

/* ---------- Seat map ---------- */
function seatMapHtml() {
  const { capacity } = state.flight;
  const rows = Math.ceil(capacity / SEATS_PER_ROW);
  let html = '';

  for (let row = 1; row <= rows; row += 1) {
    const cabin = cabinForRow(row).toLowerCase();
    const seats = SEAT_LETTERS.map((letter, index) => {
      const number = (row - 1) * SEATS_PER_ROW + index + 1;
      const aisle = index === 2 ? '<span class="aisle"></span>' : '';
      if (number > capacity) return aisle + '<span class="seat" style="visibility:hidden"></span>';
      const id = `${row}${letter}`;
      const taken = state.taken.has(id);
      return `${aisle}<button type="button" class="seat ${cabin}" data-seat="${id}" ${taken ? 'disabled' : ''}
        aria-label="Seat ${id}, ${cabinForRow(row)}${taken ? ', taken' : ''}">${id}</button>`;
    }).join('');
    html += `<div class="seat-row"><span class="row-no">${row}</span>${seats}</div>`;
  }
  return html;
}

function selectedPrice() {
  if (!state.seat) return null;
  const row = parseInt(state.seat, 10);
  return Number(state.flight.base_price) * CABIN_MULTIPLIER[cabinForRow(row)];
}

function updateSummary() {
  const seatEl = qs('#sum-seat');
  const classEl = qs('#sum-class');
  const totalEl = qs('#sum-total');
  const submit = qs('#submit-booking');

  if (!state.seat) {
    seatEl.textContent = 'Not selected';
    classEl.textContent = '-';
    totalEl.textContent = '-';
    submit.disabled = true;
    return;
  }
  seatEl.textContent = state.seat;
  classEl.textContent = cabinForRow(parseInt(state.seat, 10));
  totalEl.textContent = formatMoney(selectedPrice());
  submit.disabled = false;
}

function onSeatClick(event) {
  const button = event.target.closest('.seat[data-seat]');
  if (!button || button.disabled) return;
  qs('.seat.selected')?.classList.remove('selected');
  button.classList.add('selected');
  state.seat = button.dataset.seat;
  updateSummary();
}

/* ---------- Page ---------- */
function render() {
  const f = state.flight;
  content.innerHTML = `
    <div class="split">
      <div>
        <div class="card">
          <h3>1. Choose your seat</h3>
          <div class="seat-legend">
            <span><i style="background:#db2777"></i>First (${formatMoney(f.base_price * CABIN_MULTIPLIER.First)})</span>
            <span><i style="background:#7c3aed"></i>Business (${formatMoney(f.base_price * CABIN_MULTIPLIER.Business)})</span>
            <span><i style="background:#3b82f6"></i>Economy (${formatMoney(f.base_price)})</span>
            <span><i style="background:#cbd5e1"></i>Taken</span>
          </div>
          <div class="seat-panel" id="seat-map">${seatMapHtml()}</div>
        </div>

        <form class="card" id="booking-form" style="margin-top:1.25rem" novalidate>
          <h3>2. Passenger details</h3>
          <div class="form-grid cols-2">
            <div class="field"><label for="full-name">Full name (as on passport)</label>
              <input id="full-name" name="fullName" autocomplete="name" required maxlength="100"></div>
            <div class="field"><label for="passport">Passport number</label>
              <input id="passport" name="passportNo" required maxlength="20"></div>
            <div class="field"><label for="nationality">Nationality</label>
              <input id="nationality" name="nationality" maxlength="50"></div>
            <div class="field"><label for="phone">Phone</label>
              <input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="25"></div>
            <div class="field span-2"><label for="email">Email (used to find your booking later)</label>
              <input id="email" name="email" type="email" autocomplete="email" required maxlength="120"></div>
          </div>

          <h3 style="margin-top:1.5rem">3. Baggage &amp; payment</h3>
          <div class="form-grid cols-2">
            <div class="field"><label for="baggage">Checked baggage</label>
              <select id="baggage" name="baggageKg">
                ${BAGGAGE_OPTIONS.map((kg) => `<option value="${kg}">${kg === 0 ? 'Cabin bag only' : `${kg} kg`}</option>`).join('')}
              </select></div>
            <div class="field"><label for="payment">Payment method</label>
              <select id="payment" name="paymentMethod">
                ${PAYMENT_METHODS.map((m) => `<option value="${m}">${m}</option>`).join('')}
              </select></div>
          </div>
          <p class="hint muted" style="margin:.9rem 0 0;font-size:.85rem">
            Demo checkout: no real payment is processed.
          </p>
          <div id="form-error" class="alert alert-danger" style="margin-top:1rem" hidden></div>
        </form>
      </div>

      <aside class="card summary">
        <h3>Your trip</h3>
        <dl>
          <div class="row"><dt>Flight</dt><dd>${escapeHtml(f.flight_no)} ${statusBadge(f.status)}</dd></div>
          <div class="row"><dt>Airline</dt><dd>${escapeHtml(f.airline_name)}</dd></div>
          <div class="row"><dt>From</dt><dd>${escapeHtml(f.origin_city)} (${escapeHtml(f.origin_code)})</dd></div>
          <div class="row"><dt>To</dt><dd>${escapeHtml(f.destination_city)} (${escapeHtml(f.destination_code)})</dd></div>
          <div class="row"><dt>Departs</dt><dd>${formatDateTime(f.departure_time)}</dd></div>
          <div class="row"><dt>Duration</dt><dd>${formatDuration(f.departure_time, f.arrival_time)}</dd></div>
          <div class="row"><dt>Gate</dt><dd>${f.gate_number ? escapeHtml(f.gate_number) : 'TBA'}</dd></div>
          <div class="row"><dt>Seat</dt><dd id="sum-seat">Not selected</dd></div>
          <div class="row"><dt>Cabin</dt><dd id="sum-class">-</dd></div>
          <div class="row total"><dt>Total</dt><dd id="sum-total">-</dd></div>
        </dl>
        <button class="btn btn-primary btn-block" id="submit-booking" type="submit" form="booking-form" disabled
          style="margin-top:1.2rem">Confirm booking</button>
      </aside>
    </div>`;

  qs('#seat-map').addEventListener('click', onSeatClick);
  qs('#booking-form').addEventListener('submit', onSubmit);
  updateSummary();
}

function showConfirmation(result) {
  content.innerHTML = `
    <div class="card success-box" style="max-width:560px;margin:0 auto">
      <div class="check">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>
      </div>
      <h2>Booking confirmed</h2>
      <p class="muted">Keep your booking reference. You will need it, together with your passport number and email, to manage your trip.</p>
      <div class="big-ref">${escapeHtml(result.booking_ref)}</div>
      <p>Flight <strong>${escapeHtml(result.flight_no)}</strong> &middot; Seat <strong>${escapeHtml(result.seat_no)}</strong>
        (${escapeHtml(result.class)}) &middot; <strong>${formatMoney(result.total_amount)}</strong></p>
      <div style="display:flex;gap:.7rem;justify-content:center;flex-wrap:wrap;margin-top:1.2rem">
        <a class="btn btn-primary" href="my-bookings.html">Manage my booking</a>
        <a class="btn btn-outline" href="flights.html">Back to flights</a>
      </div>
    </div>`;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function onSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const errorBox = qs('#form-error');
  const submit = qs('#submit-booking');
  errorBox.hidden = true;

  if (!state.seat) {
    errorBox.textContent = 'Please choose a seat first.';
    errorBox.hidden = false;
    return;
  }
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  setBusy(submit, true, 'Booking...');
  try {
    const result = await createBooking({
      flightId,
      fullName: data.fullName.trim(),
      passportNo: data.passportNo.trim(),
      nationality: data.nationality.trim(),
      email: data.email.trim(),
      phone: data.phone.trim(),
      seatNo: state.seat,
      baggageKg: Number(data.baggageKg),
      paymentMethod: data.paymentMethod,
    });
    showConfirmation(result);
    toast('Booking confirmed', 'success');
  } catch (err) {
    errorBox.textContent = errorMessage(err);
    errorBox.hidden = false;
    // refresh seat map in case someone else took the seat
    try {
      state.taken = new Set(await getTakenSeats(flightId));
      if (state.taken.has(state.seat)) state.seat = null;
      qs('#seat-map').innerHTML = seatMapHtml();
      updateSummary();
    } catch { /* ignore refresh errors */ }
  } finally {
    setBusy(submit, false);
    updateSummary();
  }
}

async function init() {
  if (!isConfigured) {
    content.innerHTML = emptyState('Connect Supabase first', 'Add your keys in js/config.js.');
    return;
  }
  if (!flightId) {
    content.innerHTML = emptyState('No flight selected', 'Pick a flight from the schedule.')
      + '<p style="text-align:center"><a class="btn btn-primary" href="flights.html">Browse flights</a></p>';
    return;
  }
  try {
    const [flight, taken] = await Promise.all([getFlightById(flightId), getTakenSeats(flightId)]);
    if (!flight) {
      content.innerHTML = emptyState('Flight not found', 'It may have been removed.');
      return;
    }
    if (!isBookable(flight)) {
      content.innerHTML = emptyState('This flight is not open for booking', `Status: ${flight.status}`)
        + '<p style="text-align:center"><a class="btn btn-primary" href="flights.html">Browse flights</a></p>';
      return;
    }
    state.flight = flight;
    state.taken = new Set(taken);
    qs('#flight-title').textContent =
      `${flight.origin_city} to ${flight.destination_city}`;
    qs('#flight-subtitle').textContent =
      `${flight.airline_name} ${flight.flight_no} · ${formatDateTime(flight.departure_time)}`;
    render();
  } catch (err) {
    content.innerHTML = emptyState('Could not load this flight', errorMessage(err));
  }
}

init();
