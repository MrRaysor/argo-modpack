// Artefacts de L2 Artifacts scellés jusqu'à l'acte de leur rang (chantier E, docs/etudes/spartan-l2artifacts.md ; principe de
// l'hôte du 2026-11-30 : un verrou s'ouvre avec son acte, jamais pour toute la partie).
// Rang 1 : acte II, rang 2 : acte III, rang 3 : acte IV, rang 4 : acte V, rang 5 : acte VI (statistiques et effets réglés par
// acte dans kubejs/data/l2artifacts). Toutes les voies passent par l'inventaire ou les Curios : butin des créatures de haut niveau
// (L2Hostility), recettes de rang (deux artefacts de rang r font un rang r+1), panoplies à révéler, menus de la poche.
// Tenu par un joueur qui n'a pas l'étape, l'artefact est mis sous scellés (argo:objet_scelle, recolte.js) et se libère tout seul
// quand l'acte s'ouvre ; porté en accessoire, il en sort scellé. Les consommables (expérience, boosters, conteneurs de
// statistique) restent libres : ils n'agissent que sur un artefact de leur rang.
// Essai : scripts/essais_banc/zz_essai_l2artifacts.js (cas 1 à 4).
const ARGO_L2A_ACTE = { 1: 'argo_acte2', 2: 'argo_acte3', 3: 'argo_acte4', 4: 'argo_acte5', 5: 'argo_acte6' }
const ARGO_L2A_MOTIF = /^l2artifacts:(?:.+_(?:head|necklace|body|belt|bracelet)|random|random_set)_([1-5])$/
const ArgoL2ACurios = Platform.isLoaded('curios') ? Java.loadClass('top.theillusivec4.curios.api.CuriosApi') : null

// Étape d'un artefact (ou null si l'objet n'en est pas un)
const argoL2AEtape = id => {
  let m = ARGO_L2A_MOTIF.exec(String(id))
  return m ? ARGO_L2A_ACTE[m[1]] : null
}

// Pile scellée à mettre à la place d'un artefact d'un acte que le joueur n'a pas, sinon null
const argoL2ASceau = (joueur, pile) => {
  if (!pile || pile.isEmpty() || joueur.isCreative() || typeof argoSceller !== 'function') return null
  let etape = argoL2AEtape(pile.id)
  if (!etape || joueur.stages.has(etape)) return null
  return argoSceller(pile, etape, joueur.server)
}

const argoL2APasser = joueur => {
  let inv = joueur.getInventory()
  let fait = false
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let s = argoL2ASceau(joueur, inv.getItem(i))
    if (!s) continue
    inv.setItem(i, s)
    fait = true
  }
  if (fait) joueur.setStatusMessage(Text.translatable('argo.msg.objet_scelle').gold())
  return fait
}

PlayerEvents.inventoryChanged(event => {
  try {
    if (argoL2AEtape(event.item.id)) argoL2APasser(event.player)
  } catch (err) {
    console.error('sceaux de L2 Artifacts : ' + err)
  }
})

PlayerEvents.loggedIn(event => {
  try {
    argoL2APasser(event.player)
  } catch (err) {
    console.error('sceaux de L2 Artifacts (connexion) : ' + err)
  }
})

// Toutes les deux secondes : artefacts d'un acte fermé sortis des emplacements d'accessoire (posés par un menu, un autre joueur...)
ServerEvents.tick(event => {
  if (event.server.tickCount % 40 !== 21 || !ArgoL2ACurios) return
  try {
    event.server.players.forEach(j => {
      if (j.isCreative()) return
      let o = ArgoL2ACurios.getCuriosInventory(j)
      if (!o.isPresent()) return
      let h = o.get().getEquippedCurios()
      for (let i = 0; i < h.getSlots(); i++) {
        let s = argoL2ASceau(j, h.getStackInSlot(i))
        if (!s) continue
        h.setStackInSlot(i, Item.of('minecraft:air'))
        if (!j.getInventory().add(s)) j.drop(s, false)
        j.setStatusMessage(Text.translatable('argo.msg.accessoire_scelle').gold())
      }
    })
  } catch (err) {
    console.error('sceaux de L2 Artifacts (accessoires) : ' + err)
  }
})
