// Objets scellés jusqu'à un acte, hors L2Hostility (sceaux_l2hostility.js) : tenu par un joueur qui n'a pas l'étape de son
// acte, l'objet est mis sous scellés (argo:objet_scelle, recolte.js) et se libère tout seul quand l'acte s'ouvre
// (principe de l'utilisateur du 2026-11-30 : un verrou s'ouvre avec son acte, jamais pour toute la partie).
// - Mace : acte V (décision de l'hôte du 2026-12-10 : « une arme puissante de Minecraft Vanilla »). Sa recette reste celle
//   du jeu de base (Heavy Core et Breeze Rod), mais le Heavy Core se fabrique dès l'acte II (recette renouvelable de L2
//   Complements : Anvil, Explosion Shard, Blackstone Core) : sans sceau, la Mace arrivait à l'acte II.
// Le verrou des structures et des tombes (recolte_donnees.js, scripts/structures_actes.py) lit cette liste : un objet
// scellé y prend l'acte de son sceau.
const ARGO_SCEAUX_OBJETS = {
  'minecraft:mace': 'argo_acte5'
}

// Objet d'un acte que le joueur n'a pas : la pile scellée à mettre à sa place, sinon null
const argoSOSceau = (joueur, pile) => {
  if (!pile || pile.isEmpty() || joueur.isCreative() || typeof argoSceller !== 'function') return null
  let etape = ARGO_SCEAUX_OBJETS[String(pile.id)]
  if (!etape || joueur.stages.has(etape)) return null
  return argoSceller(pile, etape, joueur.server)
}

// Toutes les piles concernées de l'inventaire (barre, sac, armure, main gauche) ; vrai si l'une a été scellée
const argoSOPasser = joueur => {
  let inv = joueur.getInventory()
  let fait = false
  for (let i = 0; i < inv.getContainerSize(); i++) {
    let s = argoSOSceau(joueur, inv.getItem(i))
    if (!s) continue
    inv.setItem(i, s)
    fait = true
  }
  if (fait) joueur.setStatusMessage(Text.translatable('argo.msg.objet_scelle').gold())
  return fait
}

PlayerEvents.inventoryChanged(event => {
  try {
    if (ARGO_SCEAUX_OBJETS[String(event.item.id)]) argoSOPasser(event.player)
  } catch (err) {
    console.error('sceaux des objets : ' + err)
  }
})

// Connexion : objets reçus avant ce sceau
PlayerEvents.loggedIn(event => {
  try {
    argoSOPasser(event.player)
  } catch (err) {
    console.error('sceaux des objets (connexion) : ' + err)
  }
})
