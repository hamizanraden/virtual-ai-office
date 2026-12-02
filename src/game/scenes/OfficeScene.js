import Phaser from 'phaser';
import {
  CORRIDOR_PROPS,
  CORRIDOR_ROWS,
  GRID_COLS,
  GRID_ROWS,
  ROOMS,
  TILE_H,
  TILE_W,
} from '../../data/officeConfig.js';
import { officeDataService } from '../../services/officeDataService.js';
import { getDepthForTile, getRoomAtTile, gridToIso, isoToGrid } from '../isoMath.js';
import { buildWalkableGrid, isWallTile } from '../pathfinding.js';
import { EmployeeAgent } from '../entities/EmployeeAgent.js';
import { DemoSimulationController } from '../simulation/DemoSimulationController.js';

const MIN_ZOOM = 0.55;
const MAX_ZOOM = 2.0;

/**
 * Scene utama Virtual AI Office: lantai isometrik 1 lantai, 6 ruangan, 7 karakter,
 * kontrol kamera (pan & zoom), serta interaksi klik karakter dan ruangan.
 */
export default class OfficeScene extends Phaser.Scene {
  constructor() {
    super('OfficeScene');
    this.originX = 640;
    this.originY = 120;
    this.walkableGrid = null;
    this.agents = new Map();
    this.simulation = null;
    this.selectedEmployeeId = null;
    this.selectedRoomId = null;
    this.hoveredRoomId = null;
    this.hoverGraphics = null;
    this.selectGraphics = null;
    this.visibilityHandler = null;
    this.defaultZoom = 1.0;
  }

  create() {
    this.walkableGrid = buildWalkableGrid();
    this.drawFloorAndWalls();
    this.drawFloorDecor();
    this.drawFurniture();
    this.drawRoomLabels();

    this.hoverGraphics = this.add.graphics().setDepth(3);
    this.selectGraphics = this.add.graphics().setDepth(4);

    this.spawnEmployees();
    this.simulation = new DemoSimulationController(this.walkableGrid, this.agents);

    this.setupCamera();
    this.setupInput();
    this.setupVisibilityPause();
    this.exposeBridge();
  }

  drawIsoDiamond(g, cx, cy, fillColor, fillAlpha, lineColor, lineAlpha = 0.9, lineWidth = 1) {
    g.fillStyle(fillColor, fillAlpha);
    g.lineStyle(lineWidth, lineColor, lineAlpha);
    g.beginPath();
    g.moveTo(cx, cy - TILE_H / 2);
    g.lineTo(cx + TILE_W / 2, cy);
    g.lineTo(cx, cy + TILE_H / 2);
    g.lineTo(cx - TILE_W / 2, cy);
    g.closePath();
    g.fillPath();
    if (lineAlpha > 0) g.strokePath();
  }

  drawIsoPrism(g, cx, cy, height, topColor, leftColor, rightColor, outlineColor = 0x0f172a) {
    const hw = TILE_W / 2;
    const hh = TILE_H / 2;

    // Top face
    g.fillStyle(topColor, 1);
    g.beginPath();
    g.moveTo(cx, cy - height - hh);
    g.lineTo(cx + hw, cy - height);
    g.lineTo(cx, cy - height + hh);
    g.lineTo(cx - hw, cy - height);
    g.closePath();
    g.fillPath();

    // Left face
    g.fillStyle(leftColor, 1);
    g.beginPath();
    g.moveTo(cx - hw, cy - height);
    g.lineTo(cx, cy - height + hh);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx - hw, cy);
    g.closePath();
    g.fillPath();

    // Right face
    g.fillStyle(rightColor, 1);
    g.beginPath();
    g.moveTo(cx + hw, cy - height);
    g.lineTo(cx, cy - height + hh);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx + hw, cy);
    g.closePath();
    g.fillPath();

    // Outline
    g.lineStyle(1, outlineColor, 0.85);
    g.beginPath();
    g.moveTo(cx, cy - height - hh);
    g.lineTo(cx + hw, cy - height);
    g.lineTo(cx + hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx - hw, cy);
    g.lineTo(cx - hw, cy - height);
    g.closePath();
    g.strokePath();
  }

  drawFloorAndWalls() {
    const floorG = this.add.graphics().setDepth(1);

    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const { x, y } = gridToIso(col, row, this.originX, this.originY);
        const room = getRoomAtTile(col, row);
        const isAlt = (col + row) % 2 === 0;

        const isDoor = ROOMS.some((r) =>
          r.doorTiles.some((door) => door.col === col && door.row === row)
        );

        if (room) {
          const fill = isAlt ? room.floorPrimary : room.floorSecondary;
          this.drawIsoDiamond(floorG, x, y, fill, 1, 0x0f172a, 0.45);
        } else if (isDoor) {
          this.drawIsoDiamond(floorG, x, y, 0x475569, 1, 0x94a3b8, 0.7);
        } else if (CORRIDOR_ROWS.includes(row) && col > 0 && col < GRID_COLS - 1) {
          const fill = isAlt ? 0x262d3d : 0x202736;
          this.drawIsoDiamond(floorG, x, y, fill, 1, 0x0f172a, 0.4);
        } else if (isWallTile(col, row)) {
          this.drawIsoDiamond(floorG, x, y, 0x161b26, 1, 0x0f172a, 0.5);
        }
      }
    }

    // Dinding luar belakang & sekat antar ruangan dengan depth per tile
    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        if (!isWallTile(col, row)) continue;
        // Lewati sisi paling depan kanan agar area bawah tidak tertutup dinding tinggi
        if (col === GRID_COLS - 1 && row > 10) continue;

        const { x, y } = gridToIso(col, row, this.originX, this.originY);
        const isOuterBack = row === 0 || col === 0;
        const wallHeight = isOuterBack ? 24 : col === GRID_COLS - 1 ? 14 : 11;

        const wg = this.add.graphics();
        wg.setDepth(getDepthForTile(col, row, 2));

        if (isOuterBack) {
          this.drawIsoPrism(wg, x, y, wallHeight, 0x475569, 0x334155, 0x1e293b);
          // Tambah panel jendela kaca studio modern pada segmen dinding luar
          const showTopWindow = row === 0 && col >= 2 && col <= GRID_COLS - 3 && col % 2 === 0;
          const showLeftWindow = col === 0 && row >= 2 && row <= GRID_ROWS - 2 && row % 2 === 0;
          if (showTopWindow) {
            wg.fillStyle(0x38bdf8, 0.35);
            wg.beginPath();
            wg.moveTo(x + 4, y - wallHeight + 5);
            wg.lineTo(x + TILE_W / 2 - 4, y - wallHeight + TILE_H / 2 - 1);
            wg.lineTo(x + TILE_W / 2 - 4, y + TILE_H / 2 - 6);
            wg.lineTo(x + 4, y - 2);
            wg.closePath();
            wg.fillPath();
          } else if (showLeftWindow) {
            wg.fillStyle(0x38bdf8, 0.35);
            wg.beginPath();
            wg.moveTo(x - TILE_W / 2 + 4, y - wallHeight + 5);
            wg.lineTo(x - 4, y - wallHeight + TILE_H / 2 - 1);
            wg.lineTo(x - 4, y + TILE_H / 2 - 6);
            wg.lineTo(x - TILE_W / 2 + 4, y - 2);
            wg.closePath();
            wg.fillPath();
          }
        } else {
          this.drawIsoPrism(wg, x, y, wallHeight, 0x64748b, 0x3b485e, 0x293548);
        }
      }
    }
  }

  drawSeamlessIsoRect(g, { minCol, maxCol, minRow, maxRow, fill, fillAlpha, border, borderAlpha, inset = 4 }) {
    const topCenter = gridToIso(minCol, minRow, this.originX, this.originY);
    const rightCenter = gridToIso(maxCol, minRow, this.originX, this.originY);
    const bottomCenter = gridToIso(maxCol, maxRow, this.originX, this.originY);
    const leftCenter = gridToIso(minCol, maxRow, this.originX, this.originY);

    const pts = [
      { x: topCenter.x, y: topCenter.y - TILE_H / 2 + inset * 0.5 },
      { x: rightCenter.x + TILE_W / 2 - inset, y: rightCenter.y },
      { x: bottomCenter.x, y: bottomCenter.y + TILE_H / 2 - inset * 0.5 },
      { x: leftCenter.x - TILE_W / 2 + inset, y: leftCenter.y },
    ];

    g.fillStyle(fill, fillAlpha);
    g.lineStyle(1.2, border, borderAlpha);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    g.lineTo(pts[1].x, pts[1].y);
    g.lineTo(pts[2].x, pts[2].y);
    g.lineTo(pts[3].x, pts[3].y);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  drawFloorDecor() {
    const decorG = this.add.graphics().setDepth(1.5);

    const rugs = [
      // CEO Office warm executive carpet
      { minCol: 2, maxCol: 5, minRow: 3, maxRow: 5, fill: 0x4a2c22, border: 0x854d0e },
      // Meeting Room conference carpet
      { minCol: 9, maxCol: 12, minRow: 12, maxRow: 15, fill: 0x252a44, border: 0x475569 },
      // Lounge cozy carpet
      { minCol: 15, maxCol: 18, minRow: 13, maxRow: 15, fill: 0x4a3127, border: 0x7c2d12 },
    ];

    for (const rug of rugs) {
      this.drawSeamlessIsoRect(decorG, {
        ...rug,
        fillAlpha: 0.58,
        borderAlpha: 0.45,
        inset: 4,
      });
      this.drawSeamlessIsoRect(decorG, {
        ...rug,
        fillAlpha: 0,
        borderAlpha: 0.25,
        inset: 9,
      });
    }

    // Karpet koridor tengah tanpa garis kotak per-tile
    this.drawSeamlessIsoRect(decorG, {
      minCol: 2,
      maxCol: 19,
      minRow: 8,
      maxRow: 9,
      fill: 0x1e2533,
      fillAlpha: 0.5,
      border: 0x334155,
      borderAlpha: 0.35,
      inset: 5,
    });
  }

  drawFurniture() {
    for (const room of ROOMS) {
      for (const item of room.furniture) {
        const { x, y } = gridToIso(item.col, item.row, this.originX, this.originY);
        const sprite = this.add.image(x, y, `furn_${item.type}`);
        sprite.setOrigin(0.5, 0.75);
        sprite.setDepth(getDepthForTile(item.col, item.row, 4));
      }

      // Kursi kerja ergonomis tepat di setiap workSpot (walkable, di bawah karakter)
      for (const spot of room.workSpots) {
        const { x, y } = gridToIso(spot.col, spot.row, this.originX, this.originY);
        const chair = this.add.image(x, y, 'furn_work_chair');
        chair.setOrigin(0.5, 0.75);
        chair.setFlipX(spot.facing === 'se');
        chair.setDepth(getDepthForTile(spot.col, spot.row, 3));
      }
    }

    // Kursi ruang rapat di sekitar meja konferensi (walkable)
    const meetingSeats = [
      { col: 9, row: 13, flip: true },
      { col: 9, row: 14, flip: true },
      { col: 12, row: 13, flip: false },
      { col: 12, row: 14, flip: false },
      { col: 10, row: 12, flip: true },
      { col: 11, row: 12, flip: false },
    ];
    for (const seat of meetingSeats) {
      const { x, y } = gridToIso(seat.col, seat.row, this.originX, this.originY);
      const chair = this.add.image(x, y, 'furn_meeting_chair');
      chair.setOrigin(0.5, 0.75);
      chair.setFlipX(seat.flip);
      chair.setDepth(getDepthForTile(seat.col, seat.row, 3));
    }

    for (const prop of CORRIDOR_PROPS) {
      const { x, y } = gridToIso(prop.col, prop.row, this.originX, this.originY);
      const sprite = this.add.image(x, y, `furn_${prop.type}`);
      sprite.setOrigin(0.5, 0.75);
      sprite.setDepth(getDepthForTile(prop.col, prop.row, 4));
    }
  }

  drawRoomLabels() {
    const textRes = Math.min(4, Math.max(3, Math.ceil((window.devicePixelRatio || 1) * 2)));

    for (const room of ROOMS) {
      const centerCol = (room.bounds.minCol + room.bounds.maxCol) / 2;
      const topRow = room.bounds.minRow + 0.1;
      const { x, y } = gridToIso(centerCol, topRow, this.originX, this.originY);

      const label = this.add
        .text(x, y - 16, room.name.toUpperCase(), {
          fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
          fontSize: '12px',
          fontStyle: '700',
          resolution: textRes,
          color: room.accentHex,
          backgroundColor: '#0b0f17e6',
          padding: { x: 7, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(1000);

      label.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
  }

  getInitialTileForEmployee(emp) {
    const locationRoom = officeDataService.getRoomById(emp.currentLocation);
    if (locationRoom) {
      const ownSpot = locationRoom.workSpots.find((spot) => spot.owner === emp.id);
      if (ownSpot) return { col: ownSpot.col, row: ownSpot.row };
      if (locationRoom.wanderSpots.length > 0) {
        const idx = this.agents.size % locationRoom.wanderSpots.length;
        return { ...locationRoom.wanderSpots[idx] };
      }
    }
    const homeRoom = officeDataService.getRoomById(emp.homeRoomId);
    return homeRoom?.workSpots[0] || homeRoom?.wanderSpots[0] || { col: 10, row: 8 };
  }

  spawnEmployees() {
    const employees = officeDataService.getEmployees();
    for (const emp of employees) {
      const startTile = this.getInitialTileForEmployee(emp);
      const agent = new EmployeeAgent(
        this,
        emp,
        startTile,
        this.originX,
        this.originY,
        (employeeId) => this.selectEmployee(employeeId)
      );
      this.agents.set(emp.id, agent);
    }
  }

  computeCenterPoint() {
    return gridToIso((GRID_COLS - 1) / 2, (GRID_ROWS - 1) / 2, this.originX, this.originY);
  }

  setupCamera() {
    const cam = this.cameras.main;
    const center = this.computeCenterPoint();
    const fitZoom = Math.min(
      1.15,
      Math.max(0.62, Math.min(this.scale.width / 1280, this.scale.height / 660))
    );
    this.defaultZoom = Number(fitZoom.toFixed(2));
    cam.setZoom(this.defaultZoom);
    cam.centerOn(center.x, center.y - 10);
    this.notifyCamera();

    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
    });
  }

  handleResize() {
    this.notifyCamera();
  }

  setupInput() {
    let dragging = false;
    let pointerDownScreen = { x: 0, y: 0 };
    let camStartScroll = { x: 0, y: 0 };

    this.input.on('pointerdown', (pointer) => {
      if (pointer.leftButtonDown()) {
        dragging = true;
        pointerDownScreen = { x: pointer.x, y: pointer.y };
        camStartScroll = {
          x: this.cameras.main.scrollX,
          y: this.cameras.main.scrollY,
        };
      }
    });

    this.input.on('pointermove', (pointer) => {
      if (dragging && pointer.isDown) {
        const dx = (pointer.x - pointerDownScreen.x) / this.cameras.main.zoom;
        const dy = (pointer.y - pointerDownScreen.y) / this.cameras.main.zoom;
        this.cameras.main.scrollX = camStartScroll.x - dx;
        this.cameras.main.scrollY = camStartScroll.y - dy;
        return;
      }

      const { col, row } = isoToGrid(pointer.worldX, pointer.worldY, this.originX, this.originY);
      const room = getRoomAtTile(col, row);
      const nextRoomId = room ? room.id : null;
      if (nextRoomId !== this.hoveredRoomId) {
        this.hoveredRoomId = nextRoomId;
        this.renderRoomHighlight(this.hoverGraphics, nextRoomId, 0.14);
      }
    });

    this.input.on('pointerup', (pointer) => {
      if (!dragging) return;
      dragging = false;

      const dragDist = Math.hypot(pointer.x - pointerDownScreen.x, pointer.y - pointerDownScreen.y);
      if (dragDist > 6) return;

      const { col, row } = isoToGrid(pointer.worldX, pointer.worldY, this.originX, this.originY);
      const room = getRoomAtTile(col, row);
      if (room) {
        this.selectRoom(room.id);
      }
    });

    this.input.on('wheel', (_pointer, _objs, _dx, deltaY) => {
      const step = deltaY > 0 ? -0.1 : 0.1;
      this.setZoom(this.cameras.main.zoom + step);
    });

    this.input.on('gameout', () => {
      this.hoveredRoomId = null;
      if (this.hoverGraphics) {
        this.hoverGraphics.clear();
      }
    });
  }

  renderRoomHighlight(graphics, roomId, alpha) {
    graphics.clear();
    if (!roomId) return;
    const room = officeDataService.getRoomById(roomId);
    if (!room) return;

    const { minCol, maxCol, minRow, maxRow } = room.bounds;
    for (let row = minRow; row <= maxRow; row += 1) {
      for (let col = minCol; col <= maxCol; col += 1) {
        const { x, y } = gridToIso(col, row, this.originX, this.originY);
        this.drawIsoDiamond(graphics, x, y, room.accentColor, alpha, room.accentColor, alpha + 0.2);
      }
    }
  }

  setupVisibilityPause() {
    this.visibilityHandler = () => {
      if (this.simulation) {
        this.simulation.setTabHidden(document.hidden);
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.visibilityHandler) {
        document.removeEventListener('visibilitychange', this.visibilityHandler);
      }
    });
  }

  selectEmployee(employeeId) {
    this.selectedEmployeeId = employeeId;
    this.selectedRoomId = null;
    this.renderRoomHighlight(this.selectGraphics, null, 0);

    for (const [id, agent] of this.agents.entries()) {
      agent.setSelected(id === employeeId);
    }

    const bridge = this.game.registry.get('officeBridge');
    if (bridge?.onSelectEmployee) {
      bridge.onSelectEmployee(employeeId);
    }
  }

  selectRoom(roomId) {
    this.selectedRoomId = roomId;
    this.selectedEmployeeId = null;

    for (const agent of this.agents.values()) {
      agent.setSelected(false);
    }
    this.renderRoomHighlight(this.selectGraphics, roomId, 0.22);

    const bridge = this.game.registry.get('officeBridge');
    if (bridge?.onSelectRoom) {
      bridge.onSelectRoom(roomId);
    }
  }

  clearSelection() {
    this.selectedEmployeeId = null;
    this.selectedRoomId = null;
    this.renderRoomHighlight(this.selectGraphics, null, 0);
    for (const agent of this.agents.values()) {
      agent.setSelected(false);
    }
  }

  focusEmployee(employeeId) {
    this.selectEmployee(employeeId);
    const agent = this.agents.get(employeeId);
    if (agent) {
      this.cameras.main.pan(agent.container.x, agent.container.y - 12, 320, 'Sine.easeInOut');
    }
  }

  focusRoom(roomId) {
    this.selectRoom(roomId);
    const room = officeDataService.getRoomById(roomId);
    if (!room) return;
    const center = gridToIso(
      (room.bounds.minCol + room.bounds.maxCol) / 2,
      (room.bounds.minRow + room.bounds.maxRow) / 2,
      this.originX,
      this.originY
    );
    this.cameras.main.pan(center.x, center.y, 320, 'Sine.easeInOut');
  }

  setZoom(nextZoom) {
    const clamped = Phaser.Math.Clamp(Number(nextZoom.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    this.cameras.main.setZoom(clamped);
    this.notifyCamera();
  }

  resetCamera() {
    const center = this.computeCenterPoint();
    this.cameras.main.setZoom(this.defaultZoom);
    this.cameras.main.centerOn(center.x, center.y - 10);
    this.notifyCamera();
  }

  notifyCamera() {
    const bridge = this.game.registry.get('officeBridge');
    if (bridge?.onCameraChange) {
      bridge.onCameraChange(Math.round(this.cameras.main.zoom * 100));
    }
  }

  exposeBridge() {
    const bridge = this.game.registry.get('officeBridge') || {};
    const controller = {
      zoomIn: () => this.setZoom(this.cameras.main.zoom + 0.15),
      zoomOut: () => this.setZoom(this.cameras.main.zoom - 0.15),
      resetCamera: () => this.resetCamera(),
      setPaused: (paused) => {
        if (this.simulation) {
          this.simulation.setPaused(paused);
        }
        if (bridge.onPauseChange) {
          bridge.onPauseChange(this.simulation ? this.simulation.isPaused() : false);
        }
      },
      isPaused: () => (this.simulation ? this.simulation.isPaused() : false),
      focusEmployee: (id) => this.focusEmployee(id),
      focusRoom: (id) => this.focusRoom(id),
      clearSelection: () => this.clearSelection(),
    };

    if (bridge.onSceneReady) {
      bridge.onSceneReady(controller);
    }
  }

  update(_time, delta) {
    if (this.simulation) {
      this.simulation.update(Math.min(delta, 50));
    }
  }
}
