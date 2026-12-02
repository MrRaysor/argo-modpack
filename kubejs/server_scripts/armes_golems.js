// Armes de golem de Modular Golems (épées, lances, arc de méca) : faites pour les golems, elles n'ont aucun modificateur
// de vitesse d'attaque ; un joueur qui les tient frappe donc sans temps de recharge, deux coups par seconde au plus
// (épée de golem en diamant : 9 dégâts, 18 par seconde, contre 11 pour l'épée en diamant ; lances : 2 blocs de portée
// en plus ; échelle de combat, docs/etudes/verrous.md). Elles restent aux golems : le coup d'un joueur qui en tient une
// est annulé, avec un message. Les golems ne sont pas touchés (l'événement ne concerne que les joueurs).
const ARGO_ARMES_GOLEM = /^modulargolems:((iron|diamond|netherite)_golem_(sword|spear)|heavy_golem_spear|netherite_mecha_bow)$/

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.player.AttackEntityEvent'), event => {
  let joueur = event.entity
  let id = String(joueur.mainHandItem.id)
  if (!ARGO_ARMES_GOLEM.test(id)) return
  event.setCanceled(true)
  joueur.setStatusMessage(Text.gold('Arme de golem : seuls les golems savent la manier.'))
})
