// Injects the shared header and footer so every page stays in sync.
import { isConfigured } from '../supabaseClient.js';
import { AIRPORT } from '../config.js';

const NAV = [
  { id: 'home', href: 'index.html', label: 'Home' },
  { id: 'flights', href: 'flights.html', label: 'Flights' },
  { id: 'bookings', href: 'my-bookings.html', label: 'My Bookings' },
  { id: 'admin', href: 'admin.html', label: 'Staff Portal' },
];

const PLANE_ICON = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M16 10h4a2 2 0 0 1 0 4h-4l-4 7h-3l2 -7h-4l-2 2h-3l2 -4l-2 -4h3l2 2h4l-2 -7h3z"/>
</svg>`;

const MENU_ICON = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
  <path d="M4 6h16M4 12h16M4 18h16"/>
</svg>`;

function headerHtml(active) {
  const links = NAV.map(
    (n) => `<a href="${n.href}" class="${n.id === active ? 'active' : ''}">${n.label}</a>`,
  ).join('');

  return `
    <header class="site-header">
      <div class="container header-inner">
        <a class="brand" href="index.html" aria-label="${AIRPORT.name} home">
          ${PLANE_ICON}
          <span>Mansoura <strong>Airport</strong></span>
        </a>
        <button class="nav-toggle" type="button" aria-label="Toggle menu" aria-expanded="false" aria-controls="main-nav">${MENU_ICON}</button>
        <nav class="nav" id="main-nav" aria-label="Main navigation">${links}</nav>
      </div>
    </header>
    ${isConfigured ? '' : `
    <div class="config-banner">
      <div class="container">
        Supabase is not connected yet. Open <code>js/config.js</code> and add your project URL and anon key.
      </div>
    </div>`}`;
}

function footerHtml() {
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-grid">
          <div>
            <a class="brand" href="index.html">${PLANE_ICON}<span>Mansoura <strong>Airport</strong></span></a>
            <p>Connecting the Delta to the world. Check live flights, book your seat, and manage your trip online.</p>
          </div>
          <div>
            <h4>Passengers</h4>
            <a href="flights.html">Flight schedule</a>
            <a href="my-bookings.html">Manage my booking</a>
          </div>
          <div>
            <h4>Airport</h4>
            <a href="admin.html">Staff portal</a>
            <span>${AIRPORT.city}, ${AIRPORT.country} &middot; ${AIRPORT.code}</span>
          </div>
        </div>
        <div class="footer-bottom">
          <span>&copy; ${new Date().getFullYear()} ${AIRPORT.name}. Demo project.</span>
          <span>Built with HTML, CSS, JavaScript and Supabase.</span>
        </div>
      </div>
    </footer>`;
}

export function mountLayout(active) {
  const header = document.getElementById('site-header');
  const footer = document.getElementById('site-footer');
  if (header) header.innerHTML = headerHtml(active);
  if (footer) footer.innerHTML = footerHtml();

  const toggle = document.querySelector('.nav-toggle');
  const nav = document.getElementById('main-nav');
  toggle?.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
}
