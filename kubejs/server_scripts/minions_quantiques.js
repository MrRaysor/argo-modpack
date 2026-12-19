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

// Coups (2026-12-17, chantier D) : les gardes de MineColonies gardent leur cible dans leur propre IA (TargetAI.target, lu dans son
// code) ; refuser leur setTarget ci-dessus ne les empêche pas de frapper. Un coup porté à un minion par une créature qui n'est pas un
// monstre hostile (garde, golem, animal apprivoisé ; un joueur garde la main) est annulé, comme celui d'un minion à une créature
// qui n'est pas un monstre hostile. argoQCMCoups à false : témoin de l'essai (zz_essai_golems_suivi2.js, « argotest_mcoups »).
let argoQCMCoups = true
NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingIncomingDamageEvent'), event => {
  if (!argoQCMCoups) return
  let annuler = false
  try {
    let cible = event.getEntity()
    let auteur = event.getSource().actual
    if (!auteur || auteur === cible) return
    let cibleMinion = ARGO_QCM_MINIONS[String(cible.type)] === true
    let auteurMinion = ARGO_QCM_MINIONS[String(auteur.type)] === true
    if (cibleMinion && !auteurMinion && !auteur.isPlayer() && !(auteur instanceof ArgoQCMEnnemi)) annuler = true
    if (auteurMinion && !cibleMinion && !(cible instanceof ArgoQCMEnnemi)) annuler = true
  } catch (err) {
    if (!argoQCMErreur) {
      argoQCMErreur = true
      console.error('minions quantiques (coups) : ' + err)
    }
  }
  if (annuler) event.setCanceled(true)
})
