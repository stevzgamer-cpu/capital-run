let currentSimId = null;

const el = (id) => document.getElementById(id);
const fmt = (n) => '$' + Math.round(Number(n || 0)).toLocaleString();

function showBanner(msg, isError = false) {
  const b = el('statusBanner');
  b.textContent = msg;
  b.classList.toggle('error', isError);
  b.classList.remove('hidden');
  setTimeout(() => b.classList.add('hidden'), 3500);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function loadSimList() {
  const sims = await api('/api/simulations');
  const select = el('simSelect');
  select.innerHTML = '';

  if (sims.length === 0) {
    el('emptyState').classList.remove('hidden');
    el('dashboard').classList.add('hidden');
    return;
  }

  sims.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s._id;
    opt.textContent = `${s.companyName} (Tick ${s.tickCount})`;
    select.appendChild(opt);
  });

  currentSimId = currentSimId && sims.some(s => s._id === currentSimId)
    ? currentSimId
    : sims[0]._id;
  select.value = currentSimId;
  await loadSimulation(currentSimId);
}

async function loadSimulation(id) {
  const data = await api(`/api/simulations/${id}`);
  renderState(data);
  el('emptyState').classList.add('hidden');
  el('dashboard').classList.remove('hidden');
}

function renderState({ simulation: sim, ticks = [], activeEvents = [] }) {
  currentSimId = sim._id;
  el('mTick').textContent = sim.tickCount;
  el('mCash').textContent = fmt(sim.cash);
  el('mRevenue').textContent = fmt(sim.lastRevenue);

  const profitEl = el('mProfit');
  profitEl.textContent = fmt(sim.lastProfit);
  profitEl.className = sim.lastProfit >= 0 ? 'pos' : 'neg';

  el('mRunway').textContent = sim.runwayTicks === null ? 'Sustainable' : `${sim.runwayTicks} ticks`;
  el('mOps').textContent = `${sim.productQuality.toFixed(2)} / ${sim.brandAwareness.toFixed(2)} / ${sim.opsCapacity}`;

  el('inRd').value = sim.allocations.rd;
  el('inStaffing').value = sim.allocations.staffing;
  el('inMarketing').value = sim.allocations.marketing;
  el('inOperations').value = sim.allocations.operations;
  el('inPrice').value = sim.pricePerUnit;

  el('advanceTickBtn').disabled = sim.status === 'bankrupt';

  const eventsList = el('eventsList');
  if (activeEvents.length === 0) {
    eventsList.innerHTML = '<p class="muted">No active market events right now.</p>';
  } else {
    eventsList.innerHTML = activeEvents.map((ev) => `
      <div class="event-item">
        <strong>${ev.title}</strong>
        <div>${ev.description}</div>
        <div class="meta">
          Demand x${ev.demandMultiplier} | Cost x${ev.costMultiplier} | Cap x${ev.capacityMultiplier} &bull; ${ev.remainingTicks} tick(s) left
        </div>
      </div>
    `).join('');
  }

  const tbody = el('ticksBody');
  if (ticks.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="muted">No ticks simulated yet. Click "Advance Tick" to start.</td></tr>';
  } else {
    tbody.innerHTML = ticks.map((t) => `
      <tr>
        <td>#${t.tickNumber}</td>
        <td>${t.demand}</td>
        <td>${t.unitsSold}</td>
        <td>${fmt(t.revenue)}</td>
        <td>${fmt(t.totalCosts)}</td>
        <td class="${t.netProfit >= 0 ? 'pos' : 'neg'}">${fmt(t.netProfit)}</td>
        <td>${fmt(t.endingCash)}</td>
        <td>${t.runwayTicks === null ? 'Sustainable' : t.runwayTicks + 't'}</td>
        <td>${t.triggeredEventTitle || '—'}</td>
      </tr>
    `).join('');
  }
}

async function createSimulation(name) {
  try {
    const data = await api('/api/simulations', {
      method: 'POST',
      body: JSON.stringify({ companyName: name || 'Apex Ventures', pricePerUnit: 50 })
    });
    currentSimId = data.simulation._id;
    await loadSimList();
    showBanner(`Created "${data.simulation.companyName}"`);
  } catch (err) {
    showBanner(err.message, true);
  }
}

async function saveAllocations() {
  const payload = {
    rd: Number(el('inRd').value),
    staffing: Number(el('inStaffing').value),
    marketing: Number(el('inMarketing').value),
    operations: Number(el('inOperations').value),
    pricePerUnit: Number(el('inPrice').value)
  };
  await api(`/api/simulations/${currentSimId}/allocations`, {
    method: 'PATCH',
    body: JSON.stringify(payload)
  });
}

el('createFirstBtn').addEventListener('click', () => {
  createSimulation(el('companyNameInput').value.trim());
});

el('newSimBtn').addEventListener('click', () => {
  const name = prompt('Enter new company name:', 'New Venture');
  if (name !== null && name.trim() !== '') createSimulation(name.trim());
});

el('simSelect').addEventListener('change', (e) => {
  currentSimId = e.target.value;
  loadSimulation(currentSimId);
});

el('allocForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await saveAllocations();
    showBanner('Budget allocations saved.');
  } catch (err) {
    showBanner(err.message, true);
  }
});

el('advanceTickBtn').addEventListener('click', async () => {
  const btn = el('advanceTickBtn');
  btn.disabled = true;
  try {
    await saveAllocations();
    const data = await api(`/api/simulations/${currentSimId}/tick`, { method: 'POST' });
    renderState(data);
    await loadSimList();
    if (data.simulation.status === 'bankrupt') {
      showBanner('Your company ran out of cash and went bankrupt!', true);
    } else {
      showBanner(`Simulated Tick #${data.latestTick.tickNumber}`);
    }
  } catch (err) {
    showBanner(err.message, true);
  } finally {
    btn.disabled = false;
  }
});

loadSimList().catch((err) => showBanner(err.message, true));
