<?php
// Module d'édition de la visionneuse 3D (ANTEMIC) : reçoit les réglages publiés depuis l'éditeur
// et les écrit sur le serveur. À placer à la racine de l'installation (à côté de visionneuse/ et projets/),
// avec enregistrer-config.php. Seuls les fichiers listés dans la config peuvent être écrits ;
// chaque version remplacée est gardée dans sauvegardes/.
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function repondre(int $code, array $corps): void {
  http_response_code($code);
  echo json_encode($corps, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}

$fichierConfig = __DIR__ . '/enregistrer-config.php';
if (!is_file($fichierConfig)) repondre(500, ['erreur' => 'enregistrer-config.php est absent du serveur']);
$conf = require $fichierConfig;

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') repondre(405, ['erreur' => 'méthode non autorisée']);

// L'éditeur est servi par le même site : une requête venue d'un autre site est refusée.
$origine = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origine !== '') {
  $hoteOrigine = strtolower((string) parse_url($origine, PHP_URL_HOST));
  $hoteSite = strtolower(preg_replace('/:\d+$/', '', (string) ($_SERVER['HTTP_HOST'] ?? '')));
  if ($hoteOrigine === '' || $hoteOrigine !== $hoteSite) repondre(403, ['erreur' => 'origine refusée']);
}

$max = 12 * 1024 * 1024;
$brut = file_get_contents('php://input', false, null, 0, $max + 1);
if ($brut === false || strlen($brut) > $max) repondre(413, ['erreur' => 'envoi trop volumineux']);
$d = json_decode($brut, true);
if (!is_array($d)) repondre(400, ['erreur' => 'requête illisible']);

// Mot de passe : empreinte (recommandé) ou mot de passe en clair dans la config (jamais servi au navigateur).
$mdp = (string) ($d['motDePasse'] ?? '');
$hash = (string) ($conf['mot_de_passe_hash'] ?? '');
$clair = (string) ($conf['mot_de_passe'] ?? '');
$valide = $mdp !== '' && (($hash !== '' && password_verify($mdp, $hash)) || ($hash === '' && $clair !== '' && hash_equals($clair, $mdp)));
if (!$valide) { sleep(2); repondre(401, ['erreur' => 'mot de passe incorrect']); }

// Simple vérification, sans écriture : le bouton « Tester » de l'éditeur.
if (($d['action'] ?? '') === 'tester') repondre(200, ['ok' => true]);

$chemin = (string) ($d['chemin'] ?? '');
$enBase64 = !empty($d['base64']);
$autorises = $enBase64 ? ($conf['images'] ?? []) : ($conf['fichiers'] ?? []);
if (!in_array($chemin, $autorises, true)) repondre(403, ['erreur' => "écriture non autorisée : $chemin"]);

$contenu = (string) ($d['contenu'] ?? '');
if ($enBase64) {
  $contenu = base64_decode($contenu, true);
  if ($contenu === false || strncmp($contenu, "\xFF\xD8\xFF", 3) !== 0) repondre(400, ['erreur' => 'image JPEG attendue']);
} else {
  $json = json_decode($contenu, true);
  if (!is_array($json) || empty($json['modele'])) repondre(400, ['erreur' => 'configuration invalide']);
}

$cible = __DIR__ . '/' . $chemin;
$dossier = dirname($cible);
if (!is_dir($dossier) || !is_writable($dossier)) repondre(500, ['erreur' => "dossier non accessible en écriture : " . dirname($chemin)]);

// Sauvegarde de la version remplacée (les 30 dernières par fichier).
if (is_file($cible)) {
  $sauvegardes = __DIR__ . '/sauvegardes';
  if (!is_dir($sauvegardes)) @mkdir($sauvegardes, 0750, true);
  if (is_dir($sauvegardes) && is_writable($sauvegardes)) {
    if (!is_file("$sauvegardes/.htaccess")) @file_put_contents("$sauvegardes/.htaccess", "Require all denied\n");
    $base = str_replace('/', '__', $chemin);
    @copy($cible, "$sauvegardes/" . date('Y-m-d_His') . "__$base");
    $anciennes = glob("$sauvegardes/*__$base") ?: [];
    sort($anciennes);
    foreach (array_slice($anciennes, 0, max(0, count($anciennes) - 30)) as $f) @unlink($f);
  }
}

// Écriture atomique : fichier temporaire puis renommage.
$tmp = $cible . '.tmp-' . bin2hex(random_bytes(4));
if (file_put_contents($tmp, $contenu, LOCK_EX) === false || !rename($tmp, $cible)) {
  @unlink($tmp);
  repondre(500, ['erreur' => "écriture impossible : $chemin"]);
}
repondre(200, ['ok' => true, 'chemin' => $chemin, 'octets' => strlen($contenu)]);
