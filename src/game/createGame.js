import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';

/**
 * Membuat instance game Phaser 3 untuk Virtual AI Office.
 * @param {string} parentId ID elemen HTML penampung kanvas.
 * @returns {Phaser.Game}
 */
export function createOfficeGame(parentId) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent: parentId,
    backgroundColor: '#161b22',
    pixelArt: true,
    antialias: false,
    roundPixels: true,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: '100%',
      height: '100%',
    },
    scene: [BootScene],
  });
}
