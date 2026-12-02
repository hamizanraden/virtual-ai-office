import { EMPLOYEES_SEED, ROOMS } from '../data/officeConfig.js';
import { DEMO_ACTIVITY_SEED, DEMO_TASKS_SEED } from '../data/demoSeed.js';

const MAX_ACTIVITY_ITEMS = 60;
const PIN_STORAGE_KEY = 'virtual_ai_office_pin';

const APPEARANCE_BY_ID = Object.fromEntries(
  EMPLOYEES_SEED.map((emp) => [emp.id, emp.appearance])
);

const HOME_ROOM_BY_ID = Object.fromEntries(
  EMPLOYEES_SEED.map((emp) => [emp.id, emp.homeRoomId])
);

function formatClock(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function readStoredPin() {
  try {
    return window.sessionStorage?.getItem(PIN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function writeStoredPin(pin) {
  try {
    if (!window.sessionStorage) return;
    if (pin) {
      window.sessionStorage.setItem(PIN_STORAGE_KEY, pin);
    } else {
      window.sessionStorage.removeItem(PIN_STORAGE_KEY);
    }
  } catch {
    // Abaikan jika sessionStorage dibatasi browser
  }
}

function pickDemoAssignees(instruction) {
  const text = instruction.toLowerCase();
  const picks = [];

  if (/\b(riset|research|cari|analisis|banding|data|referensi|studi|cek|ide)\b/.test(text)) {
    picks.push({ id: 'brian', prefix: 'Riset: ' });
  }
  if (/(kode|coding|program|bug|api|backend|frontend|fitur|database|worker|web|script|aplikasi)/.test(text)) {
    picks.push({ id: 'david', prefix: 'Teknis: ' });
  }
  if (/(desain|design|ui|ux|warna|logo|pixel|tampilan|layout|visual|gambar|mockup)/.test(text)) {
    picks.push({ id: 'grace', prefix: 'Desain: ' });
  }
  if (/(tulis|artikel|naskah|panduan|dokumen|copy|ringkasan|laporan|email|konten)/.test(text)) {
    picks.push({ id: 'fiona', prefix: 'Penulisan: ' });
  }

  if (picks.length === 0) {
    picks.push({ id: 'alex', prefix: '' });
  }

  return picks.slice(0, 3);
}

const DEFAULT_PRODUCTION_API_URL = 'https://virtual-ai-office-api.virtual-ai-office.workers.dev';

function resolveDefaultApiBaseUrl() {
  const envUrl =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? String(import.meta.env.VITE_API_BASE_URL).trim()
      : '';
  if (envUrl) return envUrl.replace(/\/+$/, '');

  if (typeof window !== 'undefined' && window.location?.hostname?.endsWith('.pages.dev')) {
    return DEFAULT_PRODUCTION_API_URL;
  }

  return '';
}

/**
 * Lapisan layanan data kantor.
 * Otomatis memakai API Cloudflare Worker saat tersedia, atau jatuh ke Mode Demo lokal.
 */
class OfficeDataService {
  constructor() {
    this.apiBaseUrl = resolveDefaultApiBaseUrl();
    this.mode = 'demo';
    this.pinRequired = false;
    this.accessPin = readStoredPin();
    this.rooms = ROOMS.map((room) => ({ ...room }));
    this.employees = EMPLOYEES_SEED.map((emp) => ({ ...emp }));
    this.tasks = DEMO_TASKS_SEED.map((task) => ({ ...task }));
    this.activityLog = DEMO_ACTIVITY_SEED.map((item) => ({ ...item })).reverse();
    this.listeners = new Set();
    this.activityCounter = DEMO_ACTIVITY_SEED.length + 1;
    this.demoTaskCounter = 200;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify() {
    this.listeners.forEach((listener) => listener(this));
  }

  getMode() {
    return this.mode;
  }

  resolveApiUrl(path) {
    if (!path) return '';
    return `${this.apiBaseUrl}${path}`;
  }

  isPinRequired() {
    return this.pinRequired;
  }

  isUnlocked() {
    return !this.pinRequired || Boolean(this.accessPin);
  }

  clearPin() {
    this.accessPin = '';
    writeStoredPin('');
    this.notify();
  }

  async verifyAndSavePin(pin) {
    const cleanPin = String(pin || '').trim();
    if (!cleanPin) {
      return { ok: false, error: 'PIN tidak boleh kosong.' };
    }

    try {
      const response = await fetch(`${this.apiBaseUrl}/api/auth/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Office-Pin': cleanPin,
        },
      });
      const payload = await response.json();
      if (!response.ok || !payload.ok) {
        return { ok: false, error: payload?.error || 'PIN pemilik salah.' };
      }
      this.accessPin = cleanPin;
      writeStoredPin(cleanPin);
      this.notify();
      return { ok: true };
    } catch {
      return { ok: false, error: 'Gagal menghubungi server Worker untuk verifikasi PIN.' };
    }
  }

  getRooms() {
    return this.rooms;
  }

  getRoomById(roomId) {
    return this.rooms.find((room) => room.id === roomId) || null;
  }

  getEmployees() {
    return this.employees;
  }

  getEmployeeById(employeeId) {
    return this.employees.find((emp) => emp.id === employeeId) || null;
  }

  getEmployeesInRoom(roomId) {
    return this.employees.filter((emp) => emp.currentLocation === roomId);
  }

  getTasks() {
    return this.tasks;
  }

  getTaskById(taskId) {
    return this.tasks.find((task) => task.id === taskId) || null;
  }

  getActiveTasksCount() {
    return this.tasks.filter(
      (task) =>
        task.status === 'queued' ||
        task.status === 'assigned' ||
        task.status === 'in_progress' ||
        task.status === 'review'
    ).length;
  }

  getTasksByRoom(roomId) {
    return this.tasks.filter((task) => task.roomId === roomId);
  }

  getActivityLog(filterEmployeeId = null) {
    if (!filterEmployeeId) return this.activityLog;
    return this.activityLog.filter((item) => item.employeeId === filterEmployeeId);
  }

  updateEmployee(employeeId, patch) {
    const emp = this.getEmployeeById(employeeId);
    if (!emp) return null;
    Object.assign(emp, patch);
    this.notify();
    return emp;
  }

  updateTask(taskId, patch) {
    const task = this.getTaskById(taskId);
    if (!task) return null;
    Object.assign(task, patch);
    this.notify();
    return task;
  }

  addActivity({ employeeId, roomId, message }) {
    const entry = {
      id: `act-${this.activityCounter++}`,
      time: formatClock(),
      employeeId: employeeId || null,
      roomId: roomId || null,
      message,
      isDemo: true,
    };
    this.activityLog = [entry, ...this.activityLog].slice(0, MAX_ACTIVITY_ITEMS);
    this.notify();
    return entry;
  }

  async syncFromBackend() {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/office`, {
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      if (!Array.isArray(payload.employees)) throw new Error('Payload tidak valid');

      this.mode = 'backend';
      this.pinRequired = Boolean(payload.pinRequired);
      this.employees = payload.employees.map((emp) => ({
        ...emp,
        appearance: APPEARANCE_BY_ID[emp.id] || EMPLOYEES_SEED[0].appearance,
      }));
      this.tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
      this.activityLog = Array.isArray(payload.activityLog) ? payload.activityLog : [];
      this.notify();
      return true;
    } catch {
      if (this.mode !== 'demo') {
        this.mode = 'demo';
        this.pinRequired = false;
        this.notify();
      }
      return false;
    }
  }

  startBackendSync(intervalMs = 4000) {
    this.syncFromBackend();
    const timerId = window.setInterval(() => {
      if (!document.hidden) {
        this.syncFromBackend();
      }
    }, intervalMs);

    return () => window.clearInterval(timerId);
  }

  async submitInstructionToCeo(instructionText) {
    const cleanText = String(instructionText || '').trim();
    if (!cleanText) {
      return { ok: false, error: 'Instruksi tidak boleh kosong.' };
    }

    let response;
    try {
      response = await fetch(`${this.apiBaseUrl}/api/instructions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.accessPin ? { 'X-Office-Pin': this.accessPin } : {}),
        },
        body: JSON.stringify({ instruction: cleanText }),
      });
    } catch {
      // Network error -> jatuh ke Mode Demo lokal
      const picks = pickDemoAssignees(cleanText);
      const shortText = cleanText.length > 52 ? `${cleanText.slice(0, 49)}...` : cleanText;

      this.addActivity({
        employeeId: 'alex',
        roomId: 'ceo_office',
        message: `Alex menerima instruksi demo: "${shortText}"`,
      });

      const createdTasks = [];
      for (const pick of picks) {
        const assignee = this.getEmployeeById(pick.id) || this.employees[0];
        const roomId = HOME_ROOM_BY_ID[assignee.id] || assignee.homeRoomId;
        const taskId = `task-demo-${this.demoTaskCounter++}`;
        const title = picks.length > 1 ? `${pick.prefix}${shortText}` : shortText;

        const demoTask = {
          id: taskId,
          title: `${title} (Demo)`,
          instruction: cleanText,
          status: 'in_progress',
          assigneeId: assignee.id,
          roomId,
          priority: 'Sedang',
          resultText: `[Mode Demo Lokal] ${assignee.name} menerima tugas simulasi ini. Mode cloud Workers AI aktif saat terhubung ke Cloudflare Worker.`,
          executionMode: 'demo-local',
          isDemo: true,
        };

        createdTasks.push(demoTask);
        this.tasks = [demoTask, ...this.tasks];

        this.addActivity({
          employeeId: 'alex',
          roomId: 'ceo_office',
          message: `Alex menugaskan "${title}" kepada ${assignee.name} (${assignee.role}).`,
        });

        this.updateEmployee(assignee.id, {
          currentStatus: assignee.department === 'Research' ? 'researching' : 'working',
          currentTaskId: taskId,
          currentTaskTitle: demoTask.title,
          currentLocation: roomId,
        });
      }

      return {
        ok: true,
        mode: 'demo',
        data: { tasks: createdTasks, task: createdTasks[0] },
      };
    }

    const payload = await response.json().catch(() => ({}));
    if (response.status === 401) {
      this.clearPin();
      return {
        ok: false,
        authError: true,
        error: payload?.error || 'Akses terkunci. Masukkan PIN pemilik untuk memberi instruksi.',
      };
    }
    if (!response.ok || !payload.ok) {
      return {
        ok: false,
        error: payload?.error || `Gagal mengirim instruksi (HTTP ${response.status}).`,
      };
    }

    await this.syncFromBackend();
    return { ok: true, mode: 'backend', data: payload };
  }

  async retryTask(taskId) {
    if (this.mode === 'backend') {
      try {
        const response = await fetch(
          `${this.apiBaseUrl}/api/tasks/${encodeURIComponent(taskId)}/retry`,
          {
            method: 'POST',
            headers: {
              ...(this.accessPin ? { 'X-Office-Pin': this.accessPin } : {}),
            },
          }
        );
        const payload = await response.json().catch(() => ({}));
        if (response.status === 401) {
          this.clearPin();
          return {
            ok: false,
            authError: true,
            error: payload?.error || 'Masukkan PIN pemilik untuk mengulang tugas.',
          };
        }
        if (!response.ok || !payload.ok) {
          return { ok: false, error: payload?.error || 'Gagal mengulang tugas.' };
        }
        await this.syncFromBackend();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal menghubungi Worker API.' };
      }
    }

    const task = this.getTaskById(taskId);
    if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };
    this.updateTask(taskId, { status: 'in_progress' });
    this.updateEmployee(task.assigneeId, { currentStatus: 'working' });
    return { ok: true };
  }

  async updateEmployeeProfile(employeeId, { name, role }) {
    const cleanName = String(name || '').trim();
    const cleanRole = String(role || '').trim();
    if (!cleanName || !cleanRole) {
      return { ok: false, error: 'Nama dan jabatan tidak boleh kosong.' };
    }

    if (this.mode === 'backend') {
      try {
        const response = await fetch(
          `${this.apiBaseUrl}/api/employees/${encodeURIComponent(employeeId)}`,
          {
            method: 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              ...(this.accessPin ? { 'X-Office-Pin': this.accessPin } : {}),
            },
            body: JSON.stringify({ name: cleanName, role: cleanRole }),
          }
        );
        const payload = await response.json().catch(() => ({}));
        if (response.status === 401) {
          this.clearPin();
          return {
            ok: false,
            authError: true,
            error: payload?.error || 'Masukkan PIN pemilik untuk mengubah profil.',
          };
        }
        if (!response.ok || !payload.ok) {
          return { ok: false, error: payload?.error || 'Gagal menyimpan profil.' };
        }
        await this.syncFromBackend();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal menghubungi Worker API.' };
      }
    }

    const emp = this.getEmployeeById(employeeId);
    if (!emp) return { ok: false, error: 'Pegawai tidak ditemukan.' };
    this.updateEmployee(employeeId, { name: cleanName, role: cleanRole });
    return { ok: true };
  }

  async deleteTask(taskId) {
    if (this.mode === 'backend') {
      try {
        const response = await fetch(
          `${this.apiBaseUrl}/api/tasks/${encodeURIComponent(taskId)}`,
          {
            method: 'DELETE',
            headers: {
              ...(this.accessPin ? { 'X-Office-Pin': this.accessPin } : {}),
            },
          }
        );
        const payload = await response.json().catch(() => ({}));
        if (response.status === 401) {
          this.clearPin();
          return {
            ok: false,
            authError: true,
            error: payload?.error || 'Masukkan PIN pemilik untuk menghapus tugas.',
          };
        }
        if (!response.ok || !payload.ok) {
          return { ok: false, error: payload?.error || 'Gagal menghapus tugas.' };
        }
        await this.syncFromBackend();
        return { ok: true };
      } catch {
        return { ok: false, error: 'Gagal menghubungi Worker API.' };
      }
    }

    this.tasks = this.tasks.filter((item) => item.id !== taskId);
    this.notify();
    return { ok: true };
  }
}

export const officeDataService = new OfficeDataService();
