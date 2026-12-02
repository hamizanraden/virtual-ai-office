import { getRoomAtTile } from '../isoMath.js';
import { findNearestAvailableTile, findPath, tileKey } from '../pathfinding.js';
import { officeDataService } from '../../services/officeDataService.js';

/**
 * Pengendali simulasi & sinkronisasi posisi karakter.
 * Pada Mode Demo, memutar aktivitas kantor lokal; pada Mode Backend, mengikuti status D1
 * serta memberi variasi jalan santai untuk karakter yang sedang idle/completed.
 */
export class DemoSimulationController {
  constructor(walkableGrid, agentsMap) {
    this.walkableGrid = walkableGrid;
    this.agentsMap = agentsMap;
    this.paused = false;
    this.tabHidden = false;
    this.elapsedMs = 0;
    this.syncElapsedMs = 0;
    this.wanderElapsedMs = 0;
    this.nextEventMs = 700;
    this.stepIndex = 0;
    this.wanderCursor = 0;
    this.hasBootstrappedSync = false;
    this.lastTaskIdByEmployee = new Map();
    this.lastStatusByEmployee = new Map();
  }

  setPaused(value) {
    this.paused = Boolean(value);
  }

  isPaused() {
    return this.paused;
  }

  setTabHidden(value) {
    this.tabHidden = Boolean(value);
  }

  isRunning() {
    return !this.paused && !this.tabHidden;
  }

  getReservedTiles(exceptEmployeeId) {
    const reserved = new Set();
    for (const [id, agent] of this.agentsMap.entries()) {
      if (id === exceptEmployeeId) continue;
      if (agent.path.length > 0) {
        const last = agent.path[agent.path.length - 1];
        reserved.add(tileKey(last.col, last.row));
      } else if (agent.moveTo) {
        reserved.add(tileKey(agent.moveTo.col, agent.moveTo.row));
      } else {
        reserved.add(tileKey(agent.gridCol, agent.gridRow));
      }
    }
    return reserved;
  }

  walkAgentToTileVisualOnly(employeeId, destTile) {
    const agent = this.agentsMap.get(employeeId);
    if (!agent || !destTile || agent.isMoving()) return false;
    if (agent.gridCol === destTile.col && agent.gridRow === destTile.row) return false;

    const path = findPath(
      this.walkableGrid,
      { col: agent.gridCol, row: agent.gridRow },
      destTile
    );
    if (path.length === 0) return false;
    agent.setPath(path);
    return true;
  }

  walkAgentToRoomVisualOnly(employeeId, targetRoomId, preferWorkSpot = true) {
    const agent = this.agentsMap.get(employeeId);
    const room = officeDataService.getRoomById(targetRoomId);
    if (!agent || !room || agent.isMoving()) return false;

    const reserved = this.getReservedTiles(employeeId);
    const ownSpot = room.workSpots.filter((s) => s.owner === employeeId);
    const otherSpots = room.workSpots.filter((s) => s.owner !== employeeId);
    const candidates = (preferWorkSpot
      ? [...ownSpot, ...otherSpots, ...room.wanderSpots]
      : [...room.wanderSpots, ...ownSpot, ...otherSpots]
    ).filter((tile) => tile.col !== agent.gridCol || tile.row !== agent.gridRow);

    const dest = findNearestAvailableTile(
      this.walkableGrid,
      candidates,
      reserved,
      room.doorTiles[0]
    );
    if (!dest) return false;

    return this.walkAgentToTileVisualOnly(employeeId, dest);
  }

  syncAgentsToServiceLocations() {
    const employees = officeDataService.getEmployees();
    for (const emp of employees) {
      const agent = this.agentsMap.get(emp.id);
      if (!agent) continue;

      const prevTaskId = this.lastTaskIdByEmployee.get(emp.id);
      const hasNewTask = Boolean(emp.currentTaskId && emp.currentTaskId !== prevTaskId);
      this.lastTaskIdByEmployee.set(emp.id, emp.currentTaskId ?? null);

      const prevStatus = this.lastStatusByEmployee.get(emp.id);
      this.lastStatusByEmployee.set(emp.id, emp.currentStatus);

      if (this.hasBootstrappedSync && prevStatus && prevStatus !== emp.currentStatus) {
        if (emp.currentStatus === 'completed') {
          agent.showSpeech('Tugas selesai!', 4500);
        } else if (emp.currentStatus === 'error') {
          agent.showSpeech('Ada kendala tugas!', 4500);
        }
      }

      if (this.hasBootstrappedSync && hasNewTask) {
        agent.showSpeech('Siap! Mulai tugas.', 4000);
        const alex = this.agentsMap.get('alex');
        if (alex && emp.id !== 'alex') {
          alex.showSpeech(`Menugaskan ${emp.name}!`, 4000);
        }
      }

      if (agent.isMoving()) continue;

      if (hasNewTask && emp.currentLocation) {
        this.walkAgentToRoomVisualOnly(emp.id, emp.currentLocation, true);
        if (emp.id !== 'alex') {
          const alex = this.agentsMap.get('alex');
          const alexData = officeDataService.getEmployeeById('alex');
          if (alex && !alex.isMoving() && alexData?.currentLocation === 'ceo_office') {
            const ceoTile = alex.gridRow <= 2 ? { col: 3, row: 5 } : { col: 3, row: 1 };
            this.walkAgentToTileVisualOnly('alex', ceoTile);
          }
        }
        continue;
      }

      const currentRoom = getRoomAtTile(agent.gridCol, agent.gridRow);
      const isBusyStatus =
        emp.currentStatus === 'working' ||
        emp.currentStatus === 'researching' ||
        emp.currentStatus === 'meeting';

      if (emp.currentLocation && currentRoom?.id !== emp.currentLocation) {
        if (officeDataService.getMode() === 'demo' || isBusyStatus) {
          this.walkAgentToRoomVisualOnly(emp.id, emp.currentLocation, isBusyStatus);
        }
      }
    }
    this.hasBootstrappedSync = true;
  }

  triggerGentleIdleStroll() {
    const employees = officeDataService.getEmployees();
    if (employees.length === 0) return;

    const isBackend = officeDataService.getMode() === 'backend';

    for (let offset = 0; offset < employees.length; offset += 1) {
      const idx = (this.wanderCursor + offset) % employees.length;
      const emp = employees[idx];
      const agent = this.agentsMap.get(emp.id);
      if (!agent || agent.isMoving()) continue;

      // Di mode backend, hanya karakter yang sedang idle/completed yang jalan santai
      // agar tidak menyamarkan status kerja asli dari D1.
      const eligible = isBackend
        ? emp.currentStatus === 'idle' || emp.currentStatus === 'completed'
        : emp.currentStatus !== 'walking';

      if (!eligible) continue;

      const currentRoom = getRoomAtTile(agent.gridCol, agent.gridRow);
      const targetRoomId =
        currentRoom?.id === emp.homeRoomId && (idx + this.wanderCursor) % 4 === 0
          ? 'lounge'
          : emp.homeRoomId;
      const targetRoom = officeDataService.getRoomById(targetRoomId);
      if (!targetRoom) continue;

      const reserved = this.getReservedTiles(emp.id);
      const pool = [...targetRoom.wanderSpots, ...targetRoom.workSpots].filter(
        (tile) => tile.col !== agent.gridCol || tile.row !== agent.gridRow
      );
      if (pool.length === 0) continue;

      // Putar pilihan kandidat agar karakter tidak terus menuju titik yang sama
      const rotatedPool = [
        ...pool.slice(this.wanderCursor % pool.length),
        ...pool.slice(0, this.wanderCursor % pool.length),
      ];

      const dest = findNearestAvailableTile(this.walkableGrid, rotatedPool, reserved, null);
      if (dest && this.walkAgentToTileVisualOnly(emp.id, dest)) {
        this.wanderCursor = (idx + 1) % employees.length;
        return;
      }
    }
  }

  moveAgentToRoom(employeeId, targetRoomId, targetStatus, activityText, preferWorkSpot = false) {
    const agent = this.agentsMap.get(employeeId);
    const room = officeDataService.getRoomById(targetRoomId);
    const emp = officeDataService.getEmployeeById(employeeId);
    if (!agent || !room || !emp) return;
    if (agent.isMoving()) return;

    const reserved = this.getReservedTiles(employeeId);
    const ownSpot = room.workSpots.filter((s) => s.owner === employeeId);
    const otherSpots = room.workSpots.filter((s) => s.owner !== employeeId);
    const rawCandidates = preferWorkSpot
      ? [...ownSpot, ...otherSpots, ...room.wanderSpots]
      : [...room.wanderSpots, ...ownSpot, ...otherSpots];

    const candidates = rawCandidates.filter(
      (tile) => tile.col !== agent.gridCol || tile.row !== agent.gridRow
    );

    const dest = findNearestAvailableTile(
      this.walkableGrid,
      candidates,
      reserved,
      room.doorTiles[0]
    );
    if (!dest) return;

    const path = findPath(
      this.walkableGrid,
      { col: agent.gridCol, row: agent.gridRow },
      dest
    );

    if (path.length === 0) {
      officeDataService.updateEmployee(employeeId, {
        currentStatus: targetStatus,
        currentLocation: targetRoomId,
      });
      if (activityText) {
        officeDataService.addActivity({
          employeeId,
          roomId: targetRoomId,
          message: activityText,
        });
      }
      return;
    }

    officeDataService.updateEmployee(employeeId, {
      currentStatus: 'walking',
    });

    agent.setPath(path, () => {
      officeDataService.updateEmployee(employeeId, {
        currentStatus: targetStatus,
        currentLocation: targetRoomId,
      });
      if (activityText) {
        officeDataService.addActivity({
          employeeId,
          roomId: targetRoomId,
          message: activityText,
        });
      }
    });
  }

  triggerNextDemoScenario() {
    const scenarios = [
      () => {
        this.moveAgentToRoom(
          'ethan',
          'dev_room',
          'working',
          'Ethan kembali ke Development Room untuk review modul sinkronisasi.',
          true
        );
      },
      () => {
        this.moveAgentToRoom(
          'grace',
          'creative_room',
          'working',
          'Grace kembali ke Creative Room setelah sesi koordinasi.',
          true
        );
      },
      () => {
        this.moveAgentToRoom(
          'brian',
          'meeting_room',
          'meeting',
          'Brian menuju Meeting Room untuk memaparkan hasil riset demo.',
          false
        );
        this.moveAgentToRoom(
          'alex',
          'meeting_room',
          'meeting',
          'Alex bergabung ke Meeting Room untuk meninjau progres tim.',
          false
        );
      },
      () => {
        officeDataService.updateTask('task-106', { status: 'in_progress' });
        this.moveAgentToRoom(
          'fiona',
          'creative_room',
          'working',
          'Fiona mulai menulis panduan pengguna pemula (Demo).',
          true
        );
      },
      () => {
        this.moveAgentToRoom(
          'david',
          'lounge',
          'idle',
          'David mengambil jeda singkat di Lounge.',
          false
        );
      },
      () => {
        this.moveAgentToRoom(
          'alex',
          'ceo_office',
          'working',
          'Alex kembali ke CEO Office dan mengaktifkan tugas uji koneksi cadangan.',
          true
        );
        this.moveAgentToRoom(
          'brian',
          'research_room',
          'researching',
          'Brian melanjutkan riset di Research Room.',
          true
        );
        officeDataService.updateTask('task-108', { status: 'assigned' });
      },
      () => {
        officeDataService.updateTask('task-105', { status: 'completed' });
        officeDataService.updateEmployee('ethan', { currentStatus: 'completed' });
        officeDataService.addActivity({
          employeeId: 'ethan',
          roomId: 'dev_room',
          message: 'Ethan menyelesaikan review modul sinkronisasi status (Demo).',
        });
      },
      () => {
        this.moveAgentToRoom(
          'david',
          'dev_room',
          'working',
          'David kembali ke meja coding di Development Room.',
          true
        );
        officeDataService.updateTask('task-109', { status: 'failed' });
        officeDataService.updateEmployee('ethan', { currentStatus: 'error' });
        officeDataService.addActivity({
          employeeId: 'ethan',
          roomId: 'dev_room',
          message: 'Simulasi error pada validasi arsip log lama (Demo) — menunggu ulang.',
        });
      },
      () => {
        officeDataService.updateTask('task-109', { status: 'in_progress' });
        officeDataService.updateEmployee('ethan', { currentStatus: 'working' });
        officeDataService.addActivity({
          employeeId: 'ethan',
          roomId: 'dev_room',
          message: 'Ethan mencoba ulang validasi skema arsip log (Demo).',
        });
        this.moveAgentToRoom(
          'clara',
          'lounge',
          'idle',
          'Clara beristirahat sejenak di Lounge.',
          false
        );
      },
      () => {
        this.moveAgentToRoom(
          'clara',
          'research_room',
          'researching',
          'Clara kembali ke Research Room untuk melanjutkan inventarisasi data.',
          true
        );
      },
    ];

    const runScenario = scenarios[this.stepIndex % scenarios.length];
    this.stepIndex += 1;
    runScenario();
  }

  update(deltaMs) {
    if (!this.isRunning()) return;

    for (const agent of this.agentsMap.values()) {
      agent.update(deltaMs);
    }

    this.syncElapsedMs += deltaMs;
    if (this.syncElapsedMs >= 800) {
      this.syncElapsedMs = 0;
      this.syncAgentsToServiceLocations();
    }

    const isBackend = officeDataService.getMode() === 'backend';

    this.wanderElapsedMs += deltaMs;
    const wanderInterval = isBackend ? 3000 : 2500;
    if (this.wanderElapsedMs >= wanderInterval) {
      this.wanderElapsedMs = 0;
      this.triggerGentleIdleStroll();
    }

    if (isBackend) {
      return;
    }

    this.elapsedMs += deltaMs;
    if (this.elapsedMs >= this.nextEventMs) {
      this.elapsedMs = 0;
      this.nextEventMs = 3200;
      this.triggerNextDemoScenario();
    }
  }
}
