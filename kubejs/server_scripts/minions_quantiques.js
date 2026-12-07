// Minions du Quantum Crystal Monster Pet d'Inventory Pets (signalé par l'hôte le 2026-12-06 : ils attaquent les golems ;
// colons sans doute aussi). Ces mini-Endermen et mini-Blazes sont des monstres (classe Monster) : golems, gardes des colonies,
// golems de fer les prennent pour des ennemis, et eux rendent les coups (HurtByTargetGoal). Règle posée sur l'événement de
// ciblage du jeu (LivingChangeTargetEvent, qui passe par tout setTarget) : un minion ne vise que des monstres hostiles
// (Enemy), jamais un autre minion ; un minion n'est visé que par des monstres hostiles. Alliés protégés sans les lister :
// golems de tous les mods, colons et gardes, animaux apprivoisés, servantes. Les monstres restent ses cibles et ses adversaires.
const ArgoQCMEnnemi = Java.loadClass('net.minecraft.world.entity.monster.Enemy')
const ARGO_QCM_MINIONS = {
  'inventorypets:mini_quantum_blaze_entity': true,
  'inventorypets:mini_quantum_enderman_entity': true
}
let argoQCMErreur = false

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingChangeTargetEvent'), event => {
  try {
    let cible = event.getNewAboutToBeSetTarget()
    if (!cible) return
    let qui = event.getEntity()
    let quiMinion = ARGO_QCM_MINIONS[String(qui.type)] === true
    let cibleMinion = ARGO_QCM_MINIONS[String(cible.type)] === true
    if (!quiMinion && !cibleMinion) return
    if (quiMinion && (cibleMinion || !(cible instanceof ArgoQCMEnnemi))) {
      event.setCanceled(true)
      return
    }
    if (cibleMinion && !quiMinion && !(qui instanceof ArgoQCMEnnemi)) event.setCanceled(true)
  } catch (err) {
    if (!argoQCMErreur) {
      argoQCMErreur = true
      console.error('minions quantiques : ' + err)
    }
  }
})
