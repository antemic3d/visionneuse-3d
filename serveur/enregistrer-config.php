<?php
// Configuration du module d'édition. Ce fichier est exécuté par PHP : son contenu n'est jamais envoyé au navigateur.
return [
  // Mot de passe de l'éditeur. Recommandé : son empreinte, générée par
  //   php -r "echo password_hash('le mot de passe', PASSWORD_DEFAULT), PHP_EOL;"
  'mot_de_passe_hash' => '',
  // À défaut (laisser 'mot_de_passe_hash' vide) : le mot de passe en clair.
  'mot_de_passe' => '',

  // Fichiers que l'éditeur a le droit d'écrire, chemins depuis ce dossier.
  'fichiers' => [
    'projets/canopee/canopee.json',
    'projets/canopee/canopee-edition.json',
  ],
  // Images de chargement que l'éditeur a le droit de remplacer.
  'images' => [
    'projets/canopee/apercu.jpg',
  ],
];
