import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** One spider lily head: five florets around the stem, petals that curl back on themselves, long stamens sweeping up and out. */
export function lilyHead() {
  const petal = (len: number) => { const n = 15, pos: number[] = [], idx: number[] = []; let r = .02, h = 0; for (let i = 0; i <= n; i++) { const u = i / n, a = 1.05 - 4.3 * u * u, w = .088 * Math.pow(Math.sin(Math.PI * Math.min(1, .10 + u * .90)), .75), ruff = Math.sin(u * 19) * .020; pos.push(-w, h + ruff, r, 0, h - .018, r, w, h - ruff, r); r += Math.cos(a) * len / n; h += Math.sin(a) * len / n; if (i < n) { const b = i * 3; for (const k of [0, 1]) idx.push(b + k, b + k + 1, b + k + 3, b + k + 1, b + k + 4, b + k + 3); } } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const petals: T.BufferGeometry[] = [], hairs: T.BufferGeometry[] = [], tips: T.BufferGeometry[] = [];
  for (let f = 0; f < 5; f++) {
    const m = new T.Matrix4().makeRotationY(f / 5 * Math.PI * 2).multiply(new T.Matrix4().makeRotationX(.98)).multiply(new T.Matrix4().makeTranslation(0, .16, 0));
    for (let p = 0; p < 6; p++) petals.push(petal(1.12 + (p % 2) * .1).applyMatrix4(new T.Matrix4().multiplyMatrices(m, new T.Matrix4().makeRotationY(p / 6 * Math.PI * 2 + f))));
    const turn = new T.Matrix4().makeRotationY(f / 5 * Math.PI * 2 + .3);
    for (let s = 0; s < 4; s++) { const o = (s - 1.5) * .21, e = 1.02 + (s % 2) * .12, c = new T.CatmullRomCurve3([[0, .08, .10], [o * .5, .08, .55], [o, .30, .92], [o * 1.25, .74, e]].map((v) => new T.Vector3(...(v as [number, number, number])))); hairs.push(new T.TubeGeometry(c, 12, .016, 5).applyMatrix4(turn)); tips.push(new T.SphereGeometry(.036, 8, 6).translate(o * 1.25, .75, e).applyMatrix4(turn)); }
  }
  const strip = (l: T.BufferGeometry[]) => mergeGeometries(l.map((g) => { g.deleteAttribute("uv"); return g; }))!;
  return { petals: strip(petals), hairs: strip([...hairs, ...tips]), loose: petal(.8) };
}
