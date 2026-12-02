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
  if (pose === 'work1' || pose === 'work2') {
    const typeShift = pose === 'work1' ? 0 : 1;
    // Seated typing arms reaching forward
    px(ctx, 4, 14 + typeShift, 3, 6, outline);
    px(ctx, 5, 15 + typeShift, 2, 4, appearance.shirt);
    px(ctx, 5, 19 + typeShift, 3, 2, appearance.skin);

    px(ctx, 17, 15 - typeShift, 3, 6, outline);
    px(ctx, 17, 16 - typeShift, 2, 4, appearance.shirt);
    px(ctx, 16, 20 - typeShift, 3, 2, appearance.skin);
  } else {
    const leftArmY = pose === 'walk1' ? 15 : pose === 'walk2' ? 13 : 14;
    const rightArmY = pose === 'walk1' ? 13 : pose === 'walk2' ? 15 : 14;
    px(ctx, 4, leftArmY + bobY, 3, 7, outline);
    px(ctx, 5, leftArmY + 1 + bobY, 2, 5, appearance.shirt);
    px(ctx, 5, leftArmY + 5 + bobY, 2, 2, appearance.skin);

    px(ctx, 17, rightArmY + bobY, 3, 7, outline);
    px(ctx, 17, rightArmY + 1 + bobY, 2, 5, appearance.shirt);
    px(ctx, 17, rightArmY + 5 + bobY, 2, 2, appearance.skin);
  }

  // Legs & shoes
  if (pose === 'work1' || pose === 'work2') {
    // Seated legs tucked forward
    px(ctx, 7, 22, 10, 5, outline);
    px(ctx, 8, 23, 3, 3, appearance.pants);
    px(ctx, 13, 23, 3, 3, appearance.pants);
    px(ctx, 8, 26, 3, 2, '#0f172a');
    px(ctx, 13, 26, 3, 2, '#0f172a');
  } else if (pose === 'idle') {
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
    for (const pose of ['idle', 'walk1', 'walk2', 'work1', 'work2']) {
      createPixelTexture(scene, `char_${emp.id}_${pose}`, 24, 34, (ctx) => {
        drawCharacterFrame(ctx, emp.appearance, pose);
      });
    }
  }
}

function drawDeskShadow(ctx, cx, baseY, rx, ry) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function registerFurnitureTextures(scene) {
  // Executive CEO Desk (64x56, baseY=42 -> 0.75)
  createPixelTexture(scene, 'furn_ceo_desk', 64, 56, (ctx) => {
    drawDeskShadow(ctx, 32, 42, 24, 10);
    isoBox(ctx, 32, 42, 25, 12, 14, '#b45309', '#78350f', '#92400e');
    // Widescreen Monitor
    px(ctx, 22, 13, 20, 11, '#0f172a');
    px(ctx, 23, 14, 18, 9, '#0ea5e9');
    px(ctx, 25, 16, 8, 2, '#e0f2fe');
    px(ctx, 25, 19, 12, 2, '#bae6fd');
    px(ctx, 31, 24, 2, 3, '#475569');
    // Keyboard, mousepad, nameplate & mug
    px(ctx, 24, 28, 12, 3, '#1e293b');
    px(ctx, 38, 28, 4, 3, '#334155');
    px(ctx, 37, 23, 7, 2, '#fbbf24');
    px(ctx, 16, 25, 3, 4, '#f8fafc');
  });

  // Standard PC Desk (Researcher Workstation, 64x56)
  createPixelTexture(scene, 'furn_desk_pc', 64, 56, (ctx) => {
    drawDeskShadow(ctx, 32, 42, 23, 9);
    isoBox(ctx, 32, 42, 23, 11, 13, '#cbd5e1', '#64748b', '#94a3b8');
    // PC Tower on right side
    isoBox(ctx, 48, 37, 5, 3, 10, '#334155', '#0f172a', '#1e293b');
    px(ctx, 49, 29, 2, 1, '#38bdf8');
    // Monitor with chart bars
    px(ctx, 23, 14, 18, 10, '#0f172a');
    px(ctx, 24, 15, 16, 8, '#0c4a6e');
    px(ctx, 26, 19, 3, 3, '#38bdf8');
    px(ctx, 30, 17, 3, 5, '#7dd3fc');
    px(ctx, 34, 18, 4, 4, '#fbbf24');
    px(ctx, 31, 24, 2, 3, '#334155');
    // Keyboard, mouse & research stack
    px(ctx, 25, 28, 11, 3, '#1e293b');
    px(ctx, 38, 28, 3, 2, '#0f172a');
    px(ctx, 15, 25, 7, 3, '#f8fafc');
    px(ctx, 16, 23, 6, 2, '#38bdf8');
  });

  // Dual Monitor Dev Desk (64x56)
  createPixelTexture(scene, 'furn_desk_dual', 64, 56, (ctx) => {
    drawDeskShadow(ctx, 32, 42, 24, 10);
    isoBox(ctx, 32, 42, 24, 12, 13, '#475569', '#1e293b', '#334155');
    // PC Tower with green/cyan RGB strip
    isoBox(ctx, 49, 37, 5, 3, 11, '#1e293b', '#020617', '#0f172a');
    px(ctx, 49, 28, 1, 7, '#10b981');
    // Left Monitor (code)
    px(ctx, 17, 13, 14, 10, '#020617');
    px(ctx, 18, 14, 12, 8, '#064e3b');
    px(ctx, 19, 15, 7, 1, '#34d399');
    px(ctx, 19, 17, 10, 1, '#a7f3d0');
    px(ctx, 19, 19, 6, 1, '#34d399');
    // Right Monitor (terminal/logs)
    px(ctx, 33, 13, 14, 10, '#020617');
    px(ctx, 34, 14, 12, 8, '#0f172a');
    px(ctx, 35, 15, 8, 1, '#38bdf8');
    px(ctx, 35, 17, 9, 1, '#93c5fd');
    px(ctx, 35, 19, 5, 1, '#fbbf24');
    // Mechanical Keyboard, Mouse & Mug
    px(ctx, 24, 27, 13, 3, '#0f172a');
    px(ctx, 25, 28, 11, 1, '#34d399');
    px(ctx, 39, 27, 3, 2, '#1e293b');
    px(ctx, 15, 26, 3, 3, '#f8fafc');
  });

  // Creative Desk (64x56)
  createPixelTexture(scene, 'furn_desk_creative', 64, 56, (ctx) => {
    drawDeskShadow(ctx, 32, 42, 23, 9);
    isoBox(ctx, 32, 42, 23, 11, 13, '#e2e8f0', '#94a3b8', '#cbd5e1');
    // Color Monitor
    px(ctx, 22, 13, 18, 11, '#1e1b4b');
    px(ctx, 23, 14, 16, 9, '#ec4899');
    px(ctx, 25, 16, 5, 5, '#fde047');
    px(ctx, 31, 15, 6, 6, '#38bdf8');
    px(ctx, 30, 24, 2, 2, '#475569');
    // Drawing tablet + keyboard + palette
    px(ctx, 24, 27, 12, 4, '#1e293b');
    px(ctx, 25, 28, 10, 2, '#475569');
    px(ctx, 40, 25, 6, 4, '#fb923c');
    px(ctx, 16, 26, 5, 3, '#a855f7');
  });

  // Ergonomic Swivel Work Chair (walkable, 48x44, baseY=33 -> 0.75)
  createPixelTexture(scene, 'furn_work_chair', 48, 44, (ctx) => {
    // Wheeled star base
    px(ctx, 18, 32, 12, 2, '#1e293b');
    px(ctx, 23, 29, 2, 4, '#475569');
    // Cushion seat
    isoBox(ctx, 24, 29, 10, 5, 4, '#334155', '#0f172a', '#1e293b');
    // Tall ergonomic backrest
    isoBox(ctx, 22, 24, 7, 3, 10, '#475569', '#0f172a', '#334155');
    px(ctx, 20, 16, 4, 5, '#3b82f6');
  });

  // Conference Room Chair (walkable, 44x40, baseY=30 -> 0.75)
  createPixelTexture(scene, 'furn_meeting_chair', 44, 40, (ctx) => {
    px(ctx, 17, 29, 10, 2, '#1e293b');
    px(ctx, 21, 26, 2, 3, '#475569');
    isoBox(ctx, 22, 26, 9, 4, 4, '#4f46e5', '#312e81', '#4338ca');
    isoBox(ctx, 20, 22, 6, 3, 7, '#6366f1', '#312e81', '#4338ca');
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
