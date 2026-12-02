import Phaser from 'phaser';
import { EMPLOYEES_SEED } from '../../data/officeConfig.js';

function createPixelTexture(scene, key, width, height, drawFn) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, width, height);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  drawFn(ctx, width, height);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function isoBox(ctx, cx, baseY, rx, ry, height, topColor, leftColor, rightColor, outlineColor = '#0f172a') {
  // Top diamond
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height - ry);
  ctx.lineTo(cx + rx, baseY - height);
  ctx.lineTo(cx, baseY - height + ry);
  ctx.lineTo(cx - rx, baseY - height);
  ctx.closePath();
  ctx.fillStyle = topColor;
  ctx.fill();

  // Left face
  ctx.beginPath();
  ctx.moveTo(cx - rx, baseY - height);
  ctx.lineTo(cx, baseY - height + ry);
  ctx.lineTo(cx, baseY + ry);
  ctx.lineTo(cx - rx, baseY);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();

  // Right face
  ctx.beginPath();
  ctx.moveTo(cx + rx, baseY - height);
  ctx.lineTo(cx, baseY - height + ry);
  ctx.lineTo(cx, baseY + ry);
  ctx.lineTo(cx + rx, baseY);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();

  // Crisp pixel-like outline
  ctx.strokeStyle = outlineColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, baseY - height - ry);
  ctx.lineTo(cx + rx, baseY - height);
  ctx.lineTo(cx + rx, baseY);
  ctx.lineTo(cx, baseY + ry);
  ctx.lineTo(cx - rx, baseY);
  ctx.lineTo(cx - rx, baseY - height);
  ctx.closePath();
  ctx.stroke();
}

function drawCharacterFrame(ctx, appearance, pose) {
  const outline = '#0b1020';
  const bobY = pose === 'walk1' || pose === 'walk2' ? -1 : 0;

  // Outline silhouette base (24x34 canvas)
  // Hair back for long/bob styles
  if (appearance.hairStyle === 'long' || appearance.hairStyle === 'bob') {
    px(ctx, 6, 4 + bobY, 12, 11, outline);
    px(ctx, 7, 5 + bobY, 10, 9, appearance.hair);
  }

  // Head outline & skin
  px(ctx, 7, 3 + bobY, 10, 10, outline);
  px(ctx, 8, 4 + bobY, 8, 8, appearance.skin);

  // Eyes
  px(ctx, 9, 8 + bobY, 2, 2, '#111827');
  px(ctx, 13, 8 + bobY, 2, 2, '#111827');

  // Hair styles on top
  px(ctx, 7, 2 + bobY, 10, 4, outline);
  px(ctx, 8, 3 + bobY, 8, 3, appearance.hair);
  if (appearance.hairStyle === 'parted') {
    px(ctx, 8, 5 + bobY, 3, 2, appearance.hair);
  } else if (appearance.hairStyle === 'curly') {
    px(ctx, 6, 3 + bobY, 2, 4, appearance.hair);
    px(ctx, 16, 3 + bobY, 2, 4, appearance.hair);
    px(ctx, 9, 2 + bobY, 6, 2, appearance.hair);
  } else if (appearance.hairStyle === 'ponytail') {
    px(ctx, 16, 5 + bobY, 3, 5, appearance.hair);
  }

  // Accessories on head
  if (appearance.accessory === 'beret') {
    px(ctx, 7, 1 + bobY, 10, 3, '#7e22ce');
    px(ctx, 11, 0 + bobY, 2, 1, '#f472b6');
  } else if (appearance.accessory === 'headphones') {
    px(ctx, 6, 5 + bobY, 2, 5, '#e2e8f0');
    px(ctx, 16, 5 + bobY, 2, 5, '#e2e8f0');
    px(ctx, 7, 2 + bobY, 10, 1, '#94a3b8');
  } else if (appearance.accessory === 'glasses') {
    px(ctx, 8, 8 + bobY, 4, 2, '#e2e8f0');
    px(ctx, 12, 8 + bobY, 4, 2, '#e2e8f0');
    px(ctx, 9, 8 + bobY, 2, 2, '#0f172a');
    px(ctx, 13, 8 + bobY, 2, 2, '#0f172a');
  }

  // Torso outline & shirt
  px(ctx, 6, 13 + bobY, 12, 10, outline);
  px(ctx, 7, 14 + bobY, 10, 8, appearance.shirt);

  // Torso accessories
  if (appearance.accessory === 'tie') {
    px(ctx, 11, 14 + bobY, 2, 6, appearance.accent);
  } else if (appearance.accessory === 'scarf') {
    px(ctx, 8, 13 + bobY, 8, 3, appearance.accent);
    px(ctx, 13, 15 + bobY, 3, 4, appearance.accent);
  } else if (appearance.accessory === 'pin') {
    px(ctx, 14, 15 + bobY, 2, 2, appearance.accent);
  } else {
    px(ctx, 9, 14 + bobY, 6, 2, appearance.accent);
  }

  // Arms
  const leftArmY = pose === 'walk1' ? 15 : pose === 'walk2' ? 13 : 14;
  const rightArmY = pose === 'walk1' ? 13 : pose === 'walk2' ? 15 : 14;
  px(ctx, 4, leftArmY + bobY, 3, 7, outline);
  px(ctx, 5, leftArmY + 1 + bobY, 2, 5, appearance.shirt);
  px(ctx, 5, leftArmY + 5 + bobY, 2, 2, appearance.skin);

  px(ctx, 17, rightArmY + bobY, 3, 7, outline);
  px(ctx, 17, rightArmY + 1 + bobY, 2, 5, appearance.shirt);
  px(ctx, 17, rightArmY + 5 + bobY, 2, 2, appearance.skin);

  // Legs & shoes
  if (pose === 'idle') {
    px(ctx, 7, 23, 4, 8, outline);
    px(ctx, 13, 23, 4, 8, outline);
    px(ctx, 8, 23, 3, 6, appearance.pants);
    px(ctx, 13, 23, 3, 6, appearance.pants);
    px(ctx, 8, 29, 3, 2, '#0f172a');
    px(ctx, 13, 29, 3, 2, '#0f172a');
  } else if (pose === 'walk1') {
    px(ctx, 6, 22, 4, 9, outline);
    px(ctx, 14, 23, 4, 7, outline);
    px(ctx, 7, 22, 3, 6, appearance.pants);
    px(ctx, 14, 23, 3, 5, appearance.pants);
    px(ctx, 7, 28, 3, 2, '#0f172a');
    px(ctx, 14, 28, 3, 2, '#0f172a');
  } else {
    px(ctx, 6, 23, 4, 7, outline);
    px(ctx, 14, 22, 4, 9, outline);
    px(ctx, 7, 23, 3, 5, appearance.pants);
    px(ctx, 14, 22, 3, 6, appearance.pants);
    px(ctx, 7, 28, 3, 2, '#0f172a');
    px(ctx, 14, 28, 3, 2, '#0f172a');
  }
}

function registerCharacterTextures(scene) {
  for (const emp of EMPLOYEES_SEED) {
    for (const pose of ['idle', 'walk1', 'walk2']) {
      createPixelTexture(scene, `char_${emp.id}_${pose}`, 24, 34, (ctx) => {
        drawCharacterFrame(ctx, emp.appearance, pose);
      });
    }
  }
}

function registerFurnitureTextures(scene) {
  // Executive CEO Desk
  createPixelTexture(scene, 'furn_ceo_desk', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 22, 11, 13, '#b45309', '#78350f', '#92400e');
    // Monitor & gold nameplate
    px(ctx, 22, 13, 12, 8, '#0f172a');
    px(ctx, 23, 14, 10, 6, '#38bdf8');
    px(ctx, 27, 21, 2, 3, '#475569');
    px(ctx, 32, 24, 6, 2, '#fbbf24');
  });

  // Standard PC Desk
  createPixelTexture(scene, 'furn_desk_pc', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 20, 10, 12, '#cbd5e1', '#64748b', '#94a3b8');
    px(ctx, 22, 14, 12, 8, '#0f172a');
    px(ctx, 23, 15, 10, 6, '#7dd3fc');
    px(ctx, 27, 22, 2, 2, '#334155');
    px(ctx, 23, 25, 8, 2, '#1e293b');
  });

  // Dual Monitor Dev Desk
  createPixelTexture(scene, 'furn_desk_dual', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 22, 11, 12, '#475569', '#1e293b', '#334155');
    px(ctx, 16, 13, 11, 8, '#020617');
    px(ctx, 17, 14, 9, 6, '#34d399');
    px(ctx, 29, 13, 11, 8, '#020617');
    px(ctx, 30, 14, 9, 6, '#38bdf8');
    px(ctx, 22, 24, 11, 2, '#0f172a');
  });

  // Creative Desk
  createPixelTexture(scene, 'furn_desk_creative', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 20, 10, 12, '#e2e8f0', '#94a3b8', '#cbd5e1');
    px(ctx, 21, 14, 14, 9, '#1e1b4b');
    px(ctx, 22, 15, 12, 7, '#f472b6');
    px(ctx, 24, 16, 4, 4, '#fde047');
    px(ctx, 36, 22, 4, 4, '#fb923c');
  });

  // Bookshelf
  createPixelTexture(scene, 'furn_bookshelf', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 18, 9, 24, '#92400e', '#451a03', '#78350f');
    px(ctx, 30, 20, 12, 3, '#38bdf8');
    px(ctx, 30, 26, 12, 3, '#fbbf24');
    px(ctx, 30, 32, 12, 3, '#f87171');
  });

  // Server Rack
  createPixelTexture(scene, 'furn_server', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 14, 7, 25, '#334155', '#0f172a', '#1e293b');
    px(ctx, 30, 19, 8, 2, '#10b981');
    px(ctx, 30, 24, 8, 2, '#38bdf8');
    px(ctx, 30, 29, 8, 2, '#10b981');
    px(ctx, 30, 34, 8, 2, '#f59e0b');
  });

  // Whiteboard
  createPixelTexture(scene, 'furn_whiteboard', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 18, 9, 22, '#f8fafc', '#cbd5e1', '#e2e8f0');
    px(ctx, 30, 21, 12, 8, '#ffffff');
    px(ctx, 31, 22, 5, 2, '#ec4899');
    px(ctx, 31, 25, 8, 2, '#3b82f6');
    px(ctx, 37, 22, 4, 2, '#f59e0b');
  });

  // Meeting Screen
  createPixelTexture(scene, 'furn_screen', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 18, 9, 22, '#1e293b', '#0f172a', '#020617');
    px(ctx, 30, 20, 12, 10, '#312e81');
    px(ctx, 31, 21, 10, 3, '#818cf8');
    px(ctx, 31, 26, 6, 3, '#34d399');
  });

  // Conference Table Tile
  createPixelTexture(scene, 'furn_meeting_tile', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 24, 12, 10, '#64748b', '#334155', '#475569');
    px(ctx, 24, 22, 8, 4, '#e2e8f0');
  });

  // Sofa
  createPixelTexture(scene, 'furn_sofa', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 22, 11, 10, '#ea580c', '#9a3412', '#c2410c');
    isoBox(ctx, 24, 30, 16, 6, 8, '#fb923c', '#9a3412', '#c2410c');
  });

  // Coffee Table
  createPixelTexture(scene, 'furn_coffee_table', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 17, 9, 7, '#d97706', '#78350f', '#92400e');
    px(ctx, 26, 24, 4, 4, '#f8fafc');
    px(ctx, 27, 24, 2, 1, '#451a03');
  });

  // Coffee Bar
  createPixelTexture(scene, 'furn_coffee_bar', 56, 50, (ctx) => {
    isoBox(ctx, 28, 38, 19, 10, 14, '#78350f', '#451a03', '#5c280a');
    px(ctx, 23, 14, 10, 9, '#334155');
    px(ctx, 25, 16, 6, 4, '#0f172a');
    px(ctx, 27, 20, 2, 2, '#f59e0b');
  });

  // Chair
  createPixelTexture(scene, 'furn_chair', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 11, 6, 7, '#475569', '#1e293b', '#334155');
    isoBox(ctx, 25, 31, 8, 4, 8, '#64748b', '#1e293b', '#334155');
  });

  // Plant
  createPixelTexture(scene, 'furn_plant', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 10, 5, 8, '#b45309', '#78350f', '#92400e');
    px(ctx, 23, 14, 10, 10, '#14532d');
    px(ctx, 21, 17, 14, 7, '#15803d');
    px(ctx, 24, 13, 8, 6, '#22c55e');
    px(ctx, 26, 11, 4, 4, '#4ade80');
  });

  // Filing Cabinet (3 drawers + top folders)
  createPixelTexture(scene, 'furn_filing_cabinet', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 15, 8, 22, '#94a3b8', '#475569', '#64748b');
    px(ctx, 29, 21, 10, 4, '#334155');
    px(ctx, 32, 22, 4, 1, '#e2e8f0');
    px(ctx, 29, 27, 10, 4, '#334155');
    px(ctx, 32, 28, 4, 1, '#e2e8f0');
    px(ctx, 29, 33, 10, 4, '#334155');
    px(ctx, 32, 34, 4, 1, '#e2e8f0');
    px(ctx, 22, 13, 8, 3, '#38bdf8');
    px(ctx, 24, 11, 7, 2, '#fbbf24');
  });

  // Office Printer / Scanner
  createPixelTexture(scene, 'furn_printer', 56, 50, (ctx) => {
    isoBox(ctx, 28, 38, 16, 8, 11, '#475569', '#1e293b', '#334155');
    isoBox(ctx, 28, 28, 15, 8, 8, '#f1f5f9', '#94a3b8', '#cbd5e1');
    px(ctx, 22, 16, 12, 3, '#0f172a');
    px(ctx, 32, 21, 2, 2, '#22c55e');
    px(ctx, 21, 24, 8, 3, '#ffffff');
  });

  // Water Cooler Dispenser
  createPixelTexture(scene, 'furn_water_cooler', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 11, 6, 17, '#f8fafc', '#94a3b8', '#cbd5e1');
    px(ctx, 23, 25, 3, 2, '#ef4444');
    px(ctx, 28, 25, 3, 2, '#3b82f6');
    isoBox(ctx, 28, 23, 8, 4, 10, '#7dd3fc', '#0284c7', '#38bdf8', '#0369a1');
    px(ctx, 26, 11, 4, 3, '#e0f2fe');
  });

  // Trophy Case
  createPixelTexture(scene, 'furn_trophy_case', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 16, 8, 24, '#78350f', '#451a03', '#5c280a');
    px(ctx, 29, 19, 12, 16, '#bae6fd');
    px(ctx, 31, 22, 4, 4, '#fbbf24');
    px(ctx, 32, 26, 2, 2, '#d97706');
    px(ctx, 36, 23, 3, 3, '#fde047');
    px(ctx, 30, 29, 10, 2, '#78350f');
    px(ctx, 32, 31, 6, 3, '#f59e0b');
  });

  // Standing Floor Lamp
  createPixelTexture(scene, 'furn_lamp', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 8, 4, 3, '#334155', '#0f172a', '#1e293b');
    px(ctx, 27, 18, 2, 20, '#94a3b8');
    isoBox(ctx, 28, 20, 10, 5, 8, '#fde68a', '#d97706', '#f59e0b', '#78350f');
  });

  // Artist Easel
  createPixelTexture(scene, 'furn_easel', 56, 52, (ctx) => {
    px(ctx, 22, 20, 2, 22, '#78350f');
    px(ctx, 32, 20, 2, 22, '#78350f');
    px(ctx, 27, 16, 2, 25, '#92400e');
    px(ctx, 19, 14, 18, 14, '#451a03');
    px(ctx, 20, 15, 16, 12, '#f8fafc');
    px(ctx, 22, 17, 6, 5, '#ec4899');
    px(ctx, 28, 18, 6, 6, '#38bdf8');
    px(ctx, 23, 22, 8, 3, '#facc15');
  });

  // Creative Storage Shelf
  createPixelTexture(scene, 'furn_storage_shelf', 56, 52, (ctx) => {
    isoBox(ctx, 28, 40, 18, 9, 22, '#cbd5e1', '#64748b', '#94a3b8');
    px(ctx, 30, 21, 4, 4, '#f472b6');
    px(ctx, 35, 21, 5, 4, '#38bdf8');
    px(ctx, 30, 27, 10, 3, '#fb923c');
    px(ctx, 30, 33, 6, 4, '#a855f7');
    px(ctx, 37, 33, 4, 4, '#fde047');
  });

  // Snack / Drink Vending Machine
  createPixelTexture(scene, 'furn_vending', 56, 54, (ctx) => {
    isoBox(ctx, 28, 42, 15, 8, 28, '#1e3a8a', '#0f172a', '#1d4ed8');
    px(ctx, 30, 17, 10, 15, '#e0f2fe');
    px(ctx, 31, 19, 3, 3, '#ef4444');
    px(ctx, 35, 19, 3, 3, '#22c55e');
    px(ctx, 31, 23, 3, 3, '#f59e0b');
    px(ctx, 35, 23, 3, 3, '#3b82f6');
    px(ctx, 31, 27, 3, 3, '#a855f7');
    px(ctx, 35, 27, 3, 3, '#ec4899');
    px(ctx, 31, 35, 8, 3, '#020617');
  });

  // Trash Bin
  createPixelTexture(scene, 'furn_trash_bin', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 7, 4, 9, '#64748b', '#1e293b', '#334155');
    px(ctx, 24, 24, 8, 2, '#0f172a');
  });

  // Side Table with Binder & Mug
  createPixelTexture(scene, 'furn_side_table', 56, 48, (ctx) => {
    isoBox(ctx, 28, 36, 13, 7, 10, '#d97706', '#78350f', '#92400e');
    px(ctx, 22, 21, 7, 3, '#38bdf8');
    px(ctx, 31, 22, 3, 3, '#f8fafc');
  });

  // Pantry Mini Fridge
  createPixelTexture(scene, 'furn_mini_fridge', 56, 50, (ctx) => {
    isoBox(ctx, 28, 38, 13, 7, 17, '#f8fafc', '#94a3b8', '#cbd5e1');
    px(ctx, 29, 25, 10, 1, '#64748b');
    px(ctx, 37, 22, 1, 2, '#334155');
    px(ctx, 37, 28, 1, 3, '#334155');
  });
}

/**
 * Mendaftarkan seluruh tekstur pixel art buatan sendiri (karakter + furnitur).
 */
export function registerPixelArtTextures(scene) {
  registerCharacterTextures(scene);
  registerFurnitureTextures(scene);
}
