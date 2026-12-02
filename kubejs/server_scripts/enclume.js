// Enclume : un enchantement ne monte par fusion qu'au niveau que la table d'enchantement peut donner à l'acte du joueur
// (2026-11-30, demande de l'utilisateur : la fusion de livres reste au cœur de l'enchantement, verrouillée par acte et
// non pour toute la partie).
// Apothic Enchanting relève les niveaux maximaux (Tranchant IX, Fortune VIII, minage en cube XI...) ; la table les
// donne selon sa puissance, liée aux étagères de chaque acte (verrous.js) : I 45, II 65, III 75, IV 80, V et VI 100.
// L'enclume montait deux livres égaux d'un niveau jusqu'au maximum relevé, à tout acte (seize livres de Tranchant V
// des villageois faisaient un Tranchant IX dès l'acte I). Règle : une fusion de deux niveaux égaux qui dépasserait le
// niveau du jeu de base n'est permise que si la table de l'acte du joueur atteint ce niveau (puissance minimale
// d'Apothic) ; sinon la sortie reste vide, avec un message qui dit à quel acte ce niveau s'ouvre. Banc : Tranchant
// V, V, VI, VI, VII, VII aux actes I à VI (la table ne va pas plus haut). Un enchantement hors de la table (livres
// fabriqués de L2 Complements) gagne +1 niveau aux actes II à IV et +2 aux actes V et VI (minage en cube III : IV puis
// V). Appliquer un livre déjà plus fort reste toujours permis. La bibliothèque d'Apothic ne rend pas plus que le plus
// haut niveau qu'on y a déposé.
// Variables en `let` hors du `try` : un `const` dans un `try` d'un rappel répété casse Rhino (docs/pieges/outils.md).
const ArgoEnclumeAide = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper')
const ArgoEnclumeApothic = Java.loadClass('dev.shadowsoffire.apothic_enchanting.ApothicEnchanting')
const ArgoEnclumeTexte = Java.loadClass('net.minecraft.network.chat.Component')
// Puissance de la table par acte (étagères, verrous.js)
const ARGO_ENCLUME_PUISSANCE = [0, 45, 65, 75, 80, 100, 100]
let argoEnclumeErreur = false

// Acte du joueur : plus haute étape d'acte qu'il possède (acte I sans étape)
const argoEnclumeActe = joueur => {
  if (!joueur || !joueur.stages) return 1
  for (let a = 6; a >= 2; a--) if (joueur.stages.has('argo_acte' + a)) return a
  return 1
}

// Enchantements hors de la table (livres fabriqués de L2 Complements...) : niveaux au-dessus du jeu de base permis par
// acte, à l'image de ce que la table ajoute aux siens (Tranchant +0, +0, +1, +1, +2, +2)
const ARGO_ENCLUME_HORS_TABLE = [0, 0, 1, 1, 1, 2, 2]
let argoEnclumeTables = {}

// Vrai si la table d'enchantement peut donner cet enchantement (tags in_enchanting_table ou treasure). Pas de
// `holder.is(tag)` : depuis KubeJS, cet appel lève une erreur qu'aucun `try` ne rattrape (docs/pieges/outils.md).
const argoEnclumeDeTable = ench => {
  let nom = String(ench.getRegisteredName())
  if (argoEnclumeTables[nom] === undefined) {
    let liste = ench.tags().toList()
    let oui = false
    for (let i = 0; i < liste.size(); i++) {
      let t = String(liste.get(i).location())
      if (t === 'minecraft:in_enchanting_table' || t === 'minecraft:treasure') oui = true
    }
    argoEnclumeTables[nom] = oui
  }
  return argoEnclumeTables[nom]
}

// Plus haut niveau qu'une fusion peut atteindre pour cet enchantement à cet acte (jamais sous le jeu de base)
const argoEnclumePlafond = (ench, acte) => {
  let info = ArgoEnclumeApothic.getEnchInfo(ench)
  let base = Number(ench.value().getMaxLevel())
  let plafond = base
  let releve = Number(info.getMaxLevel())
  for (let n = base + 1; n <= releve; n++) {
    if (Number(info.getMinPower(n)) > ARGO_ENCLUME_PUISSANCE[acte]) break
    plafond = n
  }
  return argoEnclumeDeTable(ench) ? plafond : Math.min(plafond, base + ARGO_ENCLUME_HORS_TABLE[acte])
}

// Refus éventuel : null si la fusion est permise, sinon [enchantement, niveau visé, plafond, acte où il s'ouvre]
const argoEnclumeRefus = (gauche, droite, acte) => {
  if (gauche.isEmpty() || droite.isEmpty()) return null
  let eg = ArgoEnclumeAide.getEnchantmentsForCrafting(gauche)
  let ed = ArgoEnclumeAide.getEnchantmentsForCrafting(droite)
  if (eg.isEmpty() || ed.isEmpty()) return null
  let it = ed.entrySet().iterator()
  while (it.hasNext()) {
    let entree = it.next()
    let ench = entree.getKey()
    let n = Number(entree.getIntValue())
    if (Number(eg.getLevel(ench)) !== n) continue
    // getMaxLevel() de l'enchantement : niveau du jeu de base (Apothic ne le relève que pour certains appelants)
    if (n < Number(ench.value().getMaxLevel())) continue
    if (n >= Number(ArgoEnclumeApothic.getEnchInfo(ench).getMaxLevel())) continue
    let plafond = argoEnclumePlafond(ench, acte)
    if (n + 1 <= plafond) continue
    let ouvre = 0
    for (let a = acte + 1; a <= 6 && !ouvre; a++) if (argoEnclumePlafond(ench, a) >= n + 1) ouvre = a
    return [ench, n + 1, plafond, ouvre]
  }
  return null
}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.AnvilUpdateEvent'), event => {
  let joueur = null
  let refus = null
  try {
    joueur = event.getPlayer()
    refus = argoEnclumeRefus(event.getLeft(), event.getRight(), argoEnclumeActe(joueur))
    if (!refus) return
    event.setCanceled(true)
    // `level` est une propriété KubeJS sur les entités, pas une méthode (docs/pieges/outils.md)
    if (joueur && !joueur.level.isClientSide()) {
      joueur.displayClientMessage(ArgoEnclumeTexte.literal("L'enclume ne monte pas cet enchantement au-delà du niveau "
        + refus[2] + ' à cet acte' + (refus[3] ? ' (niveau ' + refus[1] + ' : acte ' + refus[3] + ').'
        : ' (la table elle-même ne va pas plus haut).')), true)
    }
  } catch (err) {
    if (!argoEnclumeErreur) {
      argoEnclumeErreur = true
      console.error('enclume : ' + err)
    }
  }
})
