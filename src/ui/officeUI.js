import { CHARACTER_STATUSES, TASK_STATUSES } from '../data/officeConfig.js';
import { officeDataService } from '../services/officeDataService.js';
import { extractRunnableHtml, initCodePreviewModal } from './codePreviewModal.js';

const PREVIEW_CHAR_LIMIT = 240;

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
  if (task.executionMode === 'enrai-ai') {
    return renderStatusBadge({ label: 'Enrai AI', color: '#2dd4bf', bg: '#134e4a' });
  }
  if (task.executionMode === 'gemini-ai') {
    return renderStatusBadge({ label: 'Gemini AI', color: '#c084fc', bg: '#3b0764' });
  }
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
 * filter/salin/ulang tugas, kontrol kamera, dan sinkronisasi OfficeScene.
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
  const ceoPresetButtons = Array.from(document.querySelectorAll('.ceo-preset-btn'));

  const pinBar = document.getElementById('pin-bar');
  const pinLockedRow = document.getElementById('pin-locked-row');
  const pinUnlockedRow = document.getElementById('pin-unlocked-row');
  const pinInput = document.getElementById('pin-input');
  const pinUnlockBtn = document.getElementById('pin-unlock-btn');
  const pinLockBtn = document.getElementById('pin-lock-btn');
  const pinFeedback = document.getElementById('pin-feedback');
  const codeModal = initCodePreviewModal();

  let sceneController = null;
  let state = {
    activeNav: 'office',
    viewMode: 'office', // 'office' | 'employee' | 'room' | 'employees' | 'tasks' | 'activity'
    selectedEmployeeId: null,
    selectedRoomId: null,
    activityFilterEmployeeId: null,
    editingEmployeeId: null,
    confirmDeleteTaskId: null,
    taskStatusFilter: 'all', // 'all' | 'active' | 'completed' | 'failed'
    expandedTaskIds: new Set(),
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

  function renderPinBar() {
    const showPinBar = isBackendMode() && officeDataService.isPinRequired();
    pinBar.hidden = !showPinBar;

    if (!showPinBar) {
      ceoInput.disabled = false;
      ceoSubmitBtn.disabled = false;
      ceoInput.placeholder = 'Contoh: Tolong riset batas kuota Cloudflare...';
      return;
    }

    const unlocked = officeDataService.isUnlocked();
    pinLockedRow.hidden = unlocked;
    pinUnlockedRow.hidden = !unlocked;
    ceoInput.disabled = !unlocked;
    ceoSubmitBtn.disabled = !unlocked;
    ceoInput.placeholder = unlocked
      ? 'Contoh: Tolong riset batas kuota Cloudflare...'
      : 'Buka kunci PIN pemilik dulu untuk memberi instruksi...';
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
    renderPinBar();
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
      ? '<strong>Terhubung ke Backend Worker & D1:</strong> Status pegawai dan tugas dibaca langsung dari database. Alex dapat memecah instruksi Anda ke beberapa pegawai sekaligus.'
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

    const canEdit = !isBackendMode() || officeDataService.isUnlocked();
    const isEditing = canEdit && state.editingEmployeeId === emp.id;

    const editSectionHtml = isEditing
      ? `
        <form class="card inline-form" id="edit-emp-form" data-emp-id="${escapeHtml(emp.id)}">
          <div class="inline-form__field">
            <label for="edit-emp-name">Nama Pegawai</label>
            <input type="text" id="edit-emp-name" maxlength="32" value="${escapeHtml(emp.name)}" required />
          </div>
          <div class="inline-form__field">
            <label for="edit-emp-role">Jabatan</label>
            <input type="text" id="edit-emp-role" maxlength="48" value="${escapeHtml(emp.role)}" required />
          </div>
          <p class="pin-bar__feedback" id="edit-emp-error" hidden></p>
          <div class="task-actions">
            <button type="submit" class="btn btn--primary" id="save-emp-btn">Simpan</button>
            <button type="button" class="btn btn--secondary" id="cancel-edit-emp-btn">Batal</button>
          </div>
        </form>
      `
      : canEdit
        ? `<button type="button" class="btn btn--secondary" data-edit-emp="${escapeHtml(emp.id)}">Ubah Nama & Jabatan</button>`
        : '';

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

      ${editSectionHtml}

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

  function filterTasksByStatus(tasks) {
    if (state.taskStatusFilter === 'active') {
      return tasks.filter(
        (t) =>
          t.status === 'queued' ||
          t.status === 'assigned' ||
          t.status === 'in_progress' ||
          t.status === 'review'
      );
    }
    if (state.taskStatusFilter === 'completed') {
      return tasks.filter((t) => t.status === 'completed');
    }
    if (state.taskStatusFilter === 'failed') {
      return tasks.filter((t) => t.status === 'failed');
    }
    return tasks;
  }

  function renderTaskBoard() {
    panelEyebrow.textContent = `TASK BOARD • ${modeTag()}`;
    panelTitle.textContent = isBackendMode() ? 'Daftar Tugas (Database D1)' : 'Daftar Tugas Demo';

    const allTasks = officeDataService.getTasks();
    const filteredTasks = filterTasksByStatus(allTasks);

    const filterOptions = [
      { key: 'all', label: `Semua (${allTasks.length})` },
      { key: 'active', label: 'Aktif' },
      { key: 'completed', label: 'Selesai' },
      { key: 'failed', label: 'Gagal' },
    ];

    const filterBarHtml = `
      <div class="filter-bar" role="group" aria-label="Filter status tugas">
        ${filterOptions
          .map(
            (opt) => `
              <button
                type="button"
                class="filter-pill ${state.taskStatusFilter === opt.key ? 'is-active' : ''}"
                data-task-filter="${opt.key}"
              >
                ${escapeHtml(opt.label)}
              </button>
            `
          )
          .join('')}
      </div>
    `;

    const tasksHtml =
      filteredTasks.length > 0
        ? filteredTasks
            .map((task) => {
              const taskMeta = TASK_STATUSES[task.status];
              const assignee = officeDataService.getEmployeeById(task.assigneeId);
              const room = officeDataService.getRoomById(task.roomId);

              const fullImageUrl =
                task.hasImage && task.imageUrl
                  ? officeDataService.resolveApiUrl(task.imageUrl)
                  : '';
              const imagePreviewHtml = fullImageUrl
                ? `<img class="task-image" src="${escapeHtml(fullImageUrl)}" alt="Hasil desain ${escapeHtml(task.title)}" loading="lazy" />`
                : '';
              const downloadBtn = fullImageUrl
                ? `<button type="button" class="mini-btn mini-btn--accent" data-download-image="${escapeHtml(fullImageUrl)}" data-download-name="grace-${escapeHtml(task.id)}.jpg">Unduh Gambar</button>`
                : '';

              let resultHtml = '';
              if (task.resultText || fullImageUrl) {
                const isLong = (task.resultText || '').length > PREVIEW_CHAR_LIMIT;
                const isExpanded = state.expandedTaskIds.has(task.id);
                const visibleText = task.resultText
                  ? isLong && !isExpanded
                    ? `${task.resultText.slice(0, PREVIEW_CHAR_LIMIT)}...`
                    : task.resultText
                  : '';

                const toggleBtn = isLong
                  ? `<button type="button" class="mini-btn" data-toggle-task="${escapeHtml(task.id)}">${isExpanded ? 'Ringkas' : 'Lihat Lengkap'}</button>`
                  : '';
                const copyBtn = task.resultText
                  ? `<button type="button" class="mini-btn" data-copy-task="${escapeHtml(task.id)}">Salin Hasil</button>`
                  : '';
                const mdBtn = task.resultText
                  ? `<button type="button" class="mini-btn" data-download-md="${escapeHtml(task.id)}">Unduh .md</button>`
                  : '';
                const runnableHtml = extractRunnableHtml(task.resultText);
                const previewCodeBtn = runnableHtml
                  ? `<button type="button" class="mini-btn mini-btn--accent" data-preview-code="${escapeHtml(task.id)}">Putar / Rekam Video</button>`
                  : '';

                resultHtml = `
                  ${imagePreviewHtml}
                  ${visibleText ? `<div class="task-result">${escapeHtml(visibleText)}</div>` : ''}
                  <div class="task-actions">
                    ${previewCodeBtn}
                    ${toggleBtn}
                    ${copyBtn}
                    ${mdBtn}
                    ${downloadBtn}
                  </div>
                `;
              }

              const canMutate = !isBackendMode() || officeDataService.isUnlocked();
              const retryBtn =
                task.status === 'failed' && canMutate
                  ? `<button type="button" class="mini-btn mini-btn--warn" data-retry-task="${escapeHtml(task.id)}">Ulangi Tugas</button>`
                  : '';
              const isConfirmDelete = state.confirmDeleteTaskId === task.id;
              const deleteBtn = canMutate
                ? `<button type="button" class="mini-btn mini-btn--danger" data-delete-task="${escapeHtml(task.id)}">${isConfirmDelete ? 'Yakin Hapus?' : 'Hapus'}</button>`
                : '';
              const manageHtml =
                retryBtn || deleteBtn
                  ? `<div class="task-actions">${retryBtn}${deleteBtn}</div>`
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
                  ${manageHtml}
                </div>
              `;
            })
            .join('')
        : `<div class="card"><p class="card__meta">Tidak ada tugas pada filter ini.</p></div>`;

    const notice = isBackendMode()
      ? '<strong>Tersimpan di Database D1:</strong> Tugas di bawah ini berasal dari API Cloudflare Worker. Anda bisa melihat detail lengkap, menyalin hasil, atau mengulang tugas yang gagal.'
      : '<strong>Data Simulasi / Demo:</strong> Status task (queued, assigned, in_progress, review, completed, failed) terpisah dari status gerak karakter.';

    panelBody.innerHTML = `
      <div class="demo-notice">${notice}</div>
      ${filterBarHtml}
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
              const tag = item.isDemo
                ? 'Data Demo'
                : item.source === 'enrai-ai'
                  ? 'Enrai AI'
                  : item.source === 'gemini-ai'
                    ? 'Gemini AI'
                    : item.source === 'cloud-ai'
                      ? 'Cloud AI'
                      : 'Worker D1';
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

  function renderPanel(force = false) {
    renderHeader();

    if (
      !force &&
      state.viewMode === 'employee' &&
      state.editingEmployeeId &&
      document.getElementById('edit-emp-form')
    ) {
      return;
    }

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

  // PIN unlock / lock handlers
  async function handlePinUnlock() {
    const pin = pinInput.value.trim();
    if (!pin) return;

    pinUnlockBtn.disabled = true;
    pinUnlockBtn.textContent = '...';
    pinFeedback.hidden = true;

    const result = await officeDataService.verifyAndSavePin(pin);

    pinUnlockBtn.disabled = false;
    pinUnlockBtn.textContent = 'Buka';

    if (result.ok) {
      pinInput.value = '';
      pinFeedback.hidden = true;
      renderPanel();
    } else {
      pinFeedback.hidden = false;
      pinFeedback.textContent = result.error || 'PIN pemilik salah.';
    }
  }

  pinUnlockBtn.addEventListener('click', handlePinUnlock);
  pinInput.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      handlePinUnlock();
    }
  });
  pinLockBtn.addEventListener('click', () => {
    officeDataService.clearPin();
    pinFeedback.hidden = true;
    renderPanel();
  });

  // CEO quick prompt preset chips
  for (const btn of ceoPresetButtons) {
    btn.addEventListener('click', () => {
      if (ceoInput.disabled) return;
      ceoInput.value = btn.dataset.presetPrompt || '';
      ceoInput.focus();
    });
  }

  // CEO instruction form submission
  ceoForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const text = ceoInput.value.trim();
    if (!text) return;

    ceoSubmitBtn.disabled = true;
    ceoSubmitBtn.textContent = 'Mengirim...';
    ceoFeedback.hidden = false;
    ceoFeedback.textContent = 'Alex sedang menganalisis dan mendelegasikan instruksi ke tim...';

    const result = await officeDataService.submitInstructionToCeo(text);

    ceoSubmitBtn.disabled = false;
    ceoSubmitBtn.textContent = 'Kirim';

    if (result.ok) {
      ceoInput.value = '';
      const createdTasks =
        result.data?.tasks || (result.data?.task ? [result.data.task] : []);
      const assigneeNames = Array.from(
        new Set(
          createdTasks
            .map((t) => officeDataService.getEmployeeById(t.assigneeId)?.name)
            .filter(Boolean)
        )
      );
      const viaLabel = result.mode === 'backend' ? 'Backend Worker' : 'Mode Demo Lokal';

      if (assigneeNames.length > 1) {
        ceoFeedback.textContent = `Diterima (${viaLabel}): Alex membagi menjadi ${createdTasks.length} tugas untuk ${assigneeNames.join(', ')}.`;
      } else if (assigneeNames.length === 1) {
        ceoFeedback.textContent = `Diterima (${viaLabel}): Alex menugaskan ini kepada ${assigneeNames[0]}.`;
      } else {
        ceoFeedback.textContent = `Instruksi diterima (${viaLabel}).`;
      }

      setActiveNavButton('tasks');
      state.viewMode = 'tasks';
      state.taskStatusFilter = 'all';
      setPanelOpen(true);
      renderPanel();
    } else {
      ceoFeedback.textContent = result.error || 'Gagal mengirim instruksi.';
    }
  });

  // Event delegation inside panel body
  panelBody.addEventListener('click', async (event) => {
    const filterBtn = event.target.closest('[data-task-filter]');
    if (filterBtn) {
      state.taskStatusFilter = filterBtn.dataset.taskFilter;
      renderPanel();
      return;
    }

    const toggleBtn = event.target.closest('[data-toggle-task]');
    if (toggleBtn) {
      const taskId = toggleBtn.dataset.toggleTask;
      if (state.expandedTaskIds.has(taskId)) {
        state.expandedTaskIds.delete(taskId);
      } else {
        state.expandedTaskIds.add(taskId);
      }
      renderPanel();
      return;
    }

    const copyBtn = event.target.closest('[data-copy-task]');
    if (copyBtn) {
      const task = officeDataService.getTaskById(copyBtn.dataset.copyTask);
      if (task?.resultText && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(task.resultText);
          copyBtn.textContent = 'Tersalin!';
          window.setTimeout(() => {
            if (copyBtn.isConnected) copyBtn.textContent = 'Salin Hasil';
          }, 1800);
        } catch {
          copyBtn.textContent = 'Gagal salin';
        }
      }
      return;
    }

    const retryBtn = event.target.closest('[data-retry-task]');
    if (retryBtn) {
      retryBtn.disabled = true;
      retryBtn.textContent = 'Mengulang...';
      await officeDataService.retryTask(retryBtn.dataset.retryTask);
      renderPanel();
      return;
    }

    const previewBtn = event.target.closest('[data-preview-code]');
    if (previewBtn) {
      const task = officeDataService.getTaskById(previewBtn.dataset.previewCode);
      const html = extractRunnableHtml(task?.resultText);
      if (task && html) {
        codeModal.open({ taskId: task.id, title: task.title, html });
      }
      return;
    }

    const downloadBtn = event.target.closest('[data-download-image]');
    if (downloadBtn) {
      const imgUrl = downloadBtn.dataset.downloadImage;
      const filename = downloadBtn.dataset.downloadName || 'grace-design.jpg';
      downloadBtn.disabled = true;
      downloadBtn.textContent = 'Mengunduh...';
      try {
        const res = await fetch(imgUrl);
        if (!res.ok) throw new Error('HTTP error');
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(blobUrl);
        downloadBtn.textContent = 'Unduh Gambar';
      } catch {
        window.open(imgUrl, '_blank', 'noopener');
        downloadBtn.textContent = 'Unduh Gambar';
      } finally {
        downloadBtn.disabled = false;
      }
      return;
    }

    const mdBtn = event.target.closest('[data-download-md]');
    if (mdBtn) {
      const task = officeDataService.getTaskById(mdBtn.dataset.downloadMd);
      if (task?.resultText) {
        const assignee = officeDataService.getEmployeeById(task.assigneeId);
        const mdContent = [
          `# ${task.title}`,
          '',
          `- **Pegawai:** ${assignee ? `${assignee.name} (${assignee.role})` : '-'}`,
          `- **Status:** ${task.status}`,
          `- **Sumber:** ${task.executionMode || 'demo'}`,
          '',
          '## Hasil',
          '',
          task.resultText,
          '',
        ].join('\n');
        const blob = new Blob([mdContent], { type: 'text/markdown;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `${task.id}.md`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(blobUrl);
      }
      return;
    }

    const deleteBtn = event.target.closest('[data-delete-task]');
    if (deleteBtn) {
      const taskId = deleteBtn.dataset.deleteTask;
      if (state.confirmDeleteTaskId !== taskId) {
        state.confirmDeleteTaskId = taskId;
        renderPanel(true);
        return;
      }
      state.confirmDeleteTaskId = null;
      deleteBtn.disabled = true;
      deleteBtn.textContent = 'Menghapus...';
      await officeDataService.deleteTask(taskId);
      renderPanel(true);
      return;
    }

    const editEmpBtn = event.target.closest('[data-edit-emp]');
    if (editEmpBtn) {
      state.editingEmployeeId = editEmpBtn.dataset.editEmp;
      renderPanel(true);
      return;
    }

    if (event.target.id === 'cancel-edit-emp-btn') {
      state.editingEmployeeId = null;
      renderPanel(true);
      return;
    }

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
      state.editingEmployeeId = null;
      setActiveNavButton('office');
      if (sceneController) sceneController.clearSelection();
      renderPanel(true);
    }
  });

  panelBody.addEventListener('submit', async (event) => {
    if (event.target.id !== 'edit-emp-form') return;
    event.preventDefault();
    const empId = event.target.dataset.empId;
    const nameInput = document.getElementById('edit-emp-name');
    const roleInput = document.getElementById('edit-emp-role');
    const errEl = document.getElementById('edit-emp-error');
    const saveBtn = document.getElementById('save-emp-btn');

    saveBtn.disabled = true;
    saveBtn.textContent = 'Menyimpan...';
    errEl.hidden = true;

    const result = await officeDataService.updateEmployeeProfile(empId, {
      name: nameInput.value,
      role: roleInput.value,
    });

    if (result.ok) {
      state.editingEmployeeId = null;
      renderPanel(true);
    } else {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Simpan';
      errEl.hidden = false;
      errEl.textContent = result.error || 'Gagal menyimpan profil.';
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
