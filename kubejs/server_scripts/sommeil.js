// Nuit passée quand la moitié des joueurs en ligne dort (demande de l'utilisateur, 2026-12-02) : règle du jeu de base
// playersSleepingPercentage (100 par défaut), posée à chaque démarrage du serveur. Lunes de sang et nuits de horde
// gardent leur interdiction de dormir (config/lunar-common.toml, config/hordes-common.toml).
ServerEvents.loaded(event => {
  try {
    event.server.runCommandSilent('gamerule playersSleepingPercentage 50')
    console.info('sommeil : la moitié des joueurs suffit pour passer la nuit')
  } catch (err) {
    console.error('sommeil : ' + err)
  }
})
