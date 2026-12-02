import Phaser from 'phaser';
import { registerPixelArtTextures } from '../textures/pixelArtFactory.js';

/**
 * Scene awal untuk membakar tekstur pixel art prosedural sebelum masuk ke OfficeScene.
 */
export default class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create() {
    registerPixelArtTextures(this);
    this.scene.start('OfficeScene');
  }
}
