# Mise a jour du modpack Argo dans une instance de l'appli CurseForge (mods, reglages, scripts, quetes).
# Usage (PowerShell) :
#   irm https://raw.githubusercontent.com/MrRaysor/argo-modpack/main/maj-argo.ps1 | iex
# ou, avec le fichier : powershell -ExecutionPolicy Bypass -File maj-argo.ps1 ["<dossier de l'instance>"]
# Le script ne touche qu'au dossier de l'instance Argo. Il utilise packwiz-installer (outil du format du pack) et le
# Java 21 fourni par l'appli CurseForge. Ecrit sans accents pour s'afficher juste dans toutes les consoles.
& {
$Instance = ""
if ($args.Count -gt 0) { $Instance = [string]$args[0] }
$ErrorActionPreference = "Stop"
$Pack = "https://raw.githubusercontent.com/MrRaysor/argo-modpack/main/pack.toml"
if ($env:ARGO_PACK) { $Pack = $env:ARGO_PACK }  # essais : une version precise du depot
$Bootstrap = "https://github.com/packwiz/packwiz-installer-bootstrap/releases/download/v0.0.3/packwiz-installer-bootstrap.jar"
$CurseForge = Join-Path $env:USERPROFILE "curseforge\minecraft"

function Fin([string]$message) {
    Write-Host $message
    if (-not $env:ARGO_SANS_PAUSE) { Read-Host "Appuie sur Entree pour fermer" | Out-Null }
}

try {
    # 1. Instance Argo
    if (-not $Instance) {
        $racine = Join-Path $CurseForge "Instances"
        $trouvees = @()
        if (Test-Path $racine) {
            foreach ($d in Get-ChildItem $racine -Directory) {
                $nom = $d.Name
                $json = Join-Path $d.FullName "minecraftinstance.json"
                if (Test-Path $json) {
                    try { $nom = (Get-Content $json -Raw -Encoding UTF8 | ConvertFrom-Json).name } catch { }
                }
                if ($nom -like "Argo*") { $trouvees += $d.FullName }
            }
        }
        if ($trouvees.Count -eq 0) {
            Fin "Aucune instance Argo dans $racine. Importe d'abord le zip du pack dans l'appli CurseForge."
            return
        }
        $Instance = $trouvees[0]
        if ($trouvees.Count -gt 1) {
            for ($i = 0; $i -lt $trouvees.Count; $i++) { Write-Host "  [$($i + 1)] $($trouvees[$i])" }
            $choix = Read-Host "Plusieurs instances Argo : numero de celle a mettre a jour"
            $Instance = $trouvees[[int]$choix - 1]
        }
    }
    if (-not (Test-Path (Join-Path $Instance "mods"))) {
        Fin "Dossier d'instance invalide (pas de dossier mods) : $Instance"
        return
    }
    Write-Host "Instance : $Instance"

    # 2. Java 21 (celui de l'appli CurseForge, sinon celui du systeme)
    $java = $null
    foreach ($c in @("java\java-runtime-delta\bin\java.exe", "java\Jre_21\bin\java.exe")) {
        $p = Join-Path (Join-Path $CurseForge "Install") $c
        if (Test-Path $p) { $java = $p; break }
    }
    if (-not $java) {
        $cmd = Get-Command java -ErrorAction SilentlyContinue
        if ($cmd) { $java = $cmd.Source }
    }
    if (-not $java) {
        Fin "Java 21 introuvable : lance une fois le jeu depuis l'appli CurseForge, puis recommence."
        return
    }

    # 3. Installeur de packwiz (telecharge une fois, garde dans l'instance)
    $jar = Join-Path $Instance "packwiz-installer-bootstrap.jar"
    if (-not (Test-Path $jar)) {
        Write-Host "Telechargement de l'installeur..."
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -UseBasicParsing -Uri $Bootstrap -OutFile $jar
    }

    # 4. Mods retires du pack depuis une version publiee : l'installeur ne supprime que les fichiers qu'il a poses
    #    lui-meme ; ceux venus du zip importe resteraient, et le serveur refuserait la connexion
    $Retires = @("StructureCompass-*.jar")
    foreach ($motif in $Retires) {
        foreach ($f in Get-ChildItem (Join-Path $Instance "mods") -Filter $motif -File -ErrorAction SilentlyContinue) {
            Remove-Item -LiteralPath $f.FullName -Force
            Write-Host "Retire (n'est plus dans le pack) : $($f.Name)"
        }
    }

    # 5. Mise a jour (seuls les fichiers changes sont telecharges ; une fenetre s'ouvre si un mod
    #    doit etre telecharge a la main : suivre son lien, le fichier est repris tout seul)
    Write-Host "Mise a jour d'Argo..."
    Push-Location $Instance
    try {
        $options = @("-s", "client")
        if ($env:ARGO_SANS_FENETRE) { $options += "-g" }  # essais : pas de fenetre
        & $java -jar $jar @options $Pack
        $code = $LASTEXITCODE
    } finally {
        Pop-Location
    }
    if ($code -eq 0) {
        Fin "Argo est a jour. Lance le jeu depuis l'appli CurseForge."
    } else {
        Fin "La mise a jour a echoue (code $code). Garde ce message et previens l'hote."
    }
} catch {
    Fin "Erreur : $($_.Exception.Message)"
}
} @args
