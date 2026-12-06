import { mountLayout } from '../components/layout.js';
import { toast, setBusy } from '../components/ui.js';
import { isConfigured } from '../supabaseClient.js';
import { lookupBookings, cancelBooking } from '../api/bookings.js';
import {
  qs, escapeHtml, emptyState, errorMessage, formatDateTime, formatMoney, statusBadge, skeletons,
} from '../utils.js';

mountLayout('bookings');

const form = qs('#lookup-form');
const results = qs('#booking-results');
let credentials = null;

function ticketHtml(b) {
  const cancelled = b.status === 'Cancelled';
  const departed = new Date(b.departure_time) <= new Date();
  const canCancel = !cancelled && !departed;

  return `
    <article class="ticket ${cancelled ? 'cancelled' : ''}">
      <div>
        <div class="ref">${escapeHtml(b.booking_ref)} ${statusBadge(b.status)}</div>
        <div style="margin-top:.4rem"><strong>${escapeHtml(b.origin_city)} (${escapeHtml(b.origin_code)})</strong>
          to <strong>${escapeHtml(b.destination_city)} (${escapeHtml(b.destination_code)})</strong></div>
        <div class="meta">
          <span>Flight ${escapeHtml(b.flight_no)} ${statusBadge(b.flight_status)}</span>
          <span>${formatDateTime(b.departure_time)}</span>
          <span>Seat ${escapeHtml(b.seat_no)} (${escapeHtml(b.class)})</span>
          <span>${escapeHtml(b.full_name)}</span>
          <span>${formatMoney(b.total_amount)}</span>
        </div>
      </div>
      <div>
        ${canCancel
          ? `<button class="btn btn-danger btn-sm" data-cancel="${escapeHtml(b.booking_ref)}">Cancel booking</button>`
          : ''}
      </div>
    </article>`;
}

async function loadBookings() {
  results.innerHTML = skeletons(2);
  try {
    const bookings = await lookupBookings(credentials.passport, credentials.email);
    results.innerHTML = bookings.length
      ? `<div class="ticket-list">${bookings.map(ticketHtml).join('')}</div>`
      : emptyState('No bookings found', 'Check your passport number and the email used when booking.');
  } catch (err) {
    results.innerHTML = emptyState('Could not load bookings', errorMessage(err));
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  credentials = {
    passport: qs('#lookup-passport').value.trim(),
    email: qs('#lookup-email').value.trim(),
  };
  const button = qs('#lookup-submit');
  setBusy(button, true, 'Searching...');
  await loadBookings();
  setBusy(button, false);
});

results.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-cancel]');
  if (!button || !credentials) return;
  const ref = button.dataset.cancel;
  if (!window.confirm(`Cancel booking ${ref}? Your seat will be released and the payment refunded.`)) return;

  setBusy(button, true, 'Cancelling...');
  try {
    await cancelBooking(ref, credentials.passport, credentials.email);
    toast(`Booking ${ref} cancelled`, 'success');
    await loadBookings();
  } catch (err) {
    toast(errorMessage(err), 'error');
    setBusy(button, false);
  }
});

if (!isConfigured) {
  results.innerHTML = emptyState('Connect Supabase first', 'Add your keys in js/config.js.');
}
