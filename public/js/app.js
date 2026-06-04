// public/js/app.js
// ============================================================
// VRMS Frontend Application
// Client-side SPA: routing, API calls, UI rendering
// ============================================================

// ─── State ───────────────────────────────────────────────────────────────────
let currentUser  = null;
let currentSection = '';
let selectedVehicle = null;  // For rent modal
let selectedRentalId = null; // For return/extend/cancel

// ─── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const token = localStorage.getItem('vrms_token');
  const userStr = localStorage.getItem('vrms_user');

  if (!token || !userStr) {
    window.location.href = '/';
    return;
  }

  currentUser = JSON.parse(userStr);
  setupUI();

  // Load default section
  const defaultSection = currentUser.role === 'admin' ? 'analytics' : 'browse';
  loadSection(defaultSection);
});

// ─── API Helper ───────────────────────────────────────────────────────────────
function getToken() { return localStorage.getItem('vrms_token'); }

async function api(method, path, body = null) {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${getToken()}`
    }
  };
  if (body) opts.body = JSON.stringify(body);

  try {
    const res = await fetch('/api' + path, opts);
    const data = await res.json();
    return data;
  } catch (err) {
    return { success: false, message: 'Network error. Is the server running?' };
  }
}

function apiGet(path)          { return api('GET',    path); }
function apiPost(path, body)   { return api('POST',   path, body); }
function apiPut(path, body)    { return api('PUT',    path, body); }
function apiDelete(path)       { return api('DELETE', path); }

// ─── Auth ─────────────────────────────────────────────────────────────────────
function logout() {
  localStorage.removeItem('vrms_token');
  localStorage.removeItem('vrms_user');
  window.location.href = '/';
}

// ─── Setup Sidebar & UI ───────────────────────────────────────────────────────
function setupUI() {
  const isAdmin = currentUser.role === 'admin';

  // User info
  document.getElementById('user-name').textContent  = currentUser.name;
  document.getElementById('user-email').textContent = currentUser.email;
  document.getElementById('user-avatar').textContent = currentUser.name.charAt(0).toUpperCase();
  document.getElementById('sidebar-role').textContent = isAdmin ? '⚙️ Administrator' : '👤 Customer';

  // Role badge in topbar
  const badge = document.getElementById('topbar-role-badge');
  badge.textContent = isAdmin ? 'Admin' : 'Customer';
  badge.className = `badge badge-${isAdmin ? 'admin' : 'customer'}`;

  // Nav items
  const nav = document.getElementById('sidebar-nav');
  const customerNav = `
    <div class="nav-section-label">Vehicles</div>
    <div class="nav-item" id="nav-browse" onclick="loadSection('browse')">
      <span class="nav-icon">🚗</span> Browse Vehicles
    </div>
    <div class="nav-section-label">My Account</div>
    <div class="nav-item" id="nav-my-rentals" onclick="loadSection('my-rentals')">
      <span class="nav-icon">📋</span> My Rentals
    </div>
  `;
  const adminNav = `
    <div class="nav-section-label">Analytics</div>
    <div class="nav-item" id="nav-analytics" onclick="loadSection('analytics')">
      <span class="nav-icon">📊</span> Dashboard
    </div>
    <div class="nav-section-label">Management</div>
    <div class="nav-item" id="nav-vehicles" onclick="loadSection('vehicles')">
      <span class="nav-icon">🚗</span> Vehicles
    </div>
    <div class="nav-item" id="nav-all-rentals" onclick="loadSection('all-rentals')">
      <span class="nav-icon">📋</span> All Rentals
    </div>
    <div class="nav-section-label">Browse</div>
    <div class="nav-item" id="nav-browse" onclick="loadSection('browse')">
      <span class="nav-icon">🔍</span> Browse Vehicles
    </div>
  `;
  nav.innerHTML = isAdmin ? adminNav : customerNav;
}

// ─── Section Router ───────────────────────────────────────────────────────────
function loadSection(section) {
  currentSection = section;

  // Update active nav
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  const navEl = document.getElementById(`nav-${section}`);
  if (navEl) navEl.classList.add('active');

  // Update topbar title
  const titles = {
    'browse':      '🚗 Browse Vehicles',
    'my-rentals':  '📋 My Rentals',
    'analytics':   '📊 Analytics Dashboard',
    'vehicles':    '🚗 Vehicle Management',
    'all-rentals': '📋 All Rentals',
  };
  document.getElementById('topbar-title').textContent = titles[section] || 'Dashboard';

  // Render section
  const content = document.getElementById('page-content');
  content.innerHTML = `<div class="loading"><div class="spinner"></div>Loading…</div>`;

  const handlers = {
    'browse':      renderBrowse,
    'my-rentals':  renderMyRentals,
    'analytics':   renderAnalytics,
    'vehicles':    renderAdminVehicles,
    'all-rentals': renderAllRentals,
  };
  if (handlers[section]) handlers[section]();
}

// ─── Toast ────────────────────────────────────────────────────────────────────
function toast(message, type = 'info') {
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<span class="toast-icon">${icons[type]}</span><span>${message}</span>`;
  document.getElementById('toast-container').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ─── Modal Helpers ─────────────────────────────────────────────────────────────
function openModal(id)  { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.classList.remove('open');
  });
});

// ─── Helper: Format Dates ─────────────────────────────────────────────────────
function fmt(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });
}
function fmtDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

// ─── Vehicle Emoji ─────────────────────────────────────────────────────────────
function vehicleEmoji(type, fuel) {
  if (fuel === 'electric') return type === 'car' ? '⚡🚗' : '⚡🛵';
  return type === 'car' ? '🚗' : '🏍️';
}

// ─── Availability Badge ────────────────────────────────────────────────────────
function availBadge(status) {
  return status
    ? `<span class="badge badge-available">Available</span>`
    : `<span class="badge badge-unavailable">Rented</span>`;
}
function statusBadge(status) {
  return `<span class="badge badge-${status}">${status.charAt(0).toUpperCase()+status.slice(1)}</span>`;
}

// ═══════════════════════════════════════════════════════════════
// SECTION: BROWSE VEHICLES
// ═══════════════════════════════════════════════════════════════

async function renderBrowse() {
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">Browse <span>Vehicles</span></div>
        <div class="section-subtitle">Find and rent the perfect vehicle for your journey</div>
      </div>
    </div>

    <!-- Filters -->
    <div class="filters-bar">
      <div class="filter-group">
        <span class="filter-label">Type</span>
        <select class="filter-select" id="f-type">
          <option value="">All Types</option>
          <option value="car">🚗 Car</option>
          <option value="bike">🏍️ Bike</option>
        </select>
      </div>
      <div class="filter-group">
        <span class="filter-label">Fuel</span>
        <select class="filter-select" id="f-fuel">
          <option value="">All Fuels</option>
          <option value="petrol">Petrol</option>
          <option value="diesel">Diesel</option>
          <option value="electric">Electric</option>
          <option value="hybrid">Hybrid</option>
        </select>
      </div>
      <div class="filter-group">
        <span class="filter-label">Availability</span>
        <select class="filter-select" id="f-avail">
          <option value="">All</option>
          <option value="true">Available</option>
          <option value="false">Rented Out</option>
        </select>
      </div>
      <div class="filter-group">
        <span class="filter-label">Max Price (₹/hr)</span>
        <input class="filter-input" type="number" id="f-max-price" placeholder="e.g. 300" min="0">
      </div>
      <div class="filter-group">
        <span class="filter-label">Location</span>
        <input class="filter-input" type="text" id="f-location" placeholder="e.g. Mumbai">
      </div>
      <div class="filter-actions">
        <button class="btn btn-primary btn-sm" onclick="applyFilters()">🔍 Search</button>
        <button class="btn btn-secondary btn-sm" onclick="clearFilters()">✕ Clear</button>
      </div>
    </div>

    <div id="vehicles-grid-container">
      <div class="loading"><div class="spinner"></div>Loading vehicles…</div>
    </div>
  `;
  await loadVehiclesGrid();
}

async function loadVehiclesGrid(params = '') {
  const container = document.getElementById('vehicles-grid-container');
  if (!container) return;

  const data = await apiGet('/vehicles' + (params ? '?' + params : '?limit=50'));

  if (!data.success) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><div class="empty-title">Could not load vehicles</div><div class="empty-text">${data.message}</div></div>`;
    return;
  }

  const vehicles = data.data.vehicles;
  if (!vehicles.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🚗</div><div class="empty-title">No vehicles found</div><div class="empty-text">Try adjusting your filters</div></div>`;
    return;
  }

  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px">
      <span style="font-size:0.85rem;color:var(--text2)">${vehicles.length} vehicle${vehicles.length !== 1 ? 's' : ''} found</span>
    </div>
    <div class="vehicles-grid">
      ${vehicles.map(v => vehicleCard(v)).join('')}
    </div>
  `;
}

function vehicleCard(v) {
  const isAdmin = currentUser.role === 'admin';
  const canRent = v.availability_status && !isAdmin;
  return `
    <div class="vehicle-card">
      <div class="vehicle-card-image">
        <span style="font-size:4.5rem;filter:drop-shadow(0 8px 20px rgba(0,0,0,0.4))">${vehicleEmoji(v.type, v.fuel_type)}</span>
      </div>
      <div class="vehicle-card-body">
        <div class="vehicle-card-top">
          <div class="vehicle-card-name">${v.name}</div>
          <div class="vehicle-card-price">₹${v.price_per_hour}<small>/hr</small></div>
        </div>
        <div class="vehicle-card-meta">
          <span class="badge badge-${v.type}">${v.type}</span>
          <span class="badge badge-${v.fuel_type}">${v.fuel_type}</span>
          ${availBadge(v.availability_status)}
        </div>
        <div class="vehicle-card-location">📍 ${v.location}</div>
        ${v.description ? `<div style="font-size:0.8rem;color:var(--text2);margin-bottom:14px">${v.description}</div>` : ''}
        <div class="vehicle-card-actions">
          ${canRent ? `<button class="btn btn-primary btn-sm" onclick='openRentModal(${JSON.stringify(v)})'>🔑 Rent Now</button>` : ''}
          ${!v.availability_status && !isAdmin ? `<button class="btn btn-secondary btn-sm" disabled style="flex:1;justify-content:center">⏳ Not Available</button>` : ''}
          ${isAdmin ? `
            <button class="btn btn-secondary btn-sm" onclick='openEditVehicle(${JSON.stringify(v)})'>✏️ Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteVehicleConfirm('${v._id}','${v.name}')">🗑️</button>
          ` : ''}
        </div>
      </div>
    </div>
  `;
}

function applyFilters() {
  const type     = document.getElementById('f-type').value;
  const fuel     = document.getElementById('f-fuel').value;
  const avail    = document.getElementById('f-avail').value;
  const maxPrice = document.getElementById('f-max-price').value;
  const location = document.getElementById('f-location').value;

  const params = new URLSearchParams({ limit: 50 });
  if (type)     params.set('type', type);
  if (fuel)     params.set('fuel_type', fuel);
  if (avail)    params.set('availability', avail);
  if (maxPrice) params.set('max_price', maxPrice);
  if (location) params.set('location', location);

  loadVehiclesGrid(params.toString());
}

function clearFilters() {
  ['f-type','f-fuel','f-avail','f-max-price','f-location'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = '';
  });
  loadVehiclesGrid();
}

// ─── Rent Modal ────────────────────────────────────────────────────────────────
function openRentModal(vehicle) {
  selectedVehicle = vehicle;

  document.getElementById('rent-vehicle-info').innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center">
      <div>
        <div style="font-size:1.1rem;font-weight:700">${vehicleEmoji(vehicle.type, vehicle.fuel_type)} ${vehicle.name}</div>
        <div style="font-size:0.8rem;color:var(--text2);margin-top:4px">📍 ${vehicle.location} · ${vehicle.fuel_type}</div>
      </div>
      <div style="font-size:1.3rem;font-weight:800;color:var(--amber)">₹${vehicle.price_per_hour}<small style="font-size:0.7rem;color:var(--text2)">/hr</small></div>
    </div>
  `;

  // Set minimum datetime to now
  const now = new Date();
  now.setHours(now.getHours() + 1);
  const minStr = now.toISOString().slice(0, 16);
  document.getElementById('rent-return-time').min = minStr;
  document.getElementById('rent-return-time').value = minStr;

  document.getElementById('rent-error').classList.remove('show');
  document.getElementById('rent-confirm-btn').disabled = false;
  updateCostPreview();
  openModal('modal-rent');
}

function updateCostPreview() {
  if (!selectedVehicle) return;
  const returnTimeVal = document.getElementById('rent-return-time').value;
  if (!returnTimeVal) { document.getElementById('rent-cost-preview').style.display = 'none'; return; }

  const start = new Date();
  const end = new Date(returnTimeVal);
  const hours = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60)));
  const base = hours * selectedVehicle.price_per_hour;
  const weekendExtra = [0, 6].includes(start.getDay()) ? Math.round(base * 0.2) : 0;
  const total = base + weekendExtra;

  document.getElementById('rent-cost-preview').style.display = 'block';
  document.getElementById('rent-cost-amount').textContent = `₹${total}`;
  document.getElementById('rent-cost-note').textContent =
    `${hours} hr${hours > 1 ? 's' : ''} × ₹${selectedVehicle.price_per_hour}/hr = ₹${base}` +
    (weekendExtra ? ` + ₹${weekendExtra} weekend surge` : '');
}

async function confirmRent() {
  const returnTime = document.getElementById('rent-return-time').value;
  if (!returnTime) { showModalError('rent-error', 'Please select a return time.'); return; }

  const btn = document.getElementById('rent-confirm-btn');
  btn.disabled = true; btn.textContent = 'Booking…';

  const data = await apiPost('/rentals/rent', {
    vehicle_id: selectedVehicle._id,
    expected_return_time: new Date(returnTime).toISOString()
  });

  if (!data.success) {
    showModalError('rent-error', data.message);
    btn.disabled = false; btn.textContent = 'Confirm Booking';
  } else {
    closeModal('modal-rent');
    toast('Vehicle booked successfully! 🚗 Drive safe!', 'success');
    loadSection(currentSection); // Refresh
  }
}

// ═══════════════════════════════════════════════════════════════
// SECTION: MY RENTALS
// ═══════════════════════════════════════════════════════════════

async function renderMyRentals() {
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">My <span>Rentals</span></div>
        <div class="section-subtitle">Manage your active and past bookings</div>
      </div>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:24px;flex-wrap:wrap">
      <button class="btn btn-secondary btn-sm" id="rf-all" onclick="filterMyRentals('')">All</button>
      <button class="btn btn-secondary btn-sm" id="rf-active" onclick="filterMyRentals('active')">🔵 Active</button>
      <button class="btn btn-secondary btn-sm" id="rf-returned" onclick="filterMyRentals('returned')">🟢 Returned</button>
      <button class="btn btn-secondary btn-sm" id="rf-cancelled" onclick="filterMyRentals('cancelled')">⚫ Cancelled</button>
    </div>
    <div id="my-rentals-list">
      <div class="loading"><div class="spinner"></div>Loading rentals…</div>
    </div>
  `;
  await loadMyRentals('');
}

async function filterMyRentals(status) {
  await loadMyRentals(status);
}

async function loadMyRentals(status) {
  const container = document.getElementById('my-rentals-list');
  if (!container) return;
  container.innerHTML = `<div class="loading"><div class="spinner"></div>Loading…</div>`;

  const qs = status ? `?status=${status}&limit=50` : '?limit=50';
  const data = await apiGet('/rentals/my' + qs);

  if (!data.success) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><div class="empty-title">Error loading rentals</div><div class="empty-text">${data.message}</div></div>`;
    return;
  }

  const rentals = data.data.rentals;
  if (!rentals.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🚗</div><div class="empty-title">No rentals found</div><div class="empty-text">Book a vehicle from Browse Vehicles to see it here.</div></div>`;
    return;
  }

  container.innerHTML = rentals.map(r => rentalCard(r)).join('');
}

function rentalCard(r) {
  const v = r.vehicle_id;
  const vName = v ? v.name : 'Unknown Vehicle';
  const vType = v ? v.type : 'car';
  const isActive = r.status === 'active';
  const isReturned = r.status === 'returned';

  return `
    <div class="rental-card">
      <div class="rental-card-top">
        <div class="rental-card-title">${vehicleEmoji(vType, v?.fuel_type)} ${vName}</div>
        ${statusBadge(r.status)}
      </div>
      <div class="rental-card-body">
        <div class="rental-info-item">
          <div class="rental-info-label">Rental ID</div>
          <div class="rental-info-value td-mono">${r._id.slice(-8).toUpperCase()}</div>
        </div>
        <div class="rental-info-item">
          <div class="rental-info-label">Start Time</div>
          <div class="rental-info-value">${fmt(r.start_time)}</div>
        </div>
        <div class="rental-info-item">
          <div class="rental-info-label">Expected Return</div>
          <div class="rental-info-value">${fmt(r.expected_return_time)}</div>
        </div>
        ${r.actual_return_time ? `
        <div class="rental-info-item">
          <div class="rental-info-label">Returned At</div>
          <div class="rental-info-value">${fmt(r.actual_return_time)}</div>
        </div>` : ''}
        ${r.total_cost ? `
        <div class="rental-info-item">
          <div class="rental-info-label">Total Cost</div>
          <div class="rental-info-value" style="color:var(--amber);font-weight:700">₹${r.total_cost}</div>
        </div>` : ''}
        ${v?.location ? `
        <div class="rental-info-item">
          <div class="rental-info-label">Location</div>
          <div class="rental-info-value">📍 ${v.location}</div>
        </div>` : ''}
      </div>
      <div class="rental-card-actions">
        ${isActive ? `
          <button class="btn btn-success btn-sm" onclick="openReturnModal('${r._id}')">↩️ Return</button>
          <button class="btn btn-secondary btn-sm" onclick="openExtendModal('${r._id}')">⏳ Extend</button>
          <button class="btn btn-danger btn-sm" onclick="openCancelModal('${r._id}')">❌ Cancel</button>
        ` : ''}
        ${isReturned ? `
          <button class="btn btn-secondary btn-sm" onclick="viewInvoice('${r._id}')">🧾 Invoice</button>
        ` : ''}
        ${r.status === 'cancelled' && r.refund_amount > 0 ? `
          <span style="font-size:0.8rem;color:#34d399;padding:6px 10px;background:rgba(16,185,129,0.1);border-radius:6px">
            💚 Refund: ₹${r.refund_amount}
          </span>
        ` : ''}
      </div>
    </div>
  `;
}

// ─── Return Modal ──────────────────────────────────────────────────────────────
function openReturnModal(rentalId) {
  selectedRentalId = rentalId;
  document.getElementById('return-error').classList.remove('show');
  document.getElementById('return-confirm-btn').disabled = false;
  document.getElementById('return-confirm-btn').textContent = '✅ Confirm Return';
  openModal('modal-return');
}

async function confirmReturn() {
  const method = document.getElementById('return-payment-method').value;
  const btn = document.getElementById('return-confirm-btn');
  btn.disabled = true; btn.textContent = 'Processing…';

  const data = await apiPost(`/rentals/return/${selectedRentalId}`, { payment_method: method });

  if (!data.success) {
    showModalError('return-error', data.message);
    btn.disabled = false; btn.textContent = '✅ Confirm Return';
  } else {
    closeModal('modal-return');
    const cost = data.data?.billing?.total_cost || 0;
    toast(`Vehicle returned! Total: ₹${cost} 🙏`, 'success');
    loadSection('my-rentals');
  }
}

// ─── Extend Modal ──────────────────────────────────────────────────────────────
function openExtendModal(rentalId) {
  selectedRentalId = rentalId;
  document.getElementById('extend-hours').value = 2;
  document.getElementById('extend-error').classList.remove('show');
  document.getElementById('extend-confirm-btn').disabled = false;
  document.getElementById('extend-confirm-btn').textContent = 'Extend Rental';
  openModal('modal-extend');
}

async function confirmExtend() {
  const hours = parseInt(document.getElementById('extend-hours').value);
  if (!hours || hours < 1) { showModalError('extend-error', 'Enter at least 1 hour.'); return; }

  const btn = document.getElementById('extend-confirm-btn');
  btn.disabled = true; btn.textContent = 'Extending…';

  const data = await apiPut(`/rentals/extend/${selectedRentalId}`, { additional_hours: hours });

  if (!data.success) {
    showModalError('extend-error', data.message);
    btn.disabled = false; btn.textContent = 'Extend Rental';
  } else {
    closeModal('modal-extend');
    toast(`Rental extended by ${hours} hour(s)! ⏰`, 'success');
    loadSection('my-rentals');
  }
}

// ─── Cancel Modal ──────────────────────────────────────────────────────────────
function openCancelModal(rentalId) {
  selectedRentalId = rentalId;
  document.getElementById('cancel-error').classList.remove('show');
  document.getElementById('cancel-confirm-btn').disabled = false;
  document.getElementById('cancel-confirm-btn').textContent = 'Cancel Rental';
  openModal('modal-cancel');
}

async function confirmCancel() {
  const btn = document.getElementById('cancel-confirm-btn');
  btn.disabled = true; btn.textContent = 'Cancelling…';

  const data = await apiPost(`/rentals/cancel/${selectedRentalId}`, {});

  if (!data.success) {
    showModalError('cancel-error', data.message);
    btn.disabled = false; btn.textContent = 'Cancel Rental';
  } else {
    closeModal('modal-cancel');
    const refund = data.data?.refund?.refundAmount || 0;
    toast(refund > 0 ? `Cancelled! Refund: ₹${refund}` : 'Rental cancelled. No refund due.', 'info');
    loadSection('my-rentals');
  }
}

// ─── Invoice Modal ─────────────────────────────────────────────────────────────
async function viewInvoice(rentalId) {
  document.getElementById('invoice-body').innerHTML = `<div class="loading"><div class="spinner"></div>Generating invoice…</div>`;
  openModal('modal-invoice');

  const data = await apiGet(`/billing/invoice/${rentalId}`);

  if (!data.success) {
    document.getElementById('invoice-body').innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><div class="empty-title">Error</div><div class="empty-text">${data.message}</div></div>`;
    return;
  }

  const inv = data.data;

  document.getElementById('invoice-body').innerHTML = `
    <!-- Header -->
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:20px;padding-bottom:16px;border-bottom:1px solid var(--border)">
      <div>
        <div style="font-size:1rem;font-weight:800;color:var(--amber)">${inv.invoice_number}</div>
        <div style="font-size:0.75rem;color:var(--text3);margin-top:2px">Generated: ${fmtDate(inv.generated_at)}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:0.8rem;color:var(--text2)">Status</div>
        ${statusBadge(inv.rental_details.status)}
      </div>
    </div>

    <!-- Customer & Vehicle -->
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px">
      <div class="invoice-section">
        <div class="invoice-section-title">Customer</div>
        <div style="font-weight:600">${inv.customer.name}</div>
        <div style="font-size:0.8rem;color:var(--text2)">${inv.customer.email}</div>
      </div>
      <div class="invoice-section">
        <div class="invoice-section-title">Vehicle</div>
        <div style="font-weight:600">${inv.vehicle.name}</div>
        <div style="font-size:0.8rem;color:var(--text2)">${inv.vehicle.type} · ${inv.vehicle.fuel_type} · 📍${inv.vehicle.location}</div>
      </div>
    </div>

    <!-- Rental Details -->
    <div class="invoice-section" style="margin-bottom:16px">
      <div class="invoice-section-title">Rental Period</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.85rem">
        <div><span style="color:var(--text3)">Start: </span>${fmt(inv.rental_details.start_time)}</div>
        <div><span style="color:var(--text3)">Expected: </span>${fmt(inv.rental_details.expected_return_time)}</div>
        ${inv.rental_details.actual_return_time ? `<div><span style="color:var(--text3)">Returned: </span>${fmt(inv.rental_details.actual_return_time)}</div>` : ''}
        <div><span style="color:var(--text3)">Duration: </span><strong>${inv.rental_details.duration_hours} hrs</strong></div>
      </div>
    </div>

    <!-- Cost Breakdown -->
    <div class="invoice-section">
      <div class="invoice-section-title">Cost Breakdown</div>
      <div class="invoice-row"><span>Base Cost (${inv.vehicle.price_per_hour}/hr)</span><span>${inv.cost_breakdown.base_cost}</span></div>
      ${inv.cost_breakdown.surge_charge !== '₹0' ? `<div class="invoice-row"><span>⚡ Surge Charge</span><span style="color:#fb923c">${inv.cost_breakdown.surge_charge}</span></div>` : ''}
      ${inv.cost_breakdown.discount_applied !== '- ₹0' ? `<div class="invoice-row"><span>🎁 Discount</span><span style="color:#34d399">${inv.cost_breakdown.discount_applied}</span></div>` : ''}
      ${inv.cost_breakdown.late_fee !== '₹0' ? `<div class="invoice-row"><span>⏰ Late Fee</span><span style="color:#f87171">${inv.cost_breakdown.late_fee}</span></div>` : ''}
      <div class="invoice-row total"><span>Total Amount</span><span>${inv.cost_breakdown.total_cost}</span></div>
    </div>

    <!-- Payment -->
    ${inv.payment.status !== 'Not yet paid' ? `
    <div class="invoice-section" style="margin-top:14px">
      <div class="invoice-section-title">Payment</div>
      <div style="display:flex;justify-content:space-between;font-size:0.875rem">
        <span>${inv.payment.method?.toUpperCase() || '—'} · ${statusBadge(inv.payment.status)}</span>
        <span style="color:var(--amber);font-weight:700">${inv.payment.amount_paid}</span>
      </div>
    </div>` : ''}
  `;
}

// ═══════════════════════════════════════════════════════════════
// SECTION: ADMIN — ANALYTICS
// ═══════════════════════════════════════════════════════════════

async function renderAnalytics() {
  const content = document.getElementById('page-content');
  content.innerHTML = `<div class="loading"><div class="spinner"></div>Loading analytics…</div>`;

  const data = await apiGet('/billing/analytics');

  if (!data.success) {
    content.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><div class="empty-title">Error</div><div class="empty-text">${data.message}</div></div>`;
    return;
  }

  const d = data.data;
  const rentsByStatus = {};
  (d.rentals_by_status || []).forEach(r => { rentsByStatus[r._id] = r.count; });

  content.innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">Analytics <span>Dashboard</span></div>
        <div class="section-subtitle">Real-time platform statistics and revenue insights</div>
      </div>
    </div>

    <!-- Stats Cards -->
    <div class="stats-grid">
      <div class="stat-card amber">
        <div class="stat-icon">💰</div>
        <div class="stat-value">${d.summary.total_revenue}</div>
        <div class="stat-label">Total Revenue</div>
      </div>
      <div class="stat-card blue">
        <div class="stat-icon">👤</div>
        <div class="stat-value">${d.summary.total_users}</div>
        <div class="stat-label">Customers</div>
      </div>
      <div class="stat-card green">
        <div class="stat-icon">🚗</div>
        <div class="stat-value">${d.summary.total_vehicles}</div>
        <div class="stat-label">Total Vehicles</div>
      </div>
      <div class="stat-card purple">
        <div class="stat-icon">🔑</div>
        <div class="stat-value">${d.summary.active_rentals}</div>
        <div class="stat-label">Active Rentals</div>
      </div>
    </div>

    <!-- Rental Status Breakdown -->
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:28px">
      <div class="card" style="text-align:center">
        <div style="font-size:1.8rem;font-weight:800;color:var(--blue)">${rentsByStatus['active'] || 0}</div>
        <div style="font-size:0.8rem;color:var(--text2);margin-top:4px">🔵 Active Rentals</div>
      </div>
      <div class="card" style="text-align:center">
        <div style="font-size:1.8rem;font-weight:800;color:var(--green)">${rentsByStatus['returned'] || 0}</div>
        <div style="font-size:0.8rem;color:var(--text2);margin-top:4px">🟢 Returned</div>
      </div>
      <div class="card" style="text-align:center">
        <div style="font-size:1.8rem;font-weight:800;color:var(--text3)">${rentsByStatus['cancelled'] || 0}</div>
        <div style="font-size:0.8rem;color:var(--text2);margin-top:4px">⚫ Cancelled</div>
      </div>
    </div>

    <!-- Top Lists -->
    <div class="analytics-grid">
      <!-- Most Rented Vehicles -->
      <div class="card">
        <div style="font-size:1rem;font-weight:700;margin-bottom:16px">🏆 Most Rented Vehicles</div>
        <div class="top-list">
          ${(d.most_rented_vehicles || []).length ? d.most_rented_vehicles.map((v, i) => `
            <div class="top-list-item">
              <div class="top-rank">${i+1}</div>
              <div>
                <div class="top-name">${v.name}</div>
                <div style="font-size:0.75rem;color:var(--text3)">${v.type} · ₹${v.price_per_hour}/hr · ${v.location}</div>
              </div>
              <div class="top-value">${v.totalRentals} trips</div>
            </div>
          `).join('') : '<div style="color:var(--text3);font-size:0.875rem;padding:20px 0;text-align:center">No data yet</div>'}
        </div>
      </div>

      <!-- Top Customers -->
      <div class="card">
        <div style="font-size:1rem;font-weight:700;margin-bottom:16px">⭐ Top Customers</div>
        <div class="top-list">
          ${(d.top_customers || []).length ? d.top_customers.map((c, i) => `
            <div class="top-list-item">
              <div class="top-rank">${i+1}</div>
              <div>
                <div class="top-name">${c.name}</div>
                <div style="font-size:0.75rem;color:var(--text3)">${c.email} · ${c.rentalCount} rental${c.rentalCount !== 1 ? 's' : ''}</div>
              </div>
              <div class="top-value">₹${c.totalSpent}</div>
            </div>
          `).join('') : '<div style="color:var(--text3);font-size:0.875rem;padding:20px 0;text-align:center">No data yet</div>'}
        </div>
      </div>

      <!-- Revenue by Type -->
      <div class="card">
        <div style="font-size:1rem;font-weight:700;margin-bottom:16px">📊 Revenue by Vehicle Type</div>
        ${(d.revenue_by_type || []).length ? d.revenue_by_type.map(t => `
          <div style="margin-bottom:16px">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;font-size:0.875rem">
              <span style="font-weight:600">${t._id === 'car' ? '🚗' : '🏍️'} ${t._id.charAt(0).toUpperCase()+t._id.slice(1)}s</span>
              <span style="color:var(--amber);font-weight:700">₹${t.revenue}</span>
            </div>
            <div style="height:6px;background:var(--glass);border-radius:99px;overflow:hidden">
              <div style="height:100%;background:var(--amber);width:${Math.min(100, (t.revenue / Math.max(...(d.revenue_by_type||[]).map(x=>x.revenue), 1)) * 100)}%;border-radius:99px;transition:var(--t)"></div>
            </div>
            <div style="font-size:0.72rem;color:var(--text3);margin-top:4px">${t.count} rental${t.count !== 1 ? 's' : ''}</div>
          </div>
        `).join('') : '<div style="color:var(--text3);font-size:0.875rem;padding:20px 0;text-align:center">No revenue data yet</div>'}
      </div>

      <!-- Monthly Trend -->
      <div class="card">
        <div style="font-size:1rem;font-weight:700;margin-bottom:16px">📈 Monthly Revenue Trend</div>
        ${(d.monthly_trend || []).length ? d.monthly_trend.map(m => {
          const months = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
          const maxRev = Math.max(...d.monthly_trend.map(x => x.revenue), 1);
          return `
            <div style="margin-bottom:12px">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;font-size:0.8rem">
                <span style="color:var(--text2)">${months[m._id.month]} ${m._id.year}</span>
                <span style="font-weight:700;color:var(--amber)">₹${m.revenue}</span>
              </div>
              <div style="height:5px;background:var(--glass);border-radius:99px;overflow:hidden">
                <div style="height:100%;background:linear-gradient(90deg,var(--amber),var(--blue));width:${Math.min(100,(m.revenue/maxRev)*100)}%;border-radius:99px"></div>
              </div>
              <div style="font-size:0.7rem;color:var(--text3);margin-top:2px">${m.count} rental${m.count !== 1 ? 's' : ''}</div>
            </div>
          `;
        }).join('') : '<div style="color:var(--text3);font-size:0.875rem;padding:20px 0;text-align:center">No trend data yet. Create some rentals!</div>'}
      </div>
    </div>
  `;
}

// ═══════════════════════════════════════════════════════════════
// SECTION: ADMIN — VEHICLE MANAGEMENT
// ═══════════════════════════════════════════════════════════════

async function renderAdminVehicles() {
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">Vehicle <span>Management</span></div>
        <div class="section-subtitle">Add, edit and manage the fleet</div>
      </div>
      <button class="btn btn-primary" onclick="openAddVehicle()">➕ Add Vehicle</button>
    </div>
    <div id="admin-vehicles-table">
      <div class="loading"><div class="spinner"></div>Loading vehicles…</div>
    </div>
  `;
  await loadAdminVehiclesTable();
}

async function loadAdminVehiclesTable() {
  const container = document.getElementById('admin-vehicles-table');
  if (!container) return;

  const data = await apiGet('/vehicles?limit=100');
  if (!data.success) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><div class="empty-title">Error</div><div class="empty-text">${data.message}</div></div>`;
    return;
  }

  const vehicles = data.data.vehicles;
  if (!vehicles.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">🚗</div><div class="empty-title">No vehicles in fleet</div><div class="empty-text">Click "Add Vehicle" to add your first vehicle.</div></div>`;
    return;
  }

  container.innerHTML = `
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>Vehicle</th>
            <th>Type</th>
            <th>Fuel</th>
            <th>₹/hr</th>
            <th>Location</th>
            <th>Status</th>
            <th>Rentals</th>
            <th>Revenue</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${vehicles.map(v => `
            <tr>
              <td class="td-name">${vehicleEmoji(v.type, v.fuel_type)} ${v.name}</td>
              <td><span class="badge badge-${v.type}">${v.type}</span></td>
              <td><span class="badge badge-${v.fuel_type}">${v.fuel_type}</span></td>
              <td style="color:var(--amber);font-weight:700">₹${v.price_per_hour}</td>
              <td>📍 ${v.location}</td>
              <td>${availBadge(v.availability_status)}</td>
              <td style="color:var(--text2)">${v.totalRentals}</td>
              <td style="color:var(--green);font-weight:600">₹${v.totalRevenue}</td>
              <td>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-secondary btn-sm" onclick='openEditVehicle(${JSON.stringify(v)})'>✏️ Edit</button>
                  <button class="btn btn-danger btn-sm" onclick="deleteVehicleConfirm('${v._id}','${v.name}')">🗑️</button>
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function openAddVehicle() {
  document.getElementById('vehicle-form-title').textContent = '➕ Add Vehicle';
  document.getElementById('vehicle-form-btn').textContent = '➕ Add Vehicle';
  document.getElementById('vehicle-form').reset();
  document.getElementById('vf-id').value = '';
  document.getElementById('vf-availability').value = 'true';
  document.getElementById('vehicle-form-error').classList.remove('show');
  openModal('modal-vehicle-form');
}

function openEditVehicle(v) {
  document.getElementById('vehicle-form-title').textContent = '✏️ Edit Vehicle';
  document.getElementById('vehicle-form-btn').textContent = '💾 Save Changes';
  document.getElementById('vf-id').value = v._id;
  document.getElementById('vf-name').value = v.name;
  document.getElementById('vf-type').value = v.type;
  document.getElementById('vf-fuel').value = v.fuel_type;
  document.getElementById('vf-price').value = v.price_per_hour;
  document.getElementById('vf-location').value = v.location;
  document.getElementById('vf-description').value = v.description || '';
  document.getElementById('vf-availability').value = String(v.availability_status);
  document.getElementById('vehicle-form-error').classList.remove('show');
  openModal('modal-vehicle-form');
}

async function submitVehicleForm(e) {
  e.preventDefault();
  const id = document.getElementById('vf-id').value;
  const payload = {
    name:                document.getElementById('vf-name').value,
    type:                document.getElementById('vf-type').value,
    fuel_type:           document.getElementById('vf-fuel').value,
    price_per_hour:      Number(document.getElementById('vf-price').value),
    location:            document.getElementById('vf-location').value,
    description:         document.getElementById('vf-description').value,
    availability_status: document.getElementById('vf-availability').value === 'true',
  };

  const btn = document.getElementById('vehicle-form-btn');
  btn.disabled = true; btn.textContent = 'Saving…';

  const data = id
    ? await apiPut(`/vehicles/${id}`, payload)
    : await apiPost('/vehicles', payload);

  if (!data.success) {
    document.getElementById('vehicle-form-error').textContent = data.message || 'Failed to save vehicle';
    document.getElementById('vehicle-form-error').classList.add('show');
    btn.disabled = false; btn.textContent = id ? '💾 Save Changes' : '➕ Add Vehicle';
  } else {
    closeModal('modal-vehicle-form');
    toast(id ? 'Vehicle updated! ✅' : 'Vehicle added to fleet! 🚗', 'success');
    if (currentSection === 'vehicles') await loadAdminVehiclesTable();
    if (currentSection === 'browse') await loadVehiclesGrid();
  }
}

async function deleteVehicleConfirm(id, name) {
  if (!confirm(`Delete "${name}"? This cannot be undone.`)) return;
  const data = await apiDelete(`/vehicles/${id}`);
  if (!data.success) {
    toast(data.message, 'error');
  } else {
    toast(`"${name}" deleted.`, 'info');
    if (currentSection === 'vehicles') await loadAdminVehiclesTable();
    if (currentSection === 'browse') await loadVehiclesGrid();
  }
}

// ═══════════════════════════════════════════════════════════════
// SECTION: ADMIN — ALL RENTALS
// ═══════════════════════════════════════════════════════════════

async function renderAllRentals() {
  const content = document.getElementById('page-content');
  content.innerHTML = `
    <div class="section-header">
      <div>
        <div class="section-title">All <span>Rentals</span></div>
        <div class="section-subtitle">System-wide rental management</div>
      </div>
      <div style="display:flex;gap:8px">
        <select class="filter-select" id="admin-rental-filter" onchange="loadAllRentals(this.value)">
          <option value="">All Status</option>
          <option value="active">Active</option>
          <option value="returned">Returned</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>
    </div>
    <div id="all-rentals-table">
      <div class="loading"><div class="spinner"></div>Loading rentals…</div>
    </div>
  `;
  await loadAllRentals('');
}

async function loadAllRentals(status) {
  const container = document.getElementById('all-rentals-table');
  if (!container) return;
  container.innerHTML = `<div class="loading"><div class="spinner"></div>Loading…</div>`;

  const qs = status ? `?status=${status}&limit=100` : '?limit=100';
  const data = await apiGet('/rentals' + qs);

  if (!data.success) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">⚠️</div><div class="empty-title">Error</div><div class="empty-text">${data.message}</div></div>`;
    return;
  }

  const rentals = data.data.rentals;
  if (!rentals.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-icon">📋</div><div class="empty-title">No rentals found</div><div class="empty-text">No rentals match the selected filter.</div></div>`;
    return;
  }

  container.innerHTML = `
    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Customer</th>
            <th>Vehicle</th>
            <th>Start</th>
            <th>Expected Return</th>
            <th>Status</th>
            <th>Cost</th>
            <th>Invoice</th>
          </tr>
        </thead>
        <tbody>
          ${rentals.map(r => `
            <tr>
              <td class="td-mono">${r._id.slice(-6).toUpperCase()}</td>
              <td>
                <div style="font-weight:600">${r.user_id?.name || '—'}</div>
                <div style="font-size:0.75rem;color:var(--text3)">${r.user_id?.email || ''}</div>
              </td>
              <td>${r.vehicle_id ? `${vehicleEmoji(r.vehicle_id.type, r.vehicle_id.fuel_type)} ${r.vehicle_id.name}` : '—'}</td>
              <td style="font-size:0.82rem">${fmt(r.start_time)}</td>
              <td style="font-size:0.82rem">${fmt(r.expected_return_time)}</td>
              <td>${statusBadge(r.status)}</td>
              <td style="color:var(--amber);font-weight:700">${r.total_cost ? `₹${r.total_cost}` : '—'}</td>
              <td>
                ${r.status === 'returned' ? `<button class="btn btn-secondary btn-sm" onclick="viewInvoice('${r._id}')">🧾</button>` : '—'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ─── Shared Modal Error Helper ─────────────────────────────────────────────────
function showModalError(id, msg) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.classList.add('show');
}
