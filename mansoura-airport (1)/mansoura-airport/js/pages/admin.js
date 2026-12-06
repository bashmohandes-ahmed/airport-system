import { mountLayout } from '../components/layout.js';
import { toast, setBusy } from '../components/ui.js';
import { isConfigured, supabase } from '../supabaseClient.js';
import * as admin from '../api/admin.js';
import { FLIGHT_STATUSES } from '../constants.js';
import {
  qs, escapeHtml, errorMessage, formatDateTime, formatMoney, statusBadge, emptyState,
} from '../utils.js';

mountLayout('admin');

const loginSection = qs('#login-section');
const deniedSection = qs('#denied-section');
const dashboard = qs('#dashboard');
const loginForm = qs('#login-form');

function show(section) {
  loginSection.hidden = section !== 'login';
  deniedSection.hidden = section !== 'denied';
  dashboard.hidden = section !== 'dashboard';
}

/* ---------- Renderers ---------- */
function renderStats(stats) {
  const items = [
    ['Flights', stats.flights],
    ['Confirmed bookings', stats.bookings],
    ['Passengers', stats.passengers],
    ['Staff members', stats.employees],
    ['Revenue', formatMoney(stats.revenue)],
  ];
  qs('#stats').innerHTML = items
    .map(([label, value]) => `<div class="card stat"><div class="label">${label}</div><div class="value">${value}</div></div>`)
    .join('');
}

function renderFlights(flights) {
  qs('#flights-body').innerHTML = flights.length
    ? flights.map((f) => `
      <tr>
        <td class="mono">${escapeHtml(f.flight_no)}</td>
        <td>${escapeHtml(f.origin_code)} &rarr; ${escapeHtml(f.destination_code)}</td>
        <td>${formatDateTime(f.departure_time)}</td>
        <td>${f.gate_number ? escapeHtml(f.gate_number) : '-'}</td>
        <td>${f.available_seats} / ${f.capacity}</td>
        <td>
          <select class="status-select" data-flight="${f.flight_id}" aria-label="Status for ${escapeHtml(f.flight_no)}">
            ${FLIGHT_STATUSES.map((s) => `<option ${s === f.status ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
        </td>
        <td class="actions"><button class="btn btn-danger btn-sm" data-delete="${f.flight_id}" data-no="${escapeHtml(f.flight_no)}">Delete</button></td>
      </tr>`).join('')
    : `<tr><td colspan="7">${emptyState('No flights yet')}</td></tr>`;
}

function renderTickets(tickets) {
  qs('#tickets-body').innerHTML = tickets.length
    ? tickets.map((t) => `
      <tr>
        <td class="mono">${escapeHtml(t.bookings?.booking_ref)}</td>
        <td>${escapeHtml(t.bookings?.passengers?.full_name)}<br><span class="muted">${escapeHtml(t.bookings?.passengers?.passport_no)}</span></td>
        <td>${escapeHtml(t.flights?.flight_no)}</td>
        <td>${escapeHtml(t.seat_no)} (${escapeHtml(t.class)})</td>
        <td>${formatMoney(t.price)}</td>
        <td>${statusBadge(t.status === 'Cancelled' ? 'Cancelled' : t.bookings?.status)}</td>
        <td>${t.bookings?.booking_date ? formatDateTime(t.bookings.booking_date) : '-'}</td>
      </tr>`).join('')
    : `<tr><td colspan="7">${emptyState('No bookings yet')}</td></tr>`;
}

function renderEmployees(employees) {
  qs('#employees-body').innerHTML = employees.length
    ? employees.map((e) => `
      <tr>
        <td>${escapeHtml(e.full_name)}</td>
        <td>${escapeHtml(e.job_title)}</td>
        <td>${escapeHtml(e.airports?.iata_code)}</td>
        <td>${escapeHtml(e.hire_date)}</td>
      </tr>`).join('')
    : `<tr><td colspan="4">${emptyState('No staff records')}</td></tr>`;
}

/* ---------- Data loading ---------- */
async function loadFlights() { renderFlights(await admin.listFlights()); }
async function loadStats() { renderStats(await admin.getStats()); }

async function loadFormOptions() {
  const [routes, aircraft, gates] = await Promise.all([
    admin.listRoutes(), admin.listAircraft(), admin.listGates(),
  ]);
  qs('#f-route').innerHTML = routes
    .map((r) => `<option value="${r.route_id}">${escapeHtml(r.origin.city)} (${escapeHtml(r.origin.iata_code)}) to ${escapeHtml(r.destination.city)} (${escapeHtml(r.destination.iata_code)})</option>`)
    .join('');
  qs('#f-aircraft').innerHTML = aircraft
    .map((a) => `<option value="${a.aircraft_id}">${escapeHtml(a.registration_no)} - ${escapeHtml(a.airlines.name)} ${escapeHtml(a.aircraft_models.model_name)}</option>`)
    .join('');
  qs('#f-gate').innerHTML = '<option value="">No gate yet</option>' + gates
    .map((g) => `<option value="${g.gate_id}">${escapeHtml(g.terminals.name)} - ${escapeHtml(g.gate_number)}</option>`)
    .join('');
}

async function loadDashboard() {
  show('dashboard');
  try {
    const [, , tickets, employees] = await Promise.all([
      loadStats(), loadFlights(), admin.listRecentTickets(), admin.listEmployees(), loadFormOptions(),
    ]);
    renderTickets(tickets);
    renderEmployees(employees);
  } catch (err) {
    toast(errorMessage(err), 'error');
  }
}

async function route() {
  if (!isConfigured) {
    show('login');
    qs('#login-error').textContent = 'Connect Supabase first (js/config.js).';
    qs('#login-error').hidden = false;
    return;
  }
  const session = await admin.getSession();
  if (!session) { show('login'); return; }
  if (await admin.isAdmin()) {
    qs('#admin-email').textContent = session.user.email;
    await loadDashboard();
  } else {
    qs('#denied-email').textContent = session.user.email;
    show('denied');
  }
}

/* ---------- Events ---------- */
loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const errorBox = qs('#login-error');
  const button = qs('#login-submit');
  errorBox.hidden = true;
  setBusy(button, true, 'Signing in...');
  try {
    await admin.signIn(qs('#login-email').value.trim(), qs('#login-password').value);
    await route();
  } catch (err) {
    errorBox.textContent = errorMessage(err);
    errorBox.hidden = false;
  } finally {
    setBusy(button, false);
  }
});

async function handleSignOut() {
  await admin.signOut();
  show('login');
  toast('Signed out', 'info');
}
qs('#logout-btn').addEventListener('click', handleSignOut);
qs('#denied-logout').addEventListener('click', handleSignOut);

qs('#flight-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.checkValidity()) { form.reportValidity(); return; }
  const button = qs('#flight-submit');
  const departure = new Date(qs('#f-departure').value);
  const arrival = new Date(qs('#f-arrival').value);
  if (arrival <= departure) { toast('Arrival must be after departure.', 'error'); return; }

  setBusy(button, true, 'Saving...');
  try {
    await admin.createFlight({
      flightNo: qs('#f-number').value.trim().toUpperCase(),
      routeId: Number(qs('#f-route').value),
      aircraftId: Number(qs('#f-aircraft').value),
      gateId: qs('#f-gate').value ? Number(qs('#f-gate').value) : null,
      departure: departure.toISOString(),
      arrival: arrival.toISOString(),
      basePrice: Number(qs('#f-price').value),
    });
    toast('Flight created', 'success');
    form.reset();
    await Promise.all([loadFlights(), loadStats()]);
  } catch (err) {
    toast(errorMessage(err), 'error');
  } finally {
    setBusy(button, false);
  }
});

qs('#flights-body').addEventListener('change', async (event) => {
  const select = event.target.closest('.status-select');
  if (!select) return;
  try {
    await admin.updateFlightStatus(Number(select.dataset.flight), select.value);
    toast('Status updated', 'success');
  } catch (err) {
    toast(errorMessage(err), 'error');
    loadFlights();
  }
});

qs('#flights-body').addEventListener('click', async (event) => {
  const button = event.target.closest('[data-delete]');
  if (!button) return;
  if (!window.confirm(`Delete flight ${button.dataset.no}? This cannot be undone.`)) return;
  try {
    await admin.deleteFlight(Number(button.dataset.delete));
    toast('Flight deleted', 'success');
    await Promise.all([loadFlights(), loadStats()]);
  } catch (err) {
    toast(`Could not delete: ${errorMessage(err)} (flights with tickets cannot be deleted; cancel them instead)`, 'error', 7000);
  }
});

supabase?.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') show('login');
});

route().catch((err) => toast(errorMessage(err), 'error'));
