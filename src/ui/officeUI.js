import { CHARACTER_STATUSES, TASK_STATUSES } from '../data/officeConfig.js';
import { officeDataService } from '../services/officeDataService.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderStatusBadge(meta) {
  const safe = meta || { label: 'Unknown', color: '#94a3b8', bg: '#1e293b' };
  return `<span class="badge" style="color:${safe.color};background:${safe.bg};border:1px solid ${safe.color}55">${escapeHtml(safe.label)}</span>`;
}

function renderExecutionSourceBadge(task) {
  if (task.executionMode === 'cloud-ai') {
    return renderStatusBadge({ label: 'Cloud AI', color: '#34d399', bg: '#064e3b' });
  }
  if (task.executionMode === 'worker-local') {
    return renderStatusBadge({ label: 'Worker Lokal', color: '#60a5fa', bg: '#172554' });
  }
  return renderStatusBadge({ label: 'Data Demo', color: '#94a3b8', bg: '#1e293b' });
}

/**
 * Mengelola seluruh panel informasi HTML, tombol navigasi, form instruksi CEO,
 * kontrol kamera, serta sinkronisasi dengan officeDataService + controller OfficeScene.
 */
export function initOfficeUI() {
  const navButtons = Array.from(document.querySelectorAll('.nav-btn'));
  const connectionBadge = document.getElementById('connection-badge');
  const pauseBtn = document.getElementById('pause-toggle-btn');
  const activeTasksBadge = document.getElementById('active-tasks-badge');
  const zoomInBtn = document.getElementById('zoom-in-btn');
  const zoomOutBtn = document.getElementById('zoom-out-btn');
  const resetCamBtn = document.getElementById('reset-camera-btn');
  const zoomLevelLabel = document.getElementById('zoom-level-label');

  const detailPanel = document.getElementById('detail-panel');
  const panelBackdrop = document.getElementById('panel-backdrop');
  const panelEyebrow = document.getElementById('panel-eyebrow');
  const panelTitle = document.getElementById('panel-title');
  const panelBody = document.getElementById('panel-body');
  const closePanelBtn = document.getElementById('close-panel-btn');

  const ceoForm = document.getElementById('ceo-instruction-form');
  const ceoInput = document.getElementById('ceo-instruction-input');
  const ceoSubmitBtn = document.getElementById('ceo-submit-btn');
  const ceoFeedback = document.getElementById('ceo-feedback');

  let sceneController = null;
  let state = {
    activeNav: 'office',
    viewMode: 'office', // 'office' | 'employee' | 'room' | 'employees' | 'tasks' | 'activity'
    selectedEmployeeId: null,
    selectedRoomId: null,
    activityFilterEmployeeId: null,
    panelOpen: window.innerWidth > 900,
    paused: false,
  };

  function isBackendMode() {
    return officeDataService.getMode() === 'backend';
  }

  function modeTag() {
    return isBackendMode() ? 'BACKEND WORKER' : 'MODE DEMO';
  }

  function setPanelOpen(isOpen) {
    state.panelOpen = isOpen;
    detailPanel.classList.toggle('is-hidden', !isOpen);
    panelBackdrop.hidden = !isOpen;
  }

  function setActiveNavButton(navName) {
    state.activeNav = navName;
    for (const btn of navButtons) {
      btn.classList.toggle('is-active', btn.dataset.nav === navName);
    }
  }

  function renderHeader() {
    const backend = isBackendMode();
    connectionBadge.textContent = backend
      ? 'Backend Aktif • Cloudflare Worker'
      : 'Mode Demo • Simulasi Lokal';
    connectionBadge.className = `pill ${backend ? 'pill--backend' : 'pill--demo'}`;

    const activeCount = officeDataService.getActiveTasksCount();
    activeTasksBadge.textContent = backend
      ? `${activeCount} Tugas Aktif`
      : `${activeCount} Tugas Aktif (Demo)`;

    pauseBtn.setAttribute('aria-pressed', String(state.paused));
    pauseBtn.textContent = state.paused ? 'Lanjutkan Simulasi' : 'Jeda Simulasi';
  }

  function renderOfficeOverview() {
    panelEyebrow.textContent = `RINGKASAN KANTOR • ${modeTag()}`;
    panelTitle.textContent = '6 Area Kantor';

    const rooms = officeDataService.getRooms();
    const cards = rooms
      .map((room) => {
        const occupants = officeDataService.getEmployeesInRoom(room.id);
        const occupantNames =
          occupants.length > 0
            ? occupants.map((emp) => emp.name).join(', ')
            : 'Sedang kosong';
        return `
          <button type="button" class="card card--clickable" data-select-room="${escapeHtml(room.id)}">
            <div class="card__row">
              <h3 class="card__title" style="color:${room.accentHex}">${escapeHtml(room.name)}</h3>
              <span class="badge" style="color:#e2e8f0;background:#0f172a;border:1px solid #334155">${occupants.length} orang</span>
            </div>
            <p class="card__meta">${escapeHtml(room.description)}</p>
            <p class="card__meta"><strong>Di ruangan:</strong> ${escapeHtml(occupantNames)}</p>
          </button>
        `;
      })
      .join('');

    const noticeText = isBackendMode()
      ? '<strong>Terhubung ke Backend Worker & D1:</strong> Status pegawai dan tugas dibaca langsung dari database. Kirim instruksi ke Alex di kotak atas untuk menugaskan pekerjaan.'
      : '<strong>Mode Demo / Simulasi Lokal:</strong> Worker backend belum aktif, sehingga simulasi berjalan lokal di browser. Anda tetap bisa mencoba kirim instruksi ke Alex.';

    panelBody.innerHTML = `
      <div class="demo-notice">${noticeText}</div>
      ${cards}
    `;
  }

  function renderEmployeeProfile() {
    const emp = officeDataService.getEmployeeById(state.selectedEmployeeId);
    if (!emp) {
      renderOfficeOverview();
      return;
    }

    const room = officeDataService.getRoomById(emp.currentLocation);
    const supervisor = emp.supervisorId
      ? officeDataService.getEmployeeById(emp.supervisorId)
      : null;
    const statusMeta = CHARACTER_STATUSES[emp.currentStatus];

    panelEyebrow.textContent = `PROFIL KARAKTER • ${modeTag()}`;
    panelTitle.textContent = emp.name;

    panelBody.innerHTML = `
      <div class="card">
        <div class="card__row">
          <div>
            <h3 class="card__title">${escapeHtml(emp.name)}</h3>
            <p class="card__meta">${escapeHtml(emp.role)}</p>
          </div>
          ${renderStatusBadge(statusMeta)}
        </div>
      </div>

      <div class="card">
        <dl class="kv-list">
          <div class="kv-item">
            <dt>Departemen</dt>
            <dd>${escapeHtml(emp.department)}</dd>
          </div>
          <div class="kv-item">
            <dt>Lokasi Saat Ini</dt>
            <dd>${escapeHtml(room ? room.name : emp.currentLocation)}</dd>
          </div>
          <div class="kv-item">
            <dt>Supervisor</dt>
            <dd>${escapeHtml(supervisor ? `${supervisor.name} (${supervisor.role})` : 'Tidak ada (Pimpinan)')}</dd>
          </div>
          <div class="kv-item">
            <dt>Tugas Aktif</dt>
            <dd>${escapeHtml(emp.currentTaskTitle || 'Belum ada tugas')}</dd>
          </div>
        </dl>
      </div>

      <button type="button" class="btn btn--primary" id="view-emp-activity-btn" data-emp-id="${escapeHtml(emp.id)}">
        Lihat Riwayat Aktivitas
      </button>
      <button type="button" class="btn btn--secondary" id="back-to-office-btn">
        Kembali ke Daftar Ruangan
      </button>
    `;
  }

  function renderRoomDetail() {
    const room = officeDataService.getRoomById(state.selectedRoomId);
    if (!room) {
      renderOfficeOverview();
      return;
    }

    const occupants = officeDataService.getEmployeesInRoom(room.id);
    const roomTasks = officeDataService.getTasksByRoom(room.id);

    panelEyebrow.textContent = `DETAIL RUANGAN • ${modeTag()}`;
    panelTitle.textContent = room.name;

    const occupantsHtml =
      occupants.length > 0
        ? occupants
            .map((emp) => {
              const statusMeta = CHARACTER_STATUSES[emp.currentStatus];
              return `
                <button type="button" class="card card--clickable" data-select-emp="${escapeHtml(emp.id)}">
                  <div class="card__row">
                    <div>
                      <h4 class="card__title">${escapeHtml(emp.name)}</h4>
                      <p class="card__meta">${escapeHtml(emp.role)}</p>
                    </div>
                    ${renderStatusBadge(statusMeta)}
                  </div>
                </button>
              `;
            })
            .join('')
        : `<div class="card"><p class="card__meta">Tidak ada karakter yang sedang berada di ruangan ini.</p></div>`;

    const tasksHtml =
      roomTasks.length > 0
        ? roomTasks
            .map((task) => {
              const taskMeta = TASK_STATUSES[task.status];
              const assignee = officeDataService.getEmployeeById(task.assigneeId);
              return `
                <div class="card">
                  <div class="card__row">
                    <h4 class="card__title">${escapeHtml(task.title)}</h4>
                    ${renderStatusBadge(taskMeta)}
                  </div>
                  <p class="card__meta">Penanggung jawab: ${escapeHtml(assignee ? assignee.name : '-')}</p>
                </div>
              `;
            })
            .join('')
        : `<div class="card"><p class="card__meta">Tidak ada tugas khusus di ruangan ini.</p></div>`;

    panelBody.innerHTML = `
      <div class="card">
        <h3 class="card__title" style="color:${room.accentHex}">${escapeHtml(room.name)}</h3>
        <p class="card__meta">${escapeHtml(room.description)}</p>
      </div>

      <h3 class="section-label">Karakter di Ruangan (${occupants.length})</h3>
      ${occupantsHtml}

      <h3 class="section-label">Task Relevan</h3>
      ${tasksHtml}

      <button type="button" class="btn btn--secondary" id="back-to-office-btn">
        Kembali ke Daftar Ruangan
      </button>
    `;
  }

  function renderEmployeesList() {
    panelEyebrow.textContent = `TIM KANTOR • ${modeTag()}`;
    panelTitle.textContent = '7 Pegawai Virtual';

    const listHtml = officeDataService
      .getEmployees()
      .map((emp) => {
        const room = officeDataService.getRoomById(emp.currentLocation);
        const statusMeta = CHARACTER_STATUSES[emp.currentStatus];
        return `
          <button type="button" class="card card--clickable" data-select-emp="${escapeHtml(emp.id)}">
            <div class="card__row">
              <div>
                <h3 class="card__title">${escapeHtml(emp.name)}</h3>
                <p class="card__meta">${escapeHtml(emp.role)} • ${escapeHtml(room ? room.name : '-')}</p>
              </div>
              ${renderStatusBadge(statusMeta)}
            </div>
          </button>
        `;
      })
      .join('');

    panelBody.innerHTML = `
      <div class="demo-notice">
        Klik salah satu pegawai untuk memfokuskan kamera dan membuka profil lengkapnya.
      </div>
      ${listHtml}
    `;
  }

  function renderTaskBoard() {
    panelEyebrow.textContent = `TASK BOARD • ${modeTag()}`;
    panelTitle.textContent = isBackendMode() ? 'Daftar Tugas (Database D1)' : 'Daftar Tugas Demo';

    const tasks = officeDataService.getTasks();
    const tasksHtml =
      tasks.length > 0
        ? tasks
            .map((task) => {
              const taskMeta = TASK_STATUSES[task.status];
              const assignee = officeDataService.getEmployeeById(task.assigneeId);
              const room = officeDataService.getRoomById(task.roomId);
              const resultHtml = task.resultText
                ? `<div class="task-result">${escapeHtml(task.resultText)}</div>`
                : '';

              return `
                <div class="card">
                  <div class="card__row">
                    <h3 class="card__title">${escapeHtml(task.title)}</h3>
                    ${renderStatusBadge(taskMeta)}
                  </div>
                  <p class="card__meta">
                    Pegawai: <strong>${escapeHtml(assignee ? assignee.name : '-')}</strong> •
                    Area: ${escapeHtml(room ? room.name : '-')} •
                    Prioritas: ${escapeHtml(task.priority || 'Sedang')}
                  </p>
                  <div style="margin-top:6px">${renderExecutionSourceBadge(task)}</div>
                  ${resultHtml}
                </div>
              `;
            })
            .join('')
        : `<div class="card"><p class="card__meta">Belum ada tugas tersimpan. Kirim instruksi pertama Anda ke Alex di kotak atas!</p></div>`;

    const notice = isBackendMode()
      ? '<strong>Tersimpan di Database D1:</strong> Tugas di bawah ini berasal dari API Cloudflare Worker. Label badge menunjukkan apakah hasil dibuat oleh Worker Lokal atau Workers AI cloud.'
      : '<strong>Data Simulasi / Demo:</strong> Status task (queued, assigned, in_progress, review, completed, failed) terpisah dari status gerak karakter.';

    panelBody.innerHTML = `
      <div class="demo-notice">${notice}</div>
      ${tasksHtml}
    `;
  }

  function renderActivityLog() {
    const filterEmp = state.activityFilterEmployeeId
      ? officeDataService.getEmployeeById(state.activityFilterEmployeeId)
      : null;

    panelEyebrow.textContent = `ACTIVITY LOG • ${modeTag()}`;
    panelTitle.textContent = filterEmp ? `Aktivitas ${filterEmp.name}` : 'Catatan Aktivitas';

    const entries = officeDataService.getActivityLog(state.activityFilterEmployeeId);
    const itemsHtml =
      entries.length > 0
        ? entries
            .map((item) => {
              const tag = item.isDemo ? 'Data Demo' : item.source === 'cloud-ai' ? 'Cloud AI' : 'Worker D1';
              return `
                <div class="activity-item">
                  <div class="activity-item__time">${escapeHtml(item.time)} • ${escapeHtml(tag)}</div>
                  <p class="activity-item__msg">${escapeHtml(item.message)}</p>
                </div>
              `;
            })
            .join('')
        : `<div class="card"><p class="card__meta">Belum ada riwayat aktivitas untuk filter ini.</p></div>`;

    const clearFilterBtn = filterEmp
      ? `<button type="button" class="btn btn--secondary" id="clear-activity-filter-btn">Tampilkan Semua Aktivitas</button>`
      : '';

    const notice = isBackendMode()
      ? 'Catatan kejadian tersimpan di tabel <code>activity_logs</code> D1.'
      : 'Catatan ini dihasilkan oleh simulasi lokal (Mode Demo) untuk menguji antarmuka pemantauan.';

    panelBody.innerHTML = `
      <div class="demo-notice">${notice}</div>
      ${clearFilterBtn}
      ${itemsHtml}
    `;
  }

  function renderPanel() {
    renderHeader();

    switch (state.viewMode) {
      case 'employee':
        renderEmployeeProfile();
        break;
      case 'room':
        renderRoomDetail();
        break;
      case 'employees':
        renderEmployeesList();
        break;
      case 'tasks':
        renderTaskBoard();
        break;
      case 'activity':
        renderActivityLog();
        break;
      default:
        renderOfficeOverview();
        break;
    }
  }

  // CEO instruction form submission
  ceoForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = ceoInput.value.trim();
    if (!text) return;

    ceoSubmitBtn.disabled = true;
    ceoSubmitBtn.textContent = 'Mengirim...';
    ceoFeedback.hidden = false;
    ceoFeedback.textContent = 'Alex sedang membaca dan mendelegasikan instruksi...';

    const result = await officeDataService.submitInstructionToCeo(text);

    ceoSubmitBtn.disabled = false;
    ceoSubmitBtn.textContent = 'Kirim';

    if (result.ok) {
      ceoInput.value = '';
      const assigneeId = result.data?.task?.assigneeId;
      const assignee = assigneeId ? officeDataService.getEmployeeById(assigneeId) : null;
      const viaLabel = result.mode === 'backend' ? 'Backend Worker' : 'Mode Demo Lokal';
      ceoFeedback.textContent = assignee
        ? `Diterima (${viaLabel}): Alex menugaskan ini kepada ${assignee.name}.`
        : `Instruksi diterima (${viaLabel}).`;

      setActiveNavButton('tasks');
      state.viewMode = 'tasks';
      setPanelOpen(true);
      renderPanel();
    } else {
      ceoFeedback.textContent = result.error || 'Gagal mengirim instruksi.';
    }
  });

  // Event delegation inside panel body
  panelBody.addEventListener('click', (event) => {
    const empBtn = event.target.closest('[data-select-emp]');
    if (empBtn) {
      const empId = empBtn.dataset.selectEmp;
      state.selectedEmployeeId = empId;
      state.viewMode = 'employee';
      setPanelOpen(true);
      if (sceneController) sceneController.focusEmployee(empId);
      renderPanel();
      return;
    }

    const roomBtn = event.target.closest('[data-select-room]');
    if (roomBtn) {
      const roomId = roomBtn.dataset.selectRoom;
      state.selectedRoomId = roomId;
      state.viewMode = 'room';
      setPanelOpen(true);
      if (sceneController) sceneController.focusRoom(roomId);
      renderPanel();
      return;
    }

    if (event.target.id === 'view-emp-activity-btn') {
      state.activityFilterEmployeeId = event.target.dataset.empId || null;
      state.viewMode = 'activity';
      setActiveNavButton('activity');
      setPanelOpen(true);
      renderPanel();
      return;
    }

    if (event.target.id === 'clear-activity-filter-btn') {
      state.activityFilterEmployeeId = null;
      renderPanel();
      return;
    }

    if (event.target.id === 'back-to-office-btn') {
      state.viewMode = 'office';
      state.selectedEmployeeId = null;
      state.selectedRoomId = null;
      setActiveNavButton('office');
      if (sceneController) sceneController.clearSelection();
      renderPanel();
    }
  });

  // Left/bottom navigation buttons
  for (const btn of navButtons) {
    btn.addEventListener('click', () => {
      const target = btn.dataset.nav;
      setActiveNavButton(target);
      state.viewMode = target;
      if (target === 'activity') {
        state.activityFilterEmployeeId = null;
      }
      setPanelOpen(true);
      renderPanel();
    });
  }

  function closePanel() {
    setPanelOpen(false);
    if (sceneController) sceneController.clearSelection();
  }

  closePanelBtn.addEventListener('click', closePanel);
  panelBackdrop.addEventListener('click', closePanel);

  pauseBtn.addEventListener('click', () => {
    if (!sceneController) return;
    const nextPaused = !sceneController.isPaused();
    sceneController.setPaused(nextPaused);
    state.paused = nextPaused;
    renderHeader();
  });

  zoomInBtn.addEventListener('click', () => sceneController?.zoomIn());
  zoomOutBtn.addEventListener('click', () => sceneController?.zoomOut());
  resetCamBtn.addEventListener('click', () => sceneController?.resetCamera());

  officeDataService.subscribe(() => {
    renderPanel();
  });

  setPanelOpen(state.panelOpen);
  renderPanel();

  return {
    onSceneReady(controller) {
      sceneController = controller;
      state.paused = controller.isPaused();
      renderHeader();
    },
    onSelectEmployee(employeeId) {
      state.selectedEmployeeId = employeeId;
      state.selectedRoomId = null;
      state.viewMode = 'employee';
      setActiveNavButton('employees');
      setPanelOpen(true);
      renderPanel();
    },
    onSelectRoom(roomId) {
      state.selectedRoomId = roomId;
      state.selectedEmployeeId = null;
      state.viewMode = 'room';
      setActiveNavButton('office');
      setPanelOpen(true);
      renderPanel();
    },
    onCameraChange(zoomPercent) {
      zoomLevelLabel.textContent = `${zoomPercent}%`;
    },
    onPauseChange(paused) {
      state.paused = paused;
      renderHeader();
    },
  };
}
