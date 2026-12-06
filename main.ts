// Rubik's Cube solver for make.fun rubiks-cube-solver-01-run-20261206.
// Two-phase (Kociemba, as the kit's baseline implements it) searched harder:
// every cube is solved from six views - three phase-2 axes (U/D, R/L, F/B) times
// the cube and its inverse - and the shortest solution found wins. The search
// counts nodes only, never the clock, so two runs write identical bytes.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
// Search nodes spent per view of one cube (deterministic: never the clock).
const NODES_PER_VIEW = Number(process.env.NODES_PER_VIEW ?? '8000000');
const MAX_LENGTH = 22;

// ---------------------------------------------------------------- whole-cube views
// A view is a relabelling of the faces by a rotation: the cube is re-expressed
// in a frame whose U/D axis is another axis of the cube (or the inverse cube).
// newString[j] = sigma(oldString[perm[j]]); a move on face f in the new frame
// is the move on face sigma^-1(f) in the old frame. Verified against the kit's
// checker: a mapped-back solution solves the original cube iff it solves the view.
const FACES = 'URFDLB';
const NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const UP = { U: [0, 0, -1], R: [0, 1, 0], F: [0, 1, 0], D: [0, 0, 1], L: [0, 1, 0], B: [0, 1, 0] };
const RIGHT = { U: [1, 0, 0], R: [0, 0, -1], F: [1, 0, 0], D: [1, 0, 0], L: [0, 0, 1], B: [-1, 0, 0] };
const key = (v) => v.join(',');
const FACELETS = [];
for (const f of FACES) {
  const n = NORMALS[f];
  const u = UP[f];
  const r = RIGHT[f];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const pos = [0, 1, 2].map((k) => n[k] + u[k] * (1 - row) + r[k] * (col - 1));
      FACELETS.push({ pos, normal: n, index: 9 * FACES.indexOf(f) + row * 3 + col });
    }
  }
}
const BY_POS_NORM = new Map(FACELETS.map((x) => [key(x.pos) + '|' + key(x.normal), x.index]));
const permFromInv = (inv) => FACELETS.map((t) => BY_POS_NORM.get(key(inv(t.pos)) + '|' + key(inv(t.normal))));
const sigmaFromRot = (R) =>
  Object.fromEntries([...FACES].map((f) => [f, [...FACES].find((g) => key(NORMALS[g]) === key(R(NORMALS[f])))]));
const invOf = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [v, k]));

/** A rotation of the frame: perm (facelet positions) and sigma (face labels). */
function makeAxis(invR, R) {
  const perm = permFromInv(invR);
  const sig = sigmaFromRot(R);
  return { perm, sig, sigInv: invOf(sig) };
}
const AXES = {
  // U/D axis stays: the identity view.
  id: null,
  // R/L becomes the U/D axis (rotate the frame 90 degrees about F).
  z90: makeAxis((v) => [-v[1], v[0], v[2]], (v) => [v[1], -v[0], v[2]]),
  // F/B becomes the U/D axis (rotate the frame 90 degrees about R).
  x90: makeAxis((v) => [v[0], -v[2], v[1]], (v) => [v[0], v[2], -v[1]]),
};
const axisString = (s, ax) => [...ax.perm].map((i) => ax.sig[s[i]]).join('');
const mapMoves = (moves, mp) => moves.map((m) => FACES.indexOf(mp[FACES[(m / 3) | 0]]) * 3 + (m % 3));

/** The inverse cube: solving it and inverting the moves solves the original. */
function invertCube(c) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) {
    inv.cp[c.cp[i]] = i;
    inv.co[c.cp[i]] = (3 - c.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    inv.ep[c.ep[i]] = i;
    inv.eo[c.ep[i]] = c.eo[i];
  }
  return inv;
}
const invertMoves = (moves) => moves.map((m) => ((m / 3) | 0) * 3 + (m % 3 === 1 ? 1 : 2 - (m % 3))).reverse();

/** The six views of a cube: three axes, each as itself and as its inverse. */
function viewsOf(cube, facelets) {
  const out = [];
  for (const [name, ax] of Object.entries(AXES)) {
    const fs = ax === null ? facelets : axisString(facelets, ax);
    const back = ax === null ? (ms) => ms : (ms) => mapMoves(ms, ax.sigInv);
    out.push({ name, facelets: fs, back });
    const invFacelets = invertCube(Cube.fromFacelets(fs)).toFacelets();
    const backInv = (ms) => invertMoves(back(ms));
    out.push({ name: 'inv-' + name, facelets: invFacelets, back: backInv });
  }
  return out;
}

/** The shortest solution found for one cube, or null. */
function solveCube(cube, facelets) {
  let best = null;
  let bestLen = MAX_LENGTH + 1;
  for (const v of viewsOf(cube, facelets)) {
    const c = Cube.fromFacelets(v.facelets);
    if (c === null) continue;
    // Later views only need to beat the best so far.
    const cap = best === null ? MAX_LENGTH : bestLen - 1;
    if (cap < 1) break;
    const r = solve(c, { maxLength: cap, nodes: NODES_PER_VIEW });
    if (r.moves !== null && r.moves.length < bestLen) {
      best = v.back(r.moves);
      bestLen = r.moves.length;
    }
  }
  if (best === null) {
    // Last resort: any solution at all, the baseline's own first answer.
    const r = solve(cube, { maxLength: MAX_LENGTH, first: true });
    if (r.moves !== null) best = r.moves;
  }
  return best;
}

initTables();
for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const moves = solveCube(cube, facelets);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
