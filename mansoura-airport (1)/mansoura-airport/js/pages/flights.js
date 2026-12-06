import { mountLayout } from '../components/layout.js';
import { flightCard } from '../components/flightViews.js';
import { toast } from '../components/ui.js';
import { isConfigured } from '../supabaseClient.js';
import { getAirports, getFlights } from '../api/flights.js';
import { FLIGHT_STATUSES } from '../constants.js';
import { qs, emptyState, errorMessage, escapeHtml, skeletons, todayInputValue } from '../utils.js';

mountLayout('flights');

const form = qs('#filter-form');
const results = qs('#results');
const summary = qs('#results-summary');
const fromSelect = qs('#filter-from');
const toSelect = qs('#filter-to');
const dateInput = qs('#filter-date');
const statusSelect = qs('#filter-status');

dateInput.min = todayInputValue();
statusSelect.innerHTML =
  '<option value="">Any status</option>' +
  FLIGHT_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join('');

function fillAirports(select, airports) {
  select.innerHTML =
    '<option value="">Anywhere</option>' +
    airports
      .map((a) => `<option value="${escapeHtml(a.iata_code)}">${escapeHtml(a.city)} (${escapeHtml(a.iata_code)})</option>`)
      .join('');
}

function readFilters() {
  return {
    origin: fromSelect.value,
    destination: toSelect.value,
    date: dateInput.value,
    status: statusSelect.value,
  };
}

function syncUrl(filters) {
  const params = new URLSearchParams();
  if (filters.origin) params.set('from', filters.origin);
  if (filters.destination) params.set('to', filters.destination);
  if (filters.date) params.set('date', filters.date);
  if (filters.status) params.set('status', filters.status);
  const query = params.toString();
  history.replaceState(null, '', query ? `?${query}` : window.location.pathname);
}

async function search() {
  const filters = readFilters();
  syncUrl(filters);
  results.innerHTML = skeletons(4);
  summary.textContent = 'Searching flights...';

  try {
    const flights = await getFlights(filters);
    summary.textContent = `${flights.length} flight${flights.length === 1 ? '' : 's'} found`;
    results.innerHTML = flights.length
      ? flights.map(flightCard).join('')
      : emptyState('No flights match your search', 'Try a different date or destination.');
  } catch (err) {
    summary.textContent = '';
    results.innerHTML = emptyState('Could not load flights', errorMessage(err));
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  search();
});

qs('#filter-reset').addEventListener('click', () => {
  form.reset();
  search();
});

async function init() {
  if (!isConfigured) {
    results.innerHTML = emptyState('Connect Supabase to see flights', 'Add your keys in js/config.js.');
    return;
  }
  try {
    const airports = await getAirports();
    fillAirports(fromSelect, airports);
    fillAirports(toSelect, airports);
  } catch (err) {
    toast(errorMessage(err), 'error');
  }

  const params = new URLSearchParams(window.location.search);
  fromSelect.value = params.get('from') || '';
  toSelect.value = params.get('to') || '';
  dateInput.value = params.get('date') || '';
  statusSelect.value = params.get('status') || '';
  search();
}

init();
