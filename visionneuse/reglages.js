// reglages.js — panneau de réglage du rendu, réservé à l'équipe 3D.
// Ouvert seulement avec « #reglages » dans l'adresse (ou ?reglages=1 en local),
// et jamais si canopee.config.json contient "reglagesAutorises": false (paquet client).
// Les réglages en cours sont gardés dans ce navigateur ; « Copier les réglages »
// donne le bloc JSON à intégrer dans canopee.config.json > « rendu ».

import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { HDRIS, TONE_MAPPINGS, RENDU_DEFAUT } from './rendu.js';

const CLE = 'bienesis-canopee-rendu';

const CSS = `
.reglages{--rg:var(--accent,var(--vert,#156d42));--rg-texte:var(--accent-texte,#fff);color:#000;position:absolute;top:76px;left:18px;width:300px;max-height:calc(100% - 110px);overflow:auto;z-index:6;
  background:rgba(255,255,255,.96);border-radius:10px;box-shadow:0 6px 24px rgba(15,81,49,.16);padding:14px 14px 12px;font-size:13px}
.reglages [hidden]{display:none!important}
.scene:has(.reglages:not(.ferme)) .fiche{left:336px}
.reglages h2{margin:0 0 2px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#000}
.reglages .aide{margin:0 0 8px;color:#000;font-size:12px}
.reglages fieldset{border:0;border-top:1px solid #e3e8e0;margin:8px 0 0;padding:8px 0 0}
.reglages legend{font-weight:700;color:#000;padding:0;margin-bottom:4px}
.reglages label{display:grid;grid-template-columns:92px 1fr 62px;gap:6px;align-items:center;margin:5px 0}
.reglages label.ligne{grid-template-columns:92px 1fr}
.reglages input[type=range]{width:100%;accent-color:var(--rg)}
.reglages input.saisie{width:100%;font:inherit;font-size:12.5px;padding:3px 4px;border:1px solid #cfd8cc;border-radius:6px;text-align:right;font-variant-numeric:tabular-nums;color:#000;background:#fff}
.reglages input.saisie:focus{border-color:var(--rg);outline:none;box-shadow:0 0 0 2px color-mix(in srgb,var(--rg) 25%,transparent)}
.reglages{color-scheme:light}
.reglages select,.reglages option{color:#000;background-color:#fff}
.reglages select,.reglages input[type=text],.reglages input[type=number]{color:#000;font:inherit;padding:4px 6px;border:1px solid #cfd8cc;border-radius:6px;background:#fff;width:100%}
.reglages input[type=color]{width:100%;height:28px;border:1px solid #cfd8cc;border-radius:6px;padding:0 2px;background:#fff}
.reglages .xyz{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
.reglages .boutons{display:flex;flex-wrap:wrap;gap:5px;margin-top:6px}
.reglages button{font:inherit;color:var(--rg);background:#fff;border:1px solid var(--rg);border-radius:6px;padding:5px 9px;cursor:pointer;font-weight:500}
.reglages button:hover{background:color-mix(in srgb,var(--rg) 10%,#fff)}
.reglages button:active{background:color-mix(in srgb,var(--rg) 18%,#fff)}
.reglages button.principal{color:var(--rg-texte);background:var(--rg);border-color:var(--rg);font-weight:700}
.reglages button.principal:hover{background:color-mix(in srgb,var(--rg) 85%,#000)}
.reglages textarea{width:100%;height:120px;font:11px/1.35 ui-monospace,Consolas,monospace;margin-top:6px;border:1px solid #cfd8cc;border-radius:6px}
.reglages .statut{min-height:16px;margin-top:4px;color:#000;font-weight:700}
.reglages .replier{float:right;font-size:14px;line-height:1;padding:2px 7px}
.reglages.ferme > :not(h2){display:none}
`;

export function ouvrirReglages({ rendu, camera, controls, canvas, stage, config }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);

  // brouillon gardé dans ce navigateur
  try {
    const b = JSON.parse(localStorage.getItem(CLE) || 'null');
    if (b) rendu.appliquer(b);
  } catch { /* stockage indisponible */ }
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(rendu.exporter())); } catch { /* */ } };

  const el = document.createElement('aside');
  el.className = 'reglages';
  el.innerHTML = `
    <h2>Réglages du rendu <button class="replier" title="Replier">–</button></h2>
    <p class="aide">Visible seulement avec #reglages. Les clients ne voient pas ce panneau.</p>
    <fieldset><legend>Colorimétrie</legend>
      <label class="ligne">Tone mapping <select data-k="toneMapping">${Object.keys(TONE_MAPPINGS).map((k) => `<option>${k}</option>`).join('')}</select></label>
      <label>Exposition <input type="range" data-k="exposition" min="0.2" max="3" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Saturation <input type="range" data-k="saturation" min="0" max="2" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Contraste <input type="range" data-k="contraste" min="0.5" max="1.6" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Luminosité <input type="range" data-k="luminosite" min="0.5" max="1.6" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Netteté <input type="range" data-k="nettete" min="0" max="1" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Grain <input type="range" data-k="grain" min="0" max="0.2" step="0.005"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
    </fieldset>
    <fieldset><legend>Environnement (HDRI)</legend>
      <label class="ligne">HDRI <select data-k="hdri.nom">${Object.entries(HDRIS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label>Intensité <input type="range" data-k="hdri.intensite" min="0" max="3" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Rotation <input type="range" data-k="hdri.rotation" min="0" max="360" step="1"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label class="ligne">Fond <select data-k="hdri.fond"><option value="ciel">Ciel en dégradé</option><option value="hdri">HDRI</option></select></label>
      <label>Flou du fond <input type="range" data-k="hdri.flou" min="0" max="1" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
    </fieldset>
    <fieldset><legend>Points d'intérêt</legend>
      <label class="ligne">Fond <input type="color" data-k="points.fond"></label>
      <label class="ligne">Texte <input type="color" data-k="points.texte"></label>
      <label class="ligne">Bordure <input type="color" data-k="points.bordure"></label>
      <label class="ligne">Police <select data-k="points.police"><option>Geist</option><option>Helvetica</option><option>Arial</option><option>Georgia</option><option>Système</option><option>Mono</option></select></label>
      <p class="aide">Repères numérotés dans la vue 3D et leurs étiquettes. Le point actif garde la couleur du thème.</p>
    </fieldset>
    <fieldset><legend>Végétation</legend>
      <label>Opacité de la vigne <input type="range" data-k="vigne.opacite" min="0" max="1" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <p class="aide">Hors mesures (1 = opaque).</p>
    </fieldset>
    <fieldset><legend>Mesures</legend>
      <label>Épaisseur du trait <input type="range" data-k="mesures.epaisseur" min="0.001" max="0.03" step="0.001"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Écartement X <input type="range" data-k="mesures.ecartementX" min="-0.1" max="0.3" step="0.005"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Écartement Y <input type="range" data-k="mesures.ecartementY" min="-0.1" max="0.3" step="0.005"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label>Écartement Z <input type="range" data-k="mesures.ecartementZ" min="-0.1" max="0.3" step="0.005"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <label class="ligne">Couleur du trait <input type="color" data-k="mesures.couleur"></label>
      <label>Opacité de la vigne <input type="range" data-k="mesures.opaciteVigne" min="0" max="1" step="0.01"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
      <p class="aide">Appliqués quand « Dimensions » est actif. Épaisseur et écartement en mètres (0.006 = 6 mm). L'écartement éloigne les cotes du produit sur chaque axe (X le long du rang, Y en hauteur, Z en travers).</p>
      <label class="ligne">Vignette : fond <input type="color" data-k="mesures.etiquetteFond"></label>
      <label class="ligne">Vignette : texte <input type="color" data-k="mesures.etiquetteTexte"></label>
      <label class="ligne">Vignette : bordure <input type="color" data-k="mesures.etiquetteBordure"></label>
      <label class="ligne">Vignette : police <select data-k="mesures.etiquettePolice"><option>Geist</option><option>Helvetica</option><option>Arial</option><option>Georgia</option><option>Système</option><option>Mono</option></select></label>
    </fieldset>
    <fieldset><legend>Lumières</legend>
      <label class="ligne">Lumière <select id="rg-liste"></select></label>
      <div class="boutons">
        <button data-ajout="soleil">+ Soleil</button><button data-ajout="ponctuelle">+ Ponctuelle</button><button data-ajout="spot">+ Spot</button>
        <button id="rg-suppr">Supprimer</button>
      </div>
      <div id="rg-lum">
        <label class="ligne">Nom <input type="text" data-l="nom"></label>
        <label class="ligne">Couleur <input type="color" data-l="couleur"></label>
        <label>Intensité <input type="range" data-l="intensite" min="0" max="10" step="0.05"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
        <label data-spot>Angle <input type="range" data-l="angle" min="5" max="80" step="1"><input type="text" inputmode="decimal" class="saisie" aria-label="Valeur"></label>
        <label class="ligne">Ombre <input type="checkbox" data-l="ombre" style="justify-self:start"></label>
        <label class="ligne">Position <span class="xyz"><input type="number" step="0.05" data-p="0"><input type="number" step="0.05" data-p="1"><input type="number" step="0.05" data-p="2"></span></label>
        <p class="aide">Déplacez la lumière avec les flèches dans la vue 3D.</p>
      </div>
    </fieldset>
    <fieldset><legend>Enregistrer et publier</legend>
      <div class="boutons">
        <button class="principal" id="rg-telecharger">Télécharger la configuration</button>
      </div>
      <p class="aide">Fichier JSON complet (rendu compris) : il remplace le JSON du projet sur le serveur.</p>
      <div class="boutons" data-claude>
        <button class="principal" id="rg-enregistrer">1. Enregistrer les réglages</button>
        <button class="principal" id="rg-publier">2. Publier</button>
      </div>
      <p class="aide" data-claude>Enregistrer fige ce rendu dans la page pour tous les visiteurs. Publier donne le lien en lecture seule à envoyer au client : il voit ce rendu, jamais ce panneau.</p>
      <div class="boutons">
        <button id="rg-copier">Copier les réglages</button>
        <button id="rg-defaut">Valeurs par défaut</button>
        <button id="rg-config">Revenir à la config</button>
      </div>
      <div class="statut" id="rg-statut"></div>
      <textarea id="rg-json" readonly></textarea>
    </fieldset>`;
  canvas.parentElement.append(el);
  const $ = (s) => el.querySelector(s);
  const etat = () => rendu.etat;
  let choisie = etat().lumieres[0]?.id ?? null;

  // ---- gizmo de déplacement et repères de lumières ----
  const tc = new TransformControls(camera, canvas);
  tc.setSize(0.8);
  stage.scene.add(tc.getHelper());
  tc.addEventListener('dragging-changed', (e) => { controls.enabled = !e.value; });
  tc.addEventListener('objectChange', () => {
    const l = etat().lumieres.find((x) => x.id === choisie);
    if (!l || !tc.object) return;
    l.position = tc.object.position.toArray();
    majLumiere(false);
    sauver();
  });
  const marqueurs = new Map();
  function majMarqueurs() {
    for (const [id, m] of marqueurs) if (!rendu.lumieres.has(id)) { m.removeFromParent(); marqueurs.delete(id); }
    for (const [id, o] of rendu.lumieres) {
      let m = marqueurs.get(id);
      if (!m || m.parent !== o.light) {
        m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false }));
        m.castShadow = false;
        o.light.add(m);
        marqueurs.set(id, m);
      }
      m.material.color.set(o.spec.couleur);
    }
    const o = rendu.lumieres.get(choisie);
    if (o) tc.attach(o.light); else tc.detach();
  }

  // ---- liaisons ----
  const lire = (k) => k.split('.').reduce((o, p) => o?.[p], etat());
  const partiel = (k, v) => { const [a, b] = k.split('.'); return b ? { [a]: { [b]: v } } : { [a]: v }; };
  const decimales = (r) => ((String(r?.step ?? '1').split('.')[1] || '').length);
  const afficher = (range, v) => {
    const s = range?.parentElement.querySelector('input.saisie');
    if (s && document.activeElement !== s) s.value = Number(v).toFixed(decimales(range));
  };

  function remplir() {
    for (const i of el.querySelectorAll('[data-k]')) {
      let v = lire(i.dataset.k);
      if (i.type === 'color' && !v) {
        const cs = getComputedStyle(document.documentElement);
        v = (cs.getPropertyValue('--accent').trim() || cs.getPropertyValue('--vert').trim() || '#156d42');
        if (!/^#[0-9a-f]{6}$/i.test(v)) v = '#156d42';
      }
      i.value = v;
      if (i.type === 'range') afficher(i, v);
    }
    const liste = $('#rg-liste');
    liste.innerHTML = '';
    for (const l of etat().lumieres) {
      const o = document.createElement('option');
      o.value = l.id; o.textContent = `${l.nom} (${l.type})`;
      liste.append(o);
    }
    if (!etat().lumieres.some((l) => l.id === choisie)) choisie = etat().lumieres[0]?.id ?? null;
    liste.value = choisie ?? '';
    remplirLumiere();
    majMarqueurs();
    $('#rg-json').value = JSON.stringify({ rendu: rendu.exporter() }, null, 2);
  }
  function remplirLumiere() {
    const l = etat().lumieres.find((x) => x.id === choisie);
    $('#rg-lum').hidden = !l;
    if (!l) return;
    const int = $('[data-l="intensite"]');
    int.max = l.type === 'soleil' ? 10 : 200;
    int.step = l.type === 'soleil' ? 0.05 : 0.5;
    $('[data-spot]').hidden = l.type !== 'spot';
    for (const i of el.querySelectorAll('[data-l]')) {
      const v = l[i.dataset.l] ?? (i.dataset.l === 'angle' ? 35 : '');
      if (i.type === 'checkbox') i.checked = !!v; else i.value = v;
      if (i.type === 'range') afficher(i, v);
    }
    for (const i of el.querySelectorAll('[data-p]')) i.value = l.position[+i.dataset.p].toFixed(2);
  }
  async function majLumiere(rafraichir = true) {
    await rendu.appliquer({ lumieres: etat().lumieres });
    majMarqueurs();
    if (rafraichir) remplir(); else { remplirLumiere(); $('#rg-json').value = JSON.stringify({ rendu: rendu.exporter() }, null, 2); }
  }

  el.addEventListener('input', async (e) => {
    const i = e.target;
    if (i.classList.contains('saisie')) return;   // saisie manuelle : appliquée à la validation (change)
    if (i.type === 'range') afficher(i, i.value);
    if (i.dataset.k) {
      const v = (i.tagName === 'SELECT' || i.type === 'color') ? i.value : parseFloat(i.value);
      await rendu.appliquer(partiel(i.dataset.k, v));
      $('#rg-json').value = JSON.stringify({ rendu: rendu.exporter() }, null, 2);
      sauver();
    } else if (i.dataset.l || i.dataset.p !== undefined) {
      const l = etat().lumieres.find((x) => x.id === choisie);
      if (!l) return;
      if (i.dataset.p !== undefined) l.position[+i.dataset.p] = parseFloat(i.value) || 0;
      else if (i.type === 'checkbox') l[i.dataset.l] = i.checked;
      else if (i.type === 'range') l[i.dataset.l] = parseFloat(i.value);
      else l[i.dataset.l] = i.value;
      if (i.dataset.l === 'nom') {   // pas de re-rendu pendant la saisie : on garde le curseur
        const opt = [...$('#rg-liste').options].find((o) => o.value === l.id);
        if (opt) opt.textContent = `${l.nom} (${l.type})`;
      }
      await majLumiere(false);
      sauver();
    } else if (i.id === 'rg-liste') {
      choisie = i.value;
      remplirLumiere();
      majMarqueurs();
    }
  });

  // saisie manuelle d'une valeur : Entrée ou sortie du champ ; bornée par le curseur
  el.addEventListener('change', (e) => {
    const s = e.target;
    if (!s.classList?.contains('saisie')) return;
    const r = s.parentElement.querySelector('input[type=range]');
    const v = parseFloat(String(s.value).replace(',', '.'));
    if (!r || Number.isNaN(v)) { if (r) s.value = Number(r.value).toFixed(decimales(r)); return; }
    r.value = Math.min(Math.max(v, +r.min), +r.max);
    s.value = Number(r.value).toFixed(decimales(r));
    r.dispatchEvent(new Event('input', { bubbles: true }));
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.classList?.contains('saisie')) e.target.blur(); });

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.classList.contains('replier')) { el.classList.toggle('ferme'); b.textContent = el.classList.contains('ferme') ? '+' : '–'; return; }
    if (b.dataset.ajout) {
      const t = b.dataset.ajout;
      const id = `${t}-${Date.now().toString(36)}`;
      const noms = { soleil: 'Soleil', ponctuelle: 'Ponctuelle', spot: 'Spot' };
      const n = etat().lumieres.filter((l) => l.type === t).length + 1;
      etat().lumieres.push({
        id, nom: `${noms[t]} ${n}`, type: t, couleur: '#ffffff',
        intensite: t === 'soleil' ? 1 : 15, position: t === 'soleil' ? [3, 5, 3] : [0.6, 1.8, 0.8], ombre: false,
        ...(t === 'spot' ? { angle: 35 } : {}),
      });
      choisie = id;
      await majLumiere();
      sauver();
    } else if (b.id === 'rg-suppr') {
      etat().lumieres = etat().lumieres.filter((l) => l.id !== choisie);
      choisie = etat().lumieres[0]?.id ?? null;
      await majLumiere();
      sauver();
    } else if (b.id === 'rg-copier') {
      const txt = JSON.stringify({ rendu: rendu.exporter() }, null, 2);
      $('#rg-json').value = txt;
      try { await navigator.clipboard.writeText(txt); $('#rg-statut').textContent = 'Copié. Collez-le dans la discussion avec Claude.'; }
      catch { $('#rg-json').select(); $('#rg-statut').textContent = 'Copie refusée : sélectionnez le texte ci-dessous (Ctrl+C).'; }
    } else if (b.id === 'rg-telecharger') {
      const complet = { ...structuredClone(config ?? {}), rendu: rendu.exporter() };
      if (String(complet.modele).startsWith('/_blob/')) complet.modele = complet.modeleFichier || 'modele.glb';   // copie claude.ai
      delete complet.modeleFichier; delete complet.lienLecture;
      if (complet.export) {   // version édition : le fichier téléchargé est directement le JSON client
        const ex = complet.export;
        if (ex.modele) complet.modele = ex.modele;
        if (ex.theme) complet.theme = ex.theme;
        if (ex.logo) complet.marque = { ...(complet.marque ?? {}), logo: ex.logo };
        if (ex.reglagesAutorises !== undefined) complet.reglagesAutorises = ex.reglagesAutorises;
        delete complet.export;
      }
      const txt = JSON.stringify(complet, null, 2);
      const nom = (window.visionneuse?.configUrl || 'projet.json').split('/').pop().split('?')[0] || 'projet.json';
      $('#rg-json').value = txt;
      const dl = await window.claude?.use?.('downloads');
      if (dl) {   // page claude.ai : téléchargement accordé par la plateforme
        try { await dl.save({ filename: nom, data: txt }); $('#rg-statut').textContent = `« ${nom} » téléchargé.`; }
        catch { $('#rg-statut').textContent = 'Téléchargement refusé : copiez le texte ci-dessous.'; }
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
      a.download = nom;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      $('#rg-statut').textContent = `« ${nom} » téléchargé : remplacez le fichier du projet sur le serveur.`;
    } else if (b.id === 'rg-enregistrer') {
      const statut = $('#rg-statut');
      const art = await window.claude?.use?.('artifact');
      if (!art) { statut.textContent = 'Enregistrement direct indisponible ici : utilisez « Copier les réglages » et collez-les à Claude.'; return; }
      try {
        statut.textContent = 'Enregistrement…';
        let html = '';
        for (const u of ['index.html', './']) {
          const res = await fetch(u, { cache: 'no-store' });
          if (res.ok) { html = await res.text(); if (html.includes('id="rendu-enregistre"')) break; }
        }
        if (!html.includes('id="rendu-enregistre"')) throw new Error('page source introuvable');
        const json = JSON.stringify(rendu.exporter()).replace(/</g, '\\u003c');
        html = html.replace(/(<script type="application\/json" id="rendu-enregistre">)[\s\S]*?(<\/script>)/, `$1${json}$2`);
        try { localStorage.removeItem(CLE); } catch { /* */ }
        await art.publish(html);
        statut.textContent = 'Enregistré : la page se recharge avec ce rendu.';
      } catch (err) {
        const m = String(err?.message || err);
        statut.textContent = /not_writer|not_granted/.test(m) ? 'Vous n\u2019avez pas le droit de modifier cette page.'
          : /conflict/.test(m) ? 'La page a changé entre-temps : rechargez puis enregistrez à nouveau.'
          : `Échec de l\u2019enregistrement (${m}).`;
      }
    } else if (b.id === 'rg-publier') {
      const lien = config?.lienLecture || location.href.split('#')[0];
      $('#rg-json').value = `Lien à envoyer au client (lecture seule) :\n${lien}\n\nSur claude.ai : bouton Partager de la page > accès « Lecture » (ou lien public).\nLes visiteurs en lecture ne peuvent pas ouvrir les réglages, même avec #reglages.\nPensez à « 1. Enregistrer les réglages » avant de partager.`;
      try { await navigator.clipboard.writeText(lien); $('#rg-statut').textContent = 'Lien en lecture seule copié.'; }
      catch { $('#rg-statut').textContent = 'Lien ci-dessous (copie automatique refusée).'; }
    } else if (b.id === 'rg-defaut') {
      rendu.etat = structuredClone(RENDU_DEFAUT);
      rendu.hdriCourante = null;
      await rendu.appliquer({});
      sauver(); remplir();
    } else if (b.id === 'rg-config') {
      try { localStorage.removeItem(CLE); } catch { /* */ }
      location.reload();
    }
  });

  // claude.ai : Enregistrer / Publier ; ailleurs : téléchargement du JSON
  const surClaude = !!window.claude?.use;
  for (const n of el.querySelectorAll('[data-claude]')) n.hidden = !surClaude;

  remplir();
}
