import Phaser from 'phaser';

const GRID_COLS = 10;
const GRID_ROWS = 10;
const TILE_W = 48;
const TILE_H = 24;

/**
 * Scene awal untuk memverifikasi rendering isometrik Phaser 3 pada Tahap 1.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
    this.gridGraphics = null;
    this.titleText = null;
    this.subtitleText = null;
  }

  create() {
    this.gridGraphics = this.add.graphics();

    this.titleText = this.add
      .text(0, 0, 'Virtual AI Office', {
        fontFamily: 'monospace',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#f0f6fc',
        stroke: '#0d1117',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.subtitleText = this.add
      .text(0, 0, 'Fondasi Tahap 1 siap (Vite + Phaser 3)', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#93c5fd',
        stroke: '#0d1117',
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.layoutScene(this.scale.width, this.scale.height);

    this.scale.on('resize', this.handleResize, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
    });
  }

  handleResize(gameSize) {
    this.layoutScene(gameSize.width, gameSize.height);
  }

  layoutScene(width, height) {
    const centerX = Math.round(width / 2);
    const centerY = Math.round(height / 2);

    this.drawIsometricGrid(centerX, centerY);

    if (this.titleText) {
      this.titleText.setPosition(centerX, centerY - 14);
    }
    if (this.subtitleText) {
      this.subtitleText.setPosition(centerX, centerY + 14);
    }
  }

  drawIsometricGrid(centerX, centerY) {
    if (!this.gridGraphics) return;

    const g = this.gridGraphics;
    g.clear();

    const totalGridHeight = (GRID_COLS + GRID_ROWS) * (TILE_H / 2);
    const originX = centerX;
    const originY = Math.round(centerY - totalGridHeight / 2 + TILE_H / 2);

    for (let row = 0; row < GRID_ROWS; row += 1) {
      for (let col = 0; col < GRID_COLS; col += 1) {
        const isoX = originX + (col - row) * (TILE_W / 2);
        const isoY = originY + (col + row) * (TILE_H / 2);

        const isAlt = (row + col) % 2 === 0;
        const fillColor = isAlt ? 0x212834 : 0x1b212c;

        g.fillStyle(fillColor, 1);
        g.lineStyle(1, 0x334155, 0.85);

        g.beginPath();
        g.moveTo(isoX, isoY - TILE_H / 2);
        g.lineTo(isoX + TILE_W / 2, isoY);
        g.lineTo(isoX, isoY + TILE_H / 2);
        g.lineTo(isoX - TILE_W / 2, isoY);
        g.closePath();
        g.fillPath();
        g.strokePath();
      }
    }
  }
}
