// Mémoire du serveur en fin de partie (2026-12-06, demande de l'hôte : le test se fait seul, docs/serveur-eteint.md,
// « Mémoire du serveur »). AllTheLeaks compte les joueurs quittés (départ, ou ancien corps après une mort) encore en
// mémoire, sans distinguer ceux qu'un mod retient de ceux que le ramasse-miettes n'a pas encore repris. Deux secondes après
// le départ du dernier joueur, ce script compte, lance un ramasse-miettes complet (une à trois secondes de gel, serveur
// vide), puis recompte : ce qui reste est vraiment retenu. Résultat : une ligne « mémoire : » du journal du serveur
// (logs/latest.log, archivé d'une partie à l'autre). Le départ ne fait que poser une échéance, lue au tick du serveur :
// une fermeture créée dans l'événement de départ garderait ce joueur et fausserait le compte.
const ArgoMemSuivis = Java.loadClass('dev.uncandango.alltheleaks.mixin.Trackable')
const ArgoMemMoniteur = Java.loadClass('dev.uncandango.alltheleaks.feature.common.mods.minecraft.MemoryMonitor')
const ARGO_MEM_DELAI = 40  // ticks après le dernier départ ; l'hôte arrête son serveur une douzaine de secondes après
let argoMemEcheance = -1

// « ServerPlayer 15, LevelChunk 3 » : objets suivis par AllTheLeaks encore en mémoire, par classe
const argoMemCompter = () => {
  ArgoMemSuivis.clearNullReferences()
  let parts = []
  let i = ArgoMemSuivis.getSummary().entrySet().iterator()
  while (i.hasNext()) {
    let j = i.next().getValue().entrySet().iterator()
    while (j.hasNext()) {
      let e = j.next()
      parts.push(String(e.getKey().getSimpleName()) + ' ' + Number(e.getValue()))
    }
  }
  return parts.length > 0 ? parts.join(', ') : 'aucun'
}

PlayerEvents.loggedOut(event => {
  argoMemEcheance = event.server.tickCount + ARGO_MEM_DELAI
})

ServerEvents.tick(event => {
  if (argoMemEcheance < 0 || event.server.tickCount < argoMemEcheance) return
  argoMemEcheance = -1
  try {
    if (event.server.getPlayerCount() > 0) return
    let avant = argoMemCompter()
    let debut = Date.now()
    let fait = ArgoMemMoniteur.runExplicitGc()
    let duree = Date.now() - debut
    console.info('mémoire : fin de partie ' + String(ArgoMemMoniteur.getEventsSummary()) + ', suivis encore en mémoire : '
      + avant + ' ; après le ramasse-miettes (' + (fait ? duree + ' ms' : 'refusé') + ') : ' + argoMemCompter() + ' ; '
      + String(ArgoMemMoniteur.getMemoryStatistics()))
  } catch (err) {
    console.error('mémoire : ' + err)
  }
})
