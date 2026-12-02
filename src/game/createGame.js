import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import OfficeScene from './scenes/OfficeScene.js';

/**
 * Membuat instance game Phaser 3 untuk Virtual AI Office.
 * @param {string} parentId ID elemen HTML penampung kanvas.
 * @param {object} bridge Callback penghubung antara Phaser dan antarmuka HTML.
 * @returns {Phaser.Game}
 */
export function createOfficeGame(parentId, bridge = {}) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: parentId,
    backgroundColor: '#0d1117',
    pixelArt: false,
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: '100%',
      height: '100%',
    },
    scene: [BootScene, OfficeScene],
  });

  game.registry.set('officeBridge', bridge);
  return game;
}
