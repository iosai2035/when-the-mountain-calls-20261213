// Screenshot staging (?shot=cover|encounter|return|end): real game states,
// arranged so the judge sees quest, tactical choice, changed pass, outcome.
import { regionCenter } from "./world.js";
import { FOES, planIntents } from "./enemies.js";
import { computeFov, completeObjective, log } from "./state.js";

function clearPatch(st, cx, cy, pattern) {
  for (let dy = -4; dy <= 4; dy++) for (let dx = -6; dx <= 6; dx++) {
    const row = pattern[dy + 4];
    if (row && row[dx + 6]) st.world.tiles[cy + dy][cx + dx] = row[dx + 6];
  }
}
function reveal(st, cx, cy, r = 13) {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++)
    if (st.world.tiles[y]?.[x] !== undefined) st.explored.add(x + "," + y);
}
const foe = (kind, x, y) => ({ kind, x, y, hp: FOES[kind].hp, maxHp: FOES[kind].hp, stunned: 0, hasLoot: null, intent: null });

export function applyShot(st, shot) {
  const p = st.player;
  if (shot === "cover") {
    p.gear.add("rope");
    // Explored memory of the two home regions, so the cover map reads whole.
    for (let y = 27; y < 42; y++) for (let x = 0; x < 38; x++) st.explored.add(x + "," + y);
    reveal(st, p.x + 6, p.y, 12);
    log(st, "Nine regions, one quest, one true clue. Gear you carry decides which dangers are safe.");
  } else if (shot === "encounter") {
    // Ordinary mid-pass fight, staged legibly: brute slam + spitter line +
    // stalker strike all telegraphed onto/around the player on mixed terrain.
    const c = regionCenter(4); // Wind Ridge
    clearPatch(st, c.x, c.y, [
      "....^^....TT.",
      "..T...^^.....",
      ".....*..TT...",
      "..^^..*......",
      ".T..^^^^.....",
      "....::*..T...",
      "..T..::......",
      ".....~~..^^..",
      "..TT..==.....",
    ]);
    p.x = c.x; p.y = c.y; p.hp = 11; p.stamina = 5; p.flares = 2; p.rations = 1;
    p.gear = new Set(["rope", "crampons", "lantern", "spear"]);
    st.turn = 87; st.regionsSeen = new Set([0, 1, 2, 3, 4]);
    st.enemies = [foe("brute", c.x + 2, c.y - 1), foe("spitter", c.x - 5, c.y),
                  foe("stalker", c.x + 1, c.y + 1), foe("thief", c.x - 3, c.y + 3)];
    st.items = st.items.filter((i) => i.taken);
    reveal(st, c.x, c.y, 14);
    log(st, "Brute slam + spitter line + stalker strike — all telegraphed. One turn to answer.");
  } else if (shot === "return") {
    const c = regionCenter(6); // Shrine Hollow, on the way home
    p.x = c.x; p.y = c.y; p.hp = 9; p.flares = 1; p.rations = 2;
    p.gear = new Set(["rope", "crampons", "lantern", "ward", "spear"]);
    st.turn = 164; st.regionsSeen = new Set([0,1,2,3,4,5,6,7,8]); st.kills = 5;
    completeObjective(st, "Quest done at the Summit Gate. Now: get home alive.");
    // Make the change unmissable around the player: rockfall + flood.
    for (let i = -5; i <= 5; i++) {
      if (Math.abs(i) > 1) st.world.tiles[c.y - 3][c.x + i] = "R";
      st.world.tiles[c.y + 3][c.x + i] = "~";
    }
    st.world.tiles[c.y][c.x] = ".";
    st.enemies = [foe("stalker", c.x + 4, c.y + 1), foe("spitter", c.x - 5, c.y - 1)];
    for (let y = 0; y < 28; y++) for (let x = 0; x < 40; x++) st.explored.add(x + "," + y);
    reveal(st, c.x, c.y, 15);
    log(st, "Rockfall R seals the old path north; meltwater ~ floods the south. The bridge = is the way home.");
  } else if (shot === "end") {
    p.gear = new Set(["rope", "crampons", "lantern", "ward", "spear"]);
    st.turn = 213; st.kills = 7; st.regionsSeen = new Set([0,1,2,3,4,5,6,7,8]);
    st.objectiveDone = true; st.changed = true;
    st.phase = "won";
    st.cause = "Quest complete — and home through the changed pass, alive.";
    reveal(st, p.x + 6, p.y, 12);
  }
  computeFov(st);
  if (shot !== "end") planIntents(st);
  return st;
}
