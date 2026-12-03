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
