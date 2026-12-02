// Difficulté du jeu (tour 36, choix de l'utilisateur) : normale pour commencer, difficile possible ensuite si c'est
// trop facile. Un serveur dédié reprend à chaque démarrage la difficulté de server.properties (« easy » par défaut) :
// au chargement, une difficulté facile ou paisible est relevée à normale ; une difficulté difficile est gardée.
// Pour jouer en difficile : difficulty=hard dans server.properties (un /difficulty hard ne tient que jusqu'au
// redémarrage d'un serveur dédié).
ServerEvents.loaded(event => {
  try {
    let serveur = event.server
    let avant = String(serveur.overworld().getDifficulty().getKey())
    if (avant === 'easy' || avant === 'peaceful') {
      serveur.runCommandSilent('difficulty normal')
      console.info('difficulté : ' + avant + ' relevée à normal')
    }
  } catch (err) {
    console.error('difficulté : ' + err)
  }
})
