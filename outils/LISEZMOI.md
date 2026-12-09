# Optimiser le GLB pour le web

Le GLB exporté par Blender pèse ~180 Mo : 130 Mo viennent des 240 formes (une par image)
des deux toiles. Ce script le ramène à ~17 Mo (~12 Mo transférés avec gzip).

1. Installer Node.js 20 ou plus récent.
2. Dans ce dossier : `npm install` (une seule fois).
3. `node optimiser_glb.mjs canopee_export.glb ../projets/mon-projet/mon-projet.glb`
   Option : 3e argument = tolérance en mètres (0.008 par défaut ; 0.004 = plus fidèle, ~22 Mo).
4. Le script affiche « formes : 240 → N ». Contrôler dans la visionneuse que le pliage reste propre.

Ce qu'il fait : garde les formes nécessaires pour qu'aucun sommet ne s'écarte de plus de la
tolérance (algorithme de Douglas-Peucker sur la suite des formes), remappe les poids de
l'animation, puis quantifie les maillages, compresse en meshopt et convertit les textures en WebP.
Les noms d'objets et les extras de l'add-on sont conservés.
