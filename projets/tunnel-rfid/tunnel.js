// Module du projet « Tunnel de lecture RFID » (CIPAM) pour la visionneuse-3d.
// Reprend les règles de l'assemblage Blender (tunnel_rfid_configurable.blend, GN « Tunnel zones »,
// « Rouleaux parametriques », « Antennes parametriques », « Rideau parametrique », « Pieds convoyeur »)
// et l'animation de lecture (carton, rouleaux, lanières souples, fondu), plus l'écran, les ondes,
// la vue en coupe et la caméra limitée à un côté pendant la lecture.
//
// Repère : three.js (Y en haut). Blender → three : x = x, y = z_b, z = −y_b. Le tunnel est dans l'axe Z ;
// le carton entre côté +Z et avance vers −Z.


// --- constantes relevées dans le .blend (m) --------------------------------------------------------
const REF = { W0: 0.772, L0: 1.33, H0: 0.487, ENTREE0: 0.314 };
const MARGE = { cote: 0.05, haut: 0.10, convoyeur: 0.20 };
const Z_ROULEAU = 0.869;                 // dessus des rouleaux
const ROULEAU = { r: 0.0255, pas: (0.9654 + 0.95305) / 34, centre: 0.8435, yb0: -0.95305, portee0: 0.9654 + 0.95305, yc: (0.9654 - 0.95305) / 2 };
const RIDEAU = { zHaut: 1.345, zBas: 0.875, y: 0.645, largeur: 0.10, pas: 0.09, ep: 0.002, seg: 16 };
const ANTENNE = { yc0: (1.0377 + 1.2055) / 2, yb: 0.286 };
const SEUILS = { x: 0.10, y: 0.50, z: 1.22, convoyeur: 0.80 };
const CARTON0 = { L: 0.40, W: 0.30, H: 0.25 };
const RIGIDES = new Set(['bras panel', 'LRU3500.001', 'cellule', 'Coffret', 'Coffret.001']);
const TOTAL_ARTICLES = 30;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fmtCm = (m) => `${Math.round(m * 100)} cm`;
const fmtM = (m) => `${(Math.round(m * 100) / 100).toFixed(2).replace('.', ',')} m`;

export function dimensionsTunnel(c) {
  const dX = clamp(c.W + 2 * MARGE.cote - REF.W0, 0, 2 * REF.W0);
  const dY = clamp(2 * c.L - REF.L0, 0, 2 * REF.L0);
  const dZ = clamp(c.H + MARGE.haut - REF.H0, 0, REF.H0);
  const e = Math.max(0, c.L + MARGE.convoyeur - REF.ENTREE0);
  return { dX, dY, dZ, e, Wi: REF.W0 + dX, Hi: REF.H0 + dZ, Lc: REF.L0 + dY, nAnt: REF.H0 + dZ >= 2 * REF.H0 - 0.01 ? 2 : 1 };
}

// décalage de zone (en three), pour un point p (Vector3)
function decalage(p, d, out) {
  const ox = Math.abs(p.x) > SEUILS.x ? Math.sign(p.x) * d.dX / 2 : 0;
  const oy = p.y > SEUILS.z ? d.dZ : 0;
  const oz = (Math.abs(p.z) > SEUILS.y ? Math.sign(p.z) * d.dY / 2 : 0) + (Math.abs(p.z) > SEUILS.convoyeur ? Math.sign(p.z) * d.e : 0);
  return out.set(ox, oy, oz);
}

export async function demarrer(v) {
  const { dessinerEcran, epcDemo, ECRAN_L, ECRAN_H } = await import(`./ecran.js${new URL(import.meta.url).search}`);
  const { THREE, stage, scene, camera, controls, calque, config, parNom } = v;
  const T = config.tunnel ?? {};
  const limites = { L: [0.10, 1.00], W: [0.10, 1.10], H: [0.05, 0.44], ...(T.limites ?? {}) };
  const contenant = { ...CARTON0, ...(T.contenant ?? {}) };
  const vitesse = T.vitesse ?? 0.35;

  // ------------------------------------------------------------------------------------------------
  // 1. Maillages déformables : positions monde d'origine, géométrie propre à chaque maillage
  // ------------------------------------------------------------------------------------------------
  scene.updateMatrixWorld(true);
  const deformables = [];
  const tmp = new THREE.Vector3(), off = new THREE.Vector3(), inv = new THREE.Matrix4();
  function preparer(mesh, rigide, centreObjet) {
    const g = mesh.geometry.clone();
    const pos = g.attributes.position;
    const monde = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      monde[i * 3] = tmp.x; monde[i * 3 + 1] = tmp.y; monde[i * 3 + 2] = tmp.z;
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    mesh.geometry = g;
    const bb = new THREE.Box3().setFromArray(monde);
    // pièce rigide : décalée d'un bloc d'après le centre de l'objet entier (comme dans Blender), pas de chaque primitive
    deformables.push({ mesh, monde, rigide, centre: centreObjet ?? bb.getCenter(new THREE.Vector3()), inv: inv.copy(mesh.matrixWorld).invert().clone() });
  }
  const nomsTunnel = [...parNom.keys()].filter((n) => !n.startsWith('Carton') && n !== 'Rouleaux tunnel' && n !== 'antennes');
  for (const nom of nomsTunnel) {
    const noeud = parNom.get(nom);
    const centre = new THREE.Box3().setFromObject(noeud).getCenter(new THREE.Vector3());
    noeud.traverse((m) => { if (m.isMesh) preparer(m, RIGIDES.has(nom), centre); });
  }
  function appliquerZones(d) {
    for (const o of deformables) {
      const attr = o.mesh.geometry.attributes.position, a = attr.array, w = o.monde;
      if (o.rigide) decalage(o.centre, d, off);
      for (let i = 0; i < attr.count; i++) {
        tmp.set(w[i * 3], w[i * 3 + 1], w[i * 3 + 2]);
        if (!o.rigide) decalage(tmp, d, off);
        tmp.add(off).applyMatrix4(o.inv);
        a[i * 3] = tmp.x; a[i * 3 + 1] = tmp.y; a[i * 3 + 2] = tmp.z;
      }
      attr.needsUpdate = true;
      o.mesh.geometry.computeBoundingBox(); o.mesh.geometry.computeBoundingSphere();
    }
  }

  // géométrie en coordonnées monde (pour les copies : rouleaux, antennes)
  function geometrieMonde(mesh) {
    const g = mesh.geometry.clone();
    for (const k of Object.keys(g.attributes)) {
      const at = g.attributes[k];
      if (at.normalized || !(at.array instanceof Float32Array)) {   // attributs quantifiés → flottants, avant transformation
        const f = new Float32Array(at.count * at.itemSize);
        for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) f[i * at.itemSize + c] = at.getComponent(i, c);
        g.setAttribute(k, new THREE.BufferAttribute(f, at.itemSize));
      }
    }
    g.applyMatrix4(mesh.matrixWorld);
    return g;
  }

  // ------------------------------------------------------------------------------------------------
  // 2. Rouleaux : un rouleau de base, allongé en X, répété le long du convoyeur
  // ------------------------------------------------------------------------------------------------
  const rouleauNoeud = parNom.get('Rouleaux tunnel');
  const rouleauMesh = []; rouleauNoeud.traverse((m) => { if (m.isMesh) rouleauMesh.push(m); });
  const rouleauBase = rouleauMesh.map((m) => {
    const g = geometrieMonde(m);
    g.translate(0, -ROULEAU.centre, ROULEAU.yb0);   // axe du rouleau sur l'origine (z_three = −y_b)
    return { g, x0: g.attributes.position.array.slice(), mat: m.material };
  });
  rouleauNoeud.visible = false;
  const groupeRouleaux = new THREE.Group(); scene.add(groupeRouleaux);
  let rouleaux = [];   // InstancedMesh par primitive
  let nRouleaux = 0, zRouleaux = [];
  function construireRouleaux(d) {
    for (const r of rouleaux) { groupeRouleaux.remove(r); r.dispose(); }
    rouleaux = [];
    const portee = ROULEAU.portee0 + d.dY + 2 * d.e;
    nRouleaux = Math.floor(portee / ROULEAU.pas + 1e-6) + 1;
    const debut = ROULEAU.yc - (nRouleaux - 1) * ROULEAU.pas / 2;          // en y Blender
    zRouleaux = Array.from({ length: nRouleaux }, (_, i) => -(debut + i * ROULEAU.pas));
    for (const b of rouleauBase) {
      const a = b.g.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) a[i] = b.x0[i] + (Math.abs(b.x0[i]) > 0.30 ? Math.sign(b.x0[i]) * d.dX / 2 : 0);
      b.g.attributes.position.needsUpdate = true; b.g.computeBoundingSphere();
      const im = new THREE.InstancedMesh(b.g, b.mat, nRouleaux);
      im.castShadow = im.receiveShadow = true;
      groupeRouleaux.add(im); rouleaux.push(im);
    }
    poserRouleaux(0);
  }
  const mRot = new THREE.Matrix4(), mPos = new THREE.Matrix4();
  function poserRouleaux(angle) {
    mRot.makeRotationX(angle);
    for (const im of rouleaux) {
      for (let i = 0; i < nRouleaux; i++) { mPos.makeTranslation(0, ROULEAU.centre, zRouleaux[i]).multiply(mRot); im.setMatrixAt(i, mPos); }
      im.instanceMatrix.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // 3. Antennes : centrées en hauteur, doublées quand la hauteur intérieure double
  // ------------------------------------------------------------------------------------------------
  const antNoeud = parNom.get('antennes');
  const antBase = []; antNoeud.traverse((m) => { if (m.isMesh) antBase.push({ g: geometrieMonde(m), mat: m.material }); });
  antNoeud.visible = false;
  const groupeAnt = new THREE.Group(); scene.add(groupeAnt);
  let antennesPos = [];   // centres (three) des faces émettrices, pour les ondes
  function construireAntennes(d) {
    groupeAnt.clear();
    antennesPos = [];
    for (let k = 0; k < d.nAnt; k++) {
      const yk = Z_ROULEAU + d.Hi * (k + 0.5) / d.nAnt - ANTENNE.yc0;
      for (const b of antBase) {
        const g = b.g.clone(); const a = g.attributes.position.array;
        for (let i = 0; i < a.length; i += 3) { a[i] += (Math.abs(a[i]) > SEUILS.x ? Math.sign(a[i]) * d.dX / 2 : 0); a[i + 1] += yk; }
        g.computeBoundingSphere();
        const m = new THREE.Mesh(g, b.mat); m.castShadow = m.receiveShadow = true;
        groupeAnt.add(m);
      }
      for (const s of [-1, 1]) antennesPos.push({ cote: s, p: new THREE.Vector3(s * (0.367 + d.dX / 2), ANTENNE.yc0 + yk, -ANTENNE.yb) });
    }
  }

  // ------------------------------------------------------------------------------------------------
  // 4. Rideaux à lanières (souples, déformés à chaque image)
  // ------------------------------------------------------------------------------------------------
  const matLaniere = new THREE.MeshStandardMaterial({ color: '#0b0b0c', roughness: 0.32, metalness: 0, side: THREE.DoubleSide });
  const rideaux = [-1, 1].map((cote) => {   // cote Blender : −1 entrée, +1 sortie
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), matLaniere);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
    scene.add(mesh);
    return { cote, mesh, lanieres: [] };
  });
  function construireRideaux(d) {
    const n = Math.ceil((d.Wi - RIDEAU.largeur) / RIDEAU.pas - 1e-9) + 1;
    const decal = (d.Wi - RIDEAU.largeur - (n - 1) * RIDEAU.pas) / 2;
    const S = RIDEAU.seg;
    for (const r of rideaux) {
      r.lanieres = Array.from({ length: n }, (_, k) => ({
        x: -d.Wi / 2 + decal + k * RIDEAU.pas + RIDEAU.largeur / 2,
        py: r.cote * (RIDEAU.y + d.dY / 2) + (k % 2 ? 1 : -1) * RIDEAU.ep * 1.3,
        alea: (Math.sin((k + 1) * 12.9898 * (r.cote + 3)) * 43758.5453 % 1) * 0.03,
      }));
      const pos = new Float32Array(n * (S + 1) * 4 * 3), idx = [];
      for (let k = 0; k < n; k++) {
        const o = k * (S + 1) * 4;
        for (let j = 0; j < S; j++) {
          const a = o + j * 4, c = a + 4;
          idx.push(a, a + 2, c + 2, a, c + 2, c, a + 1, c + 1, c + 3, a + 1, c + 3, a + 3, a, c, c + 1, a, c + 1, a + 1, a + 2, a + 3, c + 3, a + 2, c + 3, c + 2);
        }
        const b = o + S * 4; idx.push(b, b + 1, b + 3, b, b + 3, b + 2);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx);
      r.mesh.geometry.dispose(); r.mesh.geometry = g;
    }
  }
  // état du carton pour les lanières : yv (centre virtuel, Blender), dimensions
  function poserRideaux(d, yv) {
    const S = RIDEAU.seg, Zt = RIDEAU.zHaut + d.dZ, l = Zt - RIDEAU.zBas;
    const HC = Z_ROULEAU + contenant.H, h = Math.max(Zt - HC, 0.001);
    const reach = Math.sqrt(Math.max(l * l - h * h, 0)), thmax = Math.acos(clamp(h / l, 0, 1));
    const avant = yv + contenant.L / 2, arriere = yv - contenant.L / 2;
    for (const r of rideaux) {
      const a = r.mesh.geometry.attributes.position.array;
      const pyc = r.cote * (RIDEAU.y + d.dY / 2);
      const tau = (arriere - (pyc + reach)) / vitesse;
      const bal = tau > 0 ? thmax * Math.exp(-tau / 0.45) * Math.cos(2 * Math.PI * tau / 0.8) : 0;
      r.lanieres.forEach((ln, k) => {
        const masque = Math.abs(ln.x) < contenant.W / 2 + 0.06;
        const dd = avant - ln.py;
        const contact = masque && dd > 0 && arriere < ln.py + reach;
        const de = clamp(dd, 0, reach), s1 = Math.max(Math.hypot(de, h), 0.001);
        const phi = (masque ? bal : 0) + ln.alea;
        for (let j = 0; j <= S; j++) {
          const s = l * j / S;
          let yb, zb;
          if (contact) {
            if (s < s1) { yb = ln.py + de * s / s1; zb = Zt - h * s / s1; } else { yb = ln.py + de; zb = HC - (s - s1); }
          } else {
            const ang = phi * (0.55 + 0.45 * j / S);
            yb = ln.py + s * Math.sin(ang); zb = Zt - s * Math.cos(ang);
          }
          let i = (k * (S + 1) + j) * 4 * 3;
          for (const xx of [ln.x - RIDEAU.largeur / 2, ln.x + RIDEAU.largeur / 2]) {
            for (const e of [-RIDEAU.ep / 2, RIDEAU.ep / 2]) { a[i++] = xx; a[i++] = zb; a[i++] = -(yb + e); }
          }
        }
      });
      r.mesh.geometry.attributes.position.needsUpdate = true;
      r.mesh.geometry.computeVertexNormals();
    }
  }

  // ------------------------------------------------------------------------------------------------
  // 5. Pieds sous les convoyeurs allongés
  // ------------------------------------------------------------------------------------------------
  const matPied = (v.stage.materials.get('Material.001') ?? [new THREE.MeshStandardMaterial({ color: '#b8bcc0', metalness: 0.9, roughness: 0.35 })])[0];
  const matPatin = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.8 });
  const groupePieds = new THREE.Group(); scene.add(groupePieds);
  function construirePieds(d) {
    groupePieds.clear();
    const porteAFaux = 0.284 + d.e;
    if (porteAFaux <= (T.porteAFauxMax ?? 0.60)) return;
    const k = Math.ceil((porteAFaux - 0.10) / (T.pasPieds ?? 1.20));
    const xr = 0.398 + d.dX / 2, yw = 0.695 + d.dY / 2;
    const boite = (sx, sy, sz, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; groupePieds.add(m); };
    for (const s of [-1, 1]) for (let j = 0; j < k; j++) {
      const z = -s * (yw + (porteAFaux - 0.06) * (j + 1) / k);
      for (const sx of [-1, 1]) {
        boite(0.04, 0.775, 0.04, sx * xr, 0.4075, z, matPied);
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 20), matPatin); p.position.set(sx * xr, 0.008, z); groupePieds.add(p);
      }
      boite(2 * xr + 0.04, 0.03, 0.04, 0, 0.81, z, matPied);
      boite(2 * xr, 0.03, 0.03, 0, 0.16, z, matPied);
    }
  }

  // ------------------------------------------------------------------------------------------------
  // 6. Carton : dimensions, position, fondu
  // ------------------------------------------------------------------------------------------------
  const carton = parNom.get('Carton');
  const matsCarton = [];
  carton.traverse((m) => {
    if (!m.isMesh) return;
    m.material = [].concat(m.material).map((x) => { const c = x.clone(); c.transparent = false; c.depthWrite = true; c.alphaTest = 0; c.opacity = 1; c.side = THREE.DoubleSide; matsCarton.push(c); return c; });
    if (m.material.length === 1) m.material = m.material[0];
    m.castShadow = m.receiveShadow = true;
  });
  // Habillage (étiquettes, scotch) : hors du nœud du carton pour ne pas suivre son échelle.
  // Étiquettes à taille fixe posées sur les grandes faces ; scotch de 5 cm reconstruit à la longueur du carton.
  scene.updateMatrixWorld(true);
  const habillage = new THREE.Group(); scene.add(habillage);
  const origineCarton = carton.getWorldPosition(new THREE.Vector3());
  function extraire(nom) {
    const m = parNom.get(nom); if (!m?.isMesh) return null;
    const g = geometrieMonde(m); g.translate(-origineCarton.x, -origineCarton.y, -origineCarton.z);
    g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z);
    const mesh = new THREE.Mesh(g, m.material); mesh.castShadow = mesh.receiveShadow = true;
    m.parent.remove(m); habillage.add(mesh);
    return { mesh, centre: c };
  }
  const etiquettes = ['Carton etiquette D', 'Carton etiquette G'].map(extraire).filter(Boolean);
  const scotch = (() => { const m = parNom.get('Carton scotch'); if (!m?.isMesh) return null; const mat = m.material; m.parent.remove(m);
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.castShadow = true; habillage.add(mesh); return mesh; })();
  function poserHabillage() {
    const { L, W, H } = contenant;
    for (const e of etiquettes) {
      const k = clamp(Math.min((H - 0.03) / 0.10, (L - 0.03) / 0.15), 0.2, 1);   // réduite seulement si la face est trop petite
      e.mesh.scale.setScalar(k);
      e.mesh.position.set(Math.sign(e.centre.x) * (W / 2 + 0.0006), clamp(e.centre.y, -H / 2 + 0.06 * k, H / 2 - 0.06 * k), 0);
    }
    if (scotch) {
      const t = 0.0006, lw = 0.025, rabat = Math.min(0.07, H * 0.4);
      const chemin = [[L / 2 + t, H / 2 - rabat], [L / 2 + t, H / 2 + t], [-L / 2 - t, H / 2 + t], [-L / 2 - t, H / 2 - rabat]];
      const pos = [], uv = [], idx = [];
      let acc = 0;
      chemin.forEach(([z, y], i) => {
        if (i) acc += Math.hypot(z - chemin[i - 1][0], y - chemin[i - 1][1]);
        for (const x of [-lw, lw]) { pos.push(x, y, z); uv.push((x + lw) / (2 * lw), acc / 0.2); }
      });
      for (let i = 0; i < 3; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      scotch.geometry.dispose(); scotch.geometry = g;
    }
  }
  function opaciteCarton(o) {
    for (const m of matsCarton) {
      const tr = o < 0.999;
      if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; }
      m.opacity = o;
    }
    carton.visible = o > 0.003;
    habillage.visible = carton.visible;
  }

  // ------------------------------------------------------------------------------------------------
  // 7. Écran : canvas dessiné par ecran.js, appliqué au matériau « intérieur écran »
  // ------------------------------------------------------------------------------------------------
  const toile = document.createElement('canvas'); toile.width = ECRAN_L; toile.height = ECRAN_H;
  const ctxEcran = toile.getContext('2d');
  // Incrustation : le même canvas, affiché en grand pendant la lecture (lisible quelle que soit la taille du tunnel)
  const incruste = document.createElement('figure');
  incruste.className = 'tunnel-ecran verre';
  incruste.innerHTML = '<figcaption>Écran du tunnel</figcaption>';
  incruste.hidden = T.ecranIncruste === false;
  incruste.append(toile);
  document.querySelector('.scene').append(incruste);
  let minuterieIncruste = null;
  const texEcran = new THREE.CanvasTexture(toile);
  texEcran.flipY = false; texEcran.colorSpace = THREE.SRGBColorSpace; texEcran.anisotropy = 4;
  for (const m of v.stage.materials.get('intérieur écran') ?? []) {
    m.map = texEcran; m.emissiveMap = texEcran; m.emissive = new THREE.Color('#ffffff'); m.emissiveIntensity = T.ecranLuminosite ?? 0.85;
    m.needsUpdate = true;
  }
  const logoEcran = new Image();
  logoEcran.src = v.relatif(T.logoEcran ?? config.marque?.logo);
  await logoEcran.decode().catch(() => {});
  const epc = epcDemo(TOTAL_ARTICLES);
  let ecranCle = '';
  function majEcran(phase, lus) {
    const cle = `${phase}:${lus}:${dims.nAnt}`;
    if (cle === ecranCle) return;
    ecranCle = cle;
    const maintenant = new Date();
    dessinerEcran(ctxEcran, {
      phase, lus, total: TOTAL_ARTICLES, epc: epc.slice(0, lus), antennes: 2 * dims.nAnt,
      colis: T.colis ?? 'LT-2026-0412',
      temps: maintenant.toLocaleDateString('fr-FR') + ' ' + maintenant.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    }, logoEcran);
    texEcran.needsUpdate = true;
  }

  // ------------------------------------------------------------------------------------------------
  // 8. Ondes radio (émission des antennes, réponse des étiquettes)
  // ------------------------------------------------------------------------------------------------
  const geoOnde = new THREE.TorusGeometry(1, 0.035, 8, 72);
  const ondes = [];
  const groupeOndes = new THREE.Group(); groupeOndes.renderOrder = 20; scene.add(groupeOndes);
  const couleurEmission = new THREE.Color(T.couleurEmission ?? '#2f7dff');
  const couleurReponse = new THREE.Color(T.couleurReponse ?? '#00f879');
  function onde(p, dirX, couleur, r0, r1, distance, duree) {
    const m = new THREE.Mesh(geoOnde, new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    m.rotation.y = Math.PI / 2; m.renderOrder = 20;
    groupeOndes.add(m);
    ondes.push({ m, p: p.clone(), dirX, r0, r1, distance, duree, t: 0 });
  }
  function majOndes(dt) {
    for (let i = ondes.length - 1; i >= 0; i--) {
      const o = ondes[i]; o.t += dt;
      const k = o.t / o.duree;
      if (k >= 1) { groupeOndes.remove(o.m); o.m.material.dispose(); ondes.splice(i, 1); continue; }
      const r = o.r0 + (o.r1 - o.r0) * k;
      o.m.scale.setScalar(r);
      o.m.position.copy(o.p).add(tmp.set(o.dirX * o.distance * k, 0, 0));
      o.m.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.4)) * (1 - k) * 1.6;
    }
  }

  // ------------------------------------------------------------------------------------------------
  // 9. Vue en coupe : panneaux du côté caméra rendus transparents pendant la lecture
  // ------------------------------------------------------------------------------------------------
  // Panneaux du tunnel (tunnel.panneaux.objets) découpés en parois : côté +X, côté −X, dessus, reste.
  // À chaque image, les parois situées entre la caméra et l'intérieur du tunnel prennent l'opacité « côté caméra »
  // (point ouvert ou lecture) ; les autres restent opaques, pour que le fond derrière l'objet reste plein.
  const coupe = { cible: 0 };   // 1 pendant la lecture
  const parois = { px: [], nx: [], dessus: [], reste: [] };   // matériaux propres par paroi
  const opac = { px: 1, nx: 1, dessus: 1, reste: 1 };
  {
    const objets = new Set((T.panneaux ?? T.carcasse)?.objets ?? ['Cadre tunnel', 'caches plastique', 'profliés cache', 'Protection profilé cache']);
    const sx = T.parois?.seuilX ?? 0.30, sy = T.parois?.seuilY ?? 1.30;
    for (const nom of objets) {
      const n = parNom.get(nom); if (!n) continue;
      const liste = []; n.traverse((m) => { if (m.isMesh) liste.push(m); });
      for (const m of liste) {
        const o = deformables.find((x) => x.mesh === m); if (!o) continue;
        const g = m.geometry, index = g.index ? g.index.array : null;
        const nTri = (index ? index.length : g.attributes.position.count) / 3;
        const groupes = { px: [], nx: [], dessus: [], reste: [] };
        for (let t = 0; t < nTri; t++) {
          let cx = 0, cy = 0;
          const ids = [0, 1, 2].map((c) => (index ? index[t * 3 + c] : t * 3 + c));
          for (const vi of ids) { cx += o.monde[vi * 3]; cy += o.monde[vi * 3 + 1]; }
          cx /= 3; cy /= 3;
          (cx > sx ? groupes.px : cx < -sx ? groupes.nx : cy > sy ? groupes.dessus : groupes.reste).push(...ids);
        }
        let premier = true;
        for (const [k, ids] of Object.entries(groupes)) {
          if (!ids.length) continue;
          let mesh = m;
          if (premier) { g.setIndex(ids); premier = false; }
          else {
            const g2 = g.clone(); g2.setIndex(ids);
            mesh = new THREE.Mesh(g2, m.material);
            mesh.matrixAutoUpdate = false; mesh.matrix.copy(m.matrix);
            mesh.castShadow = mesh.receiveShadow = true;
            m.parent.add(mesh);
            deformables.push({ mesh, monde: o.monde, rigide: false, centre: o.centre, inv: o.inv });
          }
          const mats = [].concat(mesh.material).map((x) => { const c = x.clone(); parois[k].push({ mat: c, transparentInit: c.transparent }); return c; });
          mesh.material = mats.length === 1 ? mats[0] : mats;
        }
      }
    }
  }
  // Logo des panneaux (matériau tunnel.logo.materiau) : ses coordonnées de texture sont recalculées à chaque taille pour
  // que le logo garde ses dimensions réelles, centré sur sa face (sinon il s'étire avec la paroi). Les triangles sont
  // regroupés par orientation (face +X, −X, dessus…) et chaque face reçoit son propre ajustement affine u, v = f(a, b),
  // (a, b) = les deux axes du plan de la face, calculé sur la géométrie d'origine.
  const logos = [];
  {
    const nomMat = T.logo?.materiau ?? 'tunnel noir et blanc';
    const AXES = [[2, 1], [0, 2], [0, 1]];   // axe dominant de la normale x, y, z → axes du plan
    scene.traverse((m) => {
      if (!m.isMesh || ![].concat(m.material).some((x) => x.name === nomMat)) return;
      const o = deformables.find((x) => x.mesh === m); if (!o) return;
      const uvAt = m.geometry.attributes.uv; if (!uvAt) return;
      const index = m.geometry.index ? m.geometry.index.array : [...Array(uvAt.count).keys()];
      const P = (i) => new THREE.Vector3(o.monde[i * 3], o.monde[i * 3 + 1], o.monde[i * 3 + 2]);
      const faces = new Map();   // clé d'orientation → Set de sommets
      for (let t = 0; t < index.length; t += 3) {
        const [i0, i1, i2] = [index[t], index[t + 1], index[t + 2]];
        const n = P(i1).sub(P(i0)).cross(P(i2).sub(P(i0)));
        if (n.lengthSq() < 1e-14) continue;
        const ax = [0, 1, 2].reduce((m2, k) => (Math.abs(n.getComponent(k)) > Math.abs(n.getComponent(m2)) ? k : m2), 0);
        const cle = `${ax}${Math.sign(n.getComponent(ax))}`;
        if (!faces.has(cle)) faces.set(cle, { ax, ids: new Set() });
        for (const i of [i0, i1, i2]) faces.get(cle).ids.add(i);
      }
      const groupes = [];
      for (const { ax, ids } of faces.values()) {
        const [ka, kb] = AXES[ax];
        const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], bu = [0, 0, 0], bv = [0, 0, 0];
        let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
        for (const i of ids) {
          const A = o.monde[i * 3 + ka], B = o.monde[i * 3 + kb], r = [A, B, 1];
          amin = Math.min(amin, A); amax = Math.max(amax, A); bmin = Math.min(bmin, B); bmax = Math.max(bmax, B);
          for (let x = 0; x < 3; x++) { for (let y = 0; y < 3; y++) S[x][y] += r[x] * r[y]; bu[x] += r[x] * uvAt.getX(i); bv[x] += r[x] * uvAt.getY(i); }
        }
        const M = new THREE.Matrix3().set(...S[0], ...S[1], ...S[2]);
        if (ids.size < 3 || Math.abs(M.determinant()) < 1e-14) continue;   // face trop petite (tranche) : UV inchangés
        M.invert();
        groupes.push({ ka, kb, ids: [...ids], cu: new THREE.Vector3(...bu).applyMatrix3(M), cv: new THREE.Vector3(...bv).applyMatrix3(M), c0: [(amin + amax) / 2, (bmin + bmax) / 2] });
      }
      if (!groupes.length) return;
      const uvF = new Float32Array(uvAt.count * 2);
      for (let i = 0; i < uvAt.count; i++) { uvF[i * 2] = uvAt.getX(i); uvF[i * 2 + 1] = uvAt.getY(i); }
      m.geometry.setAttribute('uv', new THREE.BufferAttribute(uvF, 2));
      for (const mat of [].concat(m.material)) if (mat.name === nomMat && mat.map) {
        mat.map.wrapS = mat.map.wrapT = THREE.ClampToEdgeWrapping; mat.map.needsUpdate = true;
      }
      logos.push({ m, groupes });
    });
  }
  function majLogos() {
    const w = new THREE.Vector3();
    for (const L of logos) {
      const pos = L.m.geometry.attributes.position, uv = L.m.geometry.attributes.uv;
      const monde = (i) => w.fromBufferAttribute(pos, i).applyMatrix4(L.m.matrixWorld);
      for (const g of L.groupes) {
        let amin = Infinity, amax = -Infinity, bmin = Infinity, bmax = -Infinity;
        const ab = g.ids.map((i) => { monde(i); const A = w.getComponent(g.ka), B = w.getComponent(g.kb);
          amin = Math.min(amin, A); amax = Math.max(amax, A); bmin = Math.min(bmin, B); bmax = Math.max(bmax, B); return [A, B]; });
        const da = g.c0[0] - (amin + amax) / 2, db = g.c0[1] - (bmin + bmax) / 2;
        g.ids.forEach((i, n) => {
          const A = ab[n][0] + da, B = ab[n][1] + db;
          uv.setXY(i, g.cu.x * A + g.cu.y * B + g.cu.z, g.cv.x * A + g.cv.y * B + g.cv.z);
        });
      }
      uv.needsUpdate = true;
    }
  }
  // Opacités : vue standard (vues.<vueInitiale>.opacitePanneaux, toutes les parois) ; point ouvert
  // (points[i].opacitePanneaux, parois côté caméra seulement) ; lecture (vues.lecture.opaciteCoteCamera côté caméra,
  // vues.lecture.opacitePanneaux pour les autres). Tout se règle dans l'éditeur.
  const nombre = (x) => (x !== undefined && x !== null && x !== '' && Number.isFinite(+x) ? clamp(+x, 0, 1) : undefined);
  function majOpacites(dt) {
    const d = dims, c = camera.position;
    const devant = { px: c.x > 0.44 + d.dX / 2, nx: c.x < -(0.44 + d.dX / 2), dessus: c.y > 1.40 + d.dZ, reste: false };
    const standard = nombre(config.vues?.[config.vueInitiale]?.opacitePanneaux) ?? 1;
    const p = v.etat.point ? config.points.find((x) => x.id === v.etat.point) : null;
    let coteCam, autres;
    if (coupe.cible) {
      const L = config.vues?.lecture ?? {};
      coteCam = nombre(L.opaciteCoteCamera) ?? nombre(T.coupe?.opacite) ?? 0.12;
      autres = nombre(L.opacitePanneaux) ?? 1;
    } else if (p) {
      coteCam = nombre(p.opacitePanneaux ?? p.opaciteCarcasse) ?? 1;
      autres = 1;
    } else coteCam = autres = standard;
    const k = Math.min(1, dt * 4);
    for (const [g, liste] of Object.entries(parois)) {
      opac[g] += ((devant[g] ? coteCam : autres) - opac[g]) * k;
      const op = opac[g];
      for (const e of liste) {
        const tr = op < 0.995 || e.transparentInit;
        if (e.mat.transparent !== tr) { e.mat.transparent = tr; e.mat.depthWrite = !tr; e.mat.needsUpdate = true; }
        e.mat.opacity = op;
        e.mat.visible = op > 0.004;
      }
    }
  }



  // ------------------------------------------------------------------------------------------------
  // 10. Cotes du tunnel (outil « Dimensions » du moteur)
  // ------------------------------------------------------------------------------------------------
  const matCote = new THREE.MeshBasicMaterial({ color: '#1d1d1b', depthTest: false, transparent: true, toneMapped: false });
  const groupeCotes = new THREE.Group(); groupeCotes.visible = false; scene.add(groupeCotes);
  const geoTrait = new THREE.CylinderGeometry(1, 1, 1, 8);   // rayon = épaisseur/2 des réglages « Mesures »
  const cotesHtml = ['longueur', 'largeur', 'hauteur'].map((k) => { const el = document.createElement('div'); el.className = 'cote'; el.hidden = true; calque.append(el); return { k, el, pos: new THREE.Vector3() }; });
  function trait(a, b) {
    const m = new THREE.Mesh(geoTrait, matCote); const dv = b.clone().sub(a);
    m.position.copy(a).addScaledVector(dv, 0.5); m.scale.set(0.003, dv.length(), 0.003);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()); m.renderOrder = 10; groupeCotes.add(m);
  }
  function construireCotes() {
    groupeCotes.clear();
    const bb = new THREE.Box3();
    for (const o of deformables) if (o.mesh.visible) bb.expandByObject(o.mesh);
    for (const r of rouleaux) bb.expandByObject(r);
    const { min, max } = bb, e = 0.12, t = 0.03;
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const lignes = {
      longueur: [V(max.x + e, 0.02, max.z), V(max.x + e, 0.02, min.z), V(t, 0, 0)],
      largeur: [V(min.x, 0.02, max.z + e), V(max.x, 0.02, max.z + e), V(0, 0, t)],
      hauteur: [V(max.x + e, 0, max.z + e), V(max.x + e, max.y, max.z + e), V(t, 0, 0)],
    };
    const textes = { longueur: `Longueur hors tout ${fmtM(max.z - min.z)}`, largeur: `Largeur hors tout ${fmtM(max.x - min.x)}`, hauteur: `Hauteur hors tout ${fmtM(max.y)}` };
    for (const c of cotesHtml) {
      const [a, b, p] = lignes[c.k];
      trait(a, b); trait(a.clone().add(p), a.clone().sub(p)); trait(b.clone().add(p), b.clone().sub(p));
      c.pos.copy(a).add(b).multiplyScalar(0.5);
      c.el.textContent = textes[c.k];
    }
    return bb;
  }

  // ------------------------------------------------------------------------------------------------
  // 11. Vues et pastilles : recalées sur la taille du tunnel
  // ------------------------------------------------------------------------------------------------
  const echelleVues = { k: 1, dy: 0 };
  let tailleRef = null;
  v.transformerVue?.((r) => {   // config.vues reste intacte (l'éditeur l'enregistre telle quelle)
    const cible = r.cible.clone(); cible.y += echelleVues.dy;
    return { position: r.position.clone().sub(r.cible).multiplyScalar(echelleVues.k).add(cible), cible };
  }, (r) => {                   // inverse : une vue cadrée sur un tunnel agrandi est ramenée à la taille de départ
    const cible = r.cible.clone(); cible.y -= echelleVues.dy;
    return { position: r.position.clone().sub(r.cible).divideScalar(echelleVues.k).add(cible), cible };
  });
  const ancresBase = new Map([...v.pastilles].map(([id, x]) => [id, x.point.clone()]));
  // ancre.objet : la pastille suit le décalage d'un bloc de cet objet (pièce rigide)
  const centresObjets = new Map();
  for (const [, x] of v.pastilles) {
    const nom = x.p.ancre?.objet;
    const o = deformables.find((q) => q.rigide && nom && parNom.get(nom) && (q.mesh === parNom.get(nom) || q.mesh.parent === parNom.get(nom)));
    if (o) centresObjets.set(nom, o.centre.clone());   // centre d'origine de l'objet (positions monde avant déformation)
  }
  function recaler(d, bb) {
    const taille = bb.getSize(new THREE.Vector3());
    tailleRef ??= { taille: taille.clone(), dZ: d.dZ };   // les vues du JSON sont cadrées sur le contenant de départ
    const ref = tailleRef.taille;
    const k = Math.max(taille.x / ref.x, taille.y / ref.y, taille.z / ref.z, 1);
    echelleVues.k = k; echelleVues.dy = (d.dZ - tailleRef.dZ) / 2;
    for (const [id, x] of v.pastilles) {
      const b = ancresBase.get(id); if (!b) continue;
      if (x.p.ancre?.suivi === 'antenne') {
        const a = antennesPos.filter((q) => q.cote === 1).at(-1);
        x.point.set(a.p.x, a.p.y + 0.12, a.p.z);
      } else if (centresObjets.has(x.p.ancre?.objet)) x.point.copy(b).add(decalage(centresObjets.get(x.p.ancre.objet), d, off));
      else x.point.copy(b).add(decalage(b, d, off));
    }
    controls.maxDistance = 14 * Math.max(1, k * 0.8);
  }

  // ------------------------------------------------------------------------------------------------
  // 12. Assemblage
  // ------------------------------------------------------------------------------------------------
  let dims = dimensionsTunnel(contenant);
  if (!T.doublerAntennes) dims.nAnt = 1;
  const lecture = { active: false, t: 0, fin: 0, y0: 0, y1: 0, lus: 0, phase: 'attente', tEmission: 0, termine: false };
  function bornesLecture() {
    const d = dims, L = contenant.L;
    lecture.y0 = -(RIDEAU.y + d.dY / 2) - L / 2 - 0.03;
    lecture.y1 = 0.979 + d.dY / 2 + d.e - L / 2 - 0.02;
    lecture.yc = RIDEAU.y + d.dY / 2;
    lecture.fin = (lecture.y1 + 0.8 * vitesse - lecture.y0) / vitesse + 1.4;
  }
  function assembler() {
    dims = dimensionsTunnel(contenant);
    if (!T.doublerAntennes) dims.nAnt = 1;   // une antenne par côté (doublement désactivé par défaut)
    appliquerZones(dims);
    scene.updateMatrixWorld(true);
    majLogos();
    construireRouleaux(dims);
    construireAntennes(dims);
    construireRideaux(dims);
    construirePieds(dims);
    carton.scale.set(contenant.W / CARTON0.W, contenant.H / CARTON0.H, contenant.L / CARTON0.L);
    poserHabillage();
    bornesLecture();
    arreterLecture(true);
    const bb = construireCotes();
    recaler(dims, bb);
    stage.computeBounds();
    majResume();
  }
  function poserCarton(yv) {
    const y = Math.min(yv, lecture.y1);
    carton.position.set(0, Z_ROULEAU + contenant.H / 2, -y);
    habillage.position.copy(carton.position);
    const debutFondu = lecture.yc + contenant.L / 2 + 0.05;
    opaciteCarton(1 - clamp((yv - debutFondu) / Math.max(0.01, lecture.y1 + 0.8 * vitesse - debutFondu), 0, 1));
    poserRouleaux(-(y - lecture.y0) / ROULEAU.r);
    poserRideaux(dims, yv);
    return y;
  }

  // ------------------------------------------------------------------------------------------------
  // 13. Interface : dimensions du contenant et lecture
  // ------------------------------------------------------------------------------------------------
  const panneau = document.createElement('section');
  panneau.className = 'tunnel-panneau verre';
  panneau.innerHTML = `
    <h3>Dimensions du contenant</h3>
    <div class="tunnel-champs">
      <label>Longueur<input type="number" data-k="L" step="1" inputmode="numeric"><span>cm</span><input type="range" class="tunnel-curseur" data-k="L" step="1" aria-label="Longueur"></label>
      <label>Largeur<input type="number" data-k="W" step="1" inputmode="numeric"><span>cm</span><input type="range" class="tunnel-curseur" data-k="W" step="1" aria-label="Largeur"></label>
      <label>Hauteur<input type="number" data-k="H" step="1" inputmode="numeric"><span>cm</span><input type="range" class="tunnel-curseur" data-k="H" step="1" aria-label="Hauteur"></label>
    </div>
    <p class="tunnel-resume" aria-live="polite"></p>
    <button class="tunnel-lancer" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><span>Lancer la lecture</span></button>`;
  document.querySelector('.scene').append(panneau);
  const champs = [...panneau.querySelectorAll('input[type=number]')];
  const curseurs = [...panneau.querySelectorAll('input.tunnel-curseur')];
  for (const c of champs) {
    const [a, b] = limites[c.dataset.k];
    c.min = Math.round(a * 100); c.max = Math.round(b * 100);
    c.value = Math.round(contenant[c.dataset.k] * 100);
    c.title = `${c.min} à ${c.max} cm`;
  }
  for (const c of curseurs) {
    const [a, b] = limites[c.dataset.k];
    c.min = Math.round(a * 100); c.max = Math.round(b * 100); c.value = Math.round(contenant[c.dataset.k] * 100);
  }
  // glisser : le tunnel suit le curseur (au plus une reconstruction par image)
  let enAttente = false;
  for (const c of curseurs) {
    c.addEventListener('input', () => {
      panneau.querySelector(`input[type=number][data-k="${c.dataset.k}"]`).value = c.value;
      if (enAttente) return;
      enAttente = true;
      requestAnimationFrame(() => { enAttente = false; lireChamps(); });
    });
  }
  let minuterie = null;
  function lireChamps() {
    let change = false;
    for (const c of champs) {
      const k = c.dataset.k, [a, b] = limites[k];
      const val = parseFloat(String(c.value).replace(',', '.'));
      if (!Number.isFinite(val)) continue;
      const m = clamp(val / 100, a, b);
      if (Math.abs(m - contenant[k]) > 1e-6) { contenant[k] = m; change = true; }
    }
    if (change) assembler();
  }
  for (const c of champs) {
    c.addEventListener('input', () => { clearTimeout(minuterie); minuterie = setTimeout(lireChamps, 450); });
    c.addEventListener('change', () => { clearTimeout(minuterie); lireChamps(); c.value = Math.round(contenant[c.dataset.k] * 100); });
    c.addEventListener('input', () => { const r = panneau.querySelector(`input.tunnel-curseur[data-k="${c.dataset.k}"]`); if (r && c.value !== '') r.value = c.value; });
  }
  const resume = panneau.querySelector('.tunnel-resume');
  function majResume() {
    const d = dims;
    resume.innerHTML = `Passage ${fmtCm(d.Wi)} × ${fmtCm(d.Hi)} · tunnel ${fmtM(d.Lc)}<br>${nRouleaux} rouleaux · ${2 * d.nAnt} antennes UHF`;
  }
  const btnLancer = panneau.querySelector('.tunnel-lancer');
  btnLancer.addEventListener('click', () => (lecture.active ? arreterLecture(false) : lancerLecture()));

  // Caméra limitée au côté en coupe pendant la lecture
  const libre = { minAz: controls.minAzimuthAngle, maxAz: controls.maxAzimuthAngle, minDist: controls.minDistance, maxPol: controls.maxPolarAngle };
  function limiterCamera(oui) {
    if (oui) {
      const ouverture = T.cameraLecture?.ouverture ?? 0.75, az = T.cameraLecture?.azimut ?? Math.PI / 2;
      controls.minAzimuthAngle = az - ouverture; controls.maxAzimuthAngle = az + ouverture;
      controls.minDistance = T.cameraLecture?.distanceMin ?? 0.45;
      controls.maxPolarAngle = Math.PI * 0.55;
    } else {
      controls.minAzimuthAngle = libre.minAz; controls.maxAzimuthAngle = libre.maxAz;
      controls.minDistance = libre.minDist; controls.maxPolarAngle = libre.maxPol;
    }
  }
  function lancerLecture() {
    v.activerPoint(null);
    lecture.active = true; lecture.t = 0; lecture.lus = 0; lecture.termine = false; lecture.tEmission = 0;
    coupe.cible = 1;
    lecture.limiteeApresVol = true;   // les limites d'azimut, posées pendant le vol, feraient sauter la caméra
    const fige = config.vues?.lecture?.bloquee === true;   // réglable dans l'éditeur (Caméras du projet)
    if (config.vues?.lecture) v.allerVue('lecture', false, fige, 'lecture', 1.6, true);
    if (fige) lecture.limiteeApresVol = false;
    btnLancer.classList.add('en-cours'); btnLancer.querySelector('span').textContent = 'Arrêter la lecture';
    document.body.classList.add('lecture-en-cours');
    clearTimeout(minuterieIncruste); incruste.classList.add('visible');
  }
  function arreterLecture(reinit) {
    lecture.active = false; lecture.limiteeApresVol = false;
    coupe.cible = 0;
    limiterCamera(false);
    if (v.verrou?.source === 'lecture') v.bloquerCamera(false);
    btnLancer.classList.remove('en-cours'); btnLancer.querySelector('span').textContent = lecture.termine && !reinit ? 'Relancer la lecture' : 'Lancer la lecture';
    document.body.classList.remove('lecture-en-cours');
    clearTimeout(minuterieIncruste);
    if (reinit) incruste.classList.remove('visible');
    else minuterieIncruste = setTimeout(() => incruste.classList.remove('visible'), 5000);
    if (reinit || !lecture.termine) { lecture.lus = 0; lecture.termine = false; poserCarton(lecture.y0); majEcran('attente', 0); }
  }
  document.querySelector('#reinit')?.addEventListener('click', () => arreterLecture(true));

  // ------------------------------------------------------------------------------------------------
  // 14. Boucle
  // ------------------------------------------------------------------------------------------------
  v.surImage((dt) => {
    majOpacites(dt);
    if (lecture.limiteeApresVol && !(v.volEnCours?.() ?? false)) { lecture.limiteeApresVol = false; if (lecture.active) limiterCamera(true); }
    if (lecture.active) {
      lecture.t += dt;
      const yv = lecture.y0 + vitesse * lecture.t;
      const y = poserCarton(yv);
      // lecture des étiquettes : le carton traverse le champ des antennes
      const avant = y + contenant.L / 2;
      const p = clamp((avant - (ANTENNE.yb - 0.30)) / (contenant.L + 0.60), 0, 1);
      const lus = Math.min(TOTAL_ARTICLES, Math.floor(TOTAL_ARTICLES * (1 - Math.pow(1 - p, 1.4)) + 1e-6));
      const pasReponse = T.ondes?.reponseToutesLes ?? 4;
      if (Math.floor(lus / pasReponse) > Math.floor(lecture.lus / pasReponse)) {
        // réponse des étiquettes (une onde verte toutes les N lectures), vers chaque côté
        for (const s of [-1, 1]) onde(tmp.set(s * contenant.W / 2, Z_ROULEAU + contenant.H * (0.3 + Math.random() * 0.5), -y), s, couleurReponse, 0.03, 0.16 * Math.max(1, contenant.H / 0.25 * 0.6), 0.18, 0.7);
      }
      lecture.lus = lus;
      const dansChamp = p > 0 && p < 1;
      if (dansChamp) {
        lecture.tEmission -= dt;
        if (lecture.tEmission <= 0) {
          lecture.tEmission = T.ondes?.intervalleEmission ?? 0.75;
          for (const a of antennesPos) onde(a.p, -a.cote, couleurEmission, 0.06, 0.28 * Math.max(1, dims.Hi / REF.H0 / dims.nAnt * 1.3), Math.max(0.1, a.p.x * a.cote - contenant.W / 2 - 0.02), 0.95);
        }
      }
      if (lus >= TOTAL_ARTICLES) lecture.termine = true;
      majEcran(lecture.termine ? 'termine' : p > 0 ? 'lecture' : 'attente', lus);
      if (lecture.t >= lecture.fin) arreterLecture(false);
    }
    majOndes(dt);
    // cotes
    const on = !!v.etat.cotes;
    groupeCotes.visible = on;
    if (on) {   // couleur et épaisseur des traits : réglages « Mesures » de l'éditeur
      const ms = v.rendu.etat?.mesures ?? {};
      const r = Math.max(+ms.epaisseur || 0.006, 0.0005) / 2;
      for (const t of groupeCotes.children) { t.scale.x = r; t.scale.z = r; }
      const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(ms.couleur ?? '');
      if (m) { matCote.color.set(`#${m[1]}`); matCote.opacity = m[2] ? parseInt(m[2], 16) / 255 : 1; }
    }
    for (const c of cotesHtml) { c.el.hidden = !on; if (on) v.projeter(c.pos, c.el); }
  });

  assembler();
  majEcran('attente', 0);
  window.tunnel = { contenant, dims: () => dims, assembler, lancerLecture, arreterLecture, lecture, poserCarton };
}
