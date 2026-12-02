import { EMPLOYEES_SEED, ROOMS } from '../data/officeConfig.js';
import { DEMO_ACTIVITY_SEED, DEMO_TASKS_SEED } from '../data/demoSeed.js';

const MAX_ACTIVITY_ITEMS = 60;

function formatClock(date = new Date()) {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Lapisan layanan data kantor (Saat ini Mode Demo lokal).
 * Dirancang terpisah agar kelak dapat diganti ke API Cloudflare Workers / D1
 * tanpa menulis ulang scene Phaser atau komponen UI.
 */
class OfficeDataService {
  constructor() {
    this.mode = 'demo';
    this.rooms = ROOMS.map((room) => ({ ...room }));
    this.employees = EMPLOYEES_SEED.map((emp) => ({ ...emp }));
    this.tasks = DEMO_TASKS_SEED.map((task) => ({ ...task }));
    this.activityLog = DEMO_ACTIVITY_SEED.map((item) => ({ ...item })).reverse();
    this.listeners = new Set();
    this.activityCounter = DEMO_ACTIVITY_SEED.length + 1;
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

  getActiveTasksCount() {
    return this.tasks.filter(
      (task) => task.status === 'assigned' || task.status === 'in_progress' || task.status === 'review'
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
    const task = this.tasks.find((item) => item.id === taskId);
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
}

export const officeDataService = new OfficeDataService();
