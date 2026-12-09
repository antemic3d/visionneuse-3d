#!/usr/bin/env python3
"""Prépare les fichiers à livrer au client pour un projet, dans livraison/<projet>/ :

  <projet>-viewer.zip          la visionneuse en lecture seule, SANS éditeur (à copier sur leur hébergement)
  <projet>-module-edition.zip  le module d'édition, vendu à part (à copier PAR-DESSUS le viewer)

Usage : python3 outils/livraison.py canopee [--mot-de-passe "…"]
Le projet est lu dans projets/<projet>/ (JSON client, modèle, thème, logo, aperçu).
"""
import argparse
import json
import shutil
import subprocess
import zipfile
from pathlib import Path

RACINE = Path(__file__).resolve().parent.parent
# fichiers propres à l'éditeur : absents du viewer livré
FICHIERS_EDITEUR = ['visionneuse/reglages.js', 'visionneuse/vendor/addons/controls/TransformControls.js']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('projet')
    ap.add_argument('--mot-de-passe', help="mot de passe de l'éditeur (enregistré sous forme d'empreinte)")
    a = ap.parse_args()

    dossier = RACINE / 'projets' / a.projet
    cfg_client = dossier / f'{a.projet}.json'
    config = json.loads(cfg_client.read_text(encoding='utf-8'))
    for k in ('publication', 'export'):
        config.pop(k, None)
    config['reglagesAutorises'] = False

    sortie = RACINE / 'livraison' / a.projet
    shutil.rmtree(sortie, ignore_errors=True)
    sortie.mkdir(parents=True)

    # 1. viewer en lecture seule
    with zipfile.ZipFile(sortie / f'{a.projet}-viewer.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for f in sorted((RACINE / 'visionneuse').rglob('*')):
            rel = f.relative_to(RACINE).as_posix()
            if f.is_file() and rel not in FICHIERS_EDITEUR:
                z.write(f, rel)
        for f in sorted(dossier.iterdir()):
            if f.is_file() and f.suffix != '.json':
                z.write(f, f'projets/{a.projet}/{f.name}')
        z.writestr(f'projets/{a.projet}/{a.projet}.json', json.dumps(config, ensure_ascii=False, indent=2) + '\n')
        z.write(RACINE / 'exemple-iframe.html', 'exemple-iframe.html')
        z.write(RACINE / 'docs' / 'INSTALLATION-CLIENT.md', 'LISEZMOI.md')

    # 2. module d'édition : éditeur + script d'enregistrement + configuration d'édition
    edition = dict(config)
    edition['reglagesAutorises'] = True
    edition['export'] = {'reglagesAutorises': False}
    edition['publication'] = {
        'serveur': '../../enregistrer.php',
        'client': f'projets/{a.projet}/{a.projet}.json',
        'edition': f'projets/{a.projet}/{a.projet}-edition.json',
    }
    conf_php = (RACINE / 'serveur' / 'enregistrer-config.php').read_text(encoding='utf-8')
    conf_php = conf_php.replace('projets/canopee/canopee.json', f'projets/{a.projet}/{a.projet}.json')
    conf_php = conf_php.replace('projets/canopee/canopee-edition.json', f'projets/{a.projet}/{a.projet}-edition.json')
    conf_php = conf_php.replace('projets/canopee/apercu.jpg', f'projets/{a.projet}/apercu.jpg')
    if a.mot_de_passe:
        empreinte = subprocess.run(['php', '-r', 'echo password_hash($argv[1], PASSWORD_DEFAULT);', a.mot_de_passe],
                                   capture_output=True, text=True, check=True).stdout.strip()
        conf_php = conf_php.replace("'mot_de_passe_hash' => '',", f"'mot_de_passe_hash' => '{empreinte}',")
    with zipfile.ZipFile(sortie / f'{a.projet}-module-edition.zip', 'w', zipfile.ZIP_DEFLATED) as z:
        for rel in FICHIERS_EDITEUR:
            z.write(RACINE / rel, rel)
        z.write(RACINE / 'serveur' / 'enregistrer.php', 'enregistrer.php')
        z.writestr('enregistrer-config.php', conf_php)
        z.writestr(f'projets/{a.projet}/{a.projet}-edition.json', json.dumps(edition, ensure_ascii=False, indent=2) + '\n')
        z.write(RACINE / 'docs' / 'MODULE-EDITION.md', 'LISEZMOI-EDITION.md')

    for f in sorted(sortie.iterdir()):
        print(f'{f.relative_to(RACINE)}  {f.stat().st_size / 1e6:.1f} Mo')
    if not a.mot_de_passe:
        print("Attention : aucun mot de passe fourni ; renseignez-le dans enregistrer-config.php avant livraison.")


if __name__ == '__main__':
    main()
