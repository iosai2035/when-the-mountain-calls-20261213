// Keyboard: arrows/WASD + vi keys (hjkl, yubn diagonals), bump to attack.
const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  q: [-1, -1], e: [1, -1], z: [-1, 1], c: [1, 1],
};
export function attachInput(actions) {
  let shoveArmed = false;
  window.addEventListener("keydown", (ev) => {
    const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(ev.key)) ev.preventDefault();
    if (key === "enter") { actions.restart(); return; }
    if (shoveArmed && DIRS[key]) {
      shoveArmed = false;
      actions.shove(...DIRS[key]);
      return;
    }
    if (key === "x") { shoveArmed = true; actions.note("Shove armed — press a direction to push the foe there."); return; }
    // Shift keys first: 'b'/'e' are also vi diagonals, so Brace/Eat are Shift+B / Shift+E.
    if (ev.key === "B") { actions.brace(); return; }
    if (ev.key === "E") { actions.eat(); return; }
    if (DIRS[key]) { actions.move(...DIRS[key]); return; }
    if (key === "." || key === " ") actions.wait();
    else if (key === "f") actions.flare();
    else if (key === "r") actions.rope();
    else if (key === "g") actions.wait(); // pickup is automatic; g = pause & look
  });
}
export const CONTROLS = "Move: arrows / WASD / vi (hjkl yubn) · bump = attack · . wait · Shift+B brace · X+dir shove · F flare · R rope-pull · Shift+E eat ration · Enter new seed";
