// When the Mountain Calls — entry point. ?seed=word picks the mountain,
// ?shot=cover|encounter|return|end stages a screenshot state.
import { createGame, playerMove, playerWait, playerBrace, playerFlare, playerEat,
         playerShove, playerRopePull, log } from "./state.js";
import { render } from "./render.js";
import { attachInput, CONTROLS } from "./input.js";
import { applyShot } from "./shots.js";

const params = new URLSearchParams(location.search);
const seed = params.get("seed") || "falcon-97";
const shot = params.get("shot");
let st = createGame(seed);
if (shot) applyShot(st, shot);

const els = {
  canvas: document.getElementById("map"),
  panel: document.getElementById("panel"),
  logEl: document.getElementById("log"),
  endEl: document.getElementById("end"),
};
document.getElementById("controls").textContent = CONTROLS;
document.title = `When the Mountain Calls — seed ${seed}`;
const draw = () => render(st, els);
draw();

attachInput({
  move: (dx, dy) => { playerMove(st, dx, dy); draw(); },
  wait: () => { playerWait(st); draw(); },
  brace: () => { playerBrace(st); draw(); },
  flare: () => { playerFlare(st); draw(); },
  eat: () => { playerEat(st); draw(); },
  shove: (dx, dy) => { playerShove(st, dx, dy); draw(); },
  rope: () => { playerRopePull(st); draw(); },
  note: (m) => { log(st, m); draw(); },
  restart: () => {
    if (st.phase !== "won" && st.phase !== "dead") return;
    const next = "seed-" + Math.floor(Math.random() * 1e9).toString(36);
    location.search = "?seed=" + next;
  },
});
window.__game = { get state() { return st; }, draw };
