// Parchemin de ressources de MineColonies (demande de l'hôte, 2026-12-04) : compte aussi ce que le bâtisseur prendra dans
// Refined Storage ; le serveur l'envoie chaque seconde tant que la fenêtre est ouverte (server_scripts/colonie_refined.js).
// Caisse et nombre vert : disponible hors de la hutte (réseau, entrepôt) ; nombre négatif : ce qu'il reste à fabriquer, une
// fois comptés la hutte, le joueur, le réseau et l'entrepôt. Ce qu'il reste à fabriquer vient en premier.
// Les lignes sont redessinées ici en entier : celles de MineColonies ne comptent que la hutte et le joueur.
// Classes lues à la première fenêtre ouverte en jeu : au chargement des scripts, les mods du client ne sont pas tous prêts.
let ArgoP = null
const argoPClasses = () => ({
  Ecran: Java.loadClass('com.ldtteam.blockui.BOScreen'),
  Liste: Java.loadClass('com.ldtteam.blockui.views.ScrollingList'),
  Texte: Java.loadClass('com.ldtteam.blockui.controls.Text'),
  Image: Java.loadClass('com.ldtteam.blockui.controls.Image'),
  Icone: Java.loadClass('com.ldtteam.blockui.controls.ItemIcon'),
  Fenetre: Java.loadClass('com.minecolonies.core.client.gui.WindowResourceList'),
  Couleurs: Java.loadClass('com.minecolonies.core.client.gui.modules.building.WindowBuilderResModule'),
  Module: Java.loadClass('com.minecolonies.core.colony.buildings.moduleviews.BuildingResourcesModuleView'),
  Hutte: Java.loadClass('com.minecolonies.api.items.component.BuildingId'),
  Releve: Java.loadClass('com.minecolonies.api.items.component.WarehouseSnapshot')
})

let argoPTicks = 0       // depuis l'ouverture de la fenêtre
let argoPPosition = ''   // hutte du parchemin
let argoPDispo = null    // réponse du serveur : clé de la pile, nombre disponible dans le réseau
let argoPLignes = []
let argoPErreur = false  // une seule erreur au journal : la fenêtre se redessine vingt fois par seconde
let argoPDit = false     // une seule ligne au journal quand tout va bien

const argoPProtege = suite => {
  try {
    suite()
  } catch (err) {
    if (!argoPErreur) console.error('parchemin de ressources : ' + err)
    argoPErreur = true
  }
}

// Même clé que le serveur (argoBRCle)
const argoPCle = pile => pile.getComponentsPatch().isEmpty() ? String(pile.id)
  : String(pile.copyWithCount(1).save(Client.level.registryAccess()))

const argoPCalculer = (parchemin, vue) => {
  // Relevé de l'entrepôt de MineColonies (parchemin passé sur un entrepôt), s'il y en a un
  let entrepot = ArgoP.Releve.readFromItemStack(parchemin)
  let releves = String(entrepot.hash()) === '' ? null : entrepot.snapshot()
  let lignes = []
  vue.getModuleViewByType(ArgoP.Module).getResources().values().forEach(r => {
    let pile = r.getItemStack()
    let releve = releves ? Number(releves.getOrDefault(pile.getDescriptionId() + '-' + pile.getComponentsPatch().hashCode(), 0)) : 0
    let ailleurs = releve + (argoPDispo ? Number(argoPDispo.getInt(argoPCle(pile))) : 0)
    let livraison = r.getAmountInDelivery()
    let manque = r.getAmount() - r.getAvailable()
    let reste = Math.max(0, manque - r.getPlayerAmount() - Math.max(ailleurs, livraison))
    // 0 rien nulle part, 1 il en manque, 2 de quoi faire, 3 déjà dans la hutte
    let rang = manque <= 0 ? 3 : reste === 0 ? 2 : reste < manque ? 1 : 0
    lignes.push({ pile: pile.copyWithCount(1), nom: String(r.getName()), rang: rang, reste: reste, ailleurs: ailleurs,
      livraison: livraison, hutte: r.getAvailable() + ' / ' + r.getAmount() })
  })
  lignes.sort((a, b) => a.rang - b.rang || (a.nom < b.nom ? -1 : a.nom > b.nom ? 1 : 0))
  argoPLignes = lignes
  if (argoPDit || !argoPDispo) return
  argoPDit = true
  console.info('parchemin de ressources : ' + lignes.length + ' lignes, dont ' + lignes.filter(l => l.reste > 0).length + ' à fabriquer')
}

const argoPEcrire = (ligne, id, texte) => {
  let zone = ligne.findPaneOfTypeByID(id, ArgoP.Texte)
  if (texte === '') zone.clearText()
  else zone['setText(net.minecraft.network.chat.MutableComponent)'](Text.of(texte))
  return zone
}

const argoPDessiner = (ligne, l) => {
  if (!l) return
  let couleur = [ArgoP.Couleurs.RED, ArgoP.Couleurs.ORANGE, ArgoP.Couleurs.DARKGREEN, ArgoP.Couleurs.BLACK][l.rang]
  argoPEcrire(ligne, 'resourceName', l.nom).setColors(couleur)
  argoPEcrire(ligne, 'resourceMissing', l.reste > 0 ? '-' + l.reste : '').setColors(couleur)
  argoPEcrire(ligne, 'resourceAvailableNeeded', l.hutte).setColors(couleur)
  let nombre = l.livraison > 0 ? l.livraison : l.ailleurs
  argoPEcrire(ligne, 'indeliveryamount', nombre <= 0 ? '' : nombre > 9999 ? Math.floor(nombre / 1000) + 'k' : String(nombre))
  ligne.findPaneOfTypeByID('indeliveryicon', ArgoP.Image).setVisible(l.livraison > 0)
  ligne.findPaneOfTypeByID('inWarehouseIcon', ArgoP.Image).setVisible(l.livraison <= 0 && nombre > 0)
  ligne.findPaneOfTypeByID('resourceIcon', ArgoP.Icone).setItem(l.pile)
}

const argoPSuivre = fenetre => {
  let parchemin = null
  ;[Client.player.mainHandItem, Client.player.offHandItem].forEach(pile => {
    if (!parchemin && String(pile.id) === 'minecolonies:resourcescroll') parchemin = pile
  })
  let vue = parchemin ? ArgoP.Hutte.readBuildingViewFromItemStack(parchemin) : null
  if (!vue) return
  let position = String(vue.getID())
  if (position !== argoPPosition) argoPDispo = null
  argoPPosition = position
  if (argoPTicks % 20 === 1) Client.player.sendData('argo_parchemin', {})
  if (argoPTicks === 2 || argoPTicks % 5 === 0) argoPCalculer(parchemin, vue)
  // MineColonies remplit sa liste au premier instant de la fenêtre : la nôtre la remplace au suivant
  if (argoPTicks !== 2) return
  fenetre.findPaneOfTypeByID('resources', ArgoP.Liste).setDataProvider(() => argoPLignes.length,
    (i, ligne) => argoPProtege(() => argoPDessiner(ligne, argoPLignes[i])))
}

const argoPFenetre = ecran => {
  if (!ArgoP) ArgoP = argoPClasses()
  let fenetre = ecran instanceof ArgoP.Ecran ? ecran.getWindow() : null
  return fenetre && fenetre instanceof ArgoP.Fenetre ? fenetre : null
}

ClientEvents.tick(event => {
  let ecran = Client.level ? Client.screen : null
  let fenetre = null
  if (ecran) argoPProtege(() => { fenetre = argoPFenetre(ecran) })
  argoPTicks = fenetre ? argoPTicks + 1 : 0
  if (fenetre) argoPProtege(() => argoPSuivre(fenetre))
})

NetworkEvents.dataReceived('argo_parchemin', event => { argoPDispo = event.data.getCompound('dispo') })
