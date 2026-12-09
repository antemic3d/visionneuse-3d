# Visionneuse 3D configurable

Visionneuse 3D web (three.js) à intégrer en iframe. Le moteur s'installe **une seule fois** ;
chaque projet tient ensuite en **trois fichiers** posés dans un dossier :

| Fichier | Contenu |
| --- | --- |
| `projet.glb` | Le modèle 3D (exporté de Blender, puis allégé) |
| `projet.json` | Toute la configuration : marque, points clés, vues, cotes, hauteurs, rendu, lumières |
| `theme.css` | Les couleurs de la marque (facultatif) |

Démonstration : le projet Canopée de Bienesis, dans `projets/canopee/`.

## Liens de la démonstration

| Pour qui | Adresse |
| --- | --- |
| Client (lecture seule) | https://antemic3d.github.io/visionneuse-3d/visionneuse/?projet=../projets/canopee/canopee.json |
| Équipe (éditeur) | https://antemic3d.github.io/visionneuse-3d/visionneuse/?projet=../projets/canopee-edition-b5e035/canopee.json#reglages |

La version édition charge le même modèle que la version client. Son bouton « Télécharger la
configuration » produit directement le JSON client (chemins remis à côté du JSON, éditeur bloqué) :
il suffit de remplacer `projets/canopee/canopee.json` par ce fichier.

## Éditeur : enregistrer sur la démo client

Dans la version édition (`#reglages`) :

- **Annuler / Rétablir** (ou Ctrl+Z / Ctrl+Y) : revient sur chaque modification.
- **Ambiances** : « Enregistrer comme nouvelle ambiance » mémorise tout le rendu sous un nom. Le client
  passe d'une ambiance à l'autre avec le bouton soleil des outils (visible à partir de deux ambiances).
  « Ambiance d'ouverture » (★) choisit celle affichée au chargement.
- **Démo client > Copier le lien client** : copie le lien en lecture seule à envoyer au client.
- **Démo client > Enregistrer sur la démo client** : publie le rendu et les ambiances sur GitHub ; le lien
  client est à jour 1 à 2 minutes plus tard. Il faut un jeton GitHub, créé une fois par personne :
  1. GitHub > photo de profil > Settings > Developer settings > Personal access tokens > **Fine-grained tokens** > Generate new token.
  2. Resource owner : `antemic3d` ; Repository access : **Only select repositories** > `visionneuse-3d`.
  3. Permissions > Repository permissions > **Contents : Read and write**. Expiration au choix.
  4. Generate token, copier le jeton (`github_pat_…`) et le coller dans le champ « Jeton GitHub » de l'éditeur.
  Le jeton reste dans le navigateur (« Oublier le jeton » l'efface).
- **Télécharger la configuration** : produit le JSON client final, à installer sur le serveur du client.

Le brouillon (réglages non publiés) est gardé dans le navigateur ; « Revenir à la config » l'efface et
recharge la version publiée.

## Contenu du dépôt

```
visionneuse/            moteur : à copier tel quel sur le serveur, ne pas modifier
projets/
  canopee/              exemple complet : canopee.glb, canopee.json, theme.css, logo.png
  canopee-edition-…/    même projet, éditeur ouvert (JSON seul, pointe vers canopee/)
  modele/               point de départ d'un nouveau projet
docs/
  CONFIGURATION.md      référence de tous les champs du JSON
  config.schema.json    schéma : VS Code signale les erreurs pendant la saisie
outils/                 optimiser_glb.mjs : allège le GLB exporté de Blender (Node.js)
exemple-iframe.html     page d'exemple avec l'iframe et le pilotage par boutons
index.html              redirige vers la démonstration (GitHub Pages)
```

## Installer chez un client

Le serveur n'a besoin que de servir des fichiers statiques (Apache, Nginx, OVH, o2switch,
WordPress, Netlify…). Aucune base de données, aucun langage côté serveur.

1. **Copier le moteur, une fois.** Déposer le dossier `visionneuse/` à la racine du site
   (par exemple `https://www.client.fr/visionneuse/`).
2. **Déposer le projet.** Créer un dossier, par exemple `https://www.client.fr/3d/canopee/`,
   et y mettre les trois fichiers du projet (plus le logo si le JSON en cite un).
3. **Intégrer l'iframe** dans la page voulue :

   ```html
   <div style="position:relative;width:100%;aspect-ratio:16/9;min-height:420px">
     <iframe src="/visionneuse/?projet=/3d/canopee/canopee.json&embed=1"
             title="Visionneuse 3D" allow="fullscreen" loading="lazy"
             style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>
   </div>
   ```

4. **Vérifier** : ouvrir `https://www.client.fr/visionneuse/?projet=/3d/canopee/canopee.json`.
   La barre de chargement doit se remplir puis le modèle apparaître. En cas d'erreur, la
   visionneuse affiche la cause : chemin introuvable, JSON mal formé, modèle absent.

Mettre à jour un projet revient à remplacer un ou plusieurs de ses trois fichiers.
Mettre à jour le moteur revient à remplacer le dossier `visionneuse/` : les projets ne bougent pas.

### Règles à respecter

- **Même site.** Le JSON doit être sur le même domaine que la visionneuse. Une adresse
  `?projet=` vers un autre site est refusée, pour qu'un tiers ne puisse pas afficher son
  contenu sous le nom du client.
- **Chemins relatifs au JSON.** `modele`, `theme` et `marque.logo` se lisent depuis le
  dossier du JSON : `"modele": "canopee.glb"` désigne le fichier posé à côté du JSON.
- **Type MIME du GLB.** Le serveur doit servir `.glb` en `model/gltf-binary`. La plupart le
  font déjà ; sinon, sous Apache, ajouter `AddType model/gltf-binary .glb` dans `.htaccess`.
- **Compression.** Activer gzip ou brotli sur le serveur : le GLB de 24 Mo passe à environ 17 Mo transférés.
- **Panneau de réglages.** Dans le JSON livré au client, mettre `"reglagesAutorises": false`.

## Préparer un nouveau projet (équipe 3D)

1. **Exporter le GLB depuis Blender**, avec l'add-on « Configurateur three.js » ou l'export glTF standard.
2. **L'alléger** avec `outils/optimiser_glb.mjs` (mode d'emploi dans `outils/LISEZMOI.md`). Il regroupe
   l'animation en un seul clip, réduit les formes animées, compresse les maillages et convertit
   les textures en WebP.
3. **Copier `projets/modele/`**, renommer, y déposer le GLB et le logo, puis remplir le JSON :
   textes, points clés, vues. La référence est dans `docs/CONFIGURATION.md`.
4. **Régler le rendu** dans la visionneuse : ajouter `#reglages` à la fin de l'adresse.
   Le panneau règle la colorimétrie, la netteté, le grain, l'HDRI et les lumières (déplaçables à la souris).
   Toute personne qui a l'adresse d'une copie où `reglagesAutorises` vaut `true` peut l'ouvrir :
   c'est ainsi qu'un associé produit un JSON depuis la démo GitHub.
   **Télécharger la configuration** produit le JSON complet, qui remplace celui du projet.
5. **Passer `reglagesAutorises` à `false`**, puis livrer les trois fichiers.

Pour retrouver une position de caméra à reporter dans `vues` : ouvrir la console du navigateur
(F12) et taper `visionneuse.camera.position` puis `visionneuse.controls.target`.

## Paramètres d'adresse

| Paramètre | Effet |
| --- | --- |
| `?projet=chemin.json` | Projet à charger (obligatoire) |
| `&embed=1` | Masque le logo et le nom du produit (si la page hôte les affiche déjà) |
| `&etat=ouvert` | Démarre ouvert / déployé |
| `&point=fils` | Ouvre directement un point clé |
| `#reglages` | Panneau de réglages du rendu (si `reglagesAutorises` n'est pas `false`) |

## Piloter la visionneuse depuis la page

La page hôte envoie des messages à l'iframe (voir `exemple-iframe.html`) :

```js
const vue = document.querySelector('iframe').contentWindow;
vue.postMessage({ type: 'deployer', valeur: true }, location.origin);
vue.postMessage({ type: 'point', id: 'ancrage' }, location.origin);   // id: null pour fermer
vue.postMessage({ type: 'niveau', id: 'rognage', valeur: true }, location.origin);
vue.postMessage({ type: 'cotes', valeur: true }, location.origin);
```

La visionneuse répond par `{ source: 'visionneuse', type: 'pret' | 'etat', deploye, point, niveaux, cotes }`.

## Tester en local

```
python -m http.server 8000
```

puis ouvrir http://localhost:8000. Un double-clic sur `index.html` ne fonctionne pas :
le navigateur bloque le chargement des fichiers ouverts depuis le disque.

## Démonstration sur GitHub Pages

Settings > Pages > Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
La démonstration s'ouvre alors à `https://<compte>.github.io/<dépôt>/`.
Sur l'offre gratuite de GitHub, le dépôt doit être public : le GLB est alors téléchargeable par tous.

## Licences des composants

- three.js r186 : MIT (`visionneuse/vendor/LICENSE-three.txt`)
- Police Geist : SIL Open Font License (`visionneuse/fonts/LICENSE-geist.txt`)
- HDRI : Poly Haven, CC0 ; versions réduites par @pmndrs/assets, MIT (`visionneuse/hdri/`)
- Moteur de rendu `core/product-loader.js` et interface : ANTEMIC
- Modèle et marque Canopée : Bienesis, pour démonstration uniquement

## Livraison au client (hébergé chez lui)

`python3 outils/livraison.py canopee --mot-de-passe "…"` produit dans `livraison/canopee/` :

- `canopee-viewer.zip` : la visionneuse en lecture seule, **sans éditeur** (voir `docs/INSTALLATION-CLIENT.md`) ;
- `canopee-module-edition.zip` : le module d'édition, vendu à part, à copier par-dessus (voir `docs/MODULE-EDITION.md`).
  Il ajoute l'éditeur, `enregistrer.php` (enregistrement protégé par mot de passe, sauvegardes automatiques)
  et `canopee-edition.json` (`publication.serveur`). Prérequis : PHP 7.4 ou plus récent.
