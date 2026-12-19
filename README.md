# Argo

Modpack Minecraft 1.21.1 (NeoForge) joué entre amis : une progression guidée en six actes, un boss par acte, des quêtes en
français, de la technique, de la magie, de l'exploration et des compagnons. Ce dépôt contient les fichiers du pack au format
[packwiz](https://packwiz.infra.link/) : réglages, scripts, quêtes et liste des mods. Les mods eux-mêmes ne sont pas
ici : ils se téléchargent depuis CurseForge et Modrinth.

## Installer
1. Importer dans l'appli CurseForge le zip du pack donné par l'hôte.
2. Régler la mémoire de l'instance à 6 Go (mesuré : le jeu n'en prend pas plus ; davantage ne le rend pas plus rapide).
3. Lancer : le premier démarrage prend une à deux minutes, les suivants un peu moins.

## Mettre à jour
Jeu fermé, dans PowerShell :

```powershell
irm https://raw.githubusercontent.com/MrRaysor/argo-modpack/main/maj-argo.ps1 | iex
```

Le script trouve l'instance Argo de l'appli CurseForge et n'y remplace que ce qui a changé. Si une fenêtre demande de
télécharger un mod à la main (quelques auteurs bloquent les téléchargements automatiques), cliquer son lien : le
fichier est repris tout seul. Les réglages personnels (touches, graphismes, son) sont gardés.

## Jouer
- Rejoindre le serveur : Multijoueur, Ajouter un serveur, adresse donnée par l'hôte. Le pack doit être à la même version
  que le serveur (sinon la connexion est refusée : mettre à jour).
- Les quêtes guident tout : bouton du livre de quêtes en haut à gauche de l'inventaire.
- Recettes et usages : JEI, à droite de l'inventaire (R : recette, U : usages de l'objet survolé).
- Beaucoup de mods partagent les mêmes touches : Options, Contrôles, la recherche montre les touches en conflit.

## En cas de souci
- Le jeu se ferme au démarrage ou rame : vérifier la mémoire de l'instance (6 Go) et fermer les autres programmes lourds.
- Connexion refusée pour des mods différents : relancer la mise à jour ci-dessus, jeu fermé.
- Autre problème : envoyer à l'hôte le fichier `logs/latest.log` de l'instance (clic droit sur l'instance, Ouvrir le dossier).
