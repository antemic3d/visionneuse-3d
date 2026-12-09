// Allège un GLB exporté par l'add-on pour la visionneuse web.
// 1) formes de la toile (morph targets) : réduction adaptative (Douglas-Peucker), poids remappés ;
// 0) animations regroupées en un clip « Scene » ;
// 2) quantification, compression meshopt, textures WebP ≤ 2048 px.
// Usage : npm install, puis node optimiser_glb.mjs entree.glb sortie.glb [tolerance_m=0.008]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, reorder, textureCompress, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';

const [, , IN, OUT, TOL_ARG] = process.argv;
const TOL = parseFloat(TOL_ARG || '0.008');

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(IN);
const root = doc.getRoot();

// ---- 0. Un seul clip : Blender 5.x exporte une animation par objet en mode « Scène »
{
  const anims = root.listAnimations();
  if (anims.length > 1) {
    const cible = doc.createAnimation(process.env.CLIP || 'Scene');
    for (const a of anims) {
      for (const s of a.listSamplers()) { a.removeSampler(s); cible.addSampler(s); }
      for (const c of a.listChannels()) { a.removeChannel(c); cible.addChannel(c); }
      a.dispose();
    }
    console.log(`animations : ${anims.length} → 1 (« ${cible.getName()} »)`);
  }
}

// ---- 1. Formes des toiles -------------------------------------------------
function targetPositions(prim) {
  return prim.listTargets().map(t => t.getAttribute('POSITION').getArray());
}
function maxErr(P, a, b, i) {               // erreur max (m) de l'interpolation a→b au rang i
  const u = (i - a) / (b - a), A = P[a], B = P[b], C = P[i];
  let m = 0;
  for (let v = 0; v < C.length; v += 3) {
    const dx = A[v] + (B[v] - A[v]) * u - C[v];
    const dy = A[v + 1] + (B[v + 1] - A[v + 1]) * u - C[v + 1];
    const dz = A[v + 2] + (B[v + 2] - A[v + 2]) * u - C[v + 2];
    const e = dx * dx + dy * dy + dz * dz; if (e > m) m = e;
  }
  return Math.sqrt(m);
}
function selectKeys(sets, n) {               // Douglas-Peucker sur la suite des formes
  const keep = new Set([0, n - 1]);
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(); if (b - a < 2) continue;
    let worst = -1, wi = -1;
    for (let i = a + 1; i < b; i++) {
      let e = 0; for (const P of sets) e = Math.max(e, maxErr(P, a, b, i));
      if (e > worst) { worst = e; wi = i; }
    }
    if (worst > TOL) { keep.add(wi); stack.push([a, wi], [wi, b]); }
  }
  return [...keep].sort((x, y) => x - y);
}

const clothMeshes = root.listMeshes().filter(m => m.listPrimitives()[0]?.listTargets().length > 20);
const clothNodes = root.listNodes().filter(n => clothMeshes.includes(n.getMesh()));
if (clothMeshes.length) {
  const n = clothMeshes[0].listPrimitives()[0].listTargets().length;
  const sets = clothMeshes.map(m => targetPositions(m.listPrimitives()[0]));
  const keys = selectKeys(sets, n);
  console.log(`formes : ${n} → ${keys.length} (tolérance ${TOL * 1000} mm)`);
  const keySet = new Set(keys);
  for (const mesh of clothMeshes) {
    for (const prim of mesh.listPrimitives()) {
      prim.listTargets().forEach((t, i) => { if (!keySet.has(i)) { prim.removeTarget(t); t.dispose(); } });
    }
    mesh.setWeights(new Array(keys.length).fill(0));
  }
  // Remap des poids : indice fractionnaire f → encadrement par les formes gardées
  const done = new Set();
  for (const anim of root.listAnimations()) {
    for (const ch of anim.listChannels()) {
      if (ch.getTargetPath() !== 'weights' || !clothNodes.includes(ch.getTargetNode())) continue;
      const s = ch.getSampler(), out = s.getOutput(), w = out.getArray();
      if (done.has(out)) continue; done.add(out);   // accesseur partagé entre les deux toiles
      const nk = s.getInput().getCount(), res = new Float32Array(nk * keys.length);
      for (let k = 0; k < nk; k++) {
        let f = 0, sum = 0;
        for (let i = 0; i < n; i++) { const x = w[k * n + i]; f += x * i; sum += x; }
        f = sum > 0 ? f / sum : 0;
        let j = 0; while (j < keys.length - 2 && keys[j + 1] < f) j++;
        const a = keys[j], b = keys[j + 1], u = Math.min(1, Math.max(0, (f - a) / (b - a)));
        res[k * keys.length + j] = 1 - u; res[k * keys.length + j + 1] = u;
      }
      out.setArray(res);
    }
  }
}

// ---- 2. Compression --------------------------------------------------------
await doc.transform(
  dedup(),
  resample({ filter: (ch) => ch.getTargetPath() !== 'weights' }),
  prune({ keepLeaves: true, keepAttributes: false }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [2048, 2048] }),
  reorder({ encoder: MeshoptEncoder }),
  quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8 }),
);
doc.createExtension(EXTMeshoptCompression).setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(OUT, doc);
console.log('écrit', OUT);
