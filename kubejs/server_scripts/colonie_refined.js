// Le bâtisseur de MineColonies se sert dans Refined Storage (demande de l'hôte, 2026-12-03 : faciliter ses demandes de
// blocs). Ni entrepôt ni coursier : un contrôleur de Refined Storage alimenté, dans les limites de la colonie, suffit.
// Toutes les dix secondes, les blocs demandés par un bâtisseur sont pris dans le réseau et remis comme par un joueur (même
// appel que la fenêtre de MineColonies). Ce qui manque est commandé à la fabrication automatique si le réseau a le modèle.
// Blocs décoratifs de Domum Ornamentum (colombages, bardeaux...) : taillés dans leurs matières, prises dans le réseau, au
// rendement de la scie d'architecte (recettes). Seules les demandes d'un objet précis sont servies (requestable
// Stack) : ni outils, ni nourriture, que le bâtisseur prendrait au hasard dans les affaires des joueurs.
const ArgoBRColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const ArgoBRBatisseur = Java.loadClass('com.minecolonies.core.colony.buildings.workerbuildings.BuildingBuilder')
const ArgoBRDemande = Java.loadClass('com.minecolonies.api.colony.requestsystem.requestable.Stack')
const ArgoBRPiles = Java.loadClass('com.minecolonies.api.util.InventoryUtils')
const ArgoBRMatieres = Java.loadClass('com.ldtteam.domumornamentum.client.model.data.MaterialTextureData')
const ArgoBRScie = Java.loadClass('com.ldtteam.domumornamentum.recipe.architectscutter.ArchitectsCutterRecipe')
const ArgoBRControleur = Java.loadClass('com.refinedmods.refinedstorage.common.controller.ControllerBlockEntity')
const ArgoBRStockage = Java.loadClass('com.refinedmods.refinedstorage.api.network.storage.StorageNetworkComponent')
const ArgoBREnergie = Java.loadClass('com.refinedmods.refinedstorage.api.network.energy.EnergyNetworkComponent')
const ArgoBRFabrique = Java.loadClass('com.refinedmods.refinedstorage.api.network.autocrafting.AutocraftingNetworkComponent')
const ArgoBRObjet = Java.loadClass('com.refinedmods.refinedstorage.common.support.resource.ItemResource')
const ArgoBRAction = Java.loadClass('com.refinedmods.refinedstorage.api.core.Action')
const ArgoBRActeur = Java.loadClass('com.refinedmods.refinedstorage.api.storage.Actor').EMPTY
const ArgoBRJeton = Java.loadClass('com.refinedmods.refinedstorage.api.autocrafting.calculation.CancellationToken').NONE

const ARGO_BR_CHUNKS = 12       // recherche du contrôleur : chunks chargés autour du centre de la colonie
const ARGO_BR_RECHERCHE = 1200  // ticks entre deux recherches vaines
const argoBRControleurs = {}    // colonie : { pos, t }
let argoBRRendements = null     // bloc taillé : blocs donnés par la scie pour une matière de chaque sorte

// Réseau alimenté d'un contrôleur posé dans la colonie (position retenue, cherchée de nouveau si elle ne vaut plus)
const argoBRReseau = (colonie, t) => {
  let niveau = colonie.getWorld()
  let cle = String(colonie.getID())
  let lire = pos => {
    let be = niveau.isLoaded(pos) ? niveau.getBlockEntity(pos) : null
    if (!be || !(be instanceof ArgoBRControleur)) return null
    let reseau = be.getNetworkForItem()
    return reseau && reseau.getComponent(ArgoBREnergie).getStored() > 0 ? reseau : null
  }
  let vu = argoBRControleurs[cle]
  let reseau = vu && vu.pos ? lire(vu.pos) : null
  if (reseau || vu && t - vu.t < ARGO_BR_RECHERCHE) return reseau
  let trouve = null
  let centre = colonie.getCenter()
  let cx = centre.getX() >> 4, cz = centre.getZ() >> 4
  for (let a = cx - ARGO_BR_CHUNKS; a <= cx + ARGO_BR_CHUNKS && !trouve; a++) {
    for (let b = cz - ARGO_BR_CHUNKS; b <= cz + ARGO_BR_CHUNKS && !trouve; b++) {
      if (!niveau.hasChunk(a, b)) continue
      // Par position et état de bloc : lire chaque machine écrirait des erreurs (classes de client absentes du serveur)
      niveau.getChunk(a, b).getBlockEntitiesPos().forEach(pos => {
        if (trouve || String(niveau.getBlockState(pos)).indexOf('refinedstorage:') < 0 || !lire(pos)) return
        let ici = ArgoBRColonies.getInstance().getColonyByPosFromWorld(niveau, pos)
        if (ici && ici.getID() === colonie.getID()) trouve = pos.immutable()
      })
    }
  }
  argoBRControleurs[cle] = { pos: trouve, t: t }
  return trouve ? lire(trouve) : null
}

const argoBRPrendre = (stockage, objet, n, action) => Number(stockage.extract(objet, n, action, ArgoBRActeur))

// Remet une pile au bâtisseur (dans son sac) et conclut sa demande ; rend ce qui n'a pas pu être pris
const argoBRRemettre = (hutte, citoyen, pile) => {
  let reste = ArgoBRPiles.addItemStackToItemHandlerWithResult(citoyen.getInventory(), pile.copy())
  let remis = pile.getCount() - (reste.isEmpty() ? 0 : reste.getCount())
  if (remis > 0) hutte.overruleNextOpenRequestOfCitizenWithStack(citoyen, pile.copyWithCount(remis))
  return pile.getCount() - remis
}

// Demande servie telle quelle par le réseau : nombre remis
const argoBRDirect = (stockage, hutte, citoyen, modele, voulu) => {
  let objet = ArgoBRObjet.ofItemStack(modele)
  let n = argoBRPrendre(stockage, objet, Math.min(voulu, modele.getMaxStackSize()), ArgoBRAction.SIMULATE)
  if (n <= 0) return 0
  n = argoBRPrendre(stockage, objet, n, ArgoBRAction.EXECUTE)
  let reste = argoBRRemettre(hutte, citoyen, modele.copyWithCount(n))
  if (reste > 0) stockage.insert(objet, reste, ArgoBRAction.EXECUTE, ArgoBRActeur)
  return n - reste
}

const argoBRLireScie = serveur => {
  argoBRRendements = {}
  serveur.getRecipeManager().getRecipes().forEach(r => {
    let recette = r.value()
    if (recette instanceof ArgoBRScie) argoBRRendements[String(recette.getBlockName())] = recette.getCount()
  })
}

// Bloc de Domum Ornamentum taillé dans ses matières : nombre remis (0 s'il en manque une)
const argoBRTailler = (stockage, hutte, citoyen, modele, voulu) => {
  let matieres = {}
  let blocs = 0
  ArgoBRMatieres.readFromItemStack(modele).getTexturedComponents().values().forEach(bloc => {
    blocs++
    let id = String(bloc.getDescriptionId())
    if (!matieres[id]) matieres[id] = { objet: ArgoBRObjet.ofItemStack(Item.of(bloc.asItem())), parts: 0 }
    matieres[id].parts++
  })
  if (blocs === 0) return 0
  let rendement = Math.max(blocs, argoBRRendements[String(modele.id)] || 1)
  let n = Math.min(voulu, modele.getMaxStackSize())
  let cles = Object.keys(matieres)
  let besoin = cle => Math.ceil(n * matieres[cle].parts / rendement)
  // Autant de blocs que le réseau a de matières
  cles.forEach(cle => {
    let dispo = argoBRPrendre(stockage, matieres[cle].objet, n, ArgoBRAction.SIMULATE)
    n = Math.min(n, Math.floor(dispo * rendement / matieres[cle].parts))
  })
  if (n <= 0) return 0
  let reste = argoBRRemettre(hutte, citoyen, modele.copyWithCount(n))
  n -= reste
  if (n > 0) cles.forEach(cle => argoBRPrendre(stockage, matieres[cle].objet, besoin(cle), ArgoBRAction.EXECUTE))
  return n
}

// Une demande : prise telle quelle, sinon taillée (Domum Ornamentum), sinon commandée à la fabrication ; nombre remis
const argoBRDemande = (stockage, fabrique, hutte, citoyen, modele, voulu) => {
  let n = argoBRDirect(stockage, hutte, citoyen, modele, voulu)
  if (n === 0 && String(modele.id).indexOf('domum_ornamentum:') === 0) n = argoBRTailler(stockage, hutte, citoyen, modele, voulu)
  if (n > 0) return n
  let objet = ArgoBRObjet.ofItemStack(modele)
  if (fabrique.getOutputs().contains(objet)) fabrique.ensureTask(objet, voulu, ArgoBRActeur, ArgoBRJeton)
  return 0
}

const argoBRServir = (colonie, reseau) => {
  let stockage = reseau.getComponent(ArgoBRStockage)
  let fabrique = reseau.getComponent(ArgoBRFabrique)
  let remis = []
  colonie.getServerBuildingManager().getBuildings().values().forEach(hutte => {
    if (!(hutte instanceof ArgoBRBatisseur)) return
    hutte.getAllAssignedCitizen().forEach(citoyen => {
      let demandes = []
      hutte.getOpenRequests(citoyen.getId()).forEach(d => { if (d.getRequest() instanceof ArgoBRDemande) demandes.push(d.getRequest()) })
      demandes.forEach(d => {
        let modele = d.getStack()
        try {
          let n = argoBRDemande(stockage, fabrique, hutte, citoyen, modele, d.getCount())
          if (n > 0) remis.push(n + ' ' + modele.id)
        } catch (err) {
          console.error('colonie (demande de ' + modele.id + ') : ' + err)
        }
      })
    })
  })
  return remis
}

ServerEvents.tick(event => {
  let t = event.server.tickCount
  if (t % 200 !== 71) return
  try {
    if (!argoBRRendements) argoBRLireScie(event.server)
    ArgoBRColonies.getInstance().getAllColonies().forEach(colonie => {
      let reseau = argoBRReseau(colonie, t)
      if (!reseau) return
      let remis = argoBRServir(colonie, reseau)
      if (remis.length === 0) return
      console.info('colonie (bâtisseur servi par Refined Storage) : ' + remis.join(', '))
      let donnees = event.server.persistentData
      let cle = 'argo_batisseur_servi_' + colonie.getID()
      if (donnees.getBoolean(cle)) return
      donnees.putBoolean(cle, true)
      colonie.getImportantMessageEntityPlayers().forEach(j => j.tell(Text.gold('Votre bâtisseur se sert maintenant tout seul '
        + 'dans votre Refined Storage : gardez-y les blocs qu\'il demande.')))
    })
  } catch (err) {
    console.error('colonie (bâtisseur et Refined Storage) : ' + err)
  }
})
