# Installer la visionneuse 3D sur votre site

Rien à installer côté serveur : ce sont des fichiers à copier sur votre hébergement web (HTTPS).
Pas de base de données, pas de compte, pas d'abonnement.

1. Copiez les dossiers `visionneuse/` et `projets/` sur votre hébergement, par exemple dans `/3d/`
   (FTP ou gestionnaire de fichiers de l'hébergeur).
2. Vérifiez l'affichage : `https://votre-site/3d/visionneuse/?projet=../projets/canopee/canopee.json`
3. Collez ce bloc dans la page produit (WordPress : bloc « HTML personnalisé ») :

```html
<iframe src="/3d/visionneuse/?projet=../projets/canopee/canopee.json&embed=1"
        title="Canopée en 3D" allow="fullscreen" loading="lazy"
        style="width:100%;aspect-ratio:16/9;border:0;border-radius:16px"></iframe>
```

La page `exemple-iframe.html` montre comment des boutons de votre page peuvent piloter la vue
(déployer, ouvrir un point, afficher les mesures).

Facultatif, pour un chargement plus rapide : compression gzip ou brotli, et type `model/gltf-binary`
pour les fichiers `.glb`. Les fichiers doivent être sur le même domaine que la page qui affiche la visionneuse.

Mise à jour : remplacer le fichier concerné (`canopee.json`, `theme.css` ou `canopee.glb`) suffit.
