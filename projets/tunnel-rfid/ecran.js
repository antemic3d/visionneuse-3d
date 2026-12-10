// Écran IHM du tunnel de lecture RFID — charte CIPAM.
// dessinerEcran(ctx, etat, logo) dessine une image 1280 × 720 ; la visionneuse l'appelle à chaque image de l'animation.
// etat = { phase: 'attente' | 'lecture' | 'termine', lus, total, progression (0..1), epc: [{code, article}], colis, temps }

export const ECRAN_L = 1280;
export const ECRAN_H = 720;

const C = {
  fond: '#FBF9F3',
  carte: '#FFFFFF',
  texte: '#0B0B0C',
  doux: '#6B6F76',
  trait: '#E6E3DA',
  bleu: '#115CFA',
  degradeA: '#008FC1',
  degradeB: '#00F879',
  vert: '#00A85A',
  vertClair: '#E3F8EC',
};
const POLICE = '"Inter", "Geist", system-ui, sans-serif';

function arrondi(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function texte(ctx, t, x, y, taille, poids = 500, couleur = C.texte, align = 'left') {
  ctx.font = `${poids} ${taille}px ${POLICE}`;
  ctx.fillStyle = couleur;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(t, x, y);
}

function degrade(ctx, x0, x1, termine) {
  if (termine) return C.vert;
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, C.degradeA);
  g.addColorStop(1, C.degradeB);
  return g;
}

function pastille(ctx, phase, xDroite, y) {
  const libelle = { attente: 'EN ATTENTE', lecture: 'LECTURE EN COURS', termine: 'LECTURE TERMINÉE' }[phase];
  const couleur = { attente: C.doux, lecture: C.bleu, termine: C.vert }[phase];
  ctx.font = `600 18px ${POLICE}`;
  const w = ctx.measureText(libelle).width + 52;
  arrondi(ctx, xDroite - w, y, w, 40, 20);
  ctx.fillStyle = phase === 'termine' ? C.vertClair : '#FFFFFF';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = couleur;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(xDroite - w + 22, y + 20, 6, 0, Math.PI * 2);
  ctx.fillStyle = couleur;
  ctx.fill();
  texte(ctx, libelle, xDroite - w + 36, y + 27, 18, 600, couleur);
}

function anneau(ctx, cx, cy, r, p, termine) {
  ctx.lineCap = 'round';
  ctx.lineWidth = 26;
  ctx.strokeStyle = C.trait;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  if (p > 0) {
    ctx.strokeStyle = degrade(ctx, cx - r, cx + r, termine);
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, p));
    ctx.stroke();
  }
  const pc = Math.round(p * 100);
  texte(ctx, `${pc} %`, cx, cy + 19, pc >= 100 ? 50 : 58, 700, termine ? C.vert : C.texte, 'center');
}

function coche(ctx, x, y, s, couleur) {
  ctx.strokeStyle = couleur;
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.32, y + s * 0.02);
  ctx.lineTo(x - s * 0.08, y + s * 0.26);
  ctx.lineTo(x + s * 0.34, y - s * 0.24);
  ctx.stroke();
}

export function dessinerEcran(ctx, etat, logo) {
  const { phase = 'attente', lus = 0, total = 30, progression = lus / total, epc = [], colis = 'LT-2026-0412', temps = '', antennes = 2 } = etat;
  const termine = phase === 'termine';
  const W = ECRAN_L, H = ECRAN_H;
  ctx.save();
  ctx.fillStyle = C.fond;
  ctx.fillRect(0, 0, W, H);

  // En-tête
  ctx.fillStyle = C.carte;
  ctx.fillRect(0, 0, W, 92);
  ctx.fillStyle = C.trait;
  ctx.fillRect(0, 92, W, 2);
  if (logo && logo.width) {
    const h = 70, w = h * (logo.width / logo.height);
    ctx.drawImage(logo, 32, 11, w, h);
  }
  texte(ctx, 'Tunnel de lecture RFID UHF', 214, 56, 26, 600);
  pastille(ctx, phase, W - 36, 26);

  // Carte principale : anneau + compteur
  arrondi(ctx, 36, 122, 560, 500, 22);
  ctx.fillStyle = C.carte;
  ctx.fill();
  anneau(ctx, 196, 340, 116, progression, termine);
  texte(ctx, 'Articles lus', 360, 250, 22, 500, C.doux);
  texte(ctx, `${lus}`, 360, 340, 92, 700, termine ? C.vert : C.texte);
  ctx.font = `700 92px ${POLICE}`;
  const wl = ctx.measureText(`${lus}`).width;
  texte(ctx, `/ ${total}`, 368 + wl, 340, 40, 600, C.doux);
  texte(ctx, `Colis ${colis}`, 360, 390, 20, 500, C.doux);

  // Barre de progression
  arrondi(ctx, 76, 520, 480, 16, 8);
  ctx.fillStyle = C.trait;
  ctx.fill();
  if (progression > 0) {
    arrondi(ctx, 76, 520, Math.max(16, 480 * Math.min(1, progression)), 16, 8);
    ctx.fillStyle = degrade(ctx, 76, 556, termine);
    ctx.fill();
  }
  const sousTitre = phase === 'attente' ? 'Présentez un colis à l\'entrée du tunnel'
    : termine ? 'Tous les articles du colis ont été identifiés' : 'Identification des étiquettes en cours…';
  texte(ctx, sousTitre, 76, 580, 20, 500, termine ? C.vert : C.doux);

  // Journal des lectures
  arrondi(ctx, 626, 122, 618, 500, 22);
  ctx.fillStyle = C.carte;
  ctx.fill();
  texte(ctx, 'Dernières étiquettes lues', 656, 168, 22, 600);
  texte(ctx, 'EPC', 656, 204, 15, 600, C.doux);
  texte(ctx, 'Article', 1000, 204, 15, 600, C.doux);
  ctx.fillStyle = C.trait;
  ctx.fillRect(656, 216, 558, 2);
  const lignes = epc.slice(termine ? -5 : -7).reverse();
  lignes.forEach((l, i) => {
    const y = 256 + i * 52;
    ctx.globalAlpha = 1 - i * 0.09;
    ctx.beginPath();
    ctx.arc(668, y - 7, 7, 0, Math.PI * 2);
    ctx.fillStyle = i === 0 && !termine ? C.bleu : C.vert;
    ctx.fill();
    ctx.font = `500 18px "Geist Mono", ui-monospace, monospace`;
    ctx.fillStyle = C.texte;
    ctx.textAlign = 'left';
    ctx.fillText(l.code, 688, y);
    texte(ctx, l.article, 1000, y, 18, 500, C.texte);
    ctx.globalAlpha = 1;
  });
  if (!lignes.length) texte(ctx, 'Aucune lecture', 656, 260, 18, 500, C.doux);

  // Bandeau final
  if (termine) {
    arrondi(ctx, 626, 540, 618, 82, 18);
    ctx.fillStyle = C.vert;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(676, 581, 24, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    coche(ctx, 676, 581, 30, C.vert);
    texte(ctx, `Lecture complète · ${total}/${total}`, 716, 576, 26, 700, '#FFFFFF');
    texte(ctx, 'Données transmises à l\'ERP', 716, 604, 17, 500, '#E9FFF2');
  }

  // Pied
  texte(ctx, `Lecteur LRU3500 · ${antennes} antennes UHF`, 36, 680, 17, 500, C.doux);
  texte(ctx, temps, W - 36, 680, 17, 500, C.doux, 'right');
  ctx.restore();
}

// Jeu d'étiquettes de démonstration (EPC SGTIN-96 fictifs)
const ARTICLES = ['Pull col rond M', 'Chemise oxford L', 'Jean droit 40', 'T-shirt blanc S', 'Veste légère M',
  'Polo piqué L', 'Short chino 38', 'Sweat zippé XL', 'Robe midi 36', 'Pantalon toile 42'];
export function epcDemo(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const s = (0x3074257bf7194e4n + BigInt(i) * 7919n).toString(16).toUpperCase().padStart(16, '0');
    out.push({ code: `3034 ${s.slice(0, 4)} ${s.slice(4, 8)} ${s.slice(8, 12)} ${String(1000 + i * 37).padStart(4, '0')}`, article: ARTICLES[i % ARTICLES.length] });
  }
  return out;
}
