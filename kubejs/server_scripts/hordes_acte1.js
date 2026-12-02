// Acte I sans horde (hordes.js, docs/etudes/hordes.md). La table vide de hordes.js empêche les créatures, mais ne suffit
// pas : The Hordes 1.6.3f annule alors le départ sans avancer le jour de la dernière horde, recalcule la même date
// passée et retente à chaque tick, toute la nuit ; le joueur reste « jour de horde » : lit refusé (« A feeling of
// impending dread... »), ciel rougi (serveur de l'hôte, jour 12, 2026-12-02). Ici, toutes les dix secondes, la
// prochaine horde d'un joueur de l'acte I est repoussée à dix jours : il n'a jamais de jour de horde. Une fois l'acte II
// ouvert, plus rien n'est repoussé : la première horde vient dans les dix jours.
const ArgoHordes1Donnees = Java.loadClass('net.smileycorp.hordes.hordeevent.capability.HordeSavedData')
const ARGO_HORDES1_ECART = 10  // hordeSpawnDays de config/hordes-common.toml

const argoHordes1Repousser = (serveur, joueur) => {
  if (joueur.stages.has('argo_acte2') || joueur.stages.has('argo_acte3') || joueur.stages.has('argo_acte4')
      || joueur.stages.has('argo_acte5') || joueur.stages.has('argo_acte6')) return false
  let donnees = ArgoHordes1Donnees.getData(serveur.overworld())
  // getEvent existe pour un joueur et pour un UUID : KubeJS sait changer un joueur en UUID, Rhino ne choisit pas seul
  let horde = donnees['getEvent(net.minecraft.server.level.ServerPlayer)'](joueur)
  if (!horde || horde.isActive()) return false
  let jour = horde.getCurrentDay(joueur)
  if (horde.getNextDay() > jour + 1) return false
  horde.setNextDay(jour + ARGO_HORDES1_ECART)
  donnees.setDirty()
  horde.sync(joueur, jour)
  console.info('hordes : acte I, prochaine horde de ' + joueur.username + ' repoussée au jour ' + (jour + ARGO_HORDES1_ECART))
  return true
}

ServerEvents.tick(event => {
  let serveur = event.server
  if (serveur.tickCount % 200 !== 0) return
  serveur.players.forEach(joueur => {
    try {
      argoHordes1Repousser(serveur, joueur)
    } catch (err) {
      console.error('hordes (acte I) : ' + err)
    }
  })
})
