// Table des golems, changement d'onglet (Modular Golems 3.2.1 ; plantage du client de l'hôte, 2026-12-02). En changeant
// d'onglet, le mod reporte l'objet de la case principale dans celle du nouvel onglet sans vérifier qu'elle l'accepte : un
// objet ordinaire arrivait dans l'onglet d'amélioration, dont l'écran le lit comme un golem et fait planter le jeu. Ici,
// un objet refusé par la case est rendu au joueur avant que son client ne le voie (début du tick suivant, avant l'envoi
// du contenu du menu).
const ArgoTableGolem = Java.loadClass('dev.xkmc.modulargolems.content.menu.table.ITableMenu')
const ArgoTableVide = Java.loadClass('net.minecraft.world.item.ItemStack').EMPTY
const argoTablesOuvertes = []

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerContainerEvent$Open'), event => {
  if (event.getContainer() instanceof ArgoTableGolem) argoTablesOuvertes.push(event.getEntity())
})

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.tick.ServerTickEvent$Pre'), event => {
  while (argoTablesOuvertes.length > 0) {
    let joueur = argoTablesOuvertes.pop()
    try {
      let menu = joueur.containerMenu
      if (!(menu instanceof ArgoTableGolem)) continue
      let place = menu.getMainSlot()
      let pile = place.getItem()
      if (pile.isEmpty() || place.mayPlace(pile)) continue
      let objet = String(pile.id)
      place.set(ArgoTableVide)
      joueur.getInventory().placeItemBackInInventory(pile)
      console.info('table des golems : ' + objet + ' rendu à ' + joueur.username + ' (refusé par le nouvel onglet)')
    } catch (err) {
      console.error('table des golems : ' + err)
    }
  }
})
