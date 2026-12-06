import { mountLayout } from '../components/layout.js';
import { boardRow } from '../components/flightViews.js';
import { toast } from '../components/ui.js';
import { isConfigured } from '../supabaseClient.js';
import { getAirports, getFlights } from '../api/flights.js';
import { AIRPORT } from '../config.js';
import { qs, qsa, emptyState, errorMessage, escapeHtml, skeletons, todayInputValue } from '../utils.js';

mountLayout('home');

const searchForm = qs('#search-form');
const boardBody = qs('#board-body');
const boardState = qs('#board-state');
const dateInput = qs('#search-date');
let boardMode = 'departures';

dateInput.min = todayInputValue();

function fillAirportSelect(select, airports, placeholder) {
  select.innerHTML =
    `<option value="">${placeholder}</option>` +
    airports
      .map((a) => `<option value="${escapeHtml(a.iata_code)}">${escapeHtml(a.city)} (${escapeHtml(a.iata_code)})</option>`)
      .join('');
}

async function loadAirports() {
  try {
    const airports = await getAirports();
    fillAirportSelect(qs('#search-from'), airports, 'Anywhere');
    fillAirportSelect(qs('#search-to'), airports, 'Anywhere');
  } catch (err) {
    toast(errorMessage(err), 'error');
  }
}

async function loadBoard() {
  boardState.innerHTML = skeletons(3);
  boardBody.innerHTML = '';
  try {
    const filter = boardMode === 'departures'
      ? { origin: AIRPORT.code, limit: 8 }
      : { destination: AIRPORT.code, limit: 8 };
    const flights = await getFlights(filter);

    if (!flights.length) {
      boardState.innerHTML = emptyState('No flights to show', 'Check back soon for the latest schedule.');
      return;
    }
    boardState.innerHTML = '';
    boardBody.innerHTML = flights.map((f) => boardRow(f, boardMode)).join('');
  } catch (err) {
    boardState.innerHTML = emptyState('Could not load the flight board', errorMessage(err));
  }
}

searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const params = new URLSearchParams();
  const from = qs('#search-from').value;
  const to = qs('#search-to').value;
  const date = dateInput.value;
  if (from) params.set('from', from);
  if (to) params.set('to', to);
  if (date) params.set('date', date);
  window.location.href = `flights.html${params.toString() ? `?${params}` : ''}`;
});

qsa('.tab[data-board]').forEach((tab) => {
  tab.addEventListener('click', () => {
    boardMode = tab.dataset.board;
    qsa('.tab[data-board]').forEach((t) => t.classList.toggle('active', t === tab));
    qs('#board-heading').textContent = boardMode === 'departures' ? 'Departures' : 'Arrivals';
    qs('#board-col-city').textContent = boardMode === 'departures' ? 'To' : 'From';
    loadBoard();
  });
});

if (isConfigured) {
  loadAirports();
  loadBoard();
} else {
  boardState.innerHTML = emptyState('Connect Supabase to see live flights', 'Add your keys in js/config.js.');
}
