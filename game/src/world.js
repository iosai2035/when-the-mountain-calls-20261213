// The pass: nine regions in a 3x3 snake, foothills (SW) to summit gate (NE).
import { Rng } from "./rng.js";

export const RW = 18, RH = 14, W = RW * 3, H = RH * 3;
// Path order of region grid cells [col,row]: start bottom-left, summit top-right.
export const PATH = [[0,2],[1,2],[2,2],[2,1],[1,1],[0,1],[0,0],[1,0],[2,0]];
export const REGIONS = [
  { name: "Pine Foothills", biome: "pine",   note: "Pines give cover. The gate home is here." },
  { name: "Scree Slope",    biome: "scree",  note: "Loose stone (:) slips without a rope." },
  { name: "Tarn Lake",      biome: "lake",   note: "A bridge (=) chokes the crossing." },
  { name: "Icefall",        biome: "ice",    note: "Ice (*) slides you without crampons." },
  { name: "Wind Ridge",     biome: "ridge",  note: "High ground (^) hits harder, guards better." },
  { name: "Dark Cave",      biome: "cave",   note: "Dark (%) shrinks sight without a lantern." },
  { name: "Shrine Hollow",  biome: "shrine", note: "Old stones. A ward charm blunts curses." },
  { name: "Beast Den",      biome: "den",    note: "Bones and claw-marks. A spear helps here." },
  { name: "Summit Gate",    biome: "summit", note: "The top of the pass. Your quest ends here." },
];
export const GEAR = {
  rope:     { glyph: "r", name: "Rope",        fx: "scree/cliffs safe; [R] pull a foe" },
  crampons: { glyph: "c", name: "Crampons",    fx: "no slide on ice, full damage there" },
  lantern:  { glyph: "l", name: "Lantern",     fx: "sight stays wide in the dark cave" },
  ward:     { glyph: "w", name: "Ward charm",  fx: "curse & spit damage halved" },
  spear:    { glyph: "/", name: "Spear",       fx: "+2 damage vs brutes & the beast" },
  flare:    { glyph: "!", name: "Flare",       fx: "[F] blind every foe within 3" },
  ration:   { glyph: "+", name: "Ration",      fx: "[Shift+E] eat: +5 HP" },
};
const BLOCKED = new Set(["#", "R"]);
export const walkable = (ch) => !BLOCKED.has(ch);
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export function regionIndexAt(x, y) {
  const c = Math.min(2, Math.floor(x / RW)), r = Math.min(2, Math.floor(y / RH));
  return PATH.findIndex(([pc, pr]) => pc === c && pr === r);
}
export const regionCenter = (i) => ({ x: PATH[i][0] * RW + (RW >> 1), y: PATH[i][1] * RH + (RH >> 1) });

function fillRegion(tiles, rng, idx) {
  const [c, r] = PATH[idx], biome = REGIONS[idx].biome;
  const base = { pine: ",", scree: ":", lake: ",", ice: "*", ridge: "^", cave: "%",
                 shrine: ".", den: ".", summit: "^" }[biome];
  for (let y = r * RH; y < (r + 1) * RH; y++)
    for (let x = c * RW; x < (c + 1) * RW; x++) {
      let ch = base;
      const roll = rng.next();
      if (biome === "pine") ch = roll < 0.30 ? "T" : roll < 0.36 ? "^" : ",";
      if (biome === "scree") ch = roll < 0.18 ? "#" : roll < 0.30 ? "^" : ":";
      if (biome === "lake") ch = roll < 0.22 ? "T" : ",";
      if (biome === "ice") ch = roll < 0.16 ? "#" : roll < 0.24 ? "^" : "*";
      if (biome === "ridge") ch = roll < 0.20 ? "#" : roll < 0.62 ? "^" : ".";
      if (biome === "cave") ch = roll < 0.34 ? "#" : "%";
      if (biome === "shrine") ch = roll < 0.14 ? "T" : roll < 0.20 ? "^" : ".";
      if (biome === "den") ch = roll < 0.20 ? "#" : roll < 0.30 ? ":" : ".";
      if (biome === "summit") ch = roll < 0.18 ? "#" : roll < 0.55 ? "^" : "*";
      tiles[y][x] = ch;
    }
  if (biome === "lake") { // tarn blob + one bridge choke point
    const ctr = regionCenter(idx);
    for (let y = ctr.y - 5; y <= ctr.y + 5; y++)
      for (let x = ctr.x - 6; x <= ctr.x + 6; x++) {
        const d = ((x - ctr.x) / 6) ** 2 + ((y - ctr.y) / 5) ** 2;
        if (d < 1 && inBounds(x, y)) tiles[y][x] = "~";
      }
    for (let x = ctr.x - 7; x <= ctr.x + 7; x++) tiles[ctr.y][x] = "=";
  }
  if (biome === "shrine") { // ring of standing stones
    const ctr = regionCenter(idx);
    for (let a = 0; a < 8; a++) {
      const x = ctr.x + Math.round(Math.cos(a * Math.PI / 4) * 4);
      const y = ctr.y + Math.round(Math.sin(a * Math.PI / 4) * 3);
      tiles[y][x] = "^";
    }
  }
}

function carve(tiles, x0, y0, x1, y1, ch = ".", width = 2) {
  let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 400) {
    for (let dy = 0; dy < width; dy++) for (let dx = 0; dx < width; dx++)
      if (inBounds(x + dx, y + dy)) tiles[y + dy][x + dx] = ch;
    if (x !== x1 && (y === y1 || Math.abs(x1 - x) >= Math.abs(y1 - y))) x += Math.sign(x1 - x);
    else y += Math.sign(y1 - y);
  }
  tiles[y1][x1] = ch;
}

export function generateWorld(seedStr) {
  const rng = new Rng(seedStr + ":world");
  const tiles = Array.from({ length: H }, () => Array(W).fill("#"));
  for (let i = 0; i < 9; i++) fillRegion(tiles, rng, i);
  // Main pass: wide carved path region to region along the snake.
  for (let i = 0; i < 8; i++) {
    const a = regionCenter(i), b = regionCenter(i + 1);
    carve(tiles, a.x, a.y, b.x, b.y, ".", 2);
  }
  // Dangerous shortcuts between every grid neighbour (never soft-locked):
  // hazard-surfaced, single width — gear makes them safe, nerve makes them fast.
  const hazard = { 1: ":", 3: "*", 5: "%", 4: "^" };
  for (let i = 0; i < 9; i++) for (let j = i + 1; j < 9; j++) {
    const [cx, cy] = PATH[i], [dx, dy] = PATH[j];
    if (Math.abs(cx - dx) + Math.abs(cy - dy) !== 1 || Math.abs(i - j) === 1) continue;
    const a = regionCenter(i), b = regionCenter(j);
    carve(tiles, a.x, a.y, b.x, b.y, hazard[j] ?? ":", 1);
  }
  // Clear a camp at every region centre so each biome reads at a glance.
  for (let i = 0; i < 9; i++) {
    const c = regionCenter(i);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++)
      if (tiles[c.y + dy][c.x + dx] === "#") tiles[c.y + dy][c.x + dx] = ".";
  }
  const start = regionCenter(0); start.x -= 4;
  tiles[start.y][start.x] = "G";
  const summit = regionCenter(8);
  return { tiles, start, summit, rng };
}

export function findSpot(tiles, rng, regionIdx, avoid = []) {
  const [c, r] = PATH[regionIdx];
  for (let tries = 0; tries < 300; tries++) {
    const x = c * RW + rng.int(1, RW - 2), y = r * RH + rng.int(1, RH - 2);
    if (!walkable(tiles[y][x]) || tiles[y][x] === "~") continue;
    if (avoid.some((p) => Math.abs(p.x - x) + Math.abs(p.y - y) < 4)) continue;
    return { x, y };
  }
  return regionCenter(regionIdx);
}
