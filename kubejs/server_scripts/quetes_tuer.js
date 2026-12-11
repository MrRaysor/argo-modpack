// Filet des tâches « tuer » (2026-12-11, partie de l'hôte : Maledictus tué, succès du mod obtenu, quête non validée ;
// elle ne l'a été qu'au second combat). FTB Quests ne compte une mort que si l'auteur direct du coup fatal est un joueur ;
// un coup fatal porté par un compagnon, un sort, un projectile sans tireur ou un effet lui échappe. Règle : à la mort
// d'un boss (argoEstBoss) qui a une tâche « tuer » d'un seul exemplaire (quetes_tuer_donnees.js, écrit par scripts/quetes.py),
// la tâche est validée pour l'équipe de chaque joueur présent (même dimension, 128 blocs), quel que soit l'auteur.
// Les tâches à plusieurs exemplaires et les créatures nommées restent comptées par FTB Quests seul.
const ARGO_QT_PORTEE = 128

NativeEvents.onEvent(Java.loadClass('net.neoforged.neoforge.event.entity.living.LivingDeathEvent'), event => {
  try {
    let mort = event.getEntity()
    if (mort.isPlayer()) return
    let taches = ARGO_QUETES_TUER[String(mort.type)]
    if (!taches) return
    // Boss seulement : une créature ordinaire morte près d'un joueur ne doit pas valider d'avance une quête à venir
    if (typeof argoEstBoss !== 'function' || !argoEstBoss(mort)) return
    let serveur = mort.server
    if (!serveur) return
    let dim = String(mort.level.dimension)
    serveur.players.forEach(p => {
      if (String(p.level.dimension) !== dim || p.isSpectator()
          || p.distanceToSqr(mort.x, mort.y, mort.z) > ARGO_QT_PORTEE * ARGO_QT_PORTEE) return
      taches.forEach(t => serveur.runCommandSilent('ftbquests change_progress ' + p.username + ' complete ' + t))
    })
  } catch (err) {
    console.error('quetes_tuer : ' + err)
  }
})
