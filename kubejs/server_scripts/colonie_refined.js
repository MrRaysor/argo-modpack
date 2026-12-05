// Le bâtisseur de MineColonies se sert dans Refined Storage (demande de l'hôte, 2026-12-03 : faciliter ses demandes de
// blocs). Ni entrepôt ni coursier : un contrôleur de Refined Storage alimenté, dans les limites de la colonie, suffit ; à défaut, un récepteur de réseau
// (Network Receiver) relié à un contrôleur placé ailleurs (question de l'hôte, 2026-12-05).
// Toutes les cinq secondes, les blocs demandés par un bâtisseur sont pris dans le réseau et remis comme par un joueur (même
// appel que la fenêtre de MineColonies). Ce qui manque est commandé à la fabrication automatique si le réseau a le modèle.
// Blocs décoratifs de Domum Ornamentum (colombages, bardeaux...) : taillés dans leurs matières, prises dans le réseau, au
// rendement de la scie d'architecte (recettes). Seules les demandes d'un objet précis sont servies (requestable
// Stack) : ni outils, ni nourriture, que le bâtisseur prendrait au hasard dans les affaires des joueurs.
// Sac rempli d'avance (2026-12-04, aller-retours vus par l'hôte) : MineColonies demande un lot de matériaux au nom de la hutte,
// pour ses coursiers ; sans coursier, le bâtisseur part avec ce qu'il a, puis rentre pour chaque matériau manquant. Son sac reçoit
// donc tout le lot en cours (une vingtaine de piles), pris dans sa hutte d'abord, puis dans le réseau, tant qu'il y reste six cases
// libres (ce qu'il se laisse lui-même) ; le lot suivant s'y ajoute quand celui-ci s'achève.
// Parchemin de ressources (demande de l'hôte, 2026-12-04) : le serveur dit au joueur qui l'ouvre ce que le réseau peut
// donner pour chaque ligne ; client_scripts/parchemin.js l'affiche et le retire de ce qu'il reste à fabriquer.
const ArgoBRColonies = Java.loadClass('com.minecolonies.api.colony.IColonyManager')
const ArgoBRBatisseur = Java.loadClass('com.minecolonies.core.colony.buildings.workerbuildings.BuildingBuilder')
const ArgoBRDemande = Java.loadClass('com.minecolonies.api.colony.requestsystem.requestable.Stack')
const ArgoBRPiles = Java.loadClass('com.minecolonies.api.util.InventoryUtils')
const ArgoBRMatieres = Java.loadClass('com.ldtteam.domumornamentum.client.model.data.MaterialTextureData')
const ArgoBRScie = Java.loadClass('com.ldtteam.domumornamentum.recipe.architectscutter.ArchitectsCutterRecipe')
const ArgoBRControleur = Java.loadClass('com.refinedmods.refinedstorage.common.controller.ControllerBlockEntity')
const ArgoBRRecepteur = Java.loadClass('com.refinedmods.refinedstorage.common.networking.NetworkReceiverBlockEntity')
const ArgoBRStockage = Java.loadClass('com.refinedmods.refinedstorage.api.network.storage.StorageNetworkComponent')
const ArgoBREnergie = Java.loadClass('com.refinedmods.refinedstorage.api.network.energy.EnergyNetworkComponent')
const ArgoBRFabrique = Java.loadClass('com.refinedmods.refinedstorage.api.network.autocrafting.AutocraftingNetworkComponent')
const ArgoBRObjet = Java.loadClass('com.refinedmods.refinedstorage.common.support.resource.ItemResource')
const ArgoBRAction = Java.loadClass('com.refinedmods.refinedstorage.api.core.Action')
const ArgoBRActeur = Java.loadClass('com.refinedmods.refinedstorage.api.storage.Actor').EMPTY
const ArgoBRIdHutte = Java.loadClass('com.minecolonies.api.items.component.BuildingId')
const ArgoBRRessources = Java.loadClass('com.minecolonies.core.colony.buildings.modules.BuildingResourcesModule')
const ArgoBRJeton = Java.loadClass('com.refinedmods.refinedstorage.api.autocrafting.calculation.CancellationToken').NONE

const ARGO_BR_CHUNKS = 12       // recherche du contrôleur : chunks chargés autour du centre de la colonie
const ARGO_BR_LIBRES = 6        // cases laissées libres dans le sac du bâtisseur
const ARGO_BR_FIN_LOT = 64      // blocs restants d'un lot à partir desquels le suivant est préparé
const ARGO_BR_RECHERCHE = 1200  // ticks entre deux recherches vaines
const argoBRControleurs = {}    // colonie : { pos, t }
let argoBRRendements = null     // bloc taillé : blocs donnés par la scie pour une matière de chaque sorte

// Réseau alimenté d'un contrôleur posé dans la colonie (position retenue, cherchée de nouveau si elle ne vaut plus)
const argoBRReseau = (colonie, t) => {
  let niveau = colonie.getWorld()
  let cle = String(colonie.getID())
  let lire = pos => {
    let be = niveau.isLoaded(pos) ? niveau.getBlockEntity(pos) : null
    if (!be || !(be instanceof ArgoBRControleur || be instanceof ArgoBRRecepteur)) return null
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

// Remet une pile au bâtisseur (dans son sac) et conclut sa demande (hutte absente : aucune) ; rend ce qui n'a pas pu être pris
const argoBRRemettre = (hutte, citoyen, pile) => {
  let reste = ArgoBRPiles.addItemStackToItemHandlerWithResult(citoyen.getInventory(), pile.copy())
  let remis = pile.getCount() - (reste.isEmpty() ? 0 : reste.getCount())
  if (remis > 0 && hutte) hutte.overruleNextOpenRequestOfCitizenWithStack(citoyen, pile.copyWithCount(remis))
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

// Matières d'un bloc de Domum Ornamentum (objet du réseau, parts) et blocs donnés par la scie pour une part de chaque
const argoBRRecette = modele => {
  let parId = {}
  let blocs = 0
  ArgoBRMatieres.readFromItemStack(modele).getTexturedComponents().values().forEach(bloc => {
    blocs++
    let id = String(bloc.getDescriptionId())
    if (!parId[id]) parId[id] = { objet: ArgoBRObjet.ofItemStack(Item.of(bloc.asItem())), parts: 0 }
    parId[id].parts++
  })
  return { matieres: Object.keys(parId).map(id => parId[id]), rendement: Math.max(blocs, argoBRRendements[String(modele.id)] || 1) }
}

// Bloc de Domum Ornamentum taillé dans ses matières : nombre remis (0 s'il en manque une)
const argoBRTailler = (stockage, hutte, citoyen, modele, voulu) => {
  let r = argoBRRecette(modele)
  if (r.matieres.length === 0) return 0
  let n = Math.min(voulu, modele.getMaxStackSize())
  // Autant de blocs que le réseau a de matières
  r.matieres.forEach(m => {
    let dispo = argoBRPrendre(stockage, m.objet, n, ArgoBRAction.SIMULATE)
    n = Math.min(n, Math.floor(dispo * r.rendement / m.parts))
  })
  if (n <= 0) return 0
  n -= argoBRRemettre(hutte, citoyen, modele.copyWithCount(n))
  if (n > 0) r.matieres.forEach(m => argoBRPrendre(stockage, m.objet, Math.ceil(n * m.parts / r.rendement), ArgoBRAction.EXECUTE))
  return n
}

// Ce que le réseau peut donner d'une demande, une pile au plus : tel quel, sinon taillé (Domum Ornamentum) ; nombre remis
const argoBRFournir = (stockage, hutte, citoyen, demande) => {
  let modele = demande.getStack()
  let voulu = demande.getCount()
  let n = argoBRDirect(stockage, hutte, citoyen, modele, voulu)
  // Modèle qui porte des données (coffre nommé d'un plan...) : l'objet ordinaire, si la demande s'en contente
  if (n === 0 && !modele.getComponentsPatch().isEmpty()) {
    let simple = Item.of(String(modele.id))
    if (demande.matches(simple)) n = argoBRDirect(stockage, hutte, citoyen, simple, voulu)
  }
  if (n === 0 && String(modele.id).indexOf('domum_ornamentum:') === 0) n = argoBRTailler(stockage, hutte, citoyen, modele, voulu)
  return n
}

// Une demande qui le bloque : servie, sinon commandée à la fabrication ; nombre remis
const argoBRDemande = (stockage, fabrique, hutte, citoyen, demande) => {
  let n = argoBRFournir(stockage, hutte, citoyen, demande)
  if (n > 0) return n
  let objet = ArgoBRObjet.ofItemStack(demande.getStack())
  if (fabrique.getOutputs().contains(objet)) fabrique.ensureTask(objet, demande.getCount(), ArgoBRActeur, ArgoBRJeton)
  return 0
}

// Dans un sac : exemplaires qui répondent à une demande, et cases libres
const argoBRCompter = (sac, demande) => {
  let n = 0
  for (let i = 0; i < sac.getSlots(); i++) if (demande.matches(sac.getStackInSlot(i))) n += sac.getStackInSlot(i).getCount()
  return n
}
const argoBRVides = sac => {
  let n = 0
  for (let i = 0; i < sac.getSlots(); i++) if (sac.getStackInSlot(i).isEmpty()) n++
  return n
}

// Pris dans la réserve de sa hutte (casiers compris) : nombre mis dans son sac
const argoBRReserve = (reserve, sac, demande, voulu) => {
  let total = 0
  for (let i = 0; i < reserve.getSlots() && total < voulu && argoBRVides(sac) > ARGO_BR_LIBRES; i++) {
    let vue = reserve.getStackInSlot(i)
    if (vue.isEmpty() || !demande.matches(vue)) continue
    let pris = reserve.extractItem(i, Math.min(voulu - total, vue.getCount()), false)
    let n = pris.getCount()
    let reste = ArgoBRPiles.addItemStackToItemHandlerWithResult(sac, pris)
    total += n - (reste.isEmpty() ? 0 : reste.getCount())
    if (!reste.isEmpty()) ArgoBRPiles.addItemStackToItemHandlerWithResult(reserve, reste)
  }
  return total
}

// Remplit son sac du lot en cours (aucun tant qu'il déblaie le terrain), et du suivant en fin de lot ; pris dans le réseau
const argoBRRemplir = (stockage, hutte, citoyen) => {
  let lot = hutte.getRequiredResources()
  if (!lot) return []
  let restant = 0
  lot.getResourceMap().values().forEach(n => { restant += Number(n) })
  let sac = citoyen.getInventory()
  let module = hutte.getFirstModuleOccurance(ArgoBRRessources)
  let prevu = {}  // besoin des lots déjà vus, par matériau
  let mis = []
  ;[lot, restant <= ARGO_BR_FIN_LOT ? hutte.getNextBucket() : null].forEach(l => {
    if (!l) return
    l.getResourceMap().entrySet().forEach(e => {
      let cle = String(e.getKey())
      let ressource = module.getResourceFromIdentifier(cle)
      if (!ressource) return
      prevu[cle] = (prevu[cle] || 0) + Number(e.getValue())
      let modele = ressource.getItemStack()
      let demande = new ArgoBRDemande(modele, 1, 1)
      let manque = prevu[cle] - argoBRCompter(sac, demande)
      if (manque > 0) manque -= argoBRReserve(hutte.getItemHandlerCap(), sac, demande, manque)
      let total = 0
      while (manque > total && argoBRVides(sac) > ARGO_BR_LIBRES) {
        let n = argoBRFournir(stockage, null, citoyen, new ArgoBRDemande(modele, manque - total, 1))
        if (n <= 0) break
        total += n
      }
      if (total > 0) mis.push(total + ' ' + modele.id)
    })
  })
  return mis
}

// Demandes faites au nom de la hutte : conclues quand son sac y répond déjà (un coursier les doublerait)
const argoBRConclure = (colonie, hutte, citoyen) => {
  let servies = []
  hutte.getOpenRequests(-1).forEach(d => {
    let demande = d.getRequest()
    if (demande instanceof ArgoBRDemande && argoBRCompter(citoyen.getInventory(), demande) >= demande.getCount()) servies.push(d)
  })
  servies.forEach(d => colonie.getRequestManager().overruleRequest(d.getId(), d.getRequest().getStack().copyWithCount(1)))
}

let argoBRSacErreurs = 0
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
          let n = argoBRDemande(stockage, fabrique, hutte, citoyen, d)
          if (n > 0) remis.push(n + ' ' + modele.id)
        } catch (err) {
          console.error('colonie (demande de ' + modele.id + ') : ' + err)
        }
      })
      try {
        remis = remis.concat(argoBRRemplir(stockage, hutte, citoyen))
        argoBRConclure(colonie, hutte, citoyen)
      } catch (err) {
        if (++argoBRSacErreurs <= 3) console.error('colonie (sac du bâtisseur) : ' + err)
      }
    })
  })
  return remis
}

ServerEvents.tick(event => {
  let t = event.server.tickCount
  if (t % 100 !== 71) return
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

// Clé d'une pile, la même sur le client (parchemin.js) : identifiant, ou texte complet si elle porte des données
const argoBRCle = (pile, registres) => pile.getComponentsPatch().isEmpty() ? String(pile.id)
  : String(pile.copyWithCount(1).save(registres))

// Ce que le réseau peut donner pour chaque ressource qui manque au chantier ; un objet compté pour une ligne ne l'est plus
// pour les suivantes, et les blocs à tailler passent après ceux qui sont demandés tels quels
const argoBRDisponible = (stockage, hutte, registres) => {
  let pris = {}
  let libre = objet => Math.max(0, Number(stockage.get(objet)) - (pris[String(objet)] || 0))
  let compter = (objet, n) => { pris[String(objet)] = (pris[String(objet)] || 0) + n }
  let lignes = []
  hutte.getNeededResources().values().forEach(r => {
    let manque = r.getAmount() - r.getAvailable()
    if (manque > 0) lignes.push({ pile: r.getItemStack(), manque: manque, dispo: 0 })
  })
  lignes.forEach(l => {
    let objets = [ArgoBRObjet.ofItemStack(l.pile)]
    if (!l.pile.getComponentsPatch().isEmpty()) {
      let simple = Item.of(String(l.pile.id))
      if (new ArgoBRDemande(l.pile, 1, 1).matches(simple)) objets.push(ArgoBRObjet.ofItemStack(simple))
    }
    objets.forEach(objet => {
      let n = libre(objet)
      compter(objet, Math.min(n, Math.max(0, l.manque - l.dispo)))
      l.dispo += n
    })
  })
  lignes.forEach(l => {
    if (l.dispo >= l.manque || String(l.pile.id).indexOf('domum_ornamentum:') !== 0) return
    let r = argoBRRecette(l.pile)
    let n = r.matieres.length ? l.manque - l.dispo : 0
    r.matieres.forEach(m => { n = Math.min(n, Math.floor(libre(m.objet) * r.rendement / m.parts)) })
    if (n <= 0) return
    r.matieres.forEach(m => compter(m.objet, Math.ceil(n * m.parts / r.rendement)))
    l.dispo += n
  })
  let dispo = {}
  lignes.forEach(l => { if (l.dispo > 0) dispo[argoBRCle(l.pile, registres)] = l.dispo })
  return dispo
}

// Le parchemin vient d'être ouvert, ou l'est encore : la hutte est celle que porte le parchemin tenu en main
let argoBRParcheminVu = false      // une ligne au journal à la première ouverture, une seule erreur ensuite
let argoBRParcheminErreur = false
NetworkEvents.dataReceived('argo_parchemin', event => {
  let joueur = event.player
  let dispo = {}
  try {
    let hutte = null
    ;[joueur.mainHandItem, joueur.offHandItem].forEach(pile => {
      if (!hutte && String(pile.id) === 'minecolonies:resourcescroll') hutte = ArgoBRIdHutte.readBuildingFromItemStack(pile)
    })
    if (hutte && hutte instanceof ArgoBRBatisseur) {
      if (!argoBRRendements) argoBRLireScie(joueur.server)
      let reseau = argoBRReseau(hutte.getColony(), joueur.server.tickCount)
      if (reseau) dispo = argoBRDisponible(reseau.getComponent(ArgoBRStockage), hutte, joueur.server.registryAccess())
      if (!argoBRParcheminVu) {
        argoBRParcheminVu = true
        console.info('colonie (parchemin de ressources) : réseau ' + (reseau ? 'trouvé' : 'absent') + ', '
          + Object.keys(dispo).length + ' ressource(s) disponible(s) sur ' + hutte.getNeededResources().values().size())
      }
    }
  } catch (err) {
    if (!argoBRParcheminErreur) console.error('colonie (parchemin de ressources) : ' + err)
    argoBRParcheminErreur = true
  }
  joueur.sendData('argo_parchemin', { dispo: dispo })
})
