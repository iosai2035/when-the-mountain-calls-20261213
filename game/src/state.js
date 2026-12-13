// Run state + turn rules: quest, gear gates, return-journey transformation.
import { Rng } from "./rng.js";
import { generateWorld, findSpot, regionCenter, regionIndexAt, REGIONS, GEAR, walkable, inBounds } from "./world.js";
import { FOES, planIntents, executeIntents, foeAt, tileOf } from "./enemies.js";

export const QUESTS = {
  relic: { title: "Recover the Sun Relic", glyph: "Ω",
    text: "Take the Sun Relic Ω from the Summit Gate, then return to the home gate G." },
  curse: { title: "Break the Pass Curse", glyph: "†",
    text: "Shatter the curse-stone † at the Summit Gate, then return to the home gate G." },
  beast: { title: "Drive Out the Pass Beast", glyph: "B",
    text: "Kill the Pass Beast B at the Summit Gate, then return to the home gate G." },
};
const CLUES = {
  relic: "TRUE CLUE: cairn arrow NE — Relic Ω at the Summit Gate (9/9), above the Beast Den.",
  curse: "TRUE CLUE: cold wind NE — curse-stone † at the Summit Gate (9/9). Ward charm halves its bite.",
  beast: "TRUE CLUE: claw-marks NE — Beast B at the Summit Gate (9/9). Bring the spear.",
};
const ITEM_PLAN = [ // [gear, region] — found before the danger it answers
  ["rope", 0], ["flare", 1], ["crampons", 2], ["ration", 2], ["lantern", 4],
  ["flare", 4], ["ward", 5], ["spear", 6], ["ration", 6],
];
const FOE_PLAN = [[1,"stalker"],[2,"spitter"],[2,"thief"],[3,"stalker"],[3,"spitter"],
  [4,"brute"],[5,"stalker"],[5,"spitter"],[6,"thief"],[6,"brute"],[7,"brute"],[7,"stalker"],[8,"spitter"]];

export function createGame(seedStr) {
  const world = generateWorld(seedStr);
  const rng = new Rng(seedStr + ":run");
  const questKind = rng.pick(["relic", "curse", "beast"]);
  const st = {
    seed: seedStr, world, rng, questKind, phase: "out", turn: 0,
    player: { x: world.start.x + 1, y: world.start.y, hp: 14, maxHp: 14, stamina: 6, maxStamina: 6,
              gear: new Set(), flares: 1, rations: 1, braced: false },
    enemies: [], items: [], log: [], explored: new Set(), visible: new Set(),
    objective: { ...world.summit }, objectiveDone: false, regionsSeen: new Set([0]),
    kills: 0, cause: "", changed: false,
  };
  for (const [kind, region] of ITEM_PLAN) {
    const spot = findSpot(world.tiles, rng, region, [st.player]);
    st.items.push({ kind, ...spot, taken: false });
  }
  for (const [region, kind] of FOE_PLAN) {
    const spot = findSpot(world.tiles, rng, region, [st.player, regionCenter(region)]);
    st.enemies.push({ kind, ...spot, hp: FOES[kind].hp, maxHp: FOES[kind].hp, stunned: 0, hasLoot: null, intent: null });
  }
  if (questKind === "beast")
    st.enemies.push({ kind: "beast", x: world.summit.x, y: world.summit.y, hp: FOES.beast.hp,
      maxHp: FOES.beast.hp, stunned: 0, hasLoot: null, intent: null });
  log(st, `Seed ${seedStr}. ${QUESTS[questKind].title}.`);
  log(st, CLUES[questKind]);
  log(st, "Red tiles = where foes strike NEXT turn. Move, brace, shove or flare — your call.");
  computeFov(st); planIntents(st);
  return st;
}
export function log(st, msg) { st.log.push(msg); if (st.log.length > 40) st.log.shift(); }
export const questOf = (st) => QUESTS[st.questKind];
export const clueOf = (st) => st.objectiveDone
  ? "TRUE CLUE: home gate G lies SW in the Pine Foothills (region 1/9) — but the pass has changed."
  : CLUES[st.questKind];
export const regionOf = (st) => regionIndexAt(st.player.x, st.player.y);

export function computeFov(st) {
  const p = st.player, here = tileOf(st, p.x, p.y);
  let radius = 9;
  if ((here === "%" || regionOf(st) === 5) && !p.gear.has("lantern")) radius = 4;
  if (p.gear.has("lantern")) radius = 10;
  st.visible = new Set();
  for (let y = p.y - radius; y <= p.y + radius; y++)
    for (let x = p.x - radius; x <= p.x + radius; x++) {
      if (!inBounds(x, y) || Math.hypot(x - p.x, y - p.y) > radius) continue;
      const steps = Math.max(Math.abs(x - p.x), Math.abs(y - p.y), 1);
      let blocked = false;
      for (let i = 1; i < steps; i++) {
        const tx = Math.round(p.x + (x - p.x) * i / steps), ty = Math.round(p.y + (y - p.y) * i / steps);
        if (tileOf(st, tx, ty) === "#") { blocked = true; break; }
      }
      if (!blocked) { st.visible.add(x + "," + y); st.explored.add(x + "," + y); }
    }
}

function hurtPlayer(st, raw, source) {
  const p = st.player; let dmg = raw;
  if (p.braced) dmg = Math.ceil(dmg / 2);
  if (tileOf(st, p.x, p.y) === "^") dmg = Math.max(0, dmg - 1);
  if (tileOf(st, p.x, p.y) === "T" && source.includes("venom")) dmg = 0;
  if (p.gear.has("ward") && (source.includes("venom") || source.includes("curse"))) dmg = Math.ceil(dmg / 2);
  p.hp -= dmg;
  log(st, `${source} hits you for ${dmg}${p.braced ? " (braced)" : ""}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0) { st.phase = "dead"; st.cause = `Slain by ${source} in ${REGIONS[regionOf(st)].name}.`; }
}

function finishTurn(st) {
  if (st.phase === "won" || st.phase === "dead") return;
  executeIntents(st, (d, s) => hurtPlayer(st, d, s), (m) => log(st, m));
  st.player.braced = false;
  // Return-journey wind: every 7th turn a gust shoves you one tile east
  // (a rope anchors you). The changed pass keeps making decisions for you.
  if (st.changed && st.turn % 7 === 6 && st.phase === "return") {
    const p = st.player;
    if (p.gear.has("rope")) log(st, "Wind gust! Your rope anchors you.");
    else if (walkable(tileOf(st, p.x + 1, p.y)) && !foeAt(st, p.x + 1, p.y)) {
      p.x += 1; log(st, "Wind gust shoves you east! (A rope would anchor you.)"); checkTile(st);
    }
  }
  st.player.stamina = Math.min(st.player.maxStamina, st.player.stamina + 1);
  st.turn++;
  st.regionsSeen.add(regionOf(st));
  computeFov(st); planIntents(st);
}

function checkTile(st) {
  const p = st.player, ch = tileOf(st, p.x, p.y);
  for (const it of st.items) {
    if (!it.taken && it.x === p.x && it.y === p.y) {
      it.taken = true;
      if (it.kind === "flare") p.flares++;
      else if (it.kind === "ration") p.rations++;
      else p.gear.add(it.kind);
      log(st, `Picked up ${GEAR[it.kind].name} — ${GEAR[it.kind].fx}.`);
    }
  }
  if (!st.objectiveDone && st.questKind !== "beast" && p.x === st.objective.x && p.y === st.objective.y) {
    if (st.questKind === "curse" && !p.gear.has("ward")) hurtPlayer(st, 4, "curse backlash");
    else if (st.questKind === "curse") hurtPlayer(st, 1, "curse backlash (ward charm)");
    completeObjective(st, st.questKind === "relic" ? "You lift the Sun Relic Ω. It is warm." : "The curse-stone † shatters. The wind changes.");
  }
  if (st.objectiveDone && ch === "G") {
    st.phase = "won"; st.cause = `${QUESTS[st.questKind].title} — done, and home alive.`;
  }
}

export function completeObjective(st, msg) {
  if (st.objectiveDone) return;
  st.objectiveDone = true; st.phase = "return";
  log(st, msg);
  transformReturn(st);
}
export function transformReturn(st) {
  // Backtracking shows a CHANGED pass: rockfall seals old shortcuts,
  // meltwater floods the low ground, fresh beasts move in, wind rises.
  const t = st.world.tiles, rng = st.rng;
  let rock = 0, flood = 0;
  for (let y = 0; y < t.length; y++) for (let x = 0; x < t[0].length; x++) {
    const region = regionIndexAt(x, y);
    if (t[y][x] === ":" && region >= 3 && rng.chance(0.30) && rock < 60) { t[y][x] = "R"; rock++; }
    if ((t[y][x] === "," || t[y][x] === ".") && region <= 2 && rng.chance(0.10) && flood < 70) { t[y][x] = "~"; flood++; }
    if (t[y][x] === "*" && region >= 3 && rng.chance(0.18)) t[y][x] = "~";
  }
  // Never seal the player or the home gate.
  t[st.world.start.y][st.world.start.x] = "G";
  t[st.player.y][st.player.x] = ".";
  for (const kind of ["stalker", "brute", "spitter"]) {
    const spot = findSpot(t, rng, rng.int(2, 6), [st.player]);
    st.enemies.push({ kind, ...spot, hp: FOES[kind].hp, maxHp: FOES[kind].hp, stunned: 0, hasLoot: null, intent: null });
  }
  st.changed = true;
  log(st, `⚠ THE PASS HAS CHANGED: rockfall R seals ${rock} old paths, meltwater ~ floods ${flood} low tiles, fresh beasts prowl. Get home to G.`);
}

function attackFoe(st, foe) {
  const p = st.player;
  let dmg = 2;
  if (tileOf(st, p.x, p.y) === "^") dmg += 1;
  if (p.gear.has("spear") && (foe.kind === "brute" || foe.kind === "beast")) dmg += 2;
  if (tileOf(st, p.x, p.y) === "*" && !p.gear.has("crampons")) { dmg = 1; log(st, "You slip on ice without crampons — weak hit."); }
  foe.hp -= dmg;
  log(st, `You hit the ${FOES[foe.kind].name} for ${dmg} (HP ${Math.max(0, foe.hp)}/${foe.maxHp}).`);
  if (foe.hp <= 0) {
    st.kills++;
    log(st, `The ${FOES[foe.kind].name} falls.`);
    if (foe.hasLoot === "flare") { p.flares++; log(st, "Recovered your flare."); }
    if (foe.hasLoot === "ration") { p.rations++; log(st, "Recovered your ration."); }
    if (foe.kind === "beast") completeObjective(st, "The Pass Beast is driven out. The pass exhales — then shifts.");
  }
}

export function playerMove(st, dx, dy) {
  if (st.phase === "won" || st.phase === "dead") return;
  const p = st.player, nx = p.x + dx, ny = p.y + dy;
  const foe = foeAt(st, nx, ny);
  if (foe) { attackFoe(st, foe); finishTurn(st); return; }
  if (!inBounds(nx, ny) || !walkable(tileOf(st, nx, ny))) { log(st, "Rock blocks you. Find another way — shortcuts exist."); return; }
  p.x = nx; p.y = ny;
  const ch = tileOf(st, nx, ny);
  if (ch === "*" && !p.gear.has("crampons")) { // slide one extra tile
    const sx = nx + dx, sy = ny + dy;
    if (inBounds(sx, sy) && walkable(tileOf(st, sx, sy)) && !foeAt(st, sx, sy)) {
      p.x = sx; p.y = sy; log(st, "Ice! You slide an extra tile (crampons would hold).");
    }
  }
  if (ch === ":" && !p.gear.has("rope")) {
    p.stamina = Math.max(0, p.stamina - 1);
    if (st.rng.chance(0.25)) hurtPlayer(st, 1, "scree slip");
    else log(st, "Scree shifts underfoot (-1 stamina; a rope makes it safe).");
  }
  if (ch === "~") { p.stamina = Math.max(0, p.stamina - 1); log(st, "Cold meltwater saps stamina."); }
  checkTile(st); finishTurn(st);
}
export function playerWait(st) { log(st, "You wait, watching the red tiles."); checkTile(st); finishTurn(st); }
export function playerBrace(st) {
  st.player.braced = true;
  st.player.stamina = Math.min(st.player.maxStamina, st.player.stamina + 2);
  log(st, "You brace behind your pack: incoming damage halved this turn.");
  finishTurn(st);
}
export function playerFlare(st) {
  const p = st.player;
  if (p.flares <= 0) { log(st, "No flares left."); return; }
  p.flares--;
  let n = 0;
  for (const e of st.enemies)
    if (e.hp > 0 && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 3) { e.stunned = 1; n++; }
  log(st, `Flare! ${n} foe(s) blinded — their telegraphed attacks are cancelled.`);
  finishTurn(st);
}
export function playerEat(st) {
  const p = st.player;
  if (p.rations <= 0) { log(st, "No rations left."); return; }
  if (p.hp >= p.maxHp) { log(st, "Already full HP — save the ration."); return; }
  p.rations--; p.hp = Math.min(p.maxHp, p.hp + 5);
  log(st, `You eat a ration. HP ${p.hp}/${p.maxHp}.`);
  finishTurn(st);
}
export function playerShove(st, dx, dy) {
  const p = st.player, foe = foeAt(st, p.x + dx, p.y + dy);
  if (!foe) { log(st, "Nothing there to shove."); return; }
  if (p.stamina < 2) { log(st, "Too winded to shove (needs 2 stamina). Brace or wait."); return; }
  p.stamina -= 2;
  let moved = 0;
  for (let i = 0; i < 2; i++) {
    const nx = foe.x + dx, ny = foe.y + dy;
    if (!inBounds(nx, ny) || !walkable(tileOf(st, nx, ny)) || foeAt(st, nx, ny)) break;
    foe.x = nx; foe.y = ny; moved++;
  }
  const ground = tileOf(st, foe.x, foe.y);
  if (["*", "~", ":"].includes(ground)) { foe.hp -= 2; log(st, `Shoved into ${ground === "*" ? "ice" : ground === "~" ? "meltwater" : "scree"}! +2 hazard damage.`); }
  else log(st, `You shove the ${FOES[foe.kind].name} back ${moved} tile(s) — out of its own telegraph.`);
  if (foe.hp <= 0) { st.kills++; log(st, `The ${FOES[foe.kind].name} falls.`); if (foe.kind === "beast") completeObjective(st, "The Beast is driven out."); }
  finishTurn(st);
}
export function playerRopePull(st) {
  const p = st.player;
  if (!p.gear.has("rope")) { log(st, "You have no rope yet (check the foothills)."); return; }
  const near = st.enemies.filter((e) => e.hp > 0)
    .sort((a, b) => Math.abs(a.x - p.x) + Math.abs(a.y - p.y) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)))[0];
  if (!near || Math.abs(near.x - p.x) + Math.abs(near.y - p.y) > 3) { log(st, "No foe within rope range (3)."); return; }
  const dx = Math.sign(p.x - near.x), dy = Math.sign(p.y - near.y);
  const nx = near.x + dx, ny = near.y + dy;
  if (walkable(tileOf(st, nx, ny)) && !foeAt(st, nx, ny) && !(nx === p.x && ny === p.y)) { near.x = nx; near.y = ny; }
  near.intent = { kind: "stunned", tiles: [], text: "Rope-dragged off balance — telegraph cancelled." };
  log(st, `Rope-pull! The ${FOES[near.kind].name} stumbles toward you, its telegraph ruined.`);
  finishTurn(st);
}
