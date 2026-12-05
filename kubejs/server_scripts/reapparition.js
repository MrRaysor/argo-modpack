// Mort et réapparition des joueurs (inventaire d'un joueur vidé sans mort, serveur de l'hôte, 2026-12-03 ; détail dans
// docs/pieges/compatibilite.md).
//
// 1. Vie illisible. Un coup sans limite (« pas secouru à temps » de Hardcore Revival) multiplié par le niveau de la
// créature qui a mis le joueur à terre (L2Hostility) donnait des dégâts infinis, puis une vie « NaN » : le jeu ne comptait
// pas de mort, mais le joueur réapparaissait sans son inventaire, sans tombe ni clé. Ce coup n'est plus multiplié
// (data/l2damagetracker/tags/damage_type/ignore_scaling.json) ; ici, une vie illisible vaut 0, quelle qu'en soit la cause :
// la mort suit son cours normal.
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDamageEvent$Post'), event => {
  let e = event.getEntity()
  let vie = e.getHealth()
  if (vie === vie) return
  e.setHealth(0)
  console.warn('réapparition : vie illisible ramenée à 0 (' + (e.isPlayer() ? e.username : e.type) + ', ' + event.getSource() + ')')
})

// 2. Inventaire de Vethea. À chaque réapparition, DivineRPG efface l'inventaire et y remet sa copie du monde normal (vide
// après une mort) : les objets déjà rendus, comme ceux « liés à l'âme » de Cyclic, étaient détruits. Sa copie est mise à
// jour juste avant, sauf après une mort en Vethea, où elle garde l'inventaire du monde normal à rendre.
const ArgoReapCopies = Java.loadClass('divinerpg.registries.AttachmentRegistry').DIMENSIONAL_INVENTORY
const ARGO_REAP_VETHEA = 'divinerpg:vethea'
const argoReapMortEnVethea = {}

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerEvent$Clone'), event => {
  argoReapMortEnVethea[String(event.getEntity().uuid)] = String(event.getOriginal().level.dimension) === ARGO_REAP_VETHEA
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerEvent$PlayerRespawnEvent'), event => {
    try {
      let joueur = event.getEntity()
      if (event.isEndConquered() || argoReapMortEnVethea[String(joueur.uuid)]
        || String(joueur.level.dimension) === ARGO_REAP_VETHEA) return
      ArgoReapCopies.get(joueur).saveInventory(joueur, 'drpg_regular_inventory')
    } catch (err) {
      console.error('réapparition : ' + err)
    }
  })

// 3. Objets « liés à l'âme » de Cyclic 1.14.2 portés sur soi, rendus en double (bouclier de l'hôte, 2026-12-04). À la mort, le mod parcourt tout
// l'inventaire, puis une seconde fois l'armure et la main gauche. Les objets liés sont donc comptés à la mort ; à la copie du joueur, seul ce qui dépasse
// ce compte est retiré (rien, si une version du mod corrige l'erreur).
const ArgoReapPile = Java.loadClass('net.minecraft.world.item.ItemStack')
const ArgoReapPriorite = Java.loadClass('net.neoforged.bus.api.EventPriority')
const ArgoReapRegistres = Java.loadClass('net.minecraft.core.registries.Registries')
const ArgoReapCle = Java.loadClass('net.minecraft.resources.ResourceKey')
const ArgoReapId = Java.loadClass('net.minecraft.resources.ResourceLocation')
const ARGO_REAP_PORTES = [36, 37, 38, 39, 40]  // armure, main gauche
let argoReapLien = null                        // l'enchantement, résolu au premier usage (registres du serveur)
let argoReapEnCopie = ''                       // joueur et tick, pendant la copie d'un joueur mort

const argoReapLie = (serveur, pile) => {
  if (pile.isEmpty()) return false
  if (!argoReapLien) {
    argoReapLien = serveur.registryAccess().registryOrThrow(ArgoReapRegistres.ENCHANTMENT)
      .getHolderOrThrow(ArgoReapCle.create(ArgoReapRegistres.ENCHANTMENT, ArgoReapId.parse('cyclic:soulbound')))
  }
  return pile.getEnchantmentLevel(argoReapLien) > 0
}

// Nombre d'objets liés : en tout (total), et dans chaque case portée
const argoReapLies = joueur => {
  let contenu = joueur.getInventory()
  let bilan = { total: 0 }
  for (let c = 0; c < contenu.getContainerSize(); c++) {
    let pile = contenu.getItem(c)
    if (!argoReapLie(joueur.server, pile)) continue
    bilan.total += pile.count
    if (c >= 36) bilan[c] = pile.count
  }
  return bilan
}

const argoReapMoment = joueur => String(joueur.uuid) + '|' + joueur.server.tickCount

NativeEvents.onEvent(ArgoReapPriorite.LOWEST, Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  let joueur = event.getEntity()
  if (!joueur.isPlayer()) return
  try {
    let bilan = argoReapLies(joueur)
    joueur.persistentData.putInt('argo_lies', bilan.total)
    ARGO_REAP_PORTES.forEach(c => joueur.persistentData.putInt('argo_lies_' + c, bilan[c] || 0))
  } catch (err) {
    console.error('réapparition (objets liés, mort) : ' + err)
  }
})

NativeEvents.onEvent(ArgoReapPriorite.HIGHEST, Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerEvent$Clone'), event => {
  argoReapEnCopie = event.isWasDeath() ? argoReapMoment(event.getEntity()) : ''
})

// Inventaire plein : le double ne tient pas, le mod le jette au sol pendant la copie
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.item.ItemTossEvent'), event => {
  if (argoReapEnCopie === '') return
  try {
    let joueur = event.getPlayer()
    let pile = event.getEntity().getItem()
    if (argoReapEnCopie !== argoReapMoment(joueur) || !argoReapLie(joueur.server, pile)) return
    let contenu = joueur.getInventory()
    if (ARGO_REAP_PORTES.some(c => ArgoReapPile.isSameItemSameComponents(pile, contenu.getItem(c)))) event.setCanceled(true)
  } catch (err) {
    console.error('réapparition (objets liés, jet) : ' + err)
  }
})

NativeEvents.onEvent(ArgoReapPriorite.LOWEST, Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerEvent$Clone'), event => {
  argoReapEnCopie = ''
  if (!event.isWasDeath()) return
  try {
    let avant = event.getOriginal().persistentData
    let joueur = event.getEntity()
    let contenu = joueur.getInventory()
    let surplus = argoReapLies(joueur).total - avant.getInt('argo_lies')
    let retires = []
    ARGO_REAP_PORTES.forEach(c => {
      let reste = Math.min(surplus, avant.getInt('argo_lies_' + c))
      let modele = contenu.getItem(c)
      if (reste < 1 || modele.isEmpty()) return
      surplus -= reste
      retires.push(modele.id + ' x' + reste)
      for (let i = 0; i < 36 && reste > 0; i++) {
        let pile = contenu.getItem(i)
        if (pile.isEmpty() || !ArgoReapPile.isSameItemSameComponents(pile, modele)) continue
        let n = Math.min(reste, pile.count)
        pile.shrink(n)
        reste -= n
      }
      // Objets empilables : le double s'est fondu dans la pile portée
      if (reste > 0 && modele.count > reste) modele.shrink(reste)
    })
    if (retires.length) console.info('réapparition : doubles de Cyclic retirés à ' + joueur.username + ' (' + retires.join(', ') + ')')
  } catch (err) {
    console.error('réapparition (objets liés, copie) : ' + err)
  }
})
