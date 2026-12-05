// Coach Murtaza CRM Logic - Confidential Access

let currentClients = [];

document.addEventListener('DOMContentLoaded', () => {
  checkAuth();
  initEventListeners();
});

function getAuthHeaders() {
  const token = sessionStorage.getItem('mk_coach_token') || '';
  return {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${token}`
  };
}

function handleAuthFailure() {
  sessionStorage.removeItem('mk_coach_token');
  currentClients = [];
  const tbody = document.getElementById('crm-table-body');
  if (tbody) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:30px; color:var(--text-dim);">Confidential access locked. Please enter PIN.</td></tr>';
  }
  const pinModal = document.getElementById('pin-modal');
  if (pinModal) {
    pinModal.style.display = 'flex';
    const pinInput = document.getElementById('coach-pin-input');
    if (pinInput) {
      pinInput.value = '';
      pinInput.focus();
    }
  }
}

function checkAuth() {
  const token = sessionStorage.getItem('mk_coach_token');
  const pinModal = document.getElementById('pin-modal');
  if (!token) {
    if (pinModal) pinModal.style.display = 'flex';
  } else {
    if (pinModal) pinModal.style.display = 'none';
    loadDashboard();
  }

  const pinBtn = document.getElementById('btn-submit-pin');
  const pinInput = document.getElementById('coach-pin-input');
  if (pinBtn && pinInput) {
    pinBtn.addEventListener('click', () => verifyPin(pinInput.value));
    pinInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') verifyPin(pinInput.value);
    });
  }
}

async function verifyPin(pin) {
  const pinInput = document.getElementById('coach-pin-input');
  const pinBtn = document.getElementById('btn-submit-pin');
  const errorMsg = document.getElementById('pin-error-msg');

  if (!pin) {
    if (errorMsg) errorMsg.textContent = 'Please enter the confidential PIN.';
    return;
  }

  if (pinBtn) {
    pinBtn.disabled = true;
    pinBtn.innerHTML = '<span class="spinner"></span> Verifying...';
  }
  if (errorMsg) errorMsg.textContent = '';

  try {
    const res = await fetch('/api/auth/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pin.trim() })
    });
    const data = await res.json();
    if (res.ok && data.success && data.token) {
      sessionStorage.setItem('mk_coach_token', data.token);
      document.getElementById('pin-modal').style.display = 'none';
      if (pinInput) pinInput.value = '';
      if (errorMsg) errorMsg.textContent = '';
      loadDashboard();
    } else {
      if (errorMsg) {
        errorMsg.textContent = data.error || 'Incorrect PIN. Access Denied.';
      } else {
        alert(data.error || 'Incorrect PIN. Access Denied.');
      }
      if (pinInput) {
        pinInput.value = '';
        pinInput.focus();
      }
    }
  } catch (err) {
    console.error('Auth verification error:', err);
    if (errorMsg) errorMsg.textContent = 'Network error verifying credentials.';
  } finally {
    if (pinBtn) {
      pinBtn.disabled = false;
      pinBtn.textContent = 'Unlock Confidential CRM';
    }
  }
}

async function logoutCoach() {
  try {
    const token = sessionStorage.getItem('mk_coach_token') || '';
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: getAuthHeaders()
    });
  } catch (e) {
    // ignore
  }
  handleAuthFailure();
}

function initEventListeners() {
  const searchInput = document.getElementById('crm-search');
  const statusFilter = document.getElementById('crm-filter-status');
  const refreshBtn = document.getElementById('btn-refresh');
  const exportBtn = document.getElementById('btn-export-csv');
  const reconnectBtn = document.getElementById('btn-reconnect-db');
  const lockBtn = document.getElementById('btn-lock-crm');

  if (searchInput) {
    searchInput.addEventListener('input', debounce(() => loadClients(), 300));
  }
  if (statusFilter) {
    statusFilter.addEventListener('change', () => loadClients());
  }
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => loadDashboard());
  }
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const token = sessionStorage.getItem('mk_coach_token') || '';
      window.location.href = `/api/export/csv?token=${encodeURIComponent(token)}`;
    });
  }
  if (reconnectBtn) {
    reconnectBtn.addEventListener('click', triggerDbReconnect);
  }
  if (lockBtn) {
    lockBtn.addEventListener('click', logoutCoach);
  }
}

async function loadDashboard() {
  await Promise.all([
    checkDbHealth(),
    loadStats(),
    loadClients()
  ]);
}

async function checkDbHealth() {
  const dot = document.getElementById('db-status-dot');
  const text = document.getElementById('db-status-text');
  try {
    const res = await fetch('/api/health');
    const health = await res.json();

    if (health.pg_connected) {
      if (dot) {
        dot.style.background = '#10b981';
        dot.style.boxShadow = '0 0 10px #10b981';
      }
      if (text) {
        text.innerHTML = `Client Storage: <strong style="color:#10b981;">Online & Synced</strong>`;
      }
    } else {
      if (dot) {
        dot.style.background = '#f59e0b';
        dot.style.boxShadow = '0 0 10px #f59e0b';
      }
      if (text) {
        text.innerHTML = `Client Storage: <span style="color:#f59e0b;">Local Safe Mode</span> &bull; <em>Submissions securely captured</em>`;
      }
    }
  } catch (err) {
    console.error('Health check failed:', err);
  }
}

async function triggerDbReconnect() {
  const btn = document.getElementById('btn-reconnect-db');
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner"></span> Syncing...`;
  try {
    const res = await fetch('/api/db/retry', {
      method: 'POST',
      headers: getAuthHeaders()
    });
    if (res.status === 401) {
      return handleAuthFailure();
    }
    const health = await res.json();
    await checkDbHealth();
    await loadStats();
    await loadClients();
    if (health.pg_connected) {
      alert('Storage sync completed successfully!');
    } else {
      alert('Operating in safe local mode. All submissions are safely captured and will sync automatically.');
    }
  } catch (e) {
    alert('Reconnection request failed.');
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i data-lucide="refresh-cw" style="width:12px;height:12px;"></i> Re-sync Storage`;
    if (window.lucide) lucide.createIcons();
  }
}

async function loadStats() {
  try {
    const res = await fetch('/api/stats', {
      headers: getAuthHeaders()
    });
    if (res.status === 401) {
      return handleAuthFailure();
    }
    const stats = await res.json();

    document.getElementById('stat-total').textContent = stats.totalLeads || 0;
    document.getElementById('stat-new').textContent = stats.newLeads || 0;
    document.getElementById('stat-review').textContent = stats.underReview || 0;
    document.getElementById('stat-active').textContent = stats.activeClients || 0;
  } catch (err) {
    console.error('Error loading stats:', err);
  }
}

async function loadClients() {
  const search = document.getElementById('crm-search')?.value || '';
  const status = document.getElementById('crm-filter-status')?.value || 'all';
  const tbody = document.getElementById('crm-table-body');

  try {
    const res = await fetch(`/api/clients?search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}`, {
      headers: getAuthHeaders()
    });
    if (res.status === 401) {
      return handleAuthFailure();
    }
    const data = await res.json();
    currentClients = data.clients || [];

    if (currentClients.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="8" style="text-align:center; padding: 40px; color: var(--text-dim);">
            No client intake records found matching your filters.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = currentClients.map(c => {
      const dateStr = c.created_at ? new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Recent';
      const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '');
      const waMsg = encodeURIComponent(`Salam ${c.full_name}! This is Coach Murtaza Khan (@fit_nessbymk). I have received your coaching intake assessment for "${c.fitness_goal}". Let's discuss your plan!`);
      
      let statusClass = 'status-new';
      if (c.status === 'Under Review') statusClass = 'status-review';
      else if (c.status === 'Active Client') statusClass = 'status-active';
      else if (c.status === 'Completed') statusClass = 'status-completed';

      return `
        <tr>
          <td style="font-size:0.8rem; color:var(--text-dim); white-space:nowrap;">${dateStr}</td>
          <td>
            <strong>${c.full_name}</strong>
            ${c.age ? `<span style="font-size:0.8rem; color:var(--text-dim);"> (${c.age}y, ${c.gender || ''})</span>` : ''}
          </td>
          <td>
            <a href="https://wa.me/${cleanPhone}?text=${waMsg}" target="_blank" style="color:var(--accent-emerald); text-decoration:none; font-weight:600; display:inline-flex; align-items:center; gap:4px;">
              <i data-lucide="message-circle" style="width:14px;height:14px;"></i> ${c.phone}
            </a>
          </td>
          <td style="font-weight:600; color:var(--primary);">${c.fitness_goal}</td>
          <td>
            ${c.current_weight ? `<span>${c.current_weight} kg</span>` : '<span style="color:var(--text-dim);">&mdash;</span>'}
            ${c.target_weight ? ` &rarr; <span style="color:#22d3ee; font-weight:600;">${c.target_weight} kg</span>` : ''}
          </td>
          <td>
            <span style="font-size:0.85rem; color:var(--text-muted);">${c.training_mode || 'Online'}</span>
          </td>
          <td>
            <select class="form-control" style="padding: 4px 8px; font-size: 0.8rem; width: auto;" onchange="updateStatus(${c.id}, this.value)">
              <option value="New Lead" ${c.status === 'New Lead' ? 'selected' : ''}>New Lead</option>
              <option value="Under Review" ${c.status === 'Under Review' ? 'selected' : ''}>Under Review</option>
              <option value="Active Client" ${c.status === 'Active Client' ? 'selected' : ''}>Active Client</option>
              <option value="Completed" ${c.status === 'Completed' ? 'selected' : ''}>Completed</option>
            </select>
          </td>
          <td>
            <button class="btn btn-outline btn-sm" style="padding: 4px 10px; font-size: 0.78rem;" onclick="viewClientDetails(${c.id})">
              Details
            </button>
          </td>
        </tr>
      `;
    }).join('');

    if (window.lucide) lucide.createIcons();
  } catch (err) {
    console.error('Error loading clients:', err);
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:red; padding:30px;">Error loading clients.</td></tr>`;
  }
}

window.updateStatus = async function(id, newStatus) {
  try {
    const res = await fetch(`/api/clients/${id}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({ status: newStatus })
    });
    if (res.status === 401) {
      return handleAuthFailure();
    }
    const data = await res.json();
    if (data.success) {
      loadStats();
    } else {
      alert('Could not update status');
    }
  } catch (err) {
    console.error('Status update error:', err);
  }
};

window.viewClientDetails = function(id) {
  const client = currentClients.find(c => String(c.id) === String(id));
  if (!client) return;

  document.getElementById('modal-c-name').textContent = client.full_name;
  document.getElementById('modal-c-phone').textContent = `${client.phone} &bull; ${client.email || 'No email'}`;

  const cleanPhone = (client.phone || '').replace(/[^0-9]/g, '');
  const waMsg = encodeURIComponent(`Salam ${client.full_name}! Coach Murtaza Khan here regarding your "${client.fitness_goal}" coaching plan.`);
  document.getElementById('modal-c-whatsapp').href = `https://wa.me/${cleanPhone}?text=${waMsg}`;

  const body = document.getElementById('modal-c-body');
  body.innerHTML = `
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:16px; background:var(--bg-surface); padding:16px; border-radius:8px;">
      <div><strong>Goal:</strong> <span style="color:var(--primary); font-weight:700;">${client.fitness_goal}</span></div>
      <div><strong>Training Mode:</strong> ${client.training_mode || 'Online Coaching'}</div>
      <div><strong>Current Weight:</strong> ${client.current_weight || 'N/A'} kg</div>
      <div><strong>Target Goal Weight:</strong> ${client.target_weight || 'N/A'} kg</div>
      <div><strong>Height:</strong> ${client.height || 'N/A'}</div>
      <div><strong>Age / Gender:</strong> ${client.age || 'N/A'} / ${client.gender || 'N/A'}</div>
      <div><strong>Experience Level:</strong> ${client.experience_level || 'Beginner'}</div>
      <div><strong>Workout Days/Wk:</strong> ${client.preferred_days_per_week || 4} days</div>
      <div><strong>Dietary Preference:</strong> ${client.dietary_preference || 'Standard'}</div>
      <div><strong>Current Status:</strong> <span class="badge-status status-new">${client.status || 'New Lead'}</span></div>
    </div>

    ${client.injuries_or_medical ? `
      <div style="background:rgba(244,63,94,0.1); border:1px solid rgba(244,63,94,0.3); padding:12px; border-radius:8px; margin-bottom:14px; color:#fda4af;">
        <strong>⚠️ Injuries / Medical Restrictions:</strong><br>
        ${client.injuries_or_medical}
      </div>
    ` : ''}

    ${client.notes ? `
      <div style="background:var(--bg-surface); padding:12px; border-radius:8px; margin-bottom:14px;">
        <strong>📝 Client Notes & Expectations:</strong><br>
        <em>"${client.notes}"</em>
      </div>
    ` : ''}

    <div style="font-size:0.78rem; color:var(--text-dim);">
      Submitted: ${client.created_at ? new Date(client.created_at).toLocaleString() : 'N/A'}
    </div>
  `;

  document.getElementById('client-modal').style.display = 'flex';
};

window.closeClientModal = function() {
  document.getElementById('client-modal').style.display = 'none';
};

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}
