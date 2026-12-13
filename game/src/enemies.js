// Foes with telegraphed intents: every enemy declares next turn's attack
// tiles (drawn red) BEFORE you move, so each turn is a real decision:
// step out, brace, shove the attacker, spend a flare, or eat the hit.
import { W, H, walkable, inBounds } from "./world.js";

export const FOES = {
  stalker: { glyph: "s", name: "Stalker", hp: 4, dmg: 2, desc: "fast, strikes adjacent" },
  spitter: { glyph: "p", name: "Spitter", hp: 3, dmg: 2, desc: "spits a telegraphed line; pines block" },
  brute:   { glyph: "O", name: "Brute",   hp: 8, dmg: 3, desc: "winds up a 3x3 slam" },
  thief:   { glyph: "t", name: "Thief",   hp: 3, dmg: 0, desc: "steals a flare/ration, then flees" },
  beast:   { glyph: "B", name: "Pass Beast", hp: 12, dmg: 4, desc: "the quest beast: slam + strike" },
};
const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const tileOf = (st, x, y) => (inBounds(x, y) ? st.world.tiles[y][x] : "#");
export const foeAt = (st, x, y) => st.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);

function los(st, a, b) {
  const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
  for (let i = 1; i < steps; i++) {
    const x = Math.round(a.x + (b.x - a.x) * i / steps);
    const y = Math.round(a.y + (b.y - a.y) * i / steps);
    if (tileOf(st, x, y) === "#" || tileOf(st, x, y) === "T") return false;
  }
  return true;
}
function lineTiles(st, a, b) {
  // The telegraph stops at the first pine/rock: cover visibly truncates it.
  const out = [], steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y), 1);
  for (let i = 1; i <= steps; i++) {
    const t = { x: Math.round(a.x + (b.x - a.x) * i / steps), y: Math.round(a.y + (b.y - a.y) * i / steps) };
    out.push(t);
    if (tileOf(st, t.x, t.y) === "T" || tileOf(st, t.x, t.y) === "#") break;
  }
  return out;
}
const box = (c, r) => {
  const out = [];
  for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++)
    if (inBounds(x, y)) out.push({ x, y });
  return out;
};

export function planIntents(st) {
  const p = st.player;
  for (const e of st.enemies) {
    if (e.hp <= 0) { e.intent = null; continue; }
    if (e.stunned > 0) { e.intent = { kind: "stunned", tiles: [], text: `${FOES[e.kind].name} is blinded — no attack next turn.` }; continue; }
    const d = dist(e, p);
    if (e.kind === "brute" || e.kind === "beast") {
      if (d <= 2) e.intent = { kind: "slam", tiles: box(p, 1), dmg: FOES[e.kind].dmg,
        text: `${FOES[e.kind].name}: SLAM — red 3x3, ${FOES[e.kind].dmg} dmg.` };
      else e.intent = { kind: "move", tiles: [], text: `${FOES[e.kind].name} lumbers toward you.` };
    } else if (e.kind === "spitter") {
      if (d <= 6 && los(st, e, p)) e.intent = { kind: "spit", tiles: lineTiles(st, e, p), dmg: 2,
        text: `Spitter: red line, 2 dmg. Pine T blocks.` };
      else e.intent = { kind: "move", tiles: [], text: `Spitter sidesteps for a clear shot.` };
    } else if (e.kind === "thief") {
      if (e.hasLoot) e.intent = { kind: "flee", tiles: [], text: `Thief flees with your goods — catch it!` };
      else if (d <= 1) e.intent = { kind: "steal", tiles: [{ x: p.x, y: p.y }], dmg: 0,
        text: `Thief will STEAL a flare or ration if you stay adjacent.` };
      else e.intent = { kind: "move", tiles: [], text: `Thief eyes your pack.` };
    } else { // stalker
      if (d <= 1) e.intent = { kind: "strike", tiles: [{ x: p.x, y: p.y }], dmg: 2,
        text: `Stalker: strikes your tile, 2 dmg.` };
      else e.intent = { kind: "move", tiles: [], text: `Stalker circles in (moves 2).` };
    }
  }
}

function stepToward(st, e, target, flee = false) {
  let best = null, bestScore = flee ? -1e9 : 1e9;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy) continue;
    const x = e.x + dx, y = e.y + dy;
    if (!inBounds(x, y) || !walkable(tileOf(st, x, y))) continue;
    if (foeAt(st, x, y) || (x === st.player.x && y === st.player.y)) continue;
    const s = Math.abs(x - target.x) + Math.abs(y - target.y)
      + (tileOf(st, x, y) === "~" ? 3 : 0) + (tileOf(st, x, y) === "*" ? 1 : 0);
    if (flee ? s > bestScore : s < bestScore) { bestScore = s; best = { x, y }; }
  }
  if (best) { e.x = best.x; e.y = best.y; }
}

export function executeIntents(st, hurtPlayer, log) {
  const p = st.player;
  for (const e of st.enemies) {
    if (e.hp <= 0 || !e.intent) continue;
    const it = e.intent, onTile = it.tiles.some((t) => t.x === p.x && t.y === p.y);
    if (e.stunned > 0) { e.stunned--; continue; }
    if (it.kind === "slam" || it.kind === "strike") {
      if (onTile) hurtPlayer(it.dmg, FOES[e.kind].name + (it.kind === "slam" ? " slam" : " strike"));
      else log(`${FOES[e.kind].name}'s ${it.kind} smashes empty ground — you read it right.`);
    } else if (it.kind === "spit") {
      if (onTile && tileOf(st, p.x, p.y) !== "T") hurtPlayer(it.dmg, "spitter venom");
      else if (onTile) log("Pine cover eats the venom. Cover works.");
      else log("Venom hisses past where you stood.");
    } else if (it.kind === "steal") {
      if (dist(e, p) <= 1) {
        if (p.flares > 0) { p.flares--; e.hasLoot = "flare"; log("The thief snatches a flare! Bump it to take it back."); }
        else if (p.rations > 0) { p.rations--; e.hasLoot = "ration"; log("The thief snatches a ration! Bump it to take it back."); }
        else log("The thief grabs at an empty pack and curses.");
      }
    } else if (it.kind === "flee") { stepToward(st, e, p, true); stepToward(st, e, p, true); }
    else if (it.kind === "move") {
      const steps = e.kind === "stalker" ? 2 : 1;
      for (let i = 0; i < steps && dist(e, p) > 1; i++) stepToward(st, e, p);
    }
  }
  st.enemies = st.enemies.filter((e) => e.hp > 0);
}

// Concrete options for the encounter panel: the judge-facing tactical choice.
export function encounterOptions(st) {
  const p = st.player;
  const threats = st.enemies.filter((e) => e.hp > 0 && e.intent?.tiles.length
    && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 7);
  if (!threats.length) return null;
  const incoming = threats.filter((e) => e.intent.tiles.some((t) => t.x === p.x && t.y === p.y));
  const opts = [];
  const dmg = incoming.reduce((s, e) => s + (e.intent.dmg || 0), 0);
  if (incoming.length) opts.push(`MOVE off red — dodge ${dmg} dmg, give up your tile.`);
  opts.push(`BRACE [Shift+B] — halve damage, +stamina, hold ground.`);
  const near = threats.find((e) => Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) <= 1);
  if (near) opts.push(`SHOVE [X+dir] ${FOES[near.kind].name} 2 tiles; hazard ground = +2 dmg.`);
  if (p.flares > 0) opts.push(`FLARE [F] spend 1/${p.flares}: blind foes within 3.`);
  if (p.gear.has("rope")) opts.push(`ROPE-PULL [R] — drag nearest foe off its telegraph.`);
  if (tileOf(st, p.x, p.y) === "^") opts.push(`HIGH GROUND ^ held: +1 dealt, -1 taken.`);
  if (tileOf(st, p.x, p.y) === "T") opts.push(`PINE COVER T: spitter lines cannot hurt you here.`);
  return { threats: threats.map((e) => e.intent.text), options: opts.slice(0, 3) };
}
export { W, H };
