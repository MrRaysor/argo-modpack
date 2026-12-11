// Musiques des boss de Cataclysm (2026-12-11, demande de l'hôte : « ils n'ont leur musique que très très proche d'eux »).
// Code du mod lu : chaque tick, le boss envoie « musique » à ceux qui le suivent si sa cible est un joueur
// (Animation_Monsters.canPlayMusic), « silence » sinon ; côté client, rien ne limite la distance (2 500 blocs, sans
// atténuation). Avec des golems et des compagnons, le boss vise rarement un joueur : la musique se coupe sans cesse.
// Règle : en fin de tick, tant qu'un boss de Cataclysm suivi (soins_combat.js) a une cible vivante qui n'est pas un
// joueur, l'ordre « musique » est renvoyé aux joueurs à 64 blocs ; il arrive après le « silence » du boss et l'annule.
const ARGO_MB_PORTEE = 64
const ArgoMBMessage = Platform.isLoaded('cataclysm') ? Java.loadClass('com.github.L_Ender.cataclysm.message.MessageMusic') : null
const ArgoMBEnvoi = Java.loadClass('net.neoforged.neoforge.network.PacketDistributor')
let argoMBErreur = false

// Fin de tick (ServerTickEvent.Post) : ServerEvents.tick passe avant les créatures, et le « silence » du boss gagnerait
// (banc du 2026-12-11 : musique créée, mais sans boss, donc en fondu).
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.tick.ServerTickEvent$Post'), event => {
  if (!ArgoMBMessage || typeof argoSCBoss !== 'object') return
  try {
    Object.keys(argoSCBoss).forEach(k => {
      let b = argoSCBoss[k]
      if (!b || !b.isAlive() || b.isSilent() || String(b.type).indexOf('cataclysm:') !== 0) return
      if (typeof b.getBossMusic !== 'function' || !b.getBossMusic()) return
      let cible = b.getTarget()
      if (!cible || !cible.isAlive() || cible.isPlayer()) return
      let dim = String(b.level.dimension)
      let message = null
      event.getServer().players.forEach(p => {
        if (String(p.level.dimension) !== dim || p.distanceToSqr(b.x, b.y, b.z) > ARGO_MB_PORTEE * ARGO_MB_PORTEE) return
        if (!message) message = new ArgoMBMessage(b.getId(), true)
        ArgoMBEnvoi.sendToPlayer(p, message)
      })
    })
  } catch (err) {
    if (!argoMBErreur) console.error('musiques_boss : ' + err)
    argoMBErreur = true
  }
})
