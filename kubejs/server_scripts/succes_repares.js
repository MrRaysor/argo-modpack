// Succès donnés à tort avant la 0.2.5 (scripts/succes.py, docs/pieges/compatibilite.md) : deux succès de Cyclic,
// écrits pour la 1.20, venaient de n'importe quel bloc posé. Corrigés dans kubejs/data/cyclic ; ici, retirés une
// seule fois à chaque joueur, à sa première connexion depuis la correction. Ils se regagnent ensuite pour de vrai.
const ARGO_SUCCES_REPARES = ['cyclic:automation/launch_hidden', 'cyclic:enchanting/disenchanter_hidden']

const argoSuccesReparer = (joueur, serveur) => {
  if (joueur.persistentData.getBoolean('argo_succes_repares_1')) return false
  joueur.persistentData.putBoolean('argo_succes_repares_1', true)
  ARGO_SUCCES_REPARES.forEach(id => serveur.runCommandSilent('advancement revoke ' + joueur.username + ' only ' + id))
  console.info('succès réparés : ' + joueur.username)
  return true
}

PlayerEvents.loggedIn(event => argoSuccesReparer(event.player, event.server))
