# Argo

Modpack Minecraft 1.21.1 (NeoForge) joué entre amis. Ce dépôt contient les fichiers du pack au format
[packwiz](https://packwiz.infra.link/) : réglages, scripts, quêtes et liste des mods. Les mods eux-mêmes ne sont pas
ici : ils se téléchargent depuis CurseForge et Modrinth.

## Installer
1. Importer dans l'appli CurseForge le zip du pack donné par l'hôte.
2. Régler la mémoire de l'instance à 6 Go.

## Mettre à jour
Dans PowerShell :

```powershell
irm https://raw.githubusercontent.com/MrRaysor/argo-modpack/main/maj-argo.ps1 | iex
```

Le script trouve l'instance Argo de l'appli CurseForge et n'y remplace que ce qui a changé. Si une fenêtre demande de
télécharger un mod à la main (quelques auteurs bloquent les téléchargements automatiques), cliquer son lien : le
fichier est repris tout seul.
