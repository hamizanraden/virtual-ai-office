import { getRoomAtTile } from '../isoMath.js';
import { findNearestAvailableTile, findPath, tileKey } from '../pathfinding.js';
import { officeDataService } from '../../services/officeDataService.js';

/**
 * Pengendali simulasi & sinkronisasi posisi karakter.
 * Pada Mode Demo, memutar aktivitas kantor lokal; pada Mode Backend, mengikuti lokasi dari D1.
 */
export class DemoSimulationController {
  constructor(walkableGrid, agentsMap) {
    this.walkableGrid = walkableGrid;
    this.agentsMap = agentsMap;
    this.paused = false;
    this.tabHidden = false;
    this.elapsedMs = 0;
    this.syncElapsedMs = 0;
    this.nextEventMs = 4500;
    this.stepIndex = 0;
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

  walkAgentToRoomVisualOnly(employeeId, targetRoomId) {
    const agent = this.agentsMap.get(employeeId);
    const room = officeDataService.getRoomById(targetRoomId);
    if (!agent || !room || agent.isMoving()) return;

    const reserved = this.getReservedTiles(employeeId);
    const ownSpot = room.workSpots.filter((s) => s.owner === employeeId);
    const otherSpots = room.workSpots.filter((s) => s.owner !== employeeId);
    const candidates = [...ownSpot, ...otherSpots, ...room.wanderSpots];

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
    if (path.length > 0) {
      agent.setPath(path);
    }
  }

  syncAgentsToServiceLocations() {
    const employees = officeDataService.getEmployees();
    for (const emp of employees) {
      const agent = this.agentsMap.get(emp.id);
      if (!agent || agent.isMoving()) continue;
      const currentRoom = getRoomAtTile(agent.gridCol, agent.gridRow);
      if (emp.currentLocation && currentRoom?.id !== emp.currentLocation) {
        this.walkAgentToRoomVisualOnly(emp.id, emp.currentLocation);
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
    let candidates = [...room.wanderSpots];
    if (preferWorkSpot) {
      const ownSpot = room.workSpots.filter((s) => s.owner === employeeId);
      const otherSpots = room.workSpots.filter((s) => s.owner !== employeeId);
      candidates = [...ownSpot, ...otherSpots, ...room.wanderSpots];
    }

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

    if (officeDataService.getMode() === 'backend') {
      return;
    }

    this.elapsedMs += deltaMs;
    if (this.elapsedMs >= this.nextEventMs) {
      this.elapsedMs = 0;
      this.nextEventMs = 5200;
      this.triggerNextDemoScenario();
    }
  }
}
