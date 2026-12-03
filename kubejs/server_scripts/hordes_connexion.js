// The Hordes 1.6.3f coupe la connexion de tous les joueurs après une seule erreur de horde (serveur de l'hôte,
// 2026-12-03 : « Failed to encode packet 'clientbound/minecraft:system_chat' »). Le mod retient qu'une erreur a eu lieu
// (HordesLogger) et l'annonce à chaque joueur qui se connecte, par un message portant un lien vers un fichier du serveur
// (OPEN_FILE) que le jeu refuse d'envoyer. Sur un serveur dédié, ce souvenir ne s'efface qu'au redémarrage.
// Ici, il est effacé au chargement du script, puis à chaque connexion juste avant que le mod le lise (son gestionnaire
// est en priorité normale). L'erreur elle-même reste dans logs/latest.log et logs/hordes.log.
const ArgoHordesJournal = Java.loadClass('net.smileycorp.hordes.common.HordesLogger')

const argoHordesOublier = moment => {
  try {
    if (!ArgoHordesJournal.hasErrors()) return
    ArgoHordesJournal.clearErrors()
    console.info('hordes : erreur passée oubliée (' + moment + '), connexions possibles')
  } catch (err) {
    console.error('hordes (connexion) : ' + err)
  }
}

argoHordesOublier('chargement')

NativeEvents.onEvent(Java.loadClass('net.neoforged.bus.api.EventPriority').HIGHEST,
  Java.loadClass('net.neoforged.neoforge.event.entity.player.PlayerEvent$PlayerLoggedInEvent'), event => {
    argoHordesOublier('connexion')
  })
