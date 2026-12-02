import { CORRIDOR_PROPS, CORRIDOR_ROWS, GRID_COLS, GRID_ROWS, ROOMS } from '../data/officeConfig.js';

export function tileKey(col, row) {
  return `${col},${row}`;
}

/**
 * Mengecek apakah tile merupakan dinding atau sekat ruangan.
 */
export function isWallTile(col, row) {
  if (col <= 0 || col >= GRID_COLS - 1 || row <= 0) {
    return true;
  }

  const isDoor = ROOMS.some((room) =>
    room.doorTiles.some((door) => door.col === col && door.row === row)
  );
  if (isDoor) return false;

  if (row === 7 || row === 10) {
    return true;
  }

  if ((col === 7 || col === 14) && !CORRIDOR_ROWS.includes(row)) {
    return true;
  }

  return false;
}

/**
 * Membangun grid 2D boolean (true = dapat dilalui karakter, false = dinding/furnitur).
 */
export function buildWalkableGrid() {
  const grid = Array.from({ length: GRID_ROWS }, (_, row) =>
    Array.from({ length: GRID_COLS }, (_, col) => !isWallTile(col, row))
  );

  for (const room of ROOMS) {
    for (const item of room.furniture) {
      if (item.row >= 0 && item.row < GRID_ROWS && item.col >= 0 && item.col < GRID_COLS) {
        grid[item.row][item.col] = false;
      }
    }
  }

  for (const prop of CORRIDOR_PROPS) {
    if (prop.row >= 0 && prop.row < GRID_ROWS && prop.col >= 0 && prop.col < GRID_COLS) {
      grid[prop.row][prop.col] = false;
    }
  }

  return grid;
}

const DIRECTIONS = [
  { dc: 1, dr: 0 },
  { dc: -1, dr: 0 },
  { dc: 0, dr: 1 },
  { dc: 0, dr: -1 },
];

/**
 * Pathfinding A* 4-arah yang ringan untuk lantai kantor satu tingkat.
 * Mengembalikan daftar langkah { col, row } tidak termasuk titik awal.
 */
export function findPath(grid, start, goal) {
  if (!start || !goal) return [];
  if (start.col === goal.col && start.row === goal.row) return [];
  if (
    goal.row < 0 ||
    goal.row >= GRID_ROWS ||
    goal.col < 0 ||
    goal.col >= GRID_COLS ||
    !grid[goal.row][goal.col]
  ) {
    return [];
  }

  const startK = tileKey(start.col, start.row);
  const goalK = tileKey(goal.col, goal.row);

  const open = [{ col: start.col, row: start.row, g: 0, f: Math.abs(goal.col - start.col) + Math.abs(goal.row - start.row) }];
  const cameFrom = new Map();
  const gScore = new Map([[startK, 0]]);
  const closed = new Set();

  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i += 1) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }

    const current = open.splice(bestIdx, 1)[0];
    const currentK = tileKey(current.col, current.row);

    if (currentK === goalK) {
      const path = [];
      let traceK = goalK;
      let traceNode = { col: goal.col, row: goal.row };
      while (traceK !== startK) {
        path.unshift(traceNode);
        traceNode = cameFrom.get(traceK);
        if (!traceNode) break;
        traceK = tileKey(traceNode.col, traceNode.row);
      }
      return path;
    }

    closed.add(currentK);

    for (const dir of DIRECTIONS) {
      const nc = current.col + dir.dc;
      const nr = current.row + dir.dr;
      if (nr < 0 || nr >= GRID_ROWS || nc < 0 || nc >= GRID_COLS) continue;
      if (!grid[nr][nc]) continue;

      const neighborK = tileKey(nc, nr);
      if (closed.has(neighborK)) continue;

      const tentativeG = current.g + 1;
      const prevG = gScore.get(neighborK);
      if (prevG === undefined || tentativeG < prevG) {
        cameFrom.set(neighborK, { col: current.col, row: current.row });
        gScore.set(neighborK, tentativeG);
        const h = Math.abs(goal.col - nc) + Math.abs(goal.row - nr);
        const existing = open.find((item) => item.col === nc && item.row === nr);
        if (existing) {
          existing.g = tentativeG;
          existing.f = tentativeG + h;
        } else {
          open.push({ col: nc, row: nr, g: tentativeG, f: tentativeG + h });
        }
      }
    }
  }

  return [];
}

/**
 * Memilih tile kosong dari daftar kandidat agar karakter tidak bertumpuk permanen.
 */
export function findNearestAvailableTile(grid, preferredTiles, reservedKeys, fallbackTile) {
  for (const tile of preferredTiles) {
    const key = tileKey(tile.col, tile.row);
    if (grid[tile.row]?.[tile.col] && !reservedKeys.has(key)) {
      return { col: tile.col, row: tile.row };
    }
  }
  if (fallbackTile && grid[fallbackTile.row]?.[fallbackTile.col]) {
    return { col: fallbackTile.col, row: fallbackTile.row };
  }
  return null;
}
