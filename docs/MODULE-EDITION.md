# Module d'édition

Le module ajoute à votre visionneuse l'éditeur visuel : couleurs, ambiances, lumières, mesures,
repères, points d'intérêt et vues se règlent à l'écran, puis s'enregistrent sur votre site en un clic.

## Installation (une fois)

Prérequis : un hébergement avec PHP 7.4 ou plus récent (le cas de la plupart des hébergeurs).

1. Copiez le contenu de ce dossier **par-dessus** votre installation (au même niveau que `visionneuse/`
   et `projets/`) : `enregistrer.php`, `enregistrer-config.php`, `visionneuse/reglages.js`,
   `visionneuse/vendor/addons/controls/TransformControls.js`, `projets/canopee/canopee-edition.json`.
2. Le mot de passe est déjà renseigné dans `enregistrer-config.php` (communiqué séparément).
   Pour le changer : `php -r "echo password_hash('nouveau', PASSWORD_DEFAULT);"` et collez le résultat.
3. Le serveur doit pouvoir écrire dans `projets/canopee/` (droits d'écriture du dossier).

## Utilisation

1. Ouvrez l'éditeur : `https://votre-site/3d/visionneuse/?projet=../projets/canopee/canopee-edition.json#reglages`
2. Réglez à l'écran ; « Annuler » et « Rétablir » (Ctrl+Z / Ctrl+Y) sont disponibles.
3. Section **Site** : saisissez le mot de passe, puis **Enregistrer sur le site**. La page publique est à jour
   au rechargement.

Chaque version remplacée est gardée dans `sauvegardes/` (30 dernières par fichier) : pour revenir en
arrière, recopiez une sauvegarde à la place du fichier.

L'adresse de l'éditeur n'est liée nulle part sur votre site ; sans le mot de passe, rien ne peut être enregistré.
