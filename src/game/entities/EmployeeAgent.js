import Phaser from 'phaser';
import { getDepthForTile, getRoomAtTile, getWorkSpotAtTile, gridToIso } from '../isoMath.js';
import { officeDataService } from '../../services/officeDataService.js';
import { CHARACTER_STATUSES } from '../../data/officeConfig.js';

const MOVE_SPEED_TILES_PER_SEC = 2.6;

/**
 * Entitas karakter pegawai di scene isometrik.
 */
export class EmployeeAgent {
  constructor(scene, data, startTile, originX, originY, onSelect) {
    this.scene = scene;
    this.id = data.id;
    this.originX = originX;
    this.originY = originY;
    this.gridCol = startTile.col;
    this.gridRow = startTile.row;
    this.path = [];
    this.segmentProgress = 0;
    this.moveFrom = null;
    this.moveTo = null;
    this.onArriveCallback = null;
    this.animElapsed = 0;
    this.idleAnimElapsed = (this.id.charCodeAt(0) % 7) * 180;
    this.speechTimerMs = 0;
    this.selected = false;

    const pos = gridToIso(this.gridCol, this.gridRow, this.originX, this.originY);

    this.container = scene.add.container(pos.x, pos.y);

    this.shadow = scene.add.ellipse(0, 2, 18, 8, 0x000000, 0.36);
    this.selectionRing = scene.add.ellipse(0, 2, 26, 13, 0x60a5fa, 0.18);
    this.selectionRing.setStrokeStyle(1.5, 0x60a5fa, 0.95);
    this.selectionRing.setVisible(false);

    this.sprite = scene.add.sprite(0, -14, `char_${this.id}_idle`);
    this.sprite.setOrigin(0.5, 0.5);

    this.statusDot = scene.add.circle(0, -34, 3.5, 0x34d399, 1);
    this.statusDot.setStrokeStyle(1, 0x0f172a, 1);

    const textRes = Math.min(4, Math.max(3, Math.ceil((window.devicePixelRatio || 1) * 2)));

    this.nameLabel = scene.add
      .text(0, -43, data.name, {
        fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
        fontSize: '11px',
        fontStyle: '700',
        resolution: textRes,
        color: '#f8fafc',
        backgroundColor: '#0b0f17e0',
        padding: { x: 5, y: 2 },
      })
      .setOrigin(0.5);

    this.nameLabel.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    this.speechBubble = scene.add
      .text(0, -56, '', {
        fontFamily: "'Segoe UI', system-ui, -apple-system, sans-serif",
        fontSize: '10px',
        fontStyle: '600',
        resolution: textRes,
        color: '#0f172a',
        backgroundColor: '#f8fafcf2',
        padding: { x: 6, y: 3 },
        wordWrap: { width: 150, useAdvancedWrap: true },
        align: 'center',
      })
      .setOrigin(0.5, 1)
      .setVisible(false);

    this.speechBubble.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);

    this.container.add([
      this.shadow,
      this.selectionRing,
      this.sprite,
      this.statusDot,
      this.nameLabel,
      this.speechBubble,
    ]);

    this.container.setSize(28, 42);
    this.container.setInteractive({
      hitArea: new Phaser.Geom.Rectangle(-14, -36, 28, 42),
      hitAreaCallback: Phaser.Geom.Rectangle.Contains,
      useHandCursor: true,
    });

    let pointerDownPos = { x: 0, y: 0 };
    this.container.on('pointerdown', (pointer) => {
      pointerDownPos = { x: pointer.x, y: pointer.y };
    });
    this.container.on('pointerup', (pointer, _lx, _ly, event) => {
      const dist = Math.hypot(pointer.x - pointerDownPos.x, pointer.y - pointerDownPos.y);
      if (dist <= 6) {
        event.stopPropagation();
        onSelect(this.id);
      }
    });

    this.syncVisualFromData(data);
    this.updateDepth();
  }

  setSelected(isSelected) {
    this.selected = isSelected;
    this.selectionRing.setVisible(isSelected);
  }

  showSpeech(message, durationMs = 4200) {
    if (!message) return;
    this.speechBubble.setText(message);
    this.speechBubble.setVisible(true);
    this.speechTimerMs = durationMs;
  }

  isMoving() {
    return Boolean(this.moveTo || this.path.length > 0);
  }

  setPath(path, onArrive = null) {
    this.path = Array.isArray(path) ? [...path] : [];
    this.onArriveCallback = onArrive;
    if (!this.moveTo && this.path.length > 0) {
      this.advanceNextStep();
    } else if (this.path.length === 0 && !this.moveTo && onArrive) {
      onArrive();
    }
  }

  advanceNextStep() {
    const next = this.path.shift();
    if (!next) {
      this.moveFrom = null;
      this.moveTo = null;
      this.segmentProgress = 0;
      this.sprite.setTexture(`char_${this.id}_idle`);
      this.sprite.y = -14;
      this.statusDot.setScale(1);
      if (this.onArriveCallback) {
        const cb = this.onArriveCallback;
        this.onArriveCallback = null;
        cb();
      }
      return;
    }

    this.moveFrom = { col: this.gridCol, row: this.gridRow };
    this.moveTo = next;
    this.segmentProgress = 0;

    // Arah pandang karakter mengikuti arah gerak isometrik
    const fromIso = gridToIso(this.moveFrom.col, this.moveFrom.row, this.originX, this.originY);
    const toIso = gridToIso(this.moveTo.col, this.moveTo.row, this.originX, this.originY);
    if (toIso.x < fromIso.x) {
      this.sprite.setFlipX(true);
    } else if (toIso.x > fromIso.x) {
      this.sprite.setFlipX(false);
    }
  }

  updateIdleMicroAnimation(deltaMs, status) {
    this.idleAnimElapsed += deltaMs;
    const workSpot = getWorkSpotAtTile(this.gridCol, this.gridRow);

    if (workSpot) {
      // Duduk di kursi menghadap meja komputer
      this.sprite.setFlipX(workSpot.facing === 'se');

      if (status === 'working' || status === 'researching') {
        const frame = Math.floor(this.idleAnimElapsed / 240) % 2 === 0 ? 'work1' : 'work2';
        this.sprite.setTexture(`char_${this.id}_${frame}`);
        this.sprite.y = frame === 'work1' ? -12 : -13;
        const pulse = 1.06 + 0.12 * Math.sin(this.idleAnimElapsed / 260);
        this.statusDot.setScale(pulse);
      } else {
        this.sprite.setTexture(`char_${this.id}_work1`);
        this.sprite.y = -12;
        this.statusDot.setScale(1);
      }
      return;
    }

    this.sprite.setTexture(`char_${this.id}_idle`);
    if (status === 'working' || status === 'researching') {
      const step = Math.floor(this.idleAnimElapsed / 320) % 2;
      this.sprite.y = step === 0 ? -14 : -15;
      const pulse = 1.06 + 0.12 * Math.sin(this.idleAnimElapsed / 260);
      this.statusDot.setScale(pulse);
    } else {
      const step = Math.floor(this.idleAnimElapsed / 650) % 2;
      this.sprite.y = step === 0 ? -14 : -15;
      this.statusDot.setScale(1);
    }
  }

  update(deltaMs) {
    if (this.speechTimerMs > 0) {
      this.speechTimerMs -= deltaMs;
      if (this.speechTimerMs <= 0) {
        this.speechTimerMs = 0;
        this.speechBubble.setVisible(false);
      }
    }

    const data = officeDataService.getEmployeeById(this.id);
    if (data) {
      this.syncVisualFromData(data);
    }

    if (!this.moveTo) {
      this.updateIdleMicroAnimation(deltaMs, data?.currentStatus || 'idle');
      return;
    }

    this.sprite.y = -14;
    this.statusDot.setScale(1);

    const stepDelta = (deltaMs / 1000) * MOVE_SPEED_TILES_PER_SEC;
    this.segmentProgress += stepDelta;
    this.animElapsed += deltaMs;

    const frame = Math.floor(this.animElapsed / 170) % 2 === 0 ? 'walk1' : 'walk2';
    this.sprite.setTexture(`char_${this.id}_${frame}`);

    if (this.segmentProgress >= 1) {
      this.gridCol = this.moveTo.col;
      this.gridRow = this.moveTo.row;
      const snapped = gridToIso(this.gridCol, this.gridRow, this.originX, this.originY);
      this.container.setPosition(snapped.x, snapped.y);

      const room = getRoomAtTile(this.gridCol, this.gridRow);
      if (
        officeDataService.getMode() === 'demo' &&
        room &&
        data &&
        data.currentLocation !== room.id
      ) {
        officeDataService.updateEmployee(this.id, { currentLocation: room.id });
      }

      this.updateDepth();
      this.advanceNextStep();
      return;
    }

    const fromIso = gridToIso(this.moveFrom.col, this.moveFrom.row, this.originX, this.originY);
    const toIso = gridToIso(this.moveTo.col, this.moveTo.row, this.originX, this.originY);
    const x = Phaser.Math.Linear(fromIso.x, toIso.x, this.segmentProgress);
    const y = Phaser.Math.Linear(fromIso.y, toIso.y, this.segmentProgress);
    this.container.setPosition(x, y);

    const interpCol = Phaser.Math.Linear(this.moveFrom.col, this.moveTo.col, this.segmentProgress);
    const interpRow = Phaser.Math.Linear(this.moveFrom.row, this.moveTo.row, this.segmentProgress);
    this.container.setDepth(getDepthForTile(interpCol, interpRow, 5));
  }

  updateDepth() {
    this.container.setDepth(getDepthForTile(this.gridCol, this.gridRow, 5));
  }

  syncVisualFromData(data) {
    if (data.name && this.nameLabel.text !== data.name) {
      this.nameLabel.setText(data.name);
    }
    const statusMeta = CHARACTER_STATUSES[data.currentStatus] || CHARACTER_STATUSES.idle;
    const colorNum = Phaser.Display.Color.HexStringToColor(statusMeta.color).color;
    this.statusDot.setFillStyle(colorNum, 1);
  }
}
