// Table d'enchantement : les niveaux qui en sortent ne dépassent pas ceux de l'acte du joueur (2026-12-06, demande de
// l'hôte). Faille relevée le même jour (docs/etudes/verrous.md, lue dans le code d'Apothic Enchanting 1.6.4) : la
// puissance d'un tirage est l'éterna multipliée par un facteur de quanta (jusqu'à ×2, toujours favorable avec l'étagère
// de géode), puis chaque enchantement gagne +1 niveau avec une chance égale à l'enchantabilité de l'objet. Une table de
// l'acte III à quanta 100 donnait Tranchant VIII et Protection VII. Règle d'enclume.js (portée commune des scripts :
// argoEnclumeActe, argoEnclumePlafond) : au-dessus du niveau du jeu de base, un niveau n'est permis que si la table de
// l'acte l'atteint à sa puissance (I 45, II 65, III 75, IV 80, V et VI 100).
// Accroche : le succès caché argo:table_enchantee (critère minecraft:enchanted_item, kubejs/data/argo/advancement). La
// table le déclenche juste après avoir posé l'objet enchanté dans sa case (ApothEnchantmentMenu.clickMenuButton, lu dans
// le code). Son critère accordé lance aussitôt AdvancementProgressEvent de NeoForge (dans PlayerAdvancements.award), avant
// que le joueur puisse reprendre l'objet ; PlayerEvents.advancement de KubeJS ne convient pas : l'événement « obtenu » ne
// part que pour un succès affiché, et en différé (vu au banc le 2026-12-06 : 0 passage en 150 clics). Le gestionnaire,
// natif donc entièrement protégé (une erreur ferait tomber le serveur), ramène les niveaux de la case, puis retire le
// succès pour qu'il serve encore. L'aperçu de la table peut annoncer plus haut : un message dit ce qui a été ramené. Les
// infusions passent aussi par là (rien à ramener : l'objet infusé n'est pas enchanté).
// Aux actes I et II, un enchantement que la table de l'acte ne donne pas même à son plus petit niveau (seul le quanta
// le faisait sortir) est retiré ; un livre vidé redevient un livre (sans effet à l'acte III : aucun au-dessus de 75).
const ArgoTableAide = Java.loadClass('net.minecraft.world.item.enchantment.EnchantmentHelper')
const ArgoTableModifiable = Java.loadClass('net.minecraft.world.item.enchantment.ItemEnchantments$Mutable')
const ArgoTableEnchantement = Java.loadClass('net.minecraft.world.item.enchantment.Enchantment')
const ArgoTableTexte = Java.loadClass('net.minecraft.network.chat.Component')
const ArgoTableProgres = Java.loadClass('net.neoforged.neoforge.event.entity.player.AdvancementEvent$AdvancementProgressEvent')
const ARGO_TABLE_SUCCES = 'argo:table_enchantee'
let argoTableErreur = false
let argoTableVus = 0

// Vrai si la table de cet acte ne peut pas donner l'enchantement, même à son plus petit niveau (Life Mending, 65 de
// puissance minimale, ou Void Strike de Stellarity, 75 : seul le quanta les faisait sortir aux actes I et II)
const argoTableHorsPortee = (ench, acte) => {
  let n = Number(ench.value().getMinLevel())
  return Number(ArgoEnclumeApothic.getEnchInfo(ench).getMinPower(n)) > ARGO_ENCLUME_PUISSANCE[acte]
}

// Ramène au plafond de l'acte chaque enchantement de la pile qui le dépasse, retire ceux que la table de l'acte ne
// donne pas du tout ; rend [[enchantement, avant, après (0 : retiré)], ...]
const argoTablePlafonner = (pile, acte) => {
  let ramenes = []
  if (!pile || pile.isEmpty()) return ramenes
  let enchs = ArgoTableAide.getEnchantmentsForCrafting(pile)
  if (enchs.isEmpty()) return ramenes
  let it = enchs.entrySet().iterator()
  while (it.hasNext()) {
    let entree = it.next()
    let n = Number(entree.getIntValue())
    let plafond = argoTableHorsPortee(entree.getKey(), acte) ? 0 : argoEnclumePlafond(entree.getKey(), acte)
    if (n > plafond) ramenes.push([entree.getKey(), n, plafond])
  }
  if (!ramenes.length) return ramenes
  let modifiable = new ArgoTableModifiable(enchs)
  ramenes.forEach(r => modifiable.set(r[0], r[2]))
  ArgoTableAide.setEnchantments(pile, modifiable.toImmutable())
  return ramenes
}

// « La table ne dépasse pas les niveaux de l'acte : Tranchant VIII → Tranchant VI, Life Mending I retiré » (noms
// traduits chez le joueur)
const argoTableMessage = ramenes => {
  let texte = ArgoTableTexte.literal('')
  ramenes.forEach((r, i) => {
    if (i > 0) texte.append(ArgoTableTexte.literal(', '))
    texte.append(ArgoTableEnchantement.getFullname(r[0], r[1]))
    if (r[2] > 0) {
      texte.append(ArgoTableTexte.literal(' → '))
      texte.append(ArgoTableEnchantement.getFullname(r[0], r[2]))
    } else texte.append(Text.translatable('argo.msg.enchantement.retire'))
  })
  return Text.translatable('argo.msg.enchantement.table', texte)
}

// Plafonne la case de la table ouverte par ce joueur, puis retire le succès pour qu'il serve encore
const argoTableTraiter = joueur => {
  let menu = null
  let acte = 1
  let ramenes = null
  try {
    menu = joueur.containerMenu
    argoTableVus++
    // Les deux premiers passages après un chargement : preuve que l'accroche marche et se réarme
    if (argoTableVus <= 2) console.info('table : enchantement vu (' + argoTableVus + '), ' + String(menu).split('@')[0])
    if (menu && String(menu).indexOf('EnchantmentMenu') >= 0) {
      acte = argoEnclumeActe(joueur)
      ramenes = argoTablePlafonner(menu.getSlot(0).getItem(), acte)
      if (ramenes.length) {
        // Livre dont tout a été retiré : redevient un livre, pas un livre enchanté vide
        if (String(menu.getSlot(0).getItem().id) === 'minecraft:enchanted_book' &&
          ArgoTableAide.getEnchantmentsForCrafting(menu.getSlot(0).getItem()).isEmpty()) menu.getSlot(0).set(Item.of('minecraft:book'))
        menu.getSlot(0).setChanged()
        joueur.displayClientMessage(argoTableMessage(ramenes), false)
        console.info('table : ' + joueur.username + ', acte ' + acte + ', ' + ramenes.map(r =>
          String(r[0].getRegisteredName()) + ' ' + r[1] + ' -> ' + r[2]).join(', '))
      }
    }
  } catch (err) {
    if (!argoTableErreur) {
      argoTableErreur = true
      console.error('table : ' + err)
    }
  }
  try {
    joueur.revokeAdvancement(ARGO_TABLE_SUCCES)
  } catch (err) {
    console.error('table, succès non retiré : ' + err)
  }
}

// Critère du succès accordé (le retrait relance l'événement, en REVOKE : ignoré). Gestionnaire natif : tout est protégé.
NativeEvents.onEvent(ArgoTableProgres, event => {
  try {
    if (String(event.getProgressType()) !== 'GRANT') return
    if (String(event.getAdvancement().id()) !== ARGO_TABLE_SUCCES) return
    argoTableTraiter(event.getEntity())
  } catch (err) {
    if (!argoTableErreur) {
      argoTableErreur = true
      console.error('table : ' + err)
    }
  }
})

// Un succès resté acquis (erreur, arrêt du serveur au mauvais moment) couperait l'accroche pour ce joueur
PlayerEvents.loggedIn(event => {
  try {
    event.player.revokeAdvancement(ARGO_TABLE_SUCCES)
  } catch (err) {
    console.error('table, succès non retiré : ' + err)
  }
})
