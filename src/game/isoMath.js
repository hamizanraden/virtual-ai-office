import { ROOMS, TILE_H, TILE_W } from '../data/officeConfig.js';

/**
 * Mengubah koordinat grid (col, row) menjadi koordinat layar isometrik (x, y) pada pusat tile.
 */
export function gridToIso(col, row, originX = 0, originY = 0) {
  const x = originX + (col - row) * (TILE_W / 2);
  const y = originY + (col + row) * (TILE_H / 2);
  return { x, y };
}

/**
 * Mengubah koordinat dunia isometrik (worldX, worldY) kembali ke indeks grid (col, row).
 */
export function isoToGrid(worldX, worldY, originX = 0, originY = 0) {
  const dx = worldX - originX;
  const dy = worldY - originY;
  const halfW = TILE_W / 2;
  const halfH = TILE_H / 2;

  const col = Math.round((dx / halfW + dy / halfH) / 2);
  const row = Math.round((dy / halfH - dx / halfW) / 2);
  return { col, row };
}

/**
 * Mencari ruangan yang memiliki tile (col, row).
 */
export function getRoomAtTile(col, row) {
  return (
    ROOMS.find((room) => {
      const { minCol, maxCol, minRow, maxRow } = room.bounds;
      return col >= minCol && col <= maxCol && row >= minRow && row <= maxRow;
    }) || null
  );
}

/**
 * Mencari titik kursi kerja (workSpot) pada tile (col, row) bila ada.
 */
export function getWorkSpotAtTile(col, row) {
  for (const room of ROOMS) {
    const spot = room.workSpots.find((item) => item.col === col && item.row === row);
    if (spot) return spot;
  }
  return null;
}

/**
 * Menghitung depth rendering isometrik agar objek di depan menutupi objek di belakang dengan rapi.
 */
export function getDepthForTile(col, row, layerOffset = 0) {
  return (col + row) * 10 + layerOffset;
}
