// ASCII rendering on canvas (crisp glyphs) + DOM panel. Map reads at a glance:
// biome colours, red telegraph tiles, dimmed explored memory, quest marker.
import { REGIONS, GEAR, regionIndexAt } from "./world.js";
import { FOES, encounterOptions, tileOf } from "./enemies.js";
import { questOf, clueOf, regionOf } from "./state.js";

const VIEW_W = 44, VIEW_H = 26, CELL = 18;
const COLORS = {
  "#": "#8a93a6", "^": "#e8e4d8", ".": "#c9b48a", ",": "#7fae6a", "T": "#3f9e57",
  ":": "#c98f4e", "*": "#a8dcff", "~": "#4e9be0", "=": "#d8a860", "%": "#9a7fd4",
  "R": "#e06a4e", "G": "#ffd75e",
};
const FOE_COLORS = { stalker: "#ff7a6a", spitter: "#b6e34e", brute: "#ff4e6a", thief: "#ffd75e", beast: "#ff2e88" };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function render(st, els) {
  const { canvas, panel, logEl, endEl } = els;
  const ctx = canvas.getContext("2d");
  const p = st.player;
  const camX = Math.max(0, Math.min(54 - VIEW_W, p.x - (VIEW_W >> 1)));
  const camY = Math.max(0, Math.min(42 - VIEW_H, p.y - (VIEW_H >> 1)));
  ctx.fillStyle = "#0d1420"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = "bold 17px ui-monospace, Menlo, Consolas, monospace";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";

  const telegraph = new Map();
  for (const e of st.enemies)
    if (e.hp > 0 && e.intent) for (const t of e.intent.tiles) telegraph.set(t.x + "," + t.y, e.kind);

  for (let vy = 0; vy < VIEW_H; vy++) for (let vx = 0; vx < VIEW_W; vx++) {
    const x = camX + vx, y = camY + vy, key = x + "," + y;
    const px = vx * CELL + CELL / 2, py = vy * CELL + CELL / 2;
    if (!st.explored.has(key)) {
      ctx.fillStyle = "#131c2c"; ctx.fillText("·", px, py); continue;
    }
    const seen = st.visible.has(key);
    if (telegraph.has(key) && seen) {
      ctx.fillStyle = "rgba(255,46,70,0.38)";
      ctx.fillRect(vx * CELL + 1, vy * CELL + 1, CELL - 2, CELL - 2);
      ctx.strokeStyle = "rgba(255,90,90,0.9)"; ctx.strokeRect(vx * CELL + 1.5, vy * CELL + 1.5, CELL - 3, CELL - 3);
    }
    ctx.globalAlpha = seen ? 1 : 0.58;
    const ch = tileOf(st, x, y);
    ctx.fillStyle = COLORS[ch] || "#ccc";
    ctx.fillText(ch, px, py);
    ctx.globalAlpha = 1;
  }
  // Items, objective marker, foes, player (only where visible/explored as noted).
  for (const it of st.items) {
    if (it.taken || !st.visible.has(it.x + "," + it.y)) continue;
    ctx.fillStyle = "#ffe28a";
    ctx.fillText(GEAR[it.kind].glyph, (it.x - camX) * CELL + CELL / 2, (it.y - camY) * CELL + CELL / 2);
  }
  if (!st.objectiveDone) {
    const o = st.objective;
    if (o.x >= camX && o.x < camX + VIEW_W && o.y >= camY && o.y < camY + VIEW_H) {
      ctx.fillStyle = "#ff2e88";
      ctx.fillText(questOf(st).glyph, (o.x - camX) * CELL + CELL / 2, (o.y - camY) * CELL + CELL / 2);
    } else { // true-clue edge marker: the way onward, always honest
      const mx = Math.max(1, Math.min(VIEW_W - 2, o.x - camX));
      const my = Math.max(1, Math.min(VIEW_H - 2, o.y - camY));
      ctx.fillStyle = "#ff2e88"; ctx.font = "bold 15px ui-monospace, monospace";
      ctx.fillText("◆" + questOf(st).glyph, mx * CELL + CELL / 2, my * CELL + CELL / 2);
      ctx.font = "bold 17px ui-monospace, Menlo, Consolas, monospace";
    }
  }
  for (const e of st.enemies) {
    if (e.hp <= 0 || !st.visible.has(e.x + "," + e.y)) continue;
    ctx.fillStyle = FOE_COLORS[e.kind];
    ctx.fillText(FOES[e.kind].glyph, (e.x - camX) * CELL + CELL / 2, (e.y - camY) * CELL + CELL / 2);
    ctx.fillStyle = "#0d1420"; ctx.fillRect((e.x - camX) * CELL + 2, (e.y - camY) * CELL + 1, CELL - 4, 3);
    ctx.fillStyle = "#7ee08a"; ctx.fillRect((e.x - camX) * CELL + 2, (e.y - camY) * CELL + 1, (CELL - 4) * e.hp / e.maxHp, 3);
  }
  ctx.fillStyle = "rgba(255,215,94,0.25)";
  ctx.beginPath(); ctx.arc((p.x - camX) * CELL + CELL / 2, (p.y - camY) * CELL + CELL / 2, 9, 0, 7); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.fillText("@", (p.x - camX) * CELL + CELL / 2, (p.y - camY) * CELL + CELL / 2);
  // Region banner on the map itself, so screenshots name where you are.
  const rIdx = regionOf(st);
  const banner = ` ${rIdx + 1}/9 ${REGIONS[rIdx].name.toUpperCase()}${st.changed ? " · PASS CHANGED" : ""} `;
  ctx.font = "bold 14px ui-monospace, monospace"; ctx.textAlign = "left";
  ctx.fillStyle = "rgba(10,15,24,0.82)"; ctx.fillRect(6, 6, ctx.measureText(banner).width + 8, 22);
  ctx.fillStyle = st.changed ? "#ffb35e" : "#8fe3ff";
  ctx.fillText(banner, 10, 18);
  ctx.textAlign = "center"; ctx.font = "bold 17px ui-monospace, Menlo, Consolas, monospace";

  // ---- side panel ----
  const region = regionOf(st), enc = encounterOptions(st);
  const gearList = [...p.gear].map((g) => `${GEAR[g].glyph} ${GEAR[g].name}`).join(" · ") || "none yet — search the pass";
  const hpBar = "█".repeat(Math.ceil(Math.max(0, p.hp) / 2)) + "░".repeat(Math.ceil(Math.max(0, p.maxHp - p.hp) / 2));
  panel.innerHTML = `
    <div class="card quest"><h2>${esc(questOf(st).title)}</h2>
      <p>${esc(questOf(st).text)}</p><p class="clue">${esc(clueOf(st))}</p>
      <p class="phase">${st.objectiveDone ? "RETURN — pass changed (R rockfall, ~ flood). Reach G." : "OUTWARD — cross 9 regions to the Summit Gate."}</p></div>
    <div class="card"><p><b>Seed</b> ${esc(st.seed)} · <b>Turn</b> ${st.turn} · <b>Region ${region + 1}/9</b> ${esc(REGIONS[region].name)}</p>
      <p><b>HP</b> <span class="hp">${hpBar}</span> ${Math.max(0, p.hp)}/${p.maxHp} · <b>Stamina</b> ${p.stamina}/${p.maxStamina} · Kills ${st.kills}</p>
      <p><b>Gear</b> ${esc(gearList)}</p>
      <p><b>Pack</b> ! Flares ×${p.flares} [F] · + Rations ×${p.rations} [Shift+E]</p></div>
    ${enc ? `<div class="card danger"><h3>⚠ ENCOUNTER — choose</h3>
      ${enc.threats.map((t) => `<p class="threat">${esc(t)}</p>`).join("")}
      ${enc.options.map((o, i) => `<p class="opt">${i + 1}. ${esc(o)}</p>`).join("")}</div>`
    : `<div class="card"><h3>No foe telegraphing</h3><p class="note">When red tiles appear, you get one full turn to answer: move, brace [B], shove [X+dir], flare [F], rope-pull [R].</p></div>`}
    <div class="card legend"><p>@ you · G home · ${esc(questOf(st).glyph)} quest · ◆ way on · T pine · ^ high · * ice · : scree · ~ water · = bridge · % cave · R rockfall · s/p/O/t/B foes</p>
      <p class="credits">ASCII art &amp; code: original, built for make.fun; no external assets.</p></div>`;
  logEl.innerHTML = st.log.slice(-3).map((m) => `<div>${esc(m)}</div>`).join("");

  if (st.phase === "won" || st.phase === "dead") {
    endEl.hidden = false;
    endEl.innerHTML = `<div class="endbox"><h1>${st.phase === "won" ? "🏔 THE MOUNTAIN LETS YOU PASS" : "☠ THE MOUNTAIN KEEPS YOU"}</h1>
      <p class="big">${esc(st.cause)}</p>
      <p>Quest: ${esc(questOf(st).title)} &nbsp;·&nbsp; Seed: ${esc(st.seed)}</p>
      <p>Regions crossed: ${st.regionsSeen.size}/9 &nbsp;·&nbsp; Turns: ${st.turn} &nbsp;·&nbsp; Kills: ${st.kills}</p>
      <p>Gear carried home: ${esc([...p.gear].map((g) => GEAR[g].name).join(", ") || "none")}</p>
      <p class="note">Press [Enter] for a new seed, or add ?seed=yourword to the address for a chosen mountain.</p>
      <p class="credits">ASCII art &amp; code: original, built for make.fun; no external assets.</p></div>`;
  } else endEl.hidden = true;
}
export { VIEW_W, VIEW_H, CELL, regionIndexAt };
